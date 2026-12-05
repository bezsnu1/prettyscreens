const SHELL_CACHE = 'wh-shell-v6';
const IMG_CACHE = 'wh-img-v1';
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
  const keys = await cache.keys();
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
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) =>
          Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== IMG_CACHE).map((k) => caches.delete(k))),
        ),
      self.registration.navigationPreload?.enable?.().catch(() => {}),
    ]).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate for /search-index.json
  if (url.pathname === '/search-index.json') {
    const netPromise = fetch(request)
      .then(async (res) => {
        if (res.ok) {
          const cache = await caches.open(SHELL_CACHE);
          await cache.put(request, res.clone());
        }
        return res;
      })
      .catch(() => undefined);
    event.waitUntil(netPromise);
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        return (await netPromise) || new Response('[]', { status: 503, headers: { 'Content-Type': 'application/json' } });
      }),
    );
    return;
  }

  // Wallpaper thumbnails & previews: cache-first with LRU cap (60 files)
  if (url.pathname.startsWith('/wallpapers/') && (url.pathname.endsWith('.webp') || url.pathname.endsWith('.avif'))) {
    event.respondWith(
      caches.open(IMG_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const res = await fetch(request);
        if (res.ok) {
          cache.put(request, res.clone()).then(() => trimCache(IMG_CACHE, MAX_IMG_ENTRIES));
        }
        return res;
      }),
    );
    return;
  }

  // Immutable hashed assets: cache-first
  if (url.pathname.startsWith('/_astro/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(SHELL_CACHE).then((c) => c.put(request, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // HTML navigations: network-first (using navigationPreload when available) with 2.5s timeout fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        const cached = await cache.match(request);
        const netPromise = Promise.resolve(event.preloadResponse)
          .catch(() => undefined)
          .then((preloaded) => preloaded || fetch(request))
          .then((res) => {
            if (res.ok) {
              cache.put(request, res.clone()).then(() => trimCache(SHELL_CACHE, MAX_SHELL_ENTRIES));
            }
            return res;
          });

        if (cached) {
          netPromise.catch(() => {});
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
