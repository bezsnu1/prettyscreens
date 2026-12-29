import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

/** Runs sw.js with a small in-memory Cache API and returns a way to send it requests. */
function boot(fetchImpl, cachesOverride = {}) {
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
      addAll: async () => {},
    };
  };
  vm.runInNewContext(source, {
    self: {
      location: { origin: 'https://prettyscreens.com' },
      addEventListener: (n, fn) => (handlers[n] = fn),
      skipWaiting: async () => {},
      clients: { claim: async () => {} },
    },
    caches: { open, keys: async () => [...stores.keys()], match: async () => undefined, delete: async (n) => stores.delete(n), ...cachesOverride },
    fetch: fetchImpl, URL, Response, Promise, Set, setTimeout,
  });
  const send = async (url, mode = 'no-cors') => {
    let response;
    const waits = [];
    handlers.fetch({
      request: { url, method: 'GET', mode },
      respondWith: (p) => (response = p),
      waitUntil: (p) => waits.push(p),
    });
    const res = await response;
    await Promise.all(waits);
    return res;
  };
  const install = async () => {
    const waits = [];
    handlers.install({ waitUntil: (p) => waits.push(p) });
    await Promise.all(waits);
  };
  return { send, install, stores };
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
    if (String(u).includes('/discover/')) return new Response('err', { status: 500 });
    return new Response('ok');
  });
  await install();
  const shellStore = [...stores.entries()].find(([k]) => k.startsWith('ps-shell-'))?.[1];
  assert.ok(n >= 8 && shellStore && shellStore.size >= 7, 'install should cache surviving shell assets');
});
