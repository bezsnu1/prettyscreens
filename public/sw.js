const SHELL_CACHE = 'ps-shell-v12';
const ASSET_CACHE = 'ps-assets-v1';
const IMG_CACHE = 'ps-img-v1';
const IMG_ORIGIN = 'https://img.prettyscreens.com';
const MAX_IMG_ENTRIES = 60;
const MAX_SHELL_ENTRIES = 40;
const NAV_TIMEOUT_MS = 2500;
const SHELL_ASSETS = [
  '/',
  '/offline/',
  '/discover/',
  '/create/',
  '/saved/',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icon-192.png',
];

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  // The precached shell (home, offline page, …) is the oldest part of its cache and must not be trimmed away.
  const keys = (await cache.keys()).filter((k) => !SHELL_ASSETS.includes(new URL(k.url).pathname));
  if (keys.length > maxEntries) {
    await Promise.all(keys.slice(0, keys.length - maxEntries).map((k) => cache.delete(k)));
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, ASSET_CACHE, IMG_CACHE]);
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)))),
      self.registration.navigationPreload?.enable?.().catch(() => {}),
    ]).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin && url.origin !== IMG_ORIGIN) return;

  // Versioned /search-index.json?v=<hash>: immutable per hash, serve cache-first without redundant background fetch on hit.
  if (url.pathname === '/search-index.json') {
    const hasVersion = url.searchParams.has('v');
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        if (hasVersion) {
          const cached = await cache.match(request);
          if (cached) return cached;
        }
        try {
          const res = await fetch(request);
          if (res.ok) {
            const keys = await cache.keys();
            await Promise.all(
              keys
                .filter((k) => {
                  const ku = new URL(k.url);
                  return ku.pathname === '/search-index.json' && ku.href !== url.href;
                })
                .map((k) => cache.delete(k)),
            );
            await cache.put(request, res.clone());
          }
          return res;
        } catch {
          const fallback = await cache.match(request);
          return fallback || new Response('[]', { status: 503, headers: { 'Content-Type': 'application/json' } });
        }
      }),
    );
    return;
  }

  // Wallpaper thumbnails & previews: cache-first with LRU cap (60 files)
  if (url.pathname.startsWith('/wallpapers/') && (url.pathname.endsWith('.webp') || url.pathname.endsWith('.avif'))) {
    let cacheWrite = Promise.resolve();
    const responsePromise = caches.open(IMG_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      // <img> asks without CORS, which would give an unreadable response that must not be cached.
      const res = await fetch(url.href, { mode: 'cors', credentials: 'omit' }).catch(() => fetch(request));
      if (res.ok) {
        cacheWrite = cache.put(request, res.clone()).then(() => trimCache(IMG_CACHE, MAX_IMG_ENTRIES));
      }
      return res;
    });
    event.respondWith(responsePromise);
    event.waitUntil(responsePromise.then(() => cacheWrite).catch(() => {}));
    return;
  }

  // Anything else on the image host (full-size downloads) goes straight to the network.
  if (url.origin !== self.location.origin) return;

  // Immutable hashed assets: cache-first in dedicated ASSET_CACHE (never trimmed by HTML navigation LRU)
  if (url.pathname.startsWith('/_astro/')) {
    let cacheWrite = Promise.resolve();
    const responsePromise = caches.open(ASSET_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const res = await fetch(request);
      if (res.ok) {
        const copy = res.clone();
        cacheWrite = cache.put(request, copy);
      }
      return res;
    });
    event.respondWith(responsePromise);
    event.waitUntil(responsePromise.then(() => cacheWrite).catch(() => {}));
    return;
  }

  // HTML navigations: network-first (using navigationPreload when available) with 2.5s timeout fallback
  if (request.mode === 'navigate') {
    let cacheWrite = Promise.resolve();
    const cachePromise = caches.open(SHELL_CACHE);
    const netPromise = Promise.resolve(event.preloadResponse)
      .catch(() => undefined)
      .then((preloaded) => preloaded || fetch(request))
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          cacheWrite = cachePromise
            .then((cache) => cache.put(request, copy))
            .then(() => trimCache(SHELL_CACHE, MAX_SHELL_ENTRIES));
        }
        return res;
      });
    event.waitUntil(netPromise.then(() => cacheWrite).catch(() => {}));
    event.respondWith(
      (async () => {
        const cache = await cachePromise;
        const cached = await cache.match(request);
        if (cached) {
          const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve(cached), NAV_TIMEOUT_MS));
          try {
            return await Promise.race([netPromise, timeoutPromise]);
          } catch {
            return cached;
          }
        }
        try {
          return await netPromise;
        } catch {
          return (await caches.match('/offline/')) || new Response('Offline', { status: 503 });
        }
      })(),
    );
  }
});
