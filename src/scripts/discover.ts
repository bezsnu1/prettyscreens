import { RECENT_KEY, SAVED_KEY, escHtml, readStringList, safeHex, type DiscoverFeedItem } from './shared';

const shell = document.querySelector<HTMLElement>('[data-feed-shell]');
const feed = shell?.querySelector<HTMLElement>('[data-feed]');

if (shell && feed) {
  const AD_EVERY = Number(shell.getAttribute('data-ad-every')) || 0;
  const adTpl = shell.querySelector<HTMLTemplateElement>('[data-feed-ad]');
  const BATCH = 8;
  const NEAR = 2; // load images within this many slides of the current one
  const KEEP = 6; // unload images further away than this

  const isPhone = () => window.matchMedia('(max-aspect-ratio: 1/1)').matches;

  // Best download for this screen: smallest file that still covers the screen in device pixels.
  const bestDownload = (item: DiscoverFeedItem) => {
    const need = Math.max(window.screen.width, window.screen.height) * Math.min(window.devicePixelRatio || 1, 3);
    const sorted = [...item.downloads].sort((a, b) => Math.max(a.width, a.height) - Math.max(b.width, b.height));
    return sorted.find((d) => Math.max(d.width, d.height) >= need) || sorted[sorted.length - 1];
  };

  // AVIF support (1×1 test image). Without it the feed keeps using the JPG downloads.
  let avifOk = false;
  const avifCheck = new Promise<void>((resolve) => {
    const t = new Image();
    t.onload = () => {
      avifOk = t.width > 0;
      resolve();
    };
    t.onerror = () => resolve();
    t.src =
      'data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAAB0AAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAlbWRhdBIACgc4AAaQENBpMhAZQmMEwAA0AACQQM6Xt10S';
  });

  // Display image: sharp enough for the viewport, not the full 4K file. The AVIF preview
  // (2–3× smaller than a JPG) is used whenever it covers the screen.
  const displaySrc = (item: DiscoverFeedItem) => {
    const need = Math.max(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 2);
    if (avifOk && item.previewAvif) {
      // Smaller hero-<w>.avif variants (phone wallpapers) first, when they are sharp enough.
      for (const hw of item.heroes || []) {
        if ((hw * Math.max(item.width, item.height)) / Math.min(item.width, item.height) >= need)
          return item.previewAvif.replace(/preview\.avif$/, `hero-${hw}.avif`);
      }
      if ((item.previewLong || 0) >= need) return item.previewAvif;
    }
    const sorted = [...item.downloads].sort((a, b) => Math.max(a.width, a.height) - Math.max(b.width, b.height));
    return (sorted.find((d) => Math.max(d.width, d.height) >= need) || sorted[sorted.length - 1]).file;
  };

  let items: DiscoverFeedItem[] = [];
  let order: DiscoverFeedItem[] = [];
  let rendered = 0; // number of wallpaper items rendered from `order`
  let mode = 'foryou';
  let current = 0;
  let activeCollection = '';
  const collectionTitles: Record<string, string> = (() => {
    try {
      const parsed = JSON.parse(shell.getAttribute('data-collections') || '{}');
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
    } catch {
      return {};
    }
  })();
  const colBar = shell.querySelector<HTMLElement>('[data-feed-col]');
  const colNameEl = shell.querySelector<HTMLElement>('[data-feed-col-name]');
  const colClearBtn = shell.querySelector<HTMLButtonElement>('[data-feed-col-clear]');
  const slides = () => Array.from(feed.querySelectorAll<HTMLElement>('.feed-slide'));

  const syncCollectionBar = () => {
    if (!colBar || !colNameEl) return;
    if (activeCollection) {
      colNameEl.textContent = collectionTitles[activeCollection] || activeCollection.replace(/-/g, ' ');
      colBar.hidden = false;
    } else {
      colBar.hidden = true;
    }
  };

  const clearCollection = () => {
    if (!activeCollection) return;
    activeCollection = '';
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('collection');
      history.replaceState(null, '', url);
    } catch {}
    syncCollectionBar();
    reset();
    feed.focus({ preventScroll: true });
  };
  colClearBtn?.addEventListener('click', clearCollection);

  const seededShuffle = <T,>(arr: T[], seed: number): T[] => {
    const a = [...arr];
    let s = seed >>> 0;
    for (let i = a.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const j = s % (i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const buildOrder = (startSlug?: string): DiscoverFeedItem[] => {
    const pool = activeCollection ? items.filter((w) => w.collections?.includes(activeCollection)) : items;
    let list = pool;
    if (mode === 'portrait' || mode === 'landscape') list = pool.filter((w) => w.orientation === mode);
    if (mode === 'foryou') {
      const fit = pool.filter((w) => w.orientation === (isPhone() ? 'portrait' : 'landscape'));
      const base = fit.length >= 10 ? fit : pool;
      const seeds = new Set([...readStringList(SAVED_KEY), ...readStringList(RECENT_KEY)]);
      const likedTags = new Map<string, number>();
      items
        .filter((w) => seeds.has(w.id))
        .forEach((w) => [...w.tags, w.category].forEach((t) => likedTags.set(t, (likedTags.get(t) || 0) + 1)));
      const day = Math.floor(Date.now() / 86400000);
      const month = new Date().getMonth() + 1;
      // Photos first: code renders only join once the photos have had their turn.
      const mixed = seededShuffle(base, day * 7919 + base.length);
      const shuffled = [...mixed.filter((w) => !w.code), ...mixed.filter((w) => w.code)];
      const score = (w: DiscoverFeedItem) => {
        let s = 0;
        for (const t of [...w.tags, w.category]) s += likedTags.get(t) || 0;
        if (seeds.has(w.id)) s -= 50; // don't lead with what you already saved
        const ageDays = (Date.now() - Date.parse(w.added)) / 86400000;
        if (ageDays < 7) s += 1.5;
        if (w.months?.includes(month)) s += 2;
        if (w.code) s -= 100; // after every photo
        return s;
      };
      // Interleave: ranked picks (taste, season, freshness) with random ones so the feed never gets stuck.
      // The sort is stable, so equal scores keep the daily shuffle.
      const ranked = [...shuffled].sort((a, b) => score(b) - score(a));
      const out: DiscoverFeedItem[] = [];
      const used = new Set<string>();
      let r = 0;
      let f = 0;
      while (out.length < base.length) {
        const src = out.length % 3 === 2 ? shuffled : ranked;
        const idx = src === shuffled ? f++ : r++;
        const w = src[idx % src.length];
        if (w && !used.has(w.id)) {
          used.add(w.id);
          out.push(w);
        }
        if (r + f > base.length * 3) break;
      }
      list = out;
    }
    // Flat code art waiting for retirement goes last everywhere except the chronological tab.
    if (mode !== 'latest') list = [...list.filter((w) => !w.flat), ...list.filter((w) => w.flat)];
    if (startSlug) {
      const hit = pool.find((w) => w.id === startSlug) || (!activeCollection ? items.find((w) => w.id === startSlug) : undefined);
      if (hit) list = [hit, ...list.filter((w) => w.id !== startSlug)];
    }
    return list;
  };

  const slideHtml = (w: DiscoverFeedItem) => {
    const dl = bestDownload(w);
    const orient = w.orientation;
    return `<article class="feed-slide" data-slug="${escHtml(w.id)}" aria-label="${escHtml(w.title)}" style="--c:${safeHex(w.color, '#111111')}">
      <img class="feed-bg" data-src="${escHtml(w.thumb)}" alt="" aria-hidden="true" />
      <img class="feed-img ${escHtml(orient)}" data-src="${escHtml(displaySrc(w))}" alt="${escHtml(w.title)}" width="${w.width}" height="${w.height}" decoding="async" />
      <div class="feed-meta">
        <a class="feed-title" href="${escHtml(w.url)}">${escHtml(w.title)}</a>
        <span class="feed-sub">${escHtml(w.categoryLabel)} · ${w.width}×${w.height}${w.tier ? ` · ${escHtml(w.tier)}` : ''}</span>
      </div>
      <div class="feed-rail">
        <button type="button" class="feed-act" data-quick-save="${escHtml(w.id)}" aria-pressed="false" aria-label="Save">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12a1 1 0 0 1 1 1v16l-7-4.5L5 21V5a1 1 0 0 1 1-1z"/></svg>
          <span>Save</span>
        </button>
        <a class="feed-act" href="${escHtml(dl.file)}" download data-feed-dl aria-label="Download ${escHtml(dl.label)}">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>
          <span>Download</span>
        </a>
        <button type="button" class="feed-act" data-feed-preview aria-pressed="${shell.classList.contains('is-preview')}" aria-label="Lock screen preview">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M9.5 7.5h5"/><path d="M11 18.5h2"/></svg>
          <span>Preview</span>
        </button>
        <button type="button" class="feed-act" data-feed-share aria-label="Share">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/></svg>
          <span>Share</span>
        </button>
        <a class="feed-act" href="${escHtml(w.url)}" aria-label="Details and more sizes">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>
          <span>Details</span>
        </a>
      </div>
    </article>`;
  };

  const adSlide = () => {
    if (!adTpl) return null;
    const el = document.createElement('article');
    el.className = 'feed-slide feed-ad';
    el.setAttribute('aria-label', 'Advertisement');
    el.appendChild(adTpl.content.cloneNode(true));
    return el;
  };

  const setImages = () => {
    const list = slides();
    list.forEach((s, i) => {
      const near = Math.abs(i - current) <= NEAR;
      const far = Math.abs(i - current) > KEEP;
      s.querySelectorAll<HTMLImageElement>('img[data-src], img[data-loaded]').forEach((im) => {
        if (near && im.dataset.src && !im.getAttribute('src')) {
          im.setAttribute('src', im.dataset.src);
          im.dataset.loaded = '1';
        } else if (far && im.dataset.loaded && im.dataset.src) {
          im.removeAttribute('src');
          delete im.dataset.loaded;
        }
      });
    });
  };

  const pushRecent = (slug: string) => {
    try {
      const list = readStringList(RECENT_KEY).filter((s) => s !== slug);
      list.unshift(slug);
      localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 40)));
    } catch {}
  };

  let io: IntersectionObserver | null = null;
  const observeAll = () => {
    if (!io) {
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            if (!e.isIntersecting || e.intersectionRatio < 0.6) return;
            const target = e.target;
            if (!(target instanceof HTMLElement)) return;
            const list = slides();
            current = list.indexOf(target);
            const slug = target.getAttribute('data-slug');
            if (slug) {
              const url = new URL(window.location.href);
              url.searchParams.set('w', slug);
              history.replaceState(null, '', url);
              pushRecent(slug);
            }
            setImages();
            if (current >= list.length - 3) appendBatch();
          });
        },
        { root: feed, threshold: [0.6] },
      );
    }
    const observer = io;
    slides().forEach((s) => {
      if (!s.dataset.obs) {
        s.dataset.obs = '1';
        observer.observe(s);
      }
    });
  };

  const appendBatch = () => {
    if (rendered >= order.length) return;
    const frag = document.createDocumentFragment();
    const tmp = document.createElement('div');
    const end = Math.min(order.length, rendered + BATCH);
    const newAds: HTMLElement[] = [];
    for (let i = rendered; i < end; i++) {
      tmp.innerHTML = slideHtml(order[i]);
      if (tmp.firstElementChild) frag.appendChild(tmp.firstElementChild);
      if (AD_EVERY && (i + 1) % AD_EVERY === 0) {
        const ad = adSlide();
        if (ad) {
          frag.appendChild(ad);
          newAds.push(ad);
        }
      }
    }
    rendered = end;
    feed.appendChild(frag);
    newAds.forEach(() => {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {}
    });
    window.dispatchEvent(new Event('wh-saved-updated'));
    observeAll();
  };

  // The server-rendered first slide (already loading, often the LCP image) stays first on the
  // initial render and keeps its image, so the feed does not download a second picture.
  // The slide itself stays in place and gets the rail, so the picture never blanks or repaints.
  let ssr: { slug?: string; orient?: string; media?: Element | null; im?: HTMLImageElement | null } | null = (() => {
    const el = feed.querySelector<HTMLElement>('[data-ssr]');
    const im = el?.querySelector<HTMLImageElement>('.feed-img');
    return el ? { slug: el.dataset.slug, orient: el.dataset.orient, im, media: im?.closest('picture') || im } : null;
  })();

  const reset = (startSlug?: string) => {
    // The server renders a phone wallpaper first; on a wide screen it only loaded a tiny
    // placeholder, so a desktop wallpaper leads there instead.
    const fits = !ssr?.orient || (ssr.orient === 'portrait') === isPhone();
    const ssrInCol = !activeCollection || items.some((w) => w.id === ssr?.slug && w.collections?.includes(activeCollection));
    const keep = ssr && !startSlug && fits && ssrInCol ? ssr : null;
    ssr = null;
    order = buildOrder(startSlug || keep?.slug);
    rendered = 0;
    current = 0;
    // The kept server slide never leaves the DOM: detaching it would repaint the picture and
    // push the page's LCP to the moment the feed data arrives.
    const ssrEl = keep ? feed.querySelector<HTMLElement>('[data-ssr]') : null;
    Array.from(feed.children).forEach((c) => c !== ssrEl && c.remove());
    feed.scrollTop = 0;
    if (!order.length) {
      ssrEl?.remove();
      const empty = document.createElement('div');
      empty.className = 'feed-empty';
      const label = mode === 'portrait' ? 'phone' : mode === 'landscape' ? 'desktop' : 'matching';
      empty.innerHTML = `<p>No ${escHtml(label)} wallpapers in this collection.</p><div class="feed-empty-actions"><button type="button" class="feed-empty-btn" data-empty-all-in-col>Show all in collection</button><button type="button" class="feed-empty-btn" data-empty-clear-col>Show all wallpapers</button></div>`;
      empty.querySelector('[data-empty-all-in-col]')?.addEventListener('click', () => {
        mode = 'foryou';
        shell.querySelectorAll<HTMLElement>('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x.getAttribute('data-mode') === 'foryou')));
        reset();
      });
      empty.querySelector('[data-empty-clear-col]')?.addEventListener('click', clearCollection);
      feed.appendChild(empty);
      return;
    }
    appendBatch();
    const gen = ssrEl ? feed.querySelector<HTMLElement>('.feed-slide:not([data-ssr])') : null;
    if (ssrEl && keep?.im && gen && gen.dataset.slug === keep.slug) {
      // Upgrade the server slide in place with the generated slide's meta and action rail.
      keep.im.dataset.src = keep.im.currentSrc || keep.im.getAttribute('src') || '';
      keep.im.dataset.loaded = '1';
      const bg = ssrEl.querySelector<HTMLImageElement>('.feed-bg');
      if (bg) {
        bg.dataset.src = bg.currentSrc || bg.getAttribute('src') || '';
        bg.dataset.loaded = '1';
      }
      ssrEl.querySelector('.feed-meta')?.remove();
      gen.querySelectorAll('.feed-meta, .feed-rail').forEach((n) => ssrEl.appendChild(n));
      ssrEl.removeAttribute('data-ssr');
      io?.unobserve(gen);
      gen.remove();
      window.dispatchEvent(new Event('wh-saved-updated'));
    } else {
      ssrEl?.remove();
    }
    setImages();
  };

  // Mode tabs
  shell.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      mode = b.getAttribute('data-mode') || 'foryou';
      shell.querySelectorAll<HTMLElement>('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      reset();
      feed.focus({ preventScroll: true });
    }),
  );

  // Lock screen preview: a clock over the picture, cropped the way a phone would, and the
  // feed chrome out of the way. It stays on while you swipe, so you can try one after another.
  const lock = shell.querySelector<HTMLElement>('[data-feed-lock]');
  let clockTimer = 0;
  const tick = () => {
    const now = new Date();
    const time = lock?.querySelector('[data-lock-time]');
    const date = lock?.querySelector('[data-lock-date]');
    if (time) time.textContent = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/[AP]M/i, '').trim();
    if (date) date.textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  };
  const setPreview = (on: boolean) => {
    shell.classList.toggle('is-preview', on);
    if (lock) lock.hidden = !on;
    feed.querySelectorAll('[data-feed-preview]').forEach((b) => b.setAttribute('aria-pressed', String(on)));
    window.clearInterval(clockTimer);
    if (on) {
      tick();
      clockTimer = window.setInterval(tick, 15000);
    }
  };
  feed.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest('[data-feed-preview]')) setPreview(!shell.classList.contains('is-preview'));
  });

  // Share
  feed.addEventListener('click', async (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const btn = target?.closest<HTMLElement>('[data-feed-share]');
    if (!btn) return;
    const slide = btn.closest('.feed-slide');
    const slug = slide?.getAttribute('data-slug');
    const title = slide?.querySelector('.feed-title')?.textContent || 'Wallpaper';
    const url = new URL(`/wallpaper/${slug}/`, window.location.origin).href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        window.whToast?.('Link copied');
      }
    } catch {}
  });

  // The feed has no room for set-up steps, so say once per visit where to find them.
  let hinted = false;
  feed.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (hinted || !target?.closest('[data-feed-dl]')) return;
    hinted = true;
    window.whToast?.('Downloading. Tap Details for set-up steps.');
  });

  // Double-tap / double-click on the image saves it.
  let lastTap = 0;
  feed.addEventListener('pointerup', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest('.feed-rail, a, button')) return;
    const now = Date.now();
    if (now - lastTap < 300) {
      const slide = target?.closest<HTMLElement>('.feed-slide');
      const save = slide?.querySelector<HTMLButtonElement>('[data-quick-save]');
      if (save && !save.classList.contains('is-saved')) save.click();
      slide?.classList.remove('pulse');
      void slide?.offsetWidth;
      slide?.classList.add('pulse');
    }
    lastTap = now;
  });

  // Keyboard
  const go = (dir: number) => {
    const list = slides();
    const next = list[Math.max(0, Math.min(list.length - 1, current + dir))];
    next?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('.shortcuts-backdrop:not([hidden]), dialog[open]')) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowdown' || k === 'j' || k === 'pagedown') {
      e.preventDefault();
      go(1);
    } else if (k === 'arrowup' || k === 'k' || k === 'pageup') {
      e.preventDefault();
      go(-1);
    } else if (k === 's') {
      slides()[current]?.querySelector<HTMLButtonElement>('[data-quick-save]')?.click();
    } else if (k === 'p') {
      setPreview(!shell.classList.contains('is-preview'));
    } else if (k === 'escape') {
      setPreview(false);
    } else if (k === 'd') {
      slides()[current]?.querySelector<HTMLAnchorElement>('[data-feed-dl]')?.click();
    }
  });

  // One-time hint
  const hint = shell.querySelector<HTMLElement>('[data-feed-hint]');
  try {
    if (hint && !localStorage.getItem('wh_feed_hint_v2')) {
      hint.hidden = false;
      setTimeout(() => {
        hint.hidden = true;
      }, 2600);
      localStorage.setItem('wh_feed_hint_v2', '1');
    }
  } catch {}

  Promise.all([fetch('/discover-feed.json').then((r) => (r.ok ? r.json() : [])), avifCheck])
    .then(([data]: [unknown, void]) => {
      items = Array.isArray(data) ? (data as DiscoverFeedItem[]) : [];
      if (!items.length) return;
      const params = new URLSearchParams(window.location.search);
      const colParam = params.get('collection') || '';
      if (colParam && items.some((w) => w.collections?.includes(colParam))) {
        activeCollection = colParam;
        syncCollectionBar();
      }
      const start = params.get('w') || undefined;
      reset(start);
      feed.setAttribute('aria-busy', 'false');
    })
    .catch((e) => {
      console.error('Feed failed to start', e);
      feed.setAttribute('aria-busy', 'false');
    });
}
