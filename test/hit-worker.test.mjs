import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { UPSERT_HIT_SQL, handleHitRequest, parseHitPayload } from '../worker/index.js';
import { NO_TRACK_KEY, shouldSkipTracking, trackHit } from '../src/scripts/shared.ts';

function createMockDb() {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        bind(...params) {
          return {
            async run() {
              calls.push({ sql, params });
              return { success: true };
            },
          };
        },
      };
    },
  };
}

test('parseHitPayload accepts valid download and save payloads', () => {
  const dl = parseHitPayload(JSON.stringify({ slug: 'alpine-cabin-4k', event: 'download', variant: '3840x2160' }));
  assert.deepEqual(dl, { ok: true, slug: 'alpine-cabin-4k', event: 'download', variant: '3840x2160' });

  const crop = parseHitPayload(JSON.stringify({ slug: 'alpine-cabin-4k', event: 'download', variant: 'crop:1290x2796' }));
  assert.deepEqual(crop, { ok: true, slug: 'alpine-cabin-4k', event: 'download', variant: 'crop:1290x2796' });

  const mobileSplit = parseHitPayload(JSON.stringify({ slug: 'alpine-cabin-4k', event: 'download', variant: 'm:crop:1290x2796' }));
  assert.deepEqual(mobileSplit, { ok: true, slug: 'alpine-cabin-4k', event: 'download', variant: 'm:crop:1290x2796' });

  const desktopSplit = parseHitPayload(JSON.stringify({ slug: 'alpine-cabin-4k', event: 'download', variant: 'd:3840x2160' }));
  assert.deepEqual(desktopSplit, { ok: true, slug: 'alpine-cabin-4k', event: 'download', variant: 'd:3840x2160' });

  const save = parseHitPayload(JSON.stringify({ slug: 'alpine-cabin-4k', event: 'save' }));
  assert.deepEqual(save, { ok: true, slug: 'alpine-cabin-4k', event: 'save', variant: '' });
});

test('parseHitPayload rejects invalid events, slugs, variants, and oversized payloads', () => {
  assert.equal(parseHitPayload('').status, 400);
  assert.equal(parseHitPayload('not-json').status, 400);
  assert.equal(parseHitPayload('[]').status, 400);
  assert.equal(parseHitPayload(JSON.stringify({ slug: 'alpine-cabin-4k', event: 'view' })).status, 400);
  assert.equal(parseHitPayload(JSON.stringify({ slug: 'UPPER_CASE', event: 'download' })).status, 400);
  assert.equal(parseHitPayload(JSON.stringify({ slug: 'a', event: 'download' })).status, 400);
  assert.equal(parseHitPayload(JSON.stringify({ slug: 'alpine-cabin-4k', event: 'download', variant: 'bad variant!' })).status, 400);
  assert.equal(parseHitPayload(JSON.stringify({ slug: 'alpine-cabin-4k', event: 'download', variant: 'x'.repeat(41) })).status, 400);
  assert.equal(parseHitPayload('{"slug":"' + 'a'.repeat(600) + '","event":"save"}').status, 413);
});

test('handleHitRequest records atomic UTC daily upsert for application/json and text/plain', async () => {
  const db = createMockDb();
  const fixedNow = new Date('2026-12-12T18:30:00Z');

  const reqJson = new Request('https://prettyscreens.com/api/hit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://prettyscreens.com' },
    body: JSON.stringify({ slug: 'quiet-lake-4k', event: 'download', variant: '3840x2160' }),
  });
  const res1 = await handleHitRequest(reqJson, { STATS_DB: db }, fixedNow);
  assert.equal(res1.status, 204);
  assert.equal(res1.headers.get('cache-control'), 'no-store');

  const reqBeaconText = new Request('https://prettyscreens.com/api/hit', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8', Origin: 'https://prettyscreens.com' },
    body: JSON.stringify({ slug: 'quiet-lake-4k', event: 'save' }),
  });
  const res2 = await handleHitRequest(reqBeaconText, { STATS_DB: db }, fixedNow);
  assert.equal(res2.status, 204);
  assert.equal(res2.headers.get('x-frame-options'), 'DENY');
  assert.equal(res2.headers.get('referrer-policy'), 'no-referrer');
  assert.ok((res2.headers.get('strict-transport-security') || '').includes('max-age='));

  assert.equal(db.calls.length, 2);
  assert.equal(db.calls[0].sql, UPSERT_HIT_SQL);
  assert.deepEqual(db.calls[0].params, ['2026-12-12', 'quiet-lake-4k', 'download', '3840x2160']);
  assert.deepEqual(db.calls[1].params, ['2026-12-12', 'quiet-lake-4k', 'save', '']);
});

test('worker guards methods, cross-origin POSTs, unknown /api/ routes, and falls back to ASSETS', async () => {
  const db = createMockDb();
  let assetFetched = false;
  const env = {
    STATS_DB: db,
    ASSETS: {
      async fetch(req) {
        assetFetched = true;
        return new Response(`asset:${new URL(req.url).pathname}`, { status: 200 });
      },
    },
  };

  const getHit = await worker.fetch(new Request('https://prettyscreens.com/api/hit', { method: 'GET' }), env);
  assert.equal(getHit.status, 405);

  const missingOrigin = await worker.fetch(
    new Request('https://prettyscreens.com/api/hit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: 'quiet-lake-4k', event: 'save' }),
    }),
    env,
  );
  assert.equal(missingOrigin.status, 403);

  const oversizedStream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(600).fill(97));
      controller.close();
    },
  });
  const streamTooLarge = await worker.fetch(
    new Request('https://prettyscreens.com/api/hit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://prettyscreens.com' },
      body: oversizedStream,
      duplex: 'half',
    }),
    env,
  );
  assert.equal(streamTooLarge.status, 413);

  const crossOrigin = await worker.fetch(
    new Request('https://prettyscreens.com/api/hit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ slug: 'quiet-lake-4k', event: 'save' }),
    }),
    env,
  );
  assert.equal(crossOrigin.status, 403);

  const unknownApi = await worker.fetch(new Request('https://prettyscreens.com/api/stats', { method: 'GET' }), env);
  assert.equal(unknownApi.status, 404);

  const staticPage = await worker.fetch(new Request('https://prettyscreens.com/wallpaper/quiet-lake-4k/'), env);
  assert.equal(staticPage.status, 200);
  assert.equal(assetFetched, true);
  assert.equal(await staticPage.text(), 'asset:/wallpaper/quiet-lake-4k/');
  assert.equal(db.calls.length, 0);
});

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('shouldSkipTracking filters QA opt-out (?qa=1, ps_no_track) and navigator.webdriver while allowing normal visits', () => {
  const storage = createMemoryStorage();

  // Regular visitor: tracked
  assert.equal(shouldSkipTracking({ storage, webdriver: false, search: '' }), false);

  // Automated browser (webdriver): skipped without mutating storage
  assert.equal(shouldSkipTracking({ storage, webdriver: true, search: '' }), true);
  assert.equal(storage.getItem(NO_TRACK_KEY), null);

  // Visiting with ?qa=1 persists ps_no_track=1 and skips tracking
  assert.equal(shouldSkipTracking({ storage, webdriver: false, search: '?qa=1' }), true);
  assert.equal(storage.getItem(NO_TRACK_KEY), '1');

  // Subsequent normal pageview on same browser stays skipped
  assert.equal(shouldSkipTracking({ storage, webdriver: false, search: '' }), true);

  // Visiting with ?qa=0 clears ps_no_track and re-enables tracking for human browser
  assert.equal(shouldSkipTracking({ storage, webdriver: false, search: '?qa=0' }), false);
  assert.equal(storage.getItem(NO_TRACK_KEY), null);

  // Even with ?qa=0, webdriver remains skipped
  assert.equal(shouldSkipTracking({ storage, webdriver: true, search: '?qa=0' }), true);

  // Storage throwing (e.g. private mode) still respects ?qa=1 and webdriver
  const brokenStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(shouldSkipTracking({ storage: brokenStorage, webdriver: false, search: '?qa=1' }), true);
  assert.equal(shouldSkipTracking({ storage: brokenStorage, webdriver: true, search: '' }), true);
  assert.equal(shouldSkipTracking({ storage: brokenStorage, webdriver: false, search: '' }), false);
});

test('trackHit aborts before sendBeacon/fetch when ps_no_track=1 or navigator.webdriver is true', () => {
  const prevStorage = globalThis.localStorage;
  const prevNavigator = globalThis.navigator;
  const prevFetch = globalThis.fetch;
  const prevLocation = globalThis.location;

  const beaconCalls = [];
  const fetchCalls = [];
  const storage = createMemoryStorage();

  try {
    Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
    Object.defineProperty(globalThis, 'location', { value: { search: '', hostname: 'prettyscreens.com' }, configurable: true });
    Object.defineProperty(globalThis, 'fetch', {
      value: async (...args) => {
        fetchCalls.push(args);
        return new Response(null, { status: 204 });
      },
      configurable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        webdriver: true,
        sendBeacon: (...args) => {
          beaconCalls.push(args);
          return true;
        },
      },
      configurable: true,
    });

    // webdriver=true -> blocked
    trackHit('quiet-lake-4k', 'download', '3840x2160');
    assert.equal(beaconCalls.length, 0);
    assert.equal(fetchCalls.length, 0);

    // ps_no_track=1 with webdriver=false -> blocked
    storage.setItem(NO_TRACK_KEY, '1');
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        webdriver: false,
        sendBeacon: (...args) => {
          beaconCalls.push(args);
          return true;
        },
      },
      configurable: true,
    });
    trackHit('quiet-lake-4k', 'save');
    assert.equal(beaconCalls.length, 0);
    assert.equal(fetchCalls.length, 0);

    // Even a human browsing a branch preview must not send production events.
    storage.removeItem(NO_TRACK_KEY);
    globalThis.location.hostname = 'wip-sync.example.workers.dev';
    trackHit('quiet-lake-4k', 'save');
    assert.equal(beaconCalls.length, 0);
    assert.equal(fetchCalls.length, 0);

    globalThis.location.hostname = 'prettyscreens.com';
    trackHit('quiet-lake-4k', 'save');
    assert.equal(beaconCalls.length, 1);
    assert.equal(beaconCalls[0][0], '/api/hit');
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else Object.defineProperty(globalThis, 'localStorage', { value: prevStorage, configurable: true });
    if (prevNavigator === undefined) delete globalThis.navigator;
    else Object.defineProperty(globalThis, 'navigator', { value: prevNavigator, configurable: true });
    if (prevFetch === undefined) delete globalThis.fetch;
    else Object.defineProperty(globalThis, 'fetch', { value: prevFetch, configurable: true });
    if (prevLocation === undefined) delete globalThis.location;
    else Object.defineProperty(globalThis, 'location', { value: prevLocation, configurable: true });
  }
});
