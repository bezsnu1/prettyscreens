import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGridFilterSignature,
  clearGridState,
  GRID_STATE_TTL_MS,
  gridStateKey,
  parseGridState,
  readGridState,
  shouldRestoreGridState,
  writeGridState,
} from '../src/lib/grid-state.ts';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

test('grid-state round-trips saved limit, filter signature, scrollY, and slug per pathname', () => {
  const store = memoryStorage();
  const now = 1_750_000_000_000;
  const sig = buildGridFilterSignature({
    screen: 'desktop',
    orient: 'all',
    aspect: 'all',
    tone: 'all',
    season: 'all',
    res: 'all',
    color: 'blue',
    hex: '',
    cat: 'nature',
    sort: 'featured',
  });

  writeGridState(store, '/4k/', {
    limit: 72,
    filterSig: sig,
    scrollY: 1840,
    slug: 'dolomites-alpine-spire-twilight-mist-4k',
    ts: now,
  });

  assert.equal(gridStateKey('/4k/'), gridStateKey('/4k'));
  const restored = readGridState(store, '/4k/', now + 5_000);
  assert.deepEqual(restored, {
    limit: 72,
    filterSig: sig,
    scrollY: 1840,
    slug: 'dolomites-alpine-spire-twilight-mist-4k',
    ts: now,
  });

  // Deliberate filter change clears the saved state
  clearGridState(store, '/4k/');
  assert.equal(readGridState(store, '/4k/', now + 5_000), null);
});

test('parseGridState rejects expired, malformed, or out-of-bounds payloads', () => {
  const now = 1_750_000_000_000;
  const expired = JSON.stringify({ limit: 48, filterSig: 'a|b', scrollY: 500, ts: now - GRID_STATE_TTL_MS - 1 });
  assert.equal(parseGridState(expired, now), null);
  assert.equal(parseGridState('not-json', now), null);
  assert.equal(parseGridState(JSON.stringify({ limit: 0, filterSig: 'a', scrollY: 100, ts: now }), now), null);
  assert.equal(parseGridState(JSON.stringify({ limit: 48, filterSig: 'a', scrollY: -20, ts: now }), now), null);
  // Malicious slug is dropped while keeping safe limit/scrollY
  const cleaned = parseGridState(JSON.stringify({ limit: 48, filterSig: 'a', scrollY: 200, slug: '../evil', ts: now }), now);
  assert.equal(cleaned?.slug, undefined);
  assert.equal(cleaned?.limit, 48);
});

test('shouldRestoreGridState activates on back_forward navigation or same-origin wallpaper referrer only', () => {
  assert.equal(shouldRestoreGridState({ navType: 'back_forward' }), true);
  assert.equal(
    shouldRestoreGridState({
      navType: 'navigate',
      referrer: 'https://prettyscreens.com/wallpaper/dolomites-alpine-spire-twilight-mist-4k/',
      origin: 'https://prettyscreens.com',
    }),
    true,
  );
  assert.equal(
    shouldRestoreGridState({
      navType: 'navigate',
      referrer: 'https://evil.example/wallpaper/dolomites-alpine-spire-twilight-mist-4k/',
      origin: 'https://prettyscreens.com',
    }),
    false,
  );
  assert.equal(
    shouldRestoreGridState({
      navType: 'navigate',
      referrer: 'https://prettyscreens.com/guides/',
      origin: 'https://prettyscreens.com',
    }),
    false,
  );
  assert.equal(shouldRestoreGridState({ navType: 'reload', referrer: '', origin: 'https://prettyscreens.com' }), false);
});
