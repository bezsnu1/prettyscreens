import { RECENT_KEY, readStringList } from './shared';
import { classifyScreenProfile, type ScreenProfile } from '../lib/tools-math';
import { clearTasteProfile, hasEnoughTasteSignal, rankHomeCards, readTasteProfile, type HomeRankableCard } from '../lib/home-rank';

const DENSITY_KEY = 'wh_grid_density_v1';
const SCREEN_STORAGE_KEY = 'wh_screen_profile_v1';
const isValidScreen = (v: string | null | undefined): v is ScreenProfile =>
  v === 'desktop' || v === 'phone' || v === 'ultrawide' || v === 'dual';

function initGrid(root: HTMLElement): void {
  if (root.dataset.gridInit === '1') return;
  root.dataset.gridInit = '1';

  const headContainer = root.querySelector<HTMLElement>('[data-grid-head]');
  const tailBox = root.querySelector<HTMLElement>('[data-grid-tail-box]');
  const midBreakEl = root.querySelector<HTMLElement>('[data-grid-mid-break]');
  const midBreakAfter = Number(midBreakEl?.getAttribute('data-mid-break-after')) || 12;
  const container = root.querySelector<HTMLElement>('[data-grid-tail]') || root.querySelector<HTMLElement>('[data-grid-container]');
  if (!container) return;

  const pageSize = Number(root.getAttribute('data-page-size')) || 24;
  const total = Number(root.getAttribute('data-total')) || 0;
  const adEvery = Number(root.getAttribute('data-ad-every')) || 0;
  const deviceDefault = root.getAttribute('data-device-default') === '1';

  const params = new URLSearchParams(window.location.search);
  let visibleLimit = pageSize;
  const detectScreenProfile = (): ScreenProfile => {
    const attr = document.documentElement.getAttribute('data-screen-profile');
    if (isValidScreen(attr)) return attr;
    const dpr = Math.max(1, Math.min(4, window.devicePixelRatio || 1));
    const sw = Math.round((window.screen?.width || window.innerWidth || 1920) * dpr);
    const sh = Math.round((window.screen?.height || window.innerHeight || 1080) * dpr);
    return classifyScreenProfile(sw, sh);
  };
  const resolveInitialScreen = (): ScreenProfile => {
    const qScreen = params.get('screen');
    if (isValidScreen(qScreen)) return qScreen;
    const qOrient = params.get('orient');
    if (qOrient === 'portrait') return 'phone';
    if (qOrient === 'landscape') return 'desktop';
    try {
      const saved = sessionStorage.getItem(SCREEN_STORAGE_KEY);
      if (isValidScreen(saved)) return saved;
    } catch {}
    const activeAttr = document.documentElement.getAttribute('data-home-screen');
    if (isValidScreen(activeAttr)) return activeAttr;
    return detectScreenProfile();
  };
  let screenProfile: ScreenProfile = deviceDefault ? resolveInitialScreen() : 'desktop';
  let orientation = deviceDefault
    ? screenProfile === 'phone'
      ? 'portrait'
      : 'landscape'
    : params.get('orient') || 'all';
  let aspect = params.get('aspect') || 'all';
  let tone = params.get('tone') || 'all';
  let season = (params.get('season') || 'all').toLowerCase();
  let resolution = params.get('res') || 'all';
  let colorFamily = params.get('color') || 'all';
  let category = (params.get('cat') || 'all').toLowerCase();
  let quickTag = params.get('quick') || 'all';
  const defaultSort = root.getAttribute('data-default-sort') || 'newest';
  const rawSort = (params.get('sort') || '').toLowerCase();
  let sortBy =
    rawSort && rawSort !== 'darkest' && (rawSort === 'newest' || (rawSort === 'featured' && defaultSort === 'featured') || rawSort === 'resolution' || rawSort === 'title' || rawSort === 'random')
      ? rawSort
      : defaultSort;

  const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-grid-container] .card'));
  const emptyEl = root.querySelector<HTMLElement>('[data-filter-empty]');
  const countEl = root.querySelector<HTMLElement>('[data-filter-count]');
  const loadMoreWrap = root.querySelector<HTMLElement>('[data-load-more-wrap]');
  const loadMoreBtn = root.querySelector<HTMLButtonElement>('[data-load-more]');
  const orientBtns = root.querySelectorAll<HTMLElement>('[data-filter-orientation]');
  const aspectBtns = root.querySelectorAll<HTMLElement>('[data-filter-aspect]');
  const aspectGroup = root.querySelector<HTMLElement>('[data-aspect-group]');
  const toneBtns = root.querySelectorAll<HTMLElement>('[data-filter-tone]');
  const toneGroup = root.querySelector<HTMLElement>('[data-tone-group]');
  const seasonBtns = root.querySelectorAll<HTMLElement>('[data-filter-season]');
  const seasonGroup = root.querySelector<HTMLElement>('[data-season-group]');
  const resBtns = root.querySelectorAll<HTMLElement>('[data-filter-resolution]');
  const colorBtns = root.querySelectorAll<HTMLElement>('[data-filter-color]');
  const catBtns = root.querySelectorAll<HTMLElement>('[data-filter-category]');
  const qualityGroup = root.querySelector<HTMLElement>('[data-quality-group]');
  const densityBtns = root.querySelectorAll<HTMLElement>('[data-density]');
  const sortSelect = root.querySelector<HTMLSelectElement>('[data-filter-sort]');
  const sortBtns = root.querySelectorAll<HTMLElement>('[data-sort-btn]');
  const randomBtn = root.querySelector<HTMLButtonElement>('[data-grid-random]');
  const resetBtns = root.querySelectorAll<HTMLButtonElement>('[data-filter-reset], [data-filter-reset-inline], [data-filter-reset-drawer]');
  const inlineResetBtn = root.querySelector<HTMLButtonElement>('[data-filter-reset-inline]');
  const drawerFoot = root.querySelector<HTMLElement>('[data-drawer-foot]');
  const drawerToggle = root.querySelector<HTMLButtonElement>('[data-filter-drawer-toggle]');
  const drawerBadge = root.querySelector<HTMLElement>('[data-filter-badge]');
  const drawerEl = root.querySelector<HTMLElement>('[data-filter-drawer]');

  if (drawerToggle && drawerEl) {
    // Open automatically only when the URL carries an explicit filter, not for automatic deviceDefault.
    const hasUrlFilter =
      params.has('orient') ||
      aspect !== 'all' ||
      tone !== 'all' ||
      season !== 'all' ||
      resolution !== 'all' ||
      colorFamily !== 'all' ||
      category !== 'all';
    if (hasUrlFilter) {
      drawerEl.hidden = false;
      drawerToggle.setAttribute('aria-expanded', 'true');
      drawerToggle.classList.add('is-active');
    }
    drawerToggle.addEventListener('click', () => {
      const open = Boolean(drawerEl.hidden);
      drawerEl.hidden = !open;
      drawerToggle.setAttribute('aria-expanded', String(open));
      drawerToggle.classList.toggle('is-active', open);
    });
  }

  const syncUrl = () => {
    const next = new URLSearchParams(window.location.search);
    const setOrDel = (k: string, v: string, def: string) => {
      if (v && v !== def) next.set(k, v);
      else next.delete(k);
    };
    if (deviceDefault) {
      setOrDel('screen', screenProfile, detectScreenProfile());
      next.delete('orient');
    } else {
      setOrDel('orient', orientation, 'all');
    }
    setOrDel('aspect', aspect, 'all');
    setOrDel('tone', tone, 'all');
    setOrDel('season', season, 'all');
    setOrDel('res', resolution, 'all');
    setOrDel('color', colorFamily, 'all');
    setOrDel('cat', category, 'all');
    setOrDel('quick', quickTag, 'all');
    setOrDel('sort', sortBy, defaultSort);
    const qs = next.toString();
    const url = window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash;
    history.replaceState(null, '', url);
  };

  const countActiveDrawerFilters = () => {
    let n = 0;
    if (colorFamily !== 'all') n += 1;
    if (category !== 'all') n += 1;
    if (aspect !== 'all') n += 1;
    if (tone !== 'all') n += 1;
    if (season !== 'all') n += 1;
    if (resolution !== 'all') n += 1;
    if (!deviceDefault && orientBtns.length > 0 && orientation !== 'all') n += 1;
    return n;
  };

  const syncButtons = () => {
    orientBtns.forEach((b) => {
      const active = (b.getAttribute('data-filter-orientation') || 'all') === orientation;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    const syncOrientGroup = (
      btns: NodeListOf<HTMLElement>,
      groupEl: HTMLElement | null,
      attr: string,
      current: string,
      clear: () => void,
    ) => {
      let visibleOptions = 0;
      btns.forEach((b) => {
        const val = (b.getAttribute(attr) || 'all').toLowerCase();
        if (val === 'all') return;
        const orients = b.getAttribute('data-orients');
        const disallowed = orientation !== 'all' && orients !== null && !orients.split(' ').includes(orientation);
        b.hidden = disallowed;
        if (disallowed && val === current) clear();
        if (!disallowed) visibleOptions += 1;
      });
      if (groupEl) groupEl.hidden = visibleOptions === 0;
      if (visibleOptions === 0) clear();
    };
    syncOrientGroup(aspectBtns, aspectGroup, 'data-filter-aspect', aspect, () => {
      aspect = 'all';
    });
    aspectBtns.forEach((b) => {
      const active = (b.getAttribute('data-filter-aspect') || 'all') === aspect;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    syncOrientGroup(toneBtns, toneGroup, 'data-filter-tone', tone, () => {
      tone = 'all';
    });
    toneBtns.forEach((b) => {
      const active = (b.getAttribute('data-filter-tone') || 'all') === tone;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    syncOrientGroup(seasonBtns, seasonGroup, 'data-filter-season', season, () => {
      season = 'all';
    });
    seasonBtns.forEach((b) => {
      const active = (b.getAttribute('data-filter-season') || 'all').toLowerCase() === season;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    // No 4K file for the chosen device (phone screens stop short of 4K): hide Quality group, not an empty grid.
    resBtns.forEach((b) => {
      const orients = b.getAttribute('data-orients');
      if (orients === null) return;
      const none = orientation !== 'all' && !orients.split(' ').includes(orientation);
      const groupEl = qualityGroup || b.parentElement;
      if (groupEl) groupEl.hidden = none;
      if (none) resolution = 'all';
    });
    resBtns.forEach((b) => {
      const active = (b.getAttribute('data-filter-resolution') || 'all') === resolution;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    colorBtns.forEach((b) => {
      const active = (b.getAttribute('data-filter-color') || 'all') === colorFamily;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
      // A colour that no wallpaper of the chosen device has would only lead to an empty grid.
      const orients = b.getAttribute('data-orients');
      b.hidden = !active && orientation !== 'all' && orients !== null && !orients.split(' ').includes(orientation);
    });
    catBtns.forEach((b) => {
      const val = (b.getAttribute('data-filter-category') || 'all').toLowerCase();
      const active = val === category;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
      const orients = b.getAttribute('data-orients');
      b.hidden = !active && val !== 'all' && orientation !== 'all' && orients !== null && !orients.split(' ').includes(orientation);
    });
    if (sortSelect) sortSelect.value = sortBy;
    sortBtns.forEach((b) => {
      const active = b.getAttribute('data-sort-btn') === sortBy;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    const activeCount = countActiveDrawerFilters();
    if (drawerBadge) {
      drawerBadge.textContent = String(activeCount);
      drawerBadge.hidden = activeCount === 0;
    }
    if (drawerToggle) {
      drawerToggle.classList.toggle('has-filters', activeCount > 0);
    }
    if (inlineResetBtn) inlineResetBtn.hidden = activeCount === 0;
    if (drawerFoot) drawerFoot.hidden = activeCount === 0;
  };

  let matchedCards: HTMLElement[] = [];

  // Extra cards kept out of the first HTML (homepage weight): a static fragment fetched once,
  // when the visitor asks for more or changes a filter/sort, or when the browser is idle.
  let moreSrc = root.getAttribute('data-more-src') || '';
  let morePromise: Promise<void> | null = null;
  const fetchMore = (): Promise<void> => {
    if (!moreSrc) return Promise.resolve();
    morePromise ??= fetch(moreSrc, { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((html) => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const known = new Set(cards.map((c) => c.querySelector('.card-link')?.getAttribute('href')));
        doc.querySelectorAll<HTMLElement>('article.card').forEach((card) => {
          if (known.has(card.querySelector('.card-link')?.getAttribute('href'))) return;
          const node = document.importNode(card, true) as HTMLElement;
          node.hidden = true;
          container.appendChild(node);
          cards.push(node);
        });
        moreSrc = '';
        window.dispatchEvent(new CustomEvent('wh-saved-updated'));
      })
      .catch(() => {
        morePromise = null;
      });
    return morePromise;
  };
  // The whole list of this page (see lib/card-index.ts), fetched the first time a filter or sort is used.
  let allSrc = root.getAttribute('data-all-src') || '';
  let allPromise: Promise<void> | null = null;
  const fetchAll = (): Promise<void> => {
    if (!allSrc) return Promise.resolve();
    allPromise ??= fetch(allSrc, { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((html) => {
        const mask = atob(root.getAttribute('data-all-mask') || '');
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const known = new Set(cards.map((c) => c.querySelector('.card-link')?.getAttribute('href')));
        doc.querySelectorAll<HTMLElement>('article.card').forEach((card, i) => {
          if (!(mask.charCodeAt(i >> 3) & (1 << (i & 7)))) return;
          if (known.has(card.querySelector('.card-link')?.getAttribute('href'))) return;
          const node = document.importNode(card, true) as HTMLElement;
          node.hidden = true;
          container.appendChild(node);
          cards.push(node);
        });
        allSrc = '';
        moreSrc = '';
        root.querySelector('[data-partial-note]')?.remove();
        window.dispatchEvent(new CustomEvent('wh-saved-updated'));
      })
      .catch(() => {
        allPromise = null;
      });
    return allPromise;
  };
  const isFiltered = () =>
    aspect !== 'all' ||
    tone !== 'all' ||
    season !== 'all' ||
    resolution !== 'all' ||
    colorFamily !== 'all' ||
    category !== 'all' ||
    quickTag !== 'all' ||
    sortBy !== defaultSort ||
    (deviceDefault ? screenProfile !== detectScreenProfile() : orientation !== 'all');
  const withMore = (fn: () => void) => {
    fn();
    if (allSrc && isFiltered()) {
      // Don't flash "no matches" or a partial count while the full list is on its way.
      if (emptyEl) emptyEl.hidden = true;
      if (countEl) countEl.textContent = 'Searching all wallpapers…';
      void fetchAll().then(fn);
    } else if (moreSrc) void fetchMore().then(fn);
  };

  // In-feed ad tiles. Each tile is created once and only moved when the card
  // order or filters change, so "Load more" never reloads an existing ad.
  const adTemplate = root.querySelector<HTMLTemplateElement>('[data-grid-ad-template]');
  const adPool: HTMLElement[] = [];
  const placeAds = () => {
    if (!adEvery || !adTemplate) return;
    const visible = cards.filter((c) => !c.hidden);
    const anchors: HTMLElement[] = [];
    for (let i = adEvery; i < visible.length; i += adEvery) anchors.push(visible[i - 1]);
    anchors.forEach((card, k) => {
      let tile = adPool[k];
      const isNew = !tile;
      if (isNew) {
        const frag = adTemplate.content.cloneNode(true) as DocumentFragment;
        const first = frag.firstElementChild;
        if (!(first instanceof HTMLElement)) return;
        tile = first;
        tile.classList.add('grid-ad');
        adPool[k] = tile;
      }
      tile.hidden = false;
      if (card.nextElementSibling !== tile) card.after(tile);
      if (isNew) {
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch {}
      }
    });
    for (let k = anchors.length; k < adPool.length; k++) adPool[k].hidden = true;
  };

  // CSS columns split the cards into continuous runs, so with mixed shapes (tall phone cards next
  // to short desktop ones) one column can end hundreds of pixels lower than the others. Swap nearby
  // cards while that evens out the column ends. Only cards below the screen move, so nothing the
  // visitor sees shifts (no CLS), and each card moves at most a few places in the Featured order.
  const SWAP_REACH = 8;
  const SWAP_BUDGET_MS = 60;
  const columnScore = (visible: HTMLElement[]) => {
    const ends = new Map<number, number>();
    for (const c of visible) {
      const r = c.getBoundingClientRect();
      const key = Math.round(r.left);
      ends.set(key, Math.max(ends.get(key) ?? 0, r.bottom));
    }
    const v = [...ends.values()];
    if (v.length < 2) return 0;
    // Gap between the longest and shortest column, plus the average shortfall, so a swap that
    // evens out the middle columns counts as progress even before the extremes move.
    const max = Math.max(...v);
    return max - Math.min(...v) + v.reduce((s, x) => s + (max - x), 0) / v.length;
  };
  const swapNodes = (a: HTMLElement, b: HTMLElement) => {
    const mark = document.createComment('');
    a.replaceWith(mark);
    b.replaceWith(a);
    mark.replaceWith(b);
  };
  const balanceTail = () => {
    const isGrid = getComputedStyle(container).display === 'grid';
    const visible = Array.from(container.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el.classList.contains('card') && !el.hidden,
    );
    // Small sets (e.g. seasonal pages) are mostly above the fold, so every card may move there.
    const small = visible.length <= 16;
    // The row-wise grid packs cards densely by itself; only short sets still end ragged there.
    if (visible.length < 5 || (isGrid && !small)) return;
    const swap = (i: number, j: number) => {
      swapNodes(visible[i], visible[j]);
      [visible[i], visible[j]] = [visible[j], visible[i]];
    };
    const t0 = performance.now();
    let best = columnScore(visible);
    const maxPasses = small ? 12 : 3;
    const reach = small ? visible.length : SWAP_REACH;
    for (let pass = 0; pass < maxPasses && best > 24; pass++) {
      const fold = window.innerHeight;
      const movable = visible.map((c, i) => (small || c.getBoundingClientRect().top > fold ? i : -1)).filter((i) => i >= 0);
      let pick: [number, number] | null = null;
      for (let a = 0; a < movable.length; a++) {
        for (let b = a + 1; b < movable.length && movable[b] - movable[a] <= reach; b++) {
          swap(movable[a], movable[b]);
          const score = columnScore(visible);
          swap(movable[a], movable[b]);
          if (score < best - 1) {
            best = score;
            pick = [movable[a], movable[b]];
          }
        }
        if (performance.now() - t0 > SWAP_BUDGET_MS) break;
      }
      if (!pick) break;
      swap(pick[0], pick[1]);
      if (performance.now() - t0 > SWAP_BUDGET_MS) break;
    }
  };
  let resizeTimer = 0;
  let lastWidth = container.clientWidth;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (container.clientWidth === lastWidth) return;
      lastWidth = container.clientWidth;
      balanceTail();
      placeAds();
    }, 200);
  });

  const tasteNoteEl = deviceDefault ? document.getElementById('home-taste-note') : null;
  const tasteResetBtn = deviceDefault ? document.getElementById('home-taste-reset') : null;
  const lockedVisibleByBucket = new Map<ScreenProfile, HTMLElement[]>();

  const cardSlugOf = (card: HTMLElement): string => {
    const quick = card.querySelector<HTMLElement>('[data-quick-save]')?.getAttribute('data-quick-save');
    if (quick) return quick;
    const href = card.querySelector<HTMLAnchorElement>('.card-link')?.getAttribute('href') || '';
    const m = /^\/wallpaper\/([^/]+)\/?$/.exec(href);
    return m ? decodeURIComponent(m[1]) : '';
  };

  const toRankableCard = (card: HTMLElement): HomeRankableCard & { el: HTMLElement } => ({
    el: card,
    id: cardSlugOf(card),
    title: card.querySelector('.card-title')?.textContent?.trim() || '',
    category: (card.getAttribute('data-category') || '').toLowerCase(),
    tags: (card.getAttribute('data-tags') || '').split(',').filter(Boolean),
    colorFamily: (card.getAttribute('data-color-family') || '').toLowerCase(),
    baseRank: Number(card.getAttribute('data-rank') || 0),
  });

  const apply = (pushUrl = false, opts: { fromFetchMore?: boolean; forceRerank?: boolean } = {}) => {
    const sorted = [...cards];
    if (sortBy === 'random') {
      for (let i = sorted.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
      }
    } else {
      sorted.sort((a, b) => {
        if (sortBy === 'featured') {
          return Number(a.getAttribute('data-rank') || 0) - Number(b.getAttribute('data-rank') || 0);
        }
        if (sortBy === 'resolution') {
          return Number(b.getAttribute('data-pixels') || 0) - Number(a.getAttribute('data-pixels') || 0);
        }
        if (sortBy === 'title') {
          const ta = a.querySelector('.card-title')?.textContent || '';
          const tb = b.querySelector('.card-title')?.textContent || '';
          return ta.localeCompare(tb);
        }
        return Number(b.getAttribute('data-added') || 0) - Number(a.getAttribute('data-added') || 0);
      });
    }

    // Gentle local taste personalization on Homepage (/) Featured view only.
    // Anti-flicker guard: never reshuffle already-visible cards after scroll or async /home-more/ fetch.
    const canPersonalize =
      deviceDefault &&
      sortBy === 'featured' &&
      aspect === 'all' &&
      tone === 'all' &&
      season === 'all' &&
      resolution === 'all' &&
      colorFamily === 'all' &&
      category === 'all' &&
      quickTag === 'all';
    let isPersonalized = false;
    if (canPersonalize) {
      const profile = readTasteProfile();
      if (hasEnoughTasteSignal(profile)) {
        const recentSlugs = readStringList(RECENT_KEY);
        const bucketCards = sorted.filter((c) => {
          const cOrient = c.getAttribute('data-orientation') || '';
          const cAspect = c.getAttribute('data-aspect') || '';
          const cBucket =
            c.getAttribute('data-screen-bucket') ||
            (cOrient === 'portrait' ? 'phone' : cAspect === '32-9' || cAspect === '48-9' ? 'dual' : cAspect === '21-9' ? 'ultrawide' : 'desktop');
          return cBucket === screenProfile;
        });
        const bucketSet = new Set(bucketCards);
        const locked = opts.fromFetchMore ? lockedVisibleByBucket.get(screenProfile) || [] : [];
        const skipInitialReshuffle = !opts.forceRerank && !opts.fromFetchMore && locked.length === 0 && window.scrollY > 0;

        if (!skipInitialReshuffle) {
          const lockedSet = new Set(locked.filter((el) => bucketSet.has(el)));
          const lockedOrdered = locked.filter((el) => lockedSet.has(el));
          const toRank = bucketCards.filter((el) => !lockedSet.has(el)).map(toRankableCard);
          const ranked = rankHomeCards(toRank, profile, { recentSlugs });
          if (ranked.personalized || lockedOrdered.length > 0) {
            isPersonalized = true;
            const reorderedBucket = [...lockedOrdered, ...ranked.items.map((x) => x.el)];
            let bi = 0;
            for (let i = 0; i < sorted.length; i++) {
              if (bucketSet.has(sorted[i])) {
                sorted[i] = reorderedBucket[bi++];
              }
            }
          }
        }
      }
    }
    if (tasteNoteEl) tasteNoteEl.hidden = !isPersonalized;

    // Re-append only when the order actually changed (keeps ad iframes and SSR layout in place).
    if (!headContainer) {
      const currentOrder = Array.from(container.querySelectorAll<HTMLElement>('.card'));
      if (sorted.some((card, i) => currentOrder[i] !== card)) {
        sorted.forEach((card) => container.appendChild(card));
      }
    }

    matchedCards = [];
    let matchedCount = 0;
    let shownCount = 0;
    sorted.forEach((card) => {
      const cOrient = card.getAttribute('data-orientation') || '';
      const cAspect = card.getAttribute('data-aspect') || '';
      const cBucket =
        card.getAttribute('data-screen-bucket') ||
        (cOrient === 'portrait' ? 'phone' : cAspect === '32-9' || cAspect === '48-9' ? 'dual' : cAspect === '21-9' ? 'ultrawide' : 'desktop');
      const cRes = card.getAttribute('data-resolution') || '';
      const cCol = card.getAttribute('data-color-family') || '';
      const cCat = (card.getAttribute('data-category') || '').toLowerCase();
      const cTags = (card.getAttribute('data-tags') || '').toLowerCase();
      const cTagList = cTags ? cTags.split(',') : [];
      const cSeasons = card.getAttribute('data-seasons') || '';
      const cLuma = Number(card.getAttribute('data-luma') || 128);

      const matchesOrient = deviceDefault ? cBucket === screenProfile : orientation === 'all' || cOrient === orientation;
      const matchesAspect = deviceDefault ? true : aspect === 'all' || cAspect === aspect;
      const matchesTone =
        tone === 'all' ||
        (tone === 'dark'
          ? cLuma < 60 || cCat === 'dark' || cTagList.includes('amoled') || cTagList.includes('oled')
          : cLuma >= 120 || cCol === 'white');
      const matchesSeason = season === 'all' || cSeasons.split(' ').includes(season);
      const matchesRes = resolution === 'all' || cRes === resolution;
      const matchesCol = colorFamily === 'all' || cCol === colorFamily;
      const matchesCat = category === 'all' || cCat === category;
      let matchesQuick = true;
      if (quickTag === '4k') matchesQuick = cRes === '4K';
      else if (quickTag === 'amoled') matchesQuick = cTags.includes('amoled') || cTags.includes('oled') || cLuma < 24;
      else if (quickTag === 'phone') matchesQuick = cOrient === 'portrait';
      else if (quickTag === 'minimal') matchesQuick = cCat === 'minimal' || cTags.includes('minimal');
      else if (quickTag === 'space') matchesQuick = cCat === 'space' || cTags.includes('space');

      if (matchesOrient && matchesAspect && matchesTone && matchesSeason && matchesRes && matchesCol && matchesCat && matchesQuick) {
        matchedCards.push(card);
        matchedCount += 1;
        const visible = matchedCount <= visibleLimit;
        card.hidden = !visible;
        if (visible) shownCount += 1;
      } else {
        card.hidden = true;
      }
    });

    if (deviceDefault && isPersonalized) {
      lockedVisibleByBucket.set(
        screenProfile,
        matchedCards.filter((c) => !c.hidden),
      );
    } else if (deviceDefault && !isPersonalized) {
      lockedVisibleByBucket.delete(screenProfile);
    }

    if (headContainer && midBreakEl) {
      const headVisible = matchedCards.slice(0, Math.min(midBreakAfter, shownCount));
      const headVisibleSet = new Set(headVisible);
      const curHeadVisible = Array.from(headContainer.querySelectorAll<HTMLElement>('.card')).filter((c) => !c.hidden);
      const headMatches =
        curHeadVisible.length === headVisible.length && headVisible.every((c, i) => curHeadVisible[i] === c);
      if (!headMatches) {
        // Move any non-head cards back to tail first, then place the exact top 12 visible cards into head.
        Array.from(headContainer.querySelectorAll<HTMLElement>('.card')).forEach((c) => {
          if (!headVisibleSet.has(c)) container.appendChild(c);
        });
        headVisible.forEach((c) => headContainer.appendChild(c));
      }
      const tailOrdered = sorted.filter((c) => !headVisibleSet.has(c) && c.parentElement !== headContainer);
      const curTail = Array.from(container.querySelectorAll<HTMLElement>('.card'));
      const tailMatches = curTail.length === tailOrdered.length && tailOrdered.every((c, i) => curTail[i] === c);
      if (!tailMatches) {
        tailOrdered.forEach((c) => container.appendChild(c));
      }
      midBreakEl.hidden = matchedCount === 0;
      if (tailBox) tailBox.hidden = shownCount <= midBreakAfter;
    }

    if (countEl) {
      countEl.textContent =
        matchedCount === shownCount
          ? `${matchedCount} ${matchedCount === 1 ? 'wallpaper' : 'wallpapers'}`
          : `Showing ${shownCount} of ${matchedCount}`;
    }
    if (emptyEl) emptyEl.hidden = matchedCount > 0;
    // While more cards wait on the server, keep the button: the next fetch may add matches.
    if (loadMoreWrap) loadMoreWrap.hidden = matchedCount <= visibleLimit && !moreSrc && !allSrc;
    // Until the whole list is here, count against the page's real total (unknown per device on Home).
    if (countEl && (moreSrc || allSrc)) {
      countEl.textContent = deviceDefault || !allSrc ? `Showing ${shownCount}` : `Showing ${shownCount} of ${total}`;
    }
    balanceTail();
    placeAds();
    requestAnimationFrame(() => {
      const cutoff = window.innerHeight + 120;
      for (const card of matchedCards) {
        if (card.hidden) break;
        const im = card.querySelector<HTMLImageElement>('img.card-img');
        if (!im || im.complete) continue;
        if (card.getBoundingClientRect().top < cutoff) im.loading = 'eager';
      }
    });
    if (pushUrl) syncUrl();
  };

  orientBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      orientation = btn.getAttribute('data-filter-orientation') || 'all';
      visibleLimit = pageSize;
      syncButtons();
      withMore(() => apply(true));
    });
  });

  aspectBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-filter-aspect') || 'all';
      aspect = next === aspect && next !== 'all' ? 'all' : next;
      visibleLimit = pageSize;
      syncButtons();
      withMore(() => apply(true));
    });
  });

  toneBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-filter-tone') || 'all';
      tone = next === tone && next !== 'all' ? 'all' : next;
      visibleLimit = pageSize;
      syncButtons();
      withMore(() => apply(true));
    });
  });

  seasonBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = (btn.getAttribute('data-filter-season') || 'all').toLowerCase();
      season = next === season && next !== 'all' ? 'all' : next;
      visibleLimit = pageSize;
      syncButtons();
      withMore(() => apply(true));
    });
  });

  resBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      // A second tap on "4K only" switches it off (phones hide the "All sizes" button).
      const value = btn.getAttribute('data-filter-resolution') || 'all';
      resolution = value === resolution ? 'all' : value;
      visibleLimit = pageSize;
      syncButtons();
      withMore(() => apply(true));
    });
  });

  colorBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-filter-color') || 'all';
      colorFamily = next === colorFamily && next !== 'all' ? 'all' : next;
      visibleLimit = pageSize;
      syncButtons();
      withMore(() => apply(true));
    });
  });

  catBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = (btn.getAttribute('data-filter-category') || 'all').toLowerCase();
      category = next === category && next !== 'all' ? 'all' : next;
      visibleLimit = pageSize;
      syncButtons();
      withMore(() => apply(true));
    });
  });

  const applyDensity = (mode: string) => {
    container.setAttribute('data-density', mode);
    headContainer?.setAttribute('data-density', mode);
    densityBtns.forEach((b) => {
      const active = (b.getAttribute('data-density') || 'balanced') === mode;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  };
  try {
    const savedDensity = localStorage.getItem(DENSITY_KEY);
    if (savedDensity === 'compact' || savedDensity === 'balanced' || savedDensity === 'large') {
      applyDensity(savedDensity);
    }
  } catch {}

  densityBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-density') || 'balanced';
      applyDensity(mode);
      try {
        localStorage.setItem(DENSITY_KEY, mode);
      } catch {}
    });
  });

  sortBtns.forEach((btn) =>
    btn.addEventListener('click', () => {
      sortBy = btn.getAttribute('data-sort-btn') || defaultSort;
      syncButtons();
      withMore(() => apply(true));
    }),
  );

  sortSelect?.addEventListener('change', () => {
    sortBy = sortSelect.value;
    withMore(() => apply(true));
  });

  randomBtn?.addEventListener('click', () => {
    const pool = matchedCards.length ? matchedCards : cards;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const href = pick?.querySelector('.card-link')?.getAttribute('href');
    if (href) window.location.href = href;
  });

  loadMoreBtn?.addEventListener('click', () => {
    visibleLimit += pageSize;
    // The cards in the HTML (and the first extra batch) run out: fetch the page's whole list.
    const needsAll = !moreSrc && Boolean(allSrc) && visibleLimit > matchedCards.length;
    if (moreSrc || needsAll) {
      loadMoreBtn.disabled = true;
      void (needsAll ? fetchAll() : fetchMore()).then(() => {
        loadMoreBtn.disabled = false;
        apply(false, { fromFetchMore: true });
      });
      return;
    }
    apply(false, { fromFetchMore: true });
  });

  tasteResetBtn?.addEventListener('click', () => {
    clearTasteProfile();
    lockedVisibleByBucket.clear();
    if (tasteNoteEl) tasteNoteEl.hidden = true;
    apply(false, { forceRerank: true });
  });

  resetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      screenProfile = deviceDefault ? detectScreenProfile() : 'desktop';
      orientation = deviceDefault ? (screenProfile === 'phone' ? 'portrait' : 'landscape') : 'all';
      aspect = 'all';
      tone = 'all';
      season = 'all';
      resolution = 'all';
      colorFamily = 'all';
      category = 'all';
      quickTag = 'all';
      sortBy = defaultSort;
      visibleLimit = pageSize;
      syncButtons();
      window.dispatchEvent(new CustomEvent('wh-grid-reset', { detail: { orient: orientation, screen: screenProfile } }));
      withMore(() => apply(true));
    });
  });

  window.addEventListener('wh-grid-screen', (e) => {
    if (!deviceDefault) return;
    const detail = (e as CustomEvent<{ screen?: string }>).detail;
    screenProfile = isValidScreen(detail?.screen) ? detail.screen : 'desktop';
    orientation = screenProfile === 'phone' ? 'portrait' : 'landscape';
    visibleLimit = pageSize;
    syncButtons();
    withMore(() => apply(true));
  });

  window.addEventListener('wh-grid-orient', (e) => {
    const detail = (e as CustomEvent<{ orient?: string }>).detail;
    if (deviceDefault) {
      screenProfile = detail?.orient === 'portrait' ? 'phone' : 'desktop';
      orientation = screenProfile === 'phone' ? 'portrait' : 'landscape';
    } else {
      orientation = detail?.orient || 'all';
    }
    visibleLimit = pageSize;
    syncButtons();
    withMore(() => apply(true));
  });

  window.addEventListener('wh-grid-quick-filter', (e) => {
    const detail = (e as CustomEvent<{ quick?: string }>).detail;
    quickTag = detail?.quick || 'all';
    visibleLimit = pageSize;
    withMore(() => apply(true));
  });

  syncButtons();
  if (allSrc && isFiltered()) withMore(() => apply(false));
  else apply(false);

  // Fetch the extra cards a little before the visitor reaches "Load more", so it feels instant.
  if (moreSrc && loadMoreWrap && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        void fetchMore().then(() => apply(false, { fromFetchMore: true }));
      },
      { rootMargin: '800px 0px' },
    );
    io.observe(loadMoreWrap);
  }
}

document.querySelectorAll<HTMLElement>('[data-grid-wrapper][data-grid-interactive="1"]').forEach(initGrid);