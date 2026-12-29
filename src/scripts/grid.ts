import { RECENT_KEY, readStringList } from './shared';
import { classifyScreenProfile, isValidScreen, type ScreenProfile } from '../lib/tools-math';
import { clearTasteProfile, hasEnoughTasteSignal, rankHomeCards, readTasteProfile, type HomeRankableCard } from '../lib/home-rank';
import { bestPaletteDeltaE, DEFAULT_HEX_MAX_DELTA_E, normalizeHex } from '../lib/color-match';
import {
  buildGridFilterSignature,
  clearGridState,
  readGridState,
  shouldRestoreGridState,
  writeGridState,
  type SavedGridState,
} from '../lib/grid-state';

const SCREEN_STORAGE_KEY = 'wh_screen_profile_v1';

function initGrid(root: HTMLElement): void {
  if (root.dataset.gridInit === '1') return;
  root.dataset.gridInit = '1';

  const headContainer = root.querySelector<HTMLElement>('[data-grid-head]');
  const tailBox = root.querySelector<HTMLElement>('[data-grid-tail-box]');
  const midBreakEl = root.querySelector<HTMLElement>('[data-grid-mid-break]');
  const midBreakAfter = Number(midBreakEl?.getAttribute('data-mid-break-after')) || 12;
  const container = root.querySelector<HTMLElement>('[data-grid-tail]') || root.querySelector<HTMLElement>('[data-grid-container]');
  if (!container) return;

  const basePageSize = Number(root.getAttribute('data-page-size')) || 24;
  const readScreenNumbers = (attr: string): Partial<Record<ScreenProfile, number>> => {
    try {
      return JSON.parse(root.getAttribute(attr) || '{}');
    } catch {
      return {};
    }
  };
  const screenPageSizes = readScreenNumbers('data-page-sizes');
  const screenTotals = readScreenNumbers('data-screen-totals');
  const total = Number(root.getAttribute('data-total')) || 0;
  const adEvery = Number(root.getAttribute('data-ad-every')) || 0;
  const deviceDefault = root.getAttribute('data-device-default') === '1';

  const params = new URLSearchParams(window.location.search);
  const screenSelect = root.querySelector<HTMLSelectElement>('[data-collection-screen]');
  if (screenSelect) {
    const legacy = params.get('orient') === 'portrait' ? 'phone'
      : ({ '21-9': 'ultrawide', '32-9': 'dual', '48-9': 'triple' } as Record<string, string>)[params.get('aspect') || ''];
    const screen = params.get('screen') || legacy || (params.get('orient') === 'landscape' ? 'desktop' : 'all');
    screenSelect.value = screen && Array.from(screenSelect.options).some(o => o.value === screen) ? screen : 'all';
    screenSelect.hidden = false;
  }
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
  const pageSize = (): number => (deviceDefault && screenPageSizes[screenProfile]) || basePageSize;
  let visibleLimit = pageSize();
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
  let deskHex = normalizeHex(params.get('hex')) || '';
  // The search page calls it "category"; both names work here, so a copied address keeps its filters.
  let category = (params.get('cat') || params.get('category') || 'all').toLowerCase();
  const defaultSort = root.getAttribute('data-default-sort') || 'newest';
  let sortBy = (params.get('sort') || defaultSort).toLowerCase();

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
  const hexPicker = root.querySelector<HTMLInputElement>('[data-filter-hex-picker]');
  const hexInput = root.querySelector<HTMLInputElement>('[data-filter-hex-input]');
  const hexPresetBtns = root.querySelectorAll<HTMLButtonElement>('[data-filter-hex-preset]');
  const hexClearBtn = root.querySelector<HTMLButtonElement>('[data-filter-hex-clear]');
  const catBtns = root.querySelectorAll<HTMLElement>('[data-filter-category]');
  const qualityGroup = root.querySelector<HTMLElement>('[data-quality-group]');
  const sortBtns = root.querySelectorAll<HTMLElement>('[data-sort-btn]');
  // Quick swatches use the same availability metadata as their matching drawer option.
  for (const dot of colorBtns) {
    if (!dot.hasAttribute('data-live-color')) continue;
    if (dot.dataset.filterColor === 'all') continue;
    const choice = Array.from(colorBtns).find((b) => b.dataset.filterColor === dot.dataset.filterColor && b.hasAttribute('data-orients'));
    dot.dataset.orients = choice?.dataset.orients ?? '';
  }
  const resetBtns = root.querySelectorAll<HTMLButtonElement>('[data-filter-reset], [data-filter-reset-inline], [data-filter-reset-drawer]');
  const inlineResetBtn = root.querySelector<HTMLButtonElement>('[data-filter-reset-inline]');
  const drawerFoot = root.querySelector<HTMLElement>('[data-drawer-foot]');
  const drawerToggle = root.querySelector<HTMLButtonElement>('[data-filter-drawer-toggle]');
  const applyFilters = root.querySelector<HTMLButtonElement>("[data-filter-close]");
  const drawerBadge = root.querySelector<HTMLElement>('[data-filter-badge]');
  const drawerEl = root.querySelector<HTMLElement>('[data-filter-drawer]');

  // Only values this page really offers: an old or mistyped address must not end in an empty gallery
  // with no filter to switch off.
  const offered = (btns: NodeListOf<HTMLElement>, attr: string, value: string): string =>
    Array.from(btns, (b) => b.getAttribute(attr) || 'all').find((v) => v.toLowerCase() === value.toLowerCase()) ?? 'all';
  if (!deviceDefault) orientation = offered(orientBtns, 'data-filter-orientation', orientation);
  aspect = offered(aspectBtns, 'data-filter-aspect', aspect);
  tone = offered(toneBtns, 'data-filter-tone', tone);
  season = offered(seasonBtns, 'data-filter-season', season);
  resolution = offered(resBtns, 'data-filter-resolution', resolution);
  colorFamily = offered(colorBtns, 'data-filter-color', colorFamily);
  if (!hexPicker && !hexInput && hexPresetBtns.length === 0) deskHex = '';
  category = offered(catBtns, 'data-filter-category', category);
  if (!Array.from(sortBtns).some((b) => b.getAttribute('data-sort-btn') === sortBy)) sortBy = defaultSort;

  const stickyBar = root.querySelector<HTMLElement>('.fbar-wrap.is-sticky');
  // Home shows categories and colors in the open above the cards; "Filters" repeats them only once that strip
  // has scrolled away under the sticky bar.
  const stripEl = root.querySelector<HTMLElement>('[data-filter-strip]');
  const stripTwins = root.querySelectorAll<HTMLElement>('[data-in-strip]');
  const syncStripTwins = () => {
    if (!stripEl) return;
    const edge = stickyBar?.getBoundingClientRect().bottom ?? 0;
    const colors = root.querySelector('[data-live-filter-bar]');
    stripTwins.forEach((row) => {
      const source = colors && row.classList.contains('fbar-colors') ? colors : stripEl;
      row.hidden = source.getBoundingClientRect().bottom > edge;
    });
  };

  if (drawerToggle && drawerEl) {
    // Open automatically only when the URL carries an explicit filter, not for automatic deviceDefault.
    const hasUrlFilter =
      (!deviceDefault && orientation !== 'all') ||
      aspect !== 'all' ||
      tone !== 'all' ||
      season !== 'all' ||
      resolution !== 'all' ||
      Boolean(deskHex) ||
      (!stripEl && (colorFamily !== 'all' || category !== 'all'));
    if (hasUrlFilter && !deviceDefault) {
      syncStripTwins();
      drawerEl.hidden = false;
      drawerToggle.setAttribute('aria-expanded', 'true');
      drawerToggle.classList.add('is-active');
    }
    const closeFilters = () => {
      if (drawerEl.hidden) return;
      drawerToggle.click();
      drawerToggle.focus({ preventScroll: true });
    };
    applyFilters?.addEventListener("click", closeFilters);
    root.addEventListener("keydown", (e) => { if (e.key === "Escape") closeFilters(); });
    drawerToggle.addEventListener('click', () => {
      const open = Boolean(drawerEl.hidden);
      if (open) syncStripTwins();
      drawerEl.hidden = !open;
      if (open && deviceDefault) {
        drawerEl.scrollTop = 0;
        const top = stickyBar?.getBoundingClientRect().top ?? 0;
        const offset = stickyBar ? parseFloat(getComputedStyle(stickyBar).top) || 0 : 0;
        if (top > offset + 1) window.scrollBy({top: top - offset, behavior: "instant"});
      }
      drawerToggle.setAttribute('aria-expanded', String(open));
      drawerToggle.classList.toggle('is-active', open);
    });
    if (stripEl) {
      window.addEventListener('scroll', () => {
        if (!drawerEl.hidden) syncStripTwins();
      }, { passive: true });
    }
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
      if (screenSelect) setOrDel('screen', screenSelect.value, 'all');
    }
    setOrDel('aspect', aspect, 'all');
    setOrDel('tone', tone, 'all');
    setOrDel('season', season, 'all');
    setOrDel('res', resolution, 'all');
    setOrDel('color', colorFamily, 'all');
    setOrDel('hex', deskHex ? deskHex.slice(1) : '', '');
    next.delete('category');
    setOrDel('cat', category, 'all');
    setOrDel('sort', sortBy, defaultSort);
    const qs = next.toString();
    const url = window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash;
    history.replaceState(null, '', url);
  };

  const countActiveDrawerFilters = () => {
    let n = 0;
    if (colorFamily !== 'all') n += 1;
    if (deskHex) n += 1;
    if (category !== 'all') n += 1;
    if (aspect !== 'all') n += 1;
    if (tone !== 'all') n += 1;
    if (season !== 'all') n += 1;
    if (resolution !== 'all') n += 1;
    if (!deviceDefault && orientBtns.length > 0 && orientation !== 'all') n += 1;
    return n;
  };

  // Options are offered per screen type on Home (its tabs), per orientation elsewhere.
  const offeredHere = (btn: HTMLElement): boolean => {
    const on = btn.getAttribute('data-orients');
    const here = deviceDefault ? screenProfile : screenSelect?.value ?? orientation;
    return here === 'all' || on === null || on.split(' ').includes(here);
  };

  const syncButtons = () => {
    if (screenSelect) {
      const back = document.querySelector<HTMLAnchorElement>('[data-collection-back]');
      if (back) back.search = screenSelect.value === 'all' ? '' : '?screen=' + screenSelect.value;
    }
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
        const disallowed = !offeredHere(b);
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
      if (!b.hasAttribute('data-orients')) return;
      const none = !offeredHere(b);
      const groupEl = qualityGroup || b.parentElement;
      if (groupEl) groupEl.hidden = none;
      if (none) resolution = 'all';
    });
    resBtns.forEach((b) => {
      const active = (b.getAttribute('data-filter-resolution') || 'all') === resolution;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    const offeredOnScreen = (buttons: NodeListOf<HTMLElement>, key: string, value: string) =>
      Array.from(buttons).some((b) => b.dataset[key] === value && offeredHere(b));
    if ((deviceDefault || screenSelect) && !offeredOnScreen(colorBtns, 'filterColor', colorFamily)) colorFamily = 'all';
    if ((deviceDefault || screenSelect) && !offeredOnScreen(catBtns, 'filterCategory', category)) category = 'all';
    colorBtns.forEach((b) => {
      const active = (b.getAttribute('data-filter-color') || 'all') === colorFamily;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
      // A colour that no wallpaper of the chosen device has would only lead to an empty grid.
      b.hidden = !active && !offeredHere(b);
    });
    hexPresetBtns.forEach((b) => {
      const active = Boolean(deskHex) && (b.getAttribute('data-filter-hex-preset') || '').toLowerCase() === deskHex;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    if (hexPicker && deskHex) hexPicker.value = deskHex;
    if (hexInput && document.activeElement !== hexInput) hexInput.value = deskHex ? deskHex.toUpperCase() : '';
    if (hexClearBtn) hexClearBtn.hidden = !deskHex;
    catBtns.forEach((b) => {
      const val = (b.getAttribute('data-filter-category') || 'all').toLowerCase();
      const active = val === category;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
      b.hidden = !active && !offeredHere(b);
    });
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
    // "Browse all" under the Home gallery takes the chosen filters along.
    if (browseLink) {
      const q = new URLSearchParams();
      if (category !== 'all') q.set('category', category);
      if (colorFamily !== 'all') q.set('color', colorFamily);
      if (deskHex) q.set('hex', deskHex.slice(1));
      if (tone !== 'all') q.set('tone', tone);
      if (season !== 'all') q.set('season', season);
      if (resolution !== 'all') q.set('res', resolution.toLowerCase());
      const qs = q.toString();
      browseLink.href = qs ? `/search/?${qs}` : '/search/';
      browseLink.textContent = qs ? 'See these on every screen size' : browseText;
    }
  };
  const browseLink = deviceDefault ? document.querySelector<HTMLAnchorElement>('[data-browse-all]') : null;
  const browseText = browseLink?.textContent || '';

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
  const hasFilter = () =>
    (!!screenSelect && screenSelect.value !== 'all') ||
    aspect !== 'all' ||
    tone !== 'all' ||
    season !== 'all' ||
    resolution !== 'all' ||
    colorFamily !== 'all' ||
    Boolean(deskHex) ||
    category !== 'all' ||
    (!deviceDefault && orientation !== 'all');
  // Filters and other sort orders need the whole list. Another screen tab on Home does not: the cards of
  // every screen type are in the page, already in order.
  const needsWholeList = () => hasFilter() || sortBy !== defaultSort;
  const withMore = (pushUrl: boolean) => {
    apply(pushUrl);
    const afterFetch = () => apply(pushUrl, { fromFetchMore: true });
    if (allSrc && needsWholeList()) {
      // Don't flash "no matches" or a partial count while the full list is on its way.
      if (emptyEl) emptyEl.hidden = true;
      if (countEl) countEl.textContent = 'Searching all wallpapers…';
      void fetchAll().then(afterFetch);
    } else if (moreSrc) void fetchMore().then(afterFetch);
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
    // Small sets (e.g. seasonal pages) are mostly above the fold, so every card may move there. A first page
    // with more to load is not a small set: its end is not the end of the list.
    const small = visible.length <= 16 && matchedCards.length <= visible.length && !moreSrc;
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
      const movable = visible.map((c, i) => (c.getBoundingClientRect().top > fold ? i : -1)).filter((i) => i >= 0);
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

  const hexDeltaCache = new Map<string, Map<HTMLElement, number>>();
  const cardHexDelta = (card: HTMLElement, targetHex: string): number => {
    let cache = hexDeltaCache.get(targetHex);
    if (!cache) {
      cache = new Map();
      hexDeltaCache.set(targetHex, cache);
    }
    const hit = cache.get(card);
    if (hit !== undefined) return hit;
    const raw = card.getAttribute('data-hexes') || '';
    const list = raw ? raw.split(',').map((h) => `#${h}`) : [];
    const d = bestPaletteDeltaE(targetHex, list);
    cache.set(card, d);
    return d;
  };

  const apply = (pushUrl = false, opts: { fromFetchMore?: boolean; forceRerank?: boolean } = {}) => {
    const num = (card: HTMLElement, attr: string) => Number(card.getAttribute(attr) || 0);
    const fitHome = deviceDefault && sortBy === 'featured' && !hasFilter();
    const scales = new Map<HTMLElement, number>();
    if (fitHome) {
      const px = window.devicePixelRatio || 1;
      for (const card of cards) {
        const [w,h] = (card.dataset.native || '').split('x').map(Number);
        if (!w || !h) continue;
        const enlargement = Math.max(screen.width * px / w, screen.height * px / h);
        scales.set(card, enlargement > 1.2 ? 1 : 0);
      }
    }
    const sorted = [...cards].sort((a, b) => {
      const byRank = num(a, 'data-rank') - num(b, 'data-rank');
      if (deskHex && sortBy === defaultSort) {
        const diff = cardHexDelta(a, deskHex) - cardHexDelta(b, deskHex);
        if (Math.abs(diff) > 0.5) return diff;
      }
      // Keep curated blocks in place and prefer a native fit inside each block.
      if (fitHome && Math.floor(num(a,'data-rank')/12) === Math.floor(num(b,'data-rank')/12)) {
        const delta = (scales.get(a) || 0) - (scales.get(b) || 0);
        if (delta) return delta;
      }
      if (sortBy === 'newest') return num(b, 'data-added') - num(a, 'data-added');
      // Many files share one size, so equal ones keep the curated order.
      if (sortBy === 'resolution') return num(b, 'data-pixels') - num(a, 'data-pixels') || byRank;
      return byRank;
    });

    // Gentle local taste personalization on Homepage (/) Featured view only.
    // Anti-flicker guard: never reshuffle already-visible cards after scroll or async /home-more/ fetch.
    const canPersonalize = deviceDefault && sortBy === 'featured' && !hasFilter();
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
            (cOrient === 'portrait' ? 'phone' : cAspect === '48-9' ? 'triple' : cAspect === '32-9' ? 'dual' : cAspect === '21-9' ? 'ultrawide' : 'desktop');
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
    const perCategory = new Map<string, number>();
    sorted.forEach((card) => {
      const cOrient = card.getAttribute('data-orientation') || '';
      const cAspect = card.getAttribute('data-aspect') || '';
      const cBucket =
        card.getAttribute('data-screen-bucket') ||
        (cOrient === 'portrait' ? 'phone' : cAspect === '48-9' ? 'triple' : cAspect === '32-9' ? 'dual' : cAspect === '21-9' ? 'ultrawide' : 'desktop');
      const cRes = card.getAttribute('data-resolution') || '';
      const cCol = card.getAttribute('data-color-family') || '';
      const cCat = (card.getAttribute('data-category') || '').toLowerCase();
      const cTags = (card.getAttribute('data-tags') || '').toLowerCase();
      const cTagList = cTags ? cTags.split(',') : [];
      const cSeasons = card.getAttribute('data-seasons') || '';
      const cLuma = Number(card.getAttribute('data-luma') || 128);

      const matchesOrient = screenSelect ? screenSelect.value === 'all' || cBucket === screenSelect.value :
        deviceDefault ? cBucket === screenProfile : orientation === 'all' || cOrient === orientation;
      const matchesAspect = deviceDefault ? true : aspect === 'all' || cAspect === aspect;
      const matchesTone =
        tone === 'all' ||
        (tone === 'dark'
          ? cLuma < 60 || cCat === 'dark' || cTagList.includes('amoled') || cTagList.includes('oled')
          : cLuma >= 120 || cCol === 'white');
      const matchesSeason = season === 'all' || cSeasons.split(' ').includes(season);
      const matchesRes = resolution === 'all' || cRes === resolution;
      const matchesCol = colorFamily === 'all' || cCol === colorFamily;
      const matchesHex = !deskHex || cardHexDelta(card, deskHex) <= DEFAULT_HEX_MAX_DELTA_E;
      const matchesCat = category === 'all' || cCat === category;
      const matchesRest = matchesOrient && matchesAspect && matchesTone && matchesSeason && matchesRes && matchesCol && matchesHex;
      if (matchesRest) perCategory.set(cCat, (perCategory.get(cCat) ?? 0) + 1);

      if (matchesRest && matchesCat) {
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

    // Until the whole list is here, count against the page's real total, which the HTML carries.
    const partial = Boolean(moreSrc || allSrc);
    const pageTotal = (deviceDefault ? screenTotals[screenProfile] : total) || matchedCount;
    const outOf = partial ? pageTotal : matchedCount;
    if (applyFilters) applyFilters.textContent = partial && hasFilter() ? "Show results" : outOf ? "Show " + outOf + (outOf === 1 ? " wallpaper" : " wallpapers") : "No matches";
    if (countEl) {
      countEl.classList.remove('by-screen');
      const hexNote = deskHex ? ` matching ${deskHex.toUpperCase()}` : '';
      countEl.textContent =
        partial && hasFilter()
          ? `Showing ${shownCount}. The rest did not load, try “Load more”.`
          : shownCount === outOf
            ? `${outOf} ${outOf === 1 ? 'wallpaper' : 'wallpapers'}${hexNote}`
            : `Showing ${shownCount} of ${outOf}${hexNote}`;
    }
    if (emptyEl) emptyEl.hidden = matchedCount > 0 || partial;
    // While more cards wait on the server, keep the button: the next fetch may add matches.
    if (loadMoreWrap) loadMoreWrap.hidden = partial ? !hasFilter() && shownCount >= outOf : matchedCount <= visibleLimit;
    // With the whole list here, the numbers next to categories follow the other filters.
    if (stripEl && !partial) {
      const all = [...perCategory.values()].reduce((sum, n) => sum + n, 0);
      stripEl.querySelectorAll<HTMLElement>('[data-filter-category]').forEach((b) => {
        const slug = b.getAttribute('data-filter-category') || 'all';
        const n = slug === 'all' ? all : (perCategory.get(slug) ?? 0);
        b.querySelector('.fbar-n')?.setAttribute(`data-${screenProfile}`, String(n));
        b.classList.toggle('is-empty', slug !== 'all' && n === 0);
      });
    }
    // Random on a filtered gallery must choose from that same result set, including paginated cards.
    if (deviceDefault) {
      const random = root.querySelector<HTMLButtonElement>('[data-random-wallpaper]');
      if (random) {
        random.disabled = !matchedCards.length;
        random.dataset.matching = (hasFilter() ? matchedCards.map(cardSlugOf).join(' ') : '');
      }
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

  const currentFilterSig = () =>
    buildGridFilterSignature({
      screen: deviceDefault ? screenProfile : screenSelect?.value || 'all',
      orient: orientation,
      aspect,
      tone,
      season,
      res: resolution,
      color: colorFamily,
      hex: deskHex,
      cat: category,
      sort: sortBy,
    });

  const persistGridState = (slug?: string) => {
    try {
      writeGridState(sessionStorage, window.location.pathname, {
        limit: visibleLimit,
        filterSig: currentFilterSig(),
        scrollY: Math.max(0, Math.round(window.scrollY)),
        slug,
        ts: Date.now(),
      });
    } catch {}
  };

  // Every change of filter, sort or screen starts a new list from its first page.
  const refresh = () => {
    visibleLimit = pageSize();
    try {
      clearGridState(sessionStorage, window.location.pathname);
    } catch {}
    syncButtons();
    withMore(true);
    // Chosen in the sticky bar far down the page: go back to the first card instead of the end of a shorter list.
    if (stickyBar && root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start' });
  };
  const bindFilter = (btns: NodeListOf<HTMLElement>, attr: string, current: () => string, set: (value: string) => void) =>
    btns.forEach((btn) =>
      btn.addEventListener('click', () => {
        const next = btn.getAttribute(attr) || 'all';
        // A second tap on the active option switches it off (phones hide some "All" buttons).
        set(next === current() ? 'all' : next);
        refresh();
      }),
    );

  screenSelect?.addEventListener('change', refresh);
  bindFilter(orientBtns, 'data-filter-orientation', () => orientation, (v) => (orientation = v));
  bindFilter(aspectBtns, 'data-filter-aspect', () => aspect, (v) => (aspect = v));
  bindFilter(toneBtns, 'data-filter-tone', () => tone, (v) => (tone = v));
  bindFilter(seasonBtns, 'data-filter-season', () => season, (v) => (season = v));
  bindFilter(resBtns, 'data-filter-resolution', () => resolution, (v) => (resolution = v));
  bindFilter(colorBtns, 'data-filter-color', () => colorFamily, (v) => (colorFamily = v));
  bindFilter(catBtns, 'data-filter-category', () => category, (v) => (category = v));

  const setDeskHex = (val: string) => {
    const norm = normalizeHex(val) || '';
    if (norm === deskHex) return;
    deskHex = norm;
    refresh();
  };
  hexPresetBtns.forEach((btn) =>
    btn.addEventListener('click', () => {
      const target = normalizeHex(btn.getAttribute('data-filter-hex-preset')) || '';
      setDeskHex(target === deskHex ? '' : target);
    }),
  );
  hexPicker?.addEventListener('input', () => setDeskHex(hexPicker.value));
  hexInput?.addEventListener('input', () => {
    const raw = hexInput.value.trim();
    if (!raw) setDeskHex('');
    else {
      const norm = normalizeHex(raw);
      if (norm) setDeskHex(norm);
    }
  });
  hexClearBtn?.addEventListener('click', () => setDeskHex(''));

  sortBtns.forEach((btn) =>
    btn.addEventListener('click', () => {
      sortBy = btn.getAttribute('data-sort-btn') || defaultSort;
      refresh();
    }),
  );

  loadMoreBtn?.addEventListener('click', () => {
    visibleLimit += pageSize();
    persistGridState();
    // The cards in the HTML (and the first extra batch) run out, or an earlier fetch of the whole list failed.
    const needsAll = Boolean(allSrc) && (needsWholeList() || (!moreSrc && visibleLimit > matchedCards.length));
    if (moreSrc || needsAll) {
      loadMoreBtn.disabled = true;
      void (needsAll ? fetchAll() : fetchMore()).then(() => {
        loadMoreBtn.disabled = false;
        apply(false, { fromFetchMore: true });
        persistGridState();
      });
      return;
    }
    apply(false, { fromFetchMore: true });
  });

  root.addEventListener('click', (e) => {
    const link = (e.target instanceof Element ? e.target : null)?.closest<HTMLAnchorElement>('.card-link');
    if (!link) return;
    const card = link.closest<HTMLElement>('.card');
    persistGridState(card ? cardSlugOf(card) : undefined);
  });

  window.addEventListener('pagehide', () => {
    if (visibleLimit > pageSize() || window.scrollY > 120) {
      persistGridState();
    }
  });

  tasteResetBtn?.addEventListener('click', () => {
    clearTasteProfile();
    lockedVisibleByBucket.clear();
    if (tasteNoteEl) tasteNoteEl.hidden = true;
    apply(false, { forceRerank: true });
  });

  resetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      // The screen tab on Home is not a filter: someone browsing phone wallpapers on a computer stays there.
      if (!deviceDefault) orientation = 'all';
      aspect = tone = season = resolution = colorFamily = category = 'all';
      deskHex = '';
      sortBy = defaultSort;
      refresh();
    });
  });

  // The screen tabs above the Home gallery (home.ts).
  window.addEventListener('wh-grid-screen', (e) => {
    if (!deviceDefault) return;
    const detail = (e as CustomEvent<{ screen?: string }>).detail;
    screenProfile = isValidScreen(detail?.screen) ? detail.screen : 'desktop';
    orientation = screenProfile === 'phone' ? 'portrait' : 'landscape';
    refresh();
  });

  const navEntry = performance.getEntriesByType?.('navigation')?.[0] as PerformanceNavigationTiming | undefined;
  let pendingRestore: SavedGridState | null = null;
  if (
    shouldRestoreGridState({
      navType: navEntry?.type,
      referrer: document.referrer,
      origin: window.location.origin,
    })
  ) {
    try {
      const candidate = readGridState(sessionStorage, window.location.pathname);
      if (candidate && candidate.filterSig === currentFilterSig()) {
        pendingRestore = candidate;
        if (candidate.limit > visibleLimit) visibleLimit = candidate.limit;
      }
    } catch {}
  }

  const restoreScrollPosition = (saved: SavedGridState) => {
    requestAnimationFrame(() => {
      if (saved.slug) {
        const target = matchedCards.find((c) => !c.hidden && cardSlugOf(c) === saved.slug);
        if (target) {
          const top = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - 96));
          window.scrollTo({ top: saved.scrollY > 0 ? saved.scrollY : top, behavior: 'instant' as ScrollBehavior });
          return;
        }
      }
      if (saved.scrollY > 0) {
        window.scrollTo({ top: saved.scrollY, behavior: 'instant' as ScrollBehavior });
      }
    });
  };

  syncButtons();
  if (allSrc && needsWholeList()) {
    withMore(false);
    if (pendingRestore) {
      const saved = pendingRestore;
      void fetchAll().then(() => {
        apply(false, { fromFetchMore: true });
        restoreScrollPosition(saved);
      });
    }
  } else {
    apply(false);
    if (pendingRestore) {
      const saved = pendingRestore;
      const needsExtra = saved.limit > matchedCards.length && Boolean(moreSrc || allSrc);
      if (needsExtra) {
        const loadExtra = async () => {
          if (moreSrc) await fetchMore();
          apply(false, { fromFetchMore: true });
          if (allSrc && saved.limit > matchedCards.length) {
            await fetchAll();
            apply(false, { fromFetchMore: true });
          }
          restoreScrollPosition(saved);
        };
        void loadExtra();
      } else {
        restoreScrollPosition(saved);
      }
    }
  }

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