import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

/** Runs sw.js with a small in-memory Cache API and returns a way to send it requests. */
function boot(fetchImpl, cachesOverride = {}, script = source) {
  const stores = new Map();
  const handlers = {};
  const keyOf = (r) => (typeof r === 'string' ? r : r.url);
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return {
      match: async (r) => m.get(keyOf(r))?.clone(),
      put: async (r, res) => void m.set(keyOf(r), res),
      keys: async () => [...m.keys()].map((url) => ({ url })),
      delete: async (r) => m.delete(keyOf(r)),
      add: async (u) => {
        const res = await fetchImpl(u);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        m.set(keyOf(u), res);
      },
    };
  };
  vm.runInNewContext(script, {
    self: {
      location: { origin: 'https://prettyscreens.com' },
      addEventListener: (n, fn) => (handlers[n] = fn),
      skipWaiting: async () => {},
      clients: { claim: async () => {} },
    },
    caches: {
      open, keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n),
      match: async (req) => {
        const url = new URL(keyOf(req), 'https://prettyscreens.com').href;
        for (const store of stores.values()) if (store.has(url)) return store.get(url).clone();
      },
      ...cachesOverride,
    },
    fetch: fetchImpl, URL, Request, Response, TextDecoder, Promise, Set, setTimeout,
  });
  const send = async (url, mode = 'no-cors', preloadResponse = undefined) => {
    let response;
    const waits = [];
    handlers.fetch({
      preloadResponse,
      request: { url, method: 'GET', mode },
      respondWith: (p) => (response = p),
      waitUntil: (p) => waits.push(p),
    });
    const res = await response;
    await Promise.all(waits);
    return res;
  };
  const lifecycle = async (type) => {
    const waits = [];
    handlers[type]({ waitUntil: (p) => waits.push(p) });
    await Promise.all(waits);
  };
  return { send, install: () => lifecycle('install'), activate: () => lifecycle('activate'), stores };
}

test('wallpaper previews from the image host are fetched readable, once, then served from cache', async () => {
  const calls = [];
  const { send } = boot(async (input, init) => {
    calls.push([input, init?.mode]);
    return new Response('img');
  });
  const url = 'https://img.prettyscreens.com/wallpapers/a/a-640.avif';
  assert.equal(await (await send(url)).text(), 'img');
  assert.equal(await (await send(url)).text(), 'img');
  assert.deepEqual(calls, [[url, 'cors']]);
});

test('image cache stays capped at 60 files', async () => {
  const { send, stores } = boot(async () => new Response('img'));
  for (let i = 0; i < 65; i++) await send(`https://img.prettyscreens.com/wallpapers/a/${i}.webp`);
  assert.equal(stores.get('ps-img-v1').size, 60);
});

test('full-size downloads and other hosts are left to the browser', async () => {
  const { send } = boot(async () => assert.fail('must not fetch'));
  assert.equal(await send('https://img.prettyscreens.com/wallpapers/a/a-3840x2160.jpg'), undefined);
  assert.equal(await send('https://static.cloudflareinsights.com/wallpapers/x.webp'), undefined);
});

const broken = async () => {
  throw new Error('storage is gone');
};
const urls = [
  ['https://img.prettyscreens.com/wallpapers/a/thumb.avif'],
  ['https://prettyscreens.com/_astro/app.js'],
  ['https://prettyscreens.com/search-index.json?v=1'],
  ['https://prettyscreens.com/devices/', 'navigate'],
];

test('a cache that cannot be opened never breaks pictures, scripts, search or pages', async () => {
  const { send } = boot(async () => new Response('from network'), { open: broken, match: broken });
  for (const [url, mode] of urls) assert.equal(await (await send(url, mode)).text(), 'from network', url);
});

test('a cache that opens but cannot be read or written never breaks a request', async () => {
  const open = async () => ({ match: broken, put: broken, keys: broken, delete: broken });
  const { send } = boot(async () => new Response('from network'), { open, match: broken });
  for (const [url, mode] of urls) assert.equal(await (await send(url, mode)).text(), 'from network', url);
});

test('offline page visits without a cache get a plain 503 instead of an error', async () => {
  const { send } = boot(broken, { open: broken, match: broken });
  assert.equal((await send('https://prettyscreens.com/devices/', 'navigate')).status, 503);
});

test('asset cache stays capped at 120 files', async () => {
  const { send, stores } = boot(async () => new Response('asset'));
  for (let i = 0; i < 130; i++) await send(`https://prettyscreens.com/_astro/chunk-${i}.js`);
  assert.equal(stores.get('ps-assets-v1').size, 120);
});

test('navigation cache skips ?qa=1 URLs and strips utm/fbclid tracking params from cache keys', async () => {
  const { send, stores } = boot(async () => new Response('<html>ok</html>'));
  await send('https://prettyscreens.com/4k/?qa=1', 'navigate');
  const shellStore = [...stores.entries()].find(([k]) => k.startsWith('ps-shell-'))?.[1];
  assert.equal(shellStore ? shellStore.size : 0, 0, '?qa=1 must bypass SHELL_CACHE');

  await send('https://prettyscreens.com/4k/?utm_source=pinterest&fbclid=abc123', 'navigate');
  const shellAfter = [...stores.entries()].find(([k]) => k.startsWith('ps-shell-'))?.[1];
  assert.ok(shellAfter && shellAfter.has('https://prettyscreens.com/4k/'), 'tracking params must be stripped from nav cache key');
  assert.equal(shellAfter.size, 1);
});

test('install tolerates an individual precache failure via Promise.allSettled', async () => {
  let n = 0;
  const { install, stores } = boot(async (u) => {
    n++;
    if (u.url.includes('/discover/')) return new Response('err', { status: 500 });
    return new Response('ok');
  });
  await install();
  const shellStore = [...stores.entries()].find(([k]) => k.startsWith('ps-shell-'))?.[1];
  assert.ok(n >= 8 && shellStore && shellStore.size === n - 1, 'install should cache surviving shell assets');
  assert.ok(!shellStore.has('https://prettyscreens.com/discover/'));
});

test('a new shell gets fresh HTML even when the previous HTTP response is still fresh', async () => {
  const { install, stores } = boot(async (req) => new Response(req.cache === 'reload' ? 'current' : 'old'));
  await install();
  const shell = [...stores.values()][0];
  for (const path of ['/', '/offline/', '/discover/', '/create/', '/saved/']) {
    assert.equal(await shell.get('https://prettyscreens.com' + path)?.text(), 'current', path);
  }
});

test('an upgrade preserves the offline fallback on refresh failure and leaves unrelated caches intact', async () => {
  const { install, activate, stores, send } = boot(async (req) => {
    if (req.url.endsWith('/offline/') || req.mode === 'navigate') throw new Error('unreachable');
    return new Response('current');
  });
  const offline = 'https://prettyscreens.com/offline/';
  stores.set('ps-shell-old', new Map([[offline, new Response('fallback')]]));
  stores.set('unrelated', new Map());
  await install();
  await activate();
  assert.ok(!stores.has('ps-shell-old'));
  assert.ok(stores.has('unrelated'));
  const res = await send('https://prettyscreens.com/phone/?qa=1', 'navigate');
  assert.equal(await res.text(), 'fallback');
});

test('only stale gallery documents are revalidated, including navigation preload and QA', async () => {
  const script = fs.readFileSync(new URL('../dist/sw.js', import.meta.url), 'utf8');
  const current = fs.readFileSync(new URL('../dist/phone/index.html', import.meta.url), 'utf8');
  const old = '<html lang="en">old mask</html>';
  const phone = 'https://prettyscreens.com/phone/';
  const calls = [];
  let offline = false;
  const { send, stores } = boot(async (req, init) => {
    calls.push([req.url, init?.cache]);
    if (init?.cache !== 'no-cache') return new Response(old);
    if (offline) throw new Error('offline');
    return new Response(current);
  }, {}, script);
  const visit = (url, html) => send(url, 'navigate', Promise.resolve(new Response(html)));
  assert.equal(await (await visit(phone, old)).text(), current);
  assert.equal(await (await visit(phone, current)).text(), current);
  assert.equal(await (await visit('https://prettyscreens.com/about/', old)).text(), old);
  assert.deepEqual(calls, [[phone, 'no-cache']]);
  assert.equal(await (await send(phone + '?qa=1', 'navigate')).text(), current);
  assert.equal(calls.length, 3);
  assert.equal(calls[2][1], 'no-cache');
  assert.ok(![...stores.values()].some(store => store.has(phone + '?qa=1')));
  offline = true;
  // Fresh entry already stored in SHELL_CACHE is preferred over an unverified stale preload while offline.
  assert.equal(await (await visit(phone, old)).text(), current);
  assert.equal(await (await visit('https://prettyscreens.com/desktop/', old)).text(), old);
});

test('stale Search, Saved and indexed documents with query params revalidate once across preload, QA, encodings and offline', async () => {
  const script = fs.readFileSync(new URL('../dist/sw.js', import.meta.url), 'utf8');
  const currentSearch = fs.readFileSync(new URL('../dist/search/index.html', import.meta.url), 'utf8');
  const currentSaved = fs.readFileSync(new URL('../dist/saved/index.html', import.meta.url), 'utf8');
  const currentPhone = fs.readFileSync(new URL('../dist/phone/index.html', import.meta.url), 'utf8');
  const currentIndex = currentSearch.match(/data-search-index="([^"]+)"/)?.[1];
  assert.ok(currentIndex, 'dist/search/index.html must carry data-search-index');
  const staleIndex = '/search-index.json?v=78f7c5d2d3';
  assert.notEqual(staleIndex, currentIndex);

  const staleSearch = currentSearch.replaceAll(currentIndex, staleIndex);
  const bareStaleSearch = '<html lang="en">old search</html>';
  const staleSaved = currentSaved.replaceAll(currentIndex, staleIndex);
  const stalePhoneOldIndex = currentPhone.replace(/ data-gallery-rev="[0-9a-f]{16}"/, '').replaceAll(currentIndex, staleIndex);
  const stalePhoneSameIndex = currentPhone.replace(/ data-gallery-rev="[0-9a-f]{16}"/, '');

  const chunkedResponse = (html, step) => {
    const bytes = new TextEncoder().encode(html);
    let pos = 0;
    const stream = new ReadableStream({
      pull(controller) {
        if (pos >= bytes.length) {
          controller.close();
          return;
        }
        controller.enqueue(bytes.subarray(pos, pos + step));
        pos += step;
      },
    });
    return new Response(stream, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  };

  const searchPct = 'https://prettyscreens.com/search/?q=magenta%20feather';
  const searchPlus = 'https://prettyscreens.com/search/?q=magenta+feather';
  const searchQaPct = 'https://prettyscreens.com/search/?qa=1&q=magenta%20feather';
  const searchQaPlus = 'https://prettyscreens.com/search/?qa=1&q=magenta+feather';
  const savedQa = 'https://prettyscreens.com/saved/?qa=1';
  const savedUrl = 'https://prettyscreens.com/saved/';
  const phoneQa = 'https://prettyscreens.com/phone/?qa=1';
  const wallpaperUrl = 'https://prettyscreens.com/wallpaper/dolomites-alpine-spire-twilight-mist-4k/';

  const currentFor = (url) => {
    const p = new URL(url).pathname;
    if (p === '/search/') return currentSearch;
    if (p === '/saved/') return currentSaved;
    if (p === '/phone/') return currentPhone;
    return `<!DOCTYPE html><html lang="en" data-search-index="${currentIndex}">current ${p}</html>`;
  };
  const staleFor = (url) => {
    const p = new URL(url).pathname;
    if (p === '/search/') return staleSearch;
    if (p === '/saved/') return staleSaved;
    if (p === '/phone/') return stalePhoneOldIndex;
    return `<!DOCTYPE html><html lang="en" data-search-index="${staleIndex}">stale ${p}</html>`;
  };

  const calls = [];
  let qaFresh = false;
  let revalMode = 'ok'; // 'ok' | 'offline' | '503'
  const { send, stores } = boot(async (req, init) => {
    calls.push([req.url, init?.cache]);
    if (init?.cache === 'no-cache') {
      if (revalMode === 'offline') throw new Error('offline');
      if (revalMode === '503') return new Response('unavailable', { status: 503 });
      return new Response(currentFor(req.url));
    }
    return new Response(qaFresh ? currentFor(req.url) : staleFor(req.url));
  }, {}, script);

  const preloadVisit = (url, res) => send(url, 'navigate', Promise.resolve(res));

  // 1. Stale Search with %20 and + encodings via navigationPreload (including chunked stream & missing attr)
  assert.equal(await (await preloadVisit(searchPct, chunkedResponse(staleSearch, 7))).text(), currentSearch);
  assert.equal(await (await preloadVisit(searchPlus, chunkedResponse(bareStaleSearch, 17))).text(), currentSearch);
  assert.deepEqual(calls, [
    [searchPct, 'no-cache'],
    [searchPlus, 'no-cache'],
  ]);

  // 2. Current Search with unchanged index (%20 and +) must trigger 0 extra fetches
  assert.equal(await (await preloadVisit(searchPct, chunkedResponse(currentSearch, 7))).text(), currentSearch);
  assert.equal(await (await preloadVisit(searchPlus, chunkedResponse(currentSearch, 1))).text(), currentSearch);
  assert.equal(calls.length, 2, 'current Search document must not revalidate');

  // 3. B -> C with unchanged index: Phone still revalidates on gallery rev mismatch, Search & Saved do not
  assert.equal(await (await preloadVisit('https://prettyscreens.com/phone/', chunkedResponse(stalePhoneSameIndex, 13))).text(), currentPhone);
  assert.equal(await (await preloadVisit(savedUrl, chunkedResponse(currentSaved, 11))).text(), currentSaved);
  assert.deepEqual(calls.slice(2), [['https://prettyscreens.com/phone/', 'no-cache']]);

  // 4. QA mode: stale Search (%20 and +), Saved and Phone all converge to the exact same currentIndex without caching ?qa=1
  calls.length = 0;
  qaFresh = false;
  for (const url of [searchQaPct, searchQaPlus, savedQa, phoneQa]) {
    const body = await (await send(url, 'navigate')).text();
    assert.ok(body.includes('data-search-index="' + currentIndex + '"'), url);
    if (url.includes('/search/')) assert.ok(body.includes('data-index-url="' + currentIndex + '"'), url);
  }
  assert.deepEqual(calls, [
    [searchQaPct, undefined], [searchQaPct, 'no-cache'],
    [searchQaPlus, undefined], [searchQaPlus, 'no-cache'],
    [savedQa, undefined], [savedQa, 'no-cache'],
    [phoneQa, undefined], [phoneQa, 'no-cache'],
  ]);
  for (const qaUrl of [searchQaPct, searchQaPlus, savedQa, phoneQa]) {
    assert.ok(![...stores.values()].some((store) => store.has(qaUrl)), 'QA URL must not enter cache: ' + qaUrl);
  }

  // 5. QA mode when HTTP response already carries currentIndex -> 0 no-cache revalidations
  calls.length = 0;
  qaFresh = true;
  for (const url of [searchQaPct, searchQaPlus, savedQa]) {
    const body = await (await send(url, 'navigate')).text();
    assert.ok(body.includes('data-search-index="' + currentIndex + '"'), url);
  }
  assert.deepEqual(calls, [
    [searchQaPct, undefined],
    [searchQaPlus, undefined],
    [savedQa, undefined],
  ]);

  // 6. Other indexed pages (e.g. wallpaper detail) revalidate only when carrying a stale data-search-index
  calls.length = 0;
  assert.equal(await (await preloadVisit(wallpaperUrl, new Response(staleFor(wallpaperUrl)))).text(), currentFor(wallpaperUrl));
  assert.equal(await (await preloadVisit(wallpaperUrl, new Response(currentFor(wallpaperUrl)))).text(), currentFor(wallpaperUrl));
  assert.equal(await (await preloadVisit('https://prettyscreens.com/rss.xml', new Response('<rss/>'))).text(), '<rss/>');
  assert.deepEqual(calls, [[wallpaperUrl, 'no-cache']]);

  // 7. Offline and 503 during revalidation: uncached Search keeps coherent old doc without poisoning shell;
  //    cached Saved keeps its fresh shell copy instead of reverting to stale HTTP HTML.
  const uncachedSearch = 'https://prettyscreens.com/search/?q=alpine%20mist';
  revalMode = 'offline';
  assert.equal(await (await preloadVisit(uncachedSearch, new Response(staleSearch))).text(), staleSearch);
  const shellStore = [...stores.entries()].find(([k]) => k.startsWith('ps-shell-'))?.[1];
  assert.ok(!shellStore?.has(uncachedSearch), 'stale unverified doc must not poison SHELL_CACHE');
  assert.equal(await (await preloadVisit(savedUrl, new Response(staleSaved))).text(), currentSaved);
  assert.equal(await shellStore?.get(savedUrl)?.text(), currentSaved);

  revalMode = '503';
  assert.equal(await (await preloadVisit(uncachedSearch, new Response(staleSearch))).text(), staleSearch);
  qaFresh = false;
  assert.equal(await (await send(searchQaPct, 'navigate')).text(), staleSearch);
});
