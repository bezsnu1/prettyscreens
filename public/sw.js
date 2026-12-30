const SHELL_CACHE = 'ps-shell-v13';
const GALLERY_PAGES = {};
const SEARCH_INDEX = '';
const INDEX_PAGES = new Set(['/search/', '/saved/']);
const DOC_PREFIX_BYTES = 256;
const ASSET_CACHE = 'ps-assets-v1';
const IMG_CACHE = 'ps-img-v1';
const IMG_ORIGIN = 'https://img.prettyscreens.com';
const MAX_IMG_ENTRIES = 60;
const MAX_ASSET_ENTRIES = 120;
const MAX_SHELL_ENTRIES = 40;
const NAV_TIMEOUT_MS = 2500;
const TRACKING_PARAMS = new Set(['fbclid', 'gclid', 'msclkid', 'mc_cid', 'mc_eid', 'ref']);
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

function normalizeNavKey(url) {
  const clean = new URL(url.href);
  let changed = false;
  for (const key of [...clean.searchParams.keys()]) {
    const low = key.toLowerCase();
    if (low.startsWith('utm_') || TRACKING_PARAMS.has(low)) {
      clean.searchParams.delete(key);
      changed = true;
    }
  }
  return changed ? clean.href : url.href;
}

async function trimCache(cacheName, maxEntries, preservePaths = null) {
  const cache = await caches.open(cacheName);
  let keys = await cache.keys();
  if (preservePaths) {
    // The precached shell (home, offline page, …) is the oldest part of its cache and must not be trimmed away.
    keys = keys.filter((k) => !preservePaths.includes(new URL(k.url).pathname));
  }
  if (keys.length > maxEntries) {
    await Promise.all(keys.slice(0, keys.length - maxEntries).map((k) => cache.delete(k)));
  }
}

// Opening or reading a cache can fail (site data cleared while a page loads, full disk, strict private mode).
// That must never break the request itself: without a cache the answer comes from the network.
async function readCache(cacheName, request) {
  try {
    const cache = await caches.open(cacheName);
    return { cache, cached: await cache.match(request) };
  } catch {
    return { cache: null, cached: undefined };
  }
}

// A fresh HTTP response (including a navigation preload) can still carry an old
// gallery revision or search-index URL. Inspect only the opening bytes of the clone.
async function currentDocument(request, response, pathname) {
  const galleryVersion = GALLERY_PAGES[pathname];
  const galleryMarker = galleryVersion ? 'data-gallery-rev="' + galleryVersion + '"' : '';
  const indexMarker = SEARCH_INDEX ? 'data-search-index="' + SEARCH_INDEX + '"' : '';
  const requireIndex = Boolean(indexMarker) && INDEX_PAGES.has(pathname);
  if ((!galleryMarker && !indexMarker) || !response.ok || response.redirected || !response.body) {
    return { response, fresh: true };
  }
  try {
    const reader = response.clone().body.getReader();
    const decoder = new TextDecoder();
    let prefix = '';
    let readBytes = 0;
    const hasRequired = () =>
      (!galleryMarker || prefix.includes(galleryMarker)) &&
      (!indexMarker || prefix.includes(indexMarker));
    try {
      while (readBytes < DOC_PREFIX_BYTES && !hasRequired()) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value || !value.byteLength) continue;
        const slice = value.subarray(0, DOC_PREFIX_BYTES - readBytes);
        readBytes += slice.byteLength;
        prefix += decoder.decode(slice, { stream: true });
      }
      prefix += decoder.decode();
    } finally {
      reader.cancel().catch(() => {});
    }
    const staleGallery = Boolean(galleryMarker) && !prefix.includes(galleryMarker);
    const staleIndex =
      Boolean(indexMarker) &&
      !prefix.includes(indexMarker) &&
      (requireIndex || prefix.includes('data-search-index="'));
    if (staleGallery || staleIndex) {
      const fresh = await fetch(request, { cache: 'no-cache' });
      if (fresh.ok) return { response: fresh, fresh: true };
      return { response, fresh: false };
    }
  } catch {
    // When offline, keep the complete original document with its own mask or index URL.
    return { response, fresh: false };
  }
  return { response, fresh: true };
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          SHELL_ASSETS.map(async (url) => {
            // A new shell must not inherit still-fresh HTTP copies of last build's HTML.
            const request = new Request(new URL(url, self.location.origin), { cache: 'reload' });
            try {
              await cache.add(request);
            } catch {
              // Preserve the offline fallback if just this download failed during an upgrade.
              if (url === '/offline/') {
                const previous = await caches.match(request);
                if (previous) await cache.put(request, previous);
              }
            }
          }),
        ),
      )
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  const obsoleteShell = (key) => key.startsWith('ps-shell-') && key !== SHELL_CACHE;
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) => Promise.all(keys.filter(obsoleteShell).map((k) => caches.delete(k)))),
      self.registration?.navigationPreload?.enable?.().catch(() => {}),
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
      readCache(ASSET_CACHE, request).then(async ({ cache, cached }) => {
        if (hasVersion && cached) return cached;
        let res;
        try {
          res = await fetch(request);
        } catch {
          return cached || new Response('[]', { status: 503, headers: { 'Content-Type': 'application/json' } });
        }
        if (cache && res.ok) {
          const copy = res.clone();
          try {
            const keys = await cache.keys();
            await Promise.all(
              keys
                .filter((k) => {
                  const ku = new URL(k.url);
                  return ku.pathname === '/search-index.json' && ku.href !== url.href;
                })
                .map((k) => cache.delete(k)),
            );
            await cache.put(request, copy);
            await trimCache(ASSET_CACHE, MAX_ASSET_ENTRIES);
          } catch {
            // Not stored this time; the fresh answer is still good.
          }
        }
        return res;
      }),
    );
    return;
  }

  // Wallpaper thumbnails & previews: cache-first with LRU cap (60 files)
  if (url.pathname.startsWith('/wallpapers/') && (url.pathname.endsWith('.webp') || url.pathname.endsWith('.avif'))) {
    let cacheWrite = Promise.resolve();
    const responsePromise = readCache(IMG_CACHE, request).then(async ({ cache, cached }) => {
      if (cached) return cached;
      // <img> asks without CORS, which would give an unreadable response that must not be cached.
      const res = await fetch(url.href, { mode: 'cors', credentials: 'omit' }).catch(() => fetch(request));
      if (cache && res.ok) {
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

  // Immutable hashed assets: cache-first in dedicated ASSET_CACHE with 120-entry cap
  if (url.pathname.startsWith('/_astro/')) {
    let cacheWrite = Promise.resolve();
    const responsePromise = readCache(ASSET_CACHE, request).then(async ({ cache, cached }) => {
      if (cached) return cached;
      const res = await fetch(request);
      if (cache && res.ok) {
        const copy = res.clone();
        cacheWrite = cache.put(request, copy).then(() => trimCache(ASSET_CACHE, MAX_ASSET_ENTRIES));
      }
      return res;
    });
    event.respondWith(responsePromise);
    event.waitUntil(responsePromise.then(() => cacheWrite).catch(() => {}));
    return;
  }

  // HTML navigations: network-first (using navigationPreload when available) with 2.5s timeout fallback.
  // Bypass SHELL_CACHE entirely for ?qa=1 / ?qa=0 verification URLs; strip tracking params from cache keys.
  if (request.mode === 'navigate') {
    if (url.searchParams.has('qa')) {
      event.respondWith(
        fetch(request)
          .then((res) => currentDocument(request, res, url.pathname).then((checked) => checked.response))
          .catch(async () => {
            const offline = await caches.match('/offline/').catch(() => undefined);
            return offline || new Response('Offline', { status: 503 });
          }),
      );
      return;
    }
    const cacheKey = normalizeNavKey(url);
    let cacheWrite = Promise.resolve();
    const shellPromise = readCache(SHELL_CACHE, cacheKey);
    const netPromise = Promise.resolve(event.preloadResponse)
      .catch(() => undefined)
      .then((preloaded) => preloaded || fetch(request))
      .then((res) => currentDocument(request, res, url.pathname))
      .then(({ response: res, fresh }) => {
        if (res.ok && fresh) {
          const copy = res.clone();
          cacheWrite = shellPromise.then(async ({ cache }) => {
            if (!cache) return;
            await cache.put(cacheKey, copy);
            await trimCache(SHELL_CACHE, MAX_SHELL_ENTRIES, SHELL_ASSETS);
          });
        }
        return { res, fresh };
      });
    event.waitUntil(netPromise.then(() => cacheWrite).catch(() => {}));
    event.respondWith(
      (async () => {
        const { cached } = await shellPromise;
        if (cached) {
          const timeoutPromise = new Promise((resolve) =>
            setTimeout(() => resolve({ res: cached, fresh: true }), NAV_TIMEOUT_MS),
          );
          try {
            const { res, fresh } = await Promise.race([netPromise, timeoutPromise]);
            return fresh ? res : cached;
          } catch {
            return cached;
          }
        }
        try {
          return (await netPromise).res;
        } catch {
          const offline = await caches.match('/offline/').catch(() => undefined);
          return offline || new Response('Offline', { status: 503 });
        }
      })(),
    );
  }
});
