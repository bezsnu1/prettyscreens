import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

/** Runs sw.js with a small in-memory Cache API and returns a way to send it requests. */
function boot(fetchImpl) {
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
      addAll: async () => {},
    };
  };
  vm.runInNewContext(source, {
    self: { location: { origin: 'https://prettyscreens.com' }, addEventListener: (n, fn) => (handlers[n] = fn) },
    caches: { open, keys: async () => [...stores.keys()], match: async () => undefined, delete: async (n) => stores.delete(n) },
    fetch: fetchImpl, URL, Response, Promise, Set, setTimeout,
  });
  const send = async (url) => {
    let response;
    const waits = [];
    handlers.fetch({
      request: { url, method: 'GET', mode: 'no-cors' },
      respondWith: (p) => (response = p),
      waitUntil: (p) => waits.push(p),
    });
    const res = await response;
    await Promise.all(waits);
    return res;
  };
  return { send, stores };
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
