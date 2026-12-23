import {
  correctWord,
  filterAndRank,
  matchAutocomplete,
  prepareSearchIndex,
  type DeviceFilter,
  type PreparedSearchItem,
  type SortMode,
  type VocabEntry,
} from '../lib/search-match.mjs';
import { SAVED_KEY, escHtml, getSearchIndexUrl, readStringList, safeHex, type SearchIndexItem } from './shared';
import { isExcludedFromHome, isMangaInkWallpaper, isMotivationItem } from '../lib/wallpaper-predicates.mjs';

const RECENT_SEARCH_KEY = 'wh_recent_searches_v1';
const DEBOUNCE_MS = 90;
const BATCH = 48;

const form = document.getElementById('search-page-form');
const input = document.getElementById('search-page-input') as HTMLInputElement | null;
const status = document.getElementById('search-status');
const results = document.getElementById('search-results');
const emptyBox = document.getElementById('search-empty');
const emptyMsg = document.getElementById('search-empty-msg');
const clearBtn = document.getElementById('search-clear-btn');
const suggestedGrid = document.getElementById('search-suggested');
const deviceBtns = document.querySelectorAll<HTMLButtonElement>('[data-search-device]');
const categoryBtns = document.querySelectorAll<HTMLButtonElement>('[data-search-category]');
const colorBtns = document.querySelectorAll<HTMLButtonElement>('[data-search-color]');
const toggle4kBtn = document.getElementById('search-toggle-4k') as HTMLButtonElement | null;
const toggleAmoledBtn = document.getElementById('search-toggle-amoled') as HTMLButtonElement | null;
const sortSelect = document.getElementById('search-sort') as HTMLSelectElement | null;
const activeWrap = document.getElementById('search-active-wrap');
const activeChips = document.getElementById('search-active-chips');
const clearAllBtn = document.getElementById('search-clear-all');
const suggestBtns = document.querySelectorAll<HTMLElement>('[data-suggest]');
const acWrap = document.getElementById('search-ac-wrap');
const acChips = document.getElementById('search-ac-chips');
const recentWrap = document.getElementById('search-recent-wrap');
const recentChips = document.getElementById('search-recent-chips');
const recentClearBtn = document.getElementById('search-recent-clear');
const moreWrap = document.getElementById('search-more-wrap');
const moreBtn = document.getElementById('search-more');
const filtersToggle = document.getElementById('search-filters-toggle') as HTMLButtonElement | null;
const filtersBadge = document.getElementById('search-filters-badge');
const facetsPanel = document.getElementById('search-facets');

interface PreparedBundle {
  items: PreparedSearchItem[];
  vocab: VocabEntry[];
  words: Map<string, number>;
}

const DEVICE_LABELS: Record<DeviceFilter, string> = {
  all: 'All',
  desktop: 'Desktop',
  ultrawide: 'Ultrawide 21:9',
  dual: 'Dual 32:9',
  phone: 'Phone',
};

const SORT_LABELS: Record<SortMode, string> = {
  best: 'Best match',
  newest: 'Newest',
  resolution: 'Highest resolution',
};

const VALID_DEVICES = new Set<string>(['all', 'desktop', 'ultrawide', 'dual', 'phone']);
const VALID_SORTS = new Set<string>(['best', 'newest', 'resolution']);

if (form && input && status && results) {
  let activeDevice: DeviceFilter = 'all';
  let activeCategory = 'all';
  let activeColor = 'all';
  let activeRes: 'all' | '4k' = 'all';
  let activeAmoled = false;
  let activeSort: SortMode = 'best';

  let indexPromise: Promise<PreparedBundle> | null = null;
  let inputDebounce: ReturnType<typeof setTimeout> | undefined;

  const validCategories = new Set<string>(['all']);
  const categoryLabels = new Map<string, string>();
  categoryBtns.forEach((b) => {
    const slug = (b.getAttribute('data-search-category') || '').toLowerCase();
    if (!slug) return;
    validCategories.add(slug);
    categoryLabels.set(slug, b.getAttribute('data-cat-label') || slug);
  });

  const validColors = new Set<string>(['all']);
  const colorLabels = new Map<string, string>();
  colorBtns.forEach((b) => {
    const id = (b.getAttribute('data-search-color') || '').toLowerCase();
    if (!id) return;
    validColors.add(id);
    colorLabels.set(id, b.getAttribute('data-color-label') || id);
  });

  const indexUrl = form.getAttribute('data-index-url') || getSearchIndexUrl();
  const fetchIndex = () =>
    fetch(indexUrl).then((r) => {
      if (!r.ok) throw new Error('Failed to load index');
      return r.json() as Promise<SearchIndexItem[]>;
    });

  const loadIndex = (): Promise<PreparedBundle> => {
    if (!indexPromise) {
      // One retry for a dropped connection; failures are not cached so the next action retries.
      indexPromise = fetchIndex()
        .catch(() => new Promise((resolve) => setTimeout(resolve, 800)).then(fetchIndex))
        .then((data) => prepareSearchIndex(data));
      indexPromise.catch(() => (indexPromise = null));
    }
    return indexPromise;
  };

  const readRecent = () => readStringList(RECENT_SEARCH_KEY).slice(0, 5);

  const renderRecent = () => {
    if (!recentWrap || !recentChips) return;
    const list = readRecent();
    recentWrap.hidden = list.length === 0 || Boolean(input.value.trim());
    recentChips.innerHTML = list
      .map((term) => `<button type="button" class="filter-pill" data-recent-q="${escHtml(term)}">${escHtml(term)}</button>`)
      .join('');
  };

  const saveRecent = (q: string) => {
    const clean = q.trim();
    if (clean.length < 2) return;
    const next = [clean, ...readRecent().filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
    try {
      localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
    } catch {}
    renderRecent();
  };

  const renderAutocomplete = (vocab: VocabEntry[], raw: string) => {
    if (!acWrap || !acChips) return;
    const matches = matchAutocomplete(vocab, raw, 8);
    acWrap.hidden = matches.length === 0;
    acChips.innerHTML = matches
      .map(
        (m) =>
          `<button type="button" class="filter-pill search-ac-pill" data-ac-term="${escHtml(m.term)}"><span>#${escHtml(m.term)}</span><span class="search-ac-count">(${m.count})</span></button>`,
      )
      .join('');
  };

  const syncControlUi = () => {
    deviceBtns.forEach((b) => {
      const active = (b.getAttribute('data-search-device') || 'all') === activeDevice;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    categoryBtns.forEach((b) => {
      const active = (b.getAttribute('data-search-category') || 'all') === activeCategory;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    colorBtns.forEach((b) => {
      const active = (b.getAttribute('data-search-color') || 'all') === activeColor;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    if (toggle4kBtn) {
      const active = activeRes === '4k';
      toggle4kBtn.classList.toggle('is-active', active);
      toggle4kBtn.setAttribute('aria-pressed', String(active));
    }
    if (toggleAmoledBtn) {
      toggleAmoledBtn.classList.toggle('is-active', activeAmoled);
      toggleAmoledBtn.setAttribute('aria-pressed', String(activeAmoled));
    }
    if (sortSelect) {
      sortSelect.value = activeSort;
    }
    const activeFacetCount =
      (activeDevice !== 'all' ? 1 : 0) +
      (activeCategory !== 'all' ? 1 : 0) +
      (activeColor !== 'all' ? 1 : 0) +
      (activeRes === '4k' ? 1 : 0) +
      (activeAmoled ? 1 : 0) +
      (activeSort !== 'best' ? 1 : 0);
    if (filtersBadge) {
      filtersBadge.textContent = String(activeFacetCount);
      filtersBadge.hidden = activeFacetCount === 0;
    }
    if (filtersToggle) {
      filtersToggle.classList.toggle('has-filters', activeFacetCount > 0);
    }
  };

  if (filtersToggle && facetsPanel) {
    filtersToggle.addEventListener('click', () => {
      const nextOpen = facetsPanel.getAttribute('data-open') !== 'true';
      facetsPanel.setAttribute('data-open', String(nextOpen));
      filtersToggle.setAttribute('aria-expanded', String(nextOpen));
      filtersToggle.classList.toggle('is-active', nextOpen);
    });
  }

  const renderActiveFilters = (query: string) => {
    if (!activeWrap || !activeChips) return;
    const pills: { key: string; label: string }[] = [];
    if (query) pills.push({ key: 'q', label: `Search: "${query}"` });
    if (activeDevice !== 'all') pills.push({ key: 'device', label: `Device: ${DEVICE_LABELS[activeDevice]}` });
    if (activeCategory !== 'all') {
      pills.push({ key: 'category', label: `Category: ${categoryLabels.get(activeCategory) || activeCategory}` });
    }
    if (activeRes === '4k') pills.push({ key: 'res', label: 'Quality: 4K+' });
    if (activeAmoled) pills.push({ key: 'amoled', label: 'AMOLED' });
    if (activeColor !== 'all') {
      pills.push({ key: 'color', label: `Color: ${colorLabels.get(activeColor) || activeColor}` });
    }
    if (activeSort !== 'best') pills.push({ key: 'sort', label: `Sort: ${SORT_LABELS[activeSort]}` });

    activeWrap.hidden = pills.length === 0;
    activeChips.innerHTML = pills
      .map(
        (p) =>
          `<button type="button" class="search-active-chip" data-remove-filter="${escHtml(p.key)}" aria-label="Remove ${escHtml(p.label)}"><span>${escHtml(p.label)}</span><span class="search-active-x" aria-hidden="true">×</span></button>`,
      )
      .join('');
  };

  const updateCategoryCounts = (counts: Map<string, number>, total: number) => {
    categoryBtns.forEach((btn) => {
      const slug = (btn.getAttribute('data-search-category') || 'all').toLowerCase();
      const countEl = btn.querySelector<HTMLElement>('.search-facet-count');
      const n = slug === 'all' ? total : counts.get(slug) || 0;
      if (countEl) countEl.textContent = String(n);
      btn.classList.toggle('is-empty', slug !== 'all' && n === 0);
    });
  };

  const syncUrl = () => {
    const url = new URL(window.location.href);
    const q = input.value.trim();
    if (q) url.searchParams.set('q', q);
    else url.searchParams.delete('q');

    if (activeDevice !== 'all') url.searchParams.set('device', activeDevice);
    else url.searchParams.delete('device');

    if (activeCategory !== 'all') url.searchParams.set('category', activeCategory);
    else url.searchParams.delete('category');

    if (activeColor !== 'all') url.searchParams.set('color', activeColor);
    else url.searchParams.delete('color');

    if (activeRes === '4k') url.searchParams.set('res', '4k');
    else url.searchParams.delete('res');

    if (activeAmoled) url.searchParams.set('amoled', '1');
    else url.searchParams.delete('amoled');

    if (activeSort !== 'best') url.searchParams.set('sort', activeSort);
    else url.searchParams.delete('sort');

    window.history.replaceState({}, '', url);
  };

  const readStateFromUrl = () => {
    const params = new URLSearchParams(window.location.search);
    input.value = params.get('q') || '';

    const rawDevice = (params.get('device') || 'all').toLowerCase();
    if (rawDevice === 'landscape') activeDevice = 'desktop';
    else if (rawDevice === 'portrait') activeDevice = 'phone';
    else if (['32:9', '32-9', '32x9', 'dual-monitor', 'superwide'].includes(rawDevice)) activeDevice = 'dual';
    else activeDevice = VALID_DEVICES.has(rawDevice) ? (rawDevice as DeviceFilter) : 'all';

    const rawCat = (params.get('category') || 'all').toLowerCase();
    activeCategory = validCategories.has(rawCat) ? rawCat : 'all';

    const rawColor = (params.get('color') || 'all').toLowerCase();
    activeColor = validColors.has(rawColor) ? rawColor : 'all';

    const rawRes = (params.get('res') || 'all').toLowerCase();
    activeRes = rawRes === '4k' ? '4k' : 'all';

    const rawAmoled = (params.get('amoled') || '').toLowerCase();
    activeAmoled = rawAmoled === '1' || rawAmoled === 'true';

    const rawSort = (params.get('sort') || 'best').toLowerCase();
    activeSort = VALID_SORTS.has(rawSort) ? (rawSort as SortMode) : 'best';

    syncControlUi();
  };

  const renderCards = (items: SearchIndexItem[]) => {
    const savedSet = new Set(readStringList(SAVED_KEY));
    return items
      .map((item) => {
        const thumbH = Math.round((600 * item.height) / item.width);
        const badge = item.tier ? `<span class="badge badge-res">${escHtml(item.tier)}</span>` : '';
        const isSaved = savedSet.has(item.slug);
        const dlHref = item.dl ? item.thumb.replace(/thumb\.webp$/, item.dl) : item.thumb.replace(/thumb\.webp$/, 'preview.webp');
        return `
          <article class="card" style="background:${safeHex(item.color)};--r:${Math.ceil((200 * item.height) / item.width)}">
            <a class="card-link" href="/wallpaper/${encodeURIComponent(item.slug)}/" aria-label="${escHtml(item.title)}">
              <img src="${escHtml(item.thumb)}" alt="${escHtml(item.title)}" width="600" height="${thumbH}" loading="lazy" decoding="async" />
              <span class="card-badges" aria-hidden="true">${badge}</span>
              <span class="card-overlay">
                <span class="card-title">${escHtml(item.title)}</span>
                <span class="card-sub">${escHtml(item.category)} · ${item.width}×${item.height}</span>
              </span>
            </a>
            <button
              type="button"
              class="card-preview-btn"
              data-quick-preview
              data-qp-slug="${escHtml(item.slug)}"
              data-qp-color="${escHtml(safeHex(item.color).slice(1))}"
              data-qp-src="${escHtml(item.thumb.replace(/thumb\.webp$/, 'preview.webp'))}"
              data-qp-title="${escHtml(item.title)}"
              data-qp-url="/wallpaper/${encodeURIComponent(item.slug)}/"
              data-qp-dl="${escHtml(dlHref)}"
              data-qp-dim="${item.width}×${item.height}"
              aria-label="Quick preview ${escHtml(item.title)}"
              title="Quick preview"
            >
              <svg width="15" height="15" aria-hidden="true"><use href="#ic-eye" /></svg>
            </button>
            <button
              type="button"
              class="card-save-btn${isSaved ? ' is-saved' : ''}"
              data-quick-save="${escHtml(item.slug)}"
              aria-pressed="${isSaved ? 'true' : 'false'}"
              aria-label="${isSaved ? 'Remove from saved' : 'Save wallpaper'}"
              title="Save to bookmarks"
            >
              <svg width="15" height="15" fill="none" aria-hidden="true"><use href="#ic-bookmark" /></svg>
            </button>
          </article>
        `;
      })
      .join('');
  };

  let pending: SearchIndexItem[] = [];
  const showBatch = () => {
    results.setAttribute('data-grid-container', '');
    results.insertAdjacentHTML('beforeend', renderCards(pending.slice(0, BATCH)));
    pending = pending.slice(BATCH);
    if (moreWrap) moreWrap.hidden = pending.length === 0;
  };
  moreBtn?.addEventListener('click', showBatch);

  const render = (items: SearchIndexItem[], query: string, allPrepared: PreparedSearchItem[]) => {
    const notes: string[] = [];
    if (activeDevice !== 'all') notes.push(DEVICE_LABELS[activeDevice]);
    if (activeCategory !== 'all') notes.push(categoryLabels.get(activeCategory) || activeCategory);
    if (activeRes === '4k') notes.push('4K+');
    if (activeAmoled) notes.push('AMOLED');
    if (activeColor !== 'all') notes.push(colorLabels.get(activeColor) || activeColor);
    const noteStr = notes.length ? ` (${notes.join(', ')})` : '';

    // With a query typed and results shown, starter chips stay out of the way on phones.
    const popular = document.getElementById('search-popular-wrap');
    if (popular) popular.hidden = Boolean(query) && items.length > 0;
    if (recentWrap) recentWrap.hidden = Boolean(query) || readRecent().length === 0;

    if (!query) {
      status.textContent = `Showing ${items.length} ${items.length === 1 ? 'wallpaper' : 'wallpapers'}${noteStr}. Type to filter instantly.`;
    } else {
      status.textContent =
        items.length === 0
          ? `No wallpapers matched "${query}"${noteStr}.`
          : `Found ${items.length} ${items.length === 1 ? 'wallpaper' : 'wallpapers'} for "${query}"${noteStr}.`;
    }

    if (items.length === 0 && emptyBox && suggestedGrid) {
      results.innerHTML = '';
      pending = [];
      if (moreWrap) moreWrap.hidden = true;
      emptyBox.hidden = false;
      if (emptyMsg) {
        emptyMsg.innerHTML = `Try loosening a filter, using a broader word (mountain, space, minimal, forest), or <a href="/create/">make your own →</a>`;
      }
      const ql = query.toLowerCase();
      const wantPhone = activeDevice === 'phone' || /\b(phone|iphone|android|samsung|galaxy|pixel|mobile|vertical)\b/.test(ql);
      const wantDesk = activeDevice === 'desktop' || activeDevice === 'ultrawide' || activeDevice === 'dual' || /\b(desktop|4k|ultrawide|dual|mac|monitor|g9)\b/.test(ql);
      const wantDark = activeAmoled || activeColor === 'black' || /\b(dark|black|amoled|oled|night)\b/.test(ql);
      const safePrepared = allPrepared.filter(
        (p) => !isMotivationItem(p.item) && !isExcludedFromHome(p.item) && !isMangaInkWallpaper(p.item),
      );
      let pool = safePrepared;
      if (wantPhone) pool = pool.filter((p) => p.item.orientation === 'portrait');
      else if (wantDesk) pool = pool.filter((p) => p.item.orientation === 'landscape');
      if (wantDark) {
        const darkPool = pool.filter((p) => p.isAmoled || p.familyLower === 'black' || p.categoryLower === 'dark');
        if (darkPool.length >= 3) pool = darkPool;
      }
      if (pool.length < 3) pool = safePrepared;
      suggestedGrid.innerHTML = renderCards(pool.slice(0, 6).map((p) => p.item));
    } else {
      if (emptyBox) emptyBox.hidden = true;
      results.innerHTML = '';
      pending = items;
      showBatch();
    }
  };

  let runCounter = 0;
  const runSearch = async () => {
    const seq = ++runCounter;
    const query = input.value.trim();
    renderActiveFilters(query);

    try {
      const bundle = await loadIndex();
      if (seq !== runCounter) return;

      renderAutocomplete(bundle.vocab, query);

      const baseState = {
        device: activeDevice,
        category: activeCategory,
        color: activeColor,
        res: activeRes,
        amoled: activeAmoled,
        sort: activeSort,
      };

      let ranked = filterAndRank(bundle.items, { ...baseState, query });
      let corrected = '';

      // Nothing found: try catalog words the mistyped query most likely meant.
      if (query && ranked.items.length === 0) {
        const fixed = query
          .toLowerCase()
          .split(/\s+/)
          .map((term) => correctWord(term, bundle.words) || term)
          .join(' ');
        if (fixed !== query.toLowerCase()) {
          const retry = filterAndRank(bundle.items, { ...baseState, query: fixed });
          if (retry.items.length > 0) {
            ranked = retry;
            corrected = fixed;
          }
        }
      }

      updateCategoryCounts(ranked.categoryCounts, ranked.totalBeforeCategory);
      render(ranked.items, corrected || query, bundle.items);
      if (corrected) status.textContent = `No match for "${query}". ${status.textContent}`;
    } catch {
      status.textContent = 'Search could not load. Check your connection and press Search to try again.';
      results.innerHTML = '';
    }
  };

  const clearAllFilters = (focusInput = false) => {
    if (inputDebounce) clearTimeout(inputDebounce);
    input.value = '';
    activeDevice = 'all';
    activeCategory = 'all';
    activeColor = 'all';
    activeRes = 'all';
    activeAmoled = false;
    activeSort = 'best';
    syncControlUi();
    syncUrl();
    void runSearch();
    if (focusInput) input.focus();
  };

  clearBtn?.addEventListener('click', () => clearAllFilters(true));
  clearAllBtn?.addEventListener('click', () => clearAllFilters(false));

  activeChips?.addEventListener('click', (e) => {
    const btn = (e.target instanceof Element ? e.target : null)?.closest<HTMLElement>('[data-remove-filter]');
    if (!btn) return;
    const key = btn.getAttribute('data-remove-filter');
    if (key === 'q') input.value = '';
    else if (key === 'device') activeDevice = 'all';
    else if (key === 'category') activeCategory = 'all';
    else if (key === 'color') activeColor = 'all';
    else if (key === 'res') activeRes = 'all';
    else if (key === 'amoled') activeAmoled = false;
    else if (key === 'sort') activeSort = 'best';
    syncControlUi();
    syncUrl();
    void runSearch();
  });

  input.addEventListener('input', () => {
    if (inputDebounce) clearTimeout(inputDebounce);
    inputDebounce = setTimeout(() => {
      syncUrl();
      void runSearch();
    }, DEBOUNCE_MS);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (inputDebounce) clearTimeout(inputDebounce);
    saveRecent(input.value);
    syncUrl();
    void runSearch();
  });

  acChips?.addEventListener('click', (e) => {
    const btn = (e.target instanceof Element ? e.target : null)?.closest<HTMLElement>('[data-ac-term]');
    if (!btn) return;
    const term = btn.getAttribute('data-ac-term') || '';
    input.value = term;
    saveRecent(term);
    syncUrl();
    void runSearch();
  });

  recentChips?.addEventListener('click', (e) => {
    const btn = (e.target instanceof Element ? e.target : null)?.closest<HTMLElement>('[data-recent-q]');
    if (!btn) return;
    const term = btn.getAttribute('data-recent-q') || '';
    input.value = term;
    syncUrl();
    void runSearch();
  });

  recentClearBtn?.addEventListener('click', () => {
    try {
      localStorage.removeItem(RECENT_SEARCH_KEY);
    } catch {}
    renderRecent();
  });

  deviceBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = (btn.getAttribute('data-search-device') || 'all') as DeviceFilter;
      activeDevice = VALID_DEVICES.has(next) ? next : 'all';
      syncControlUi();
      syncUrl();
      void runSearch();
    });
  });

  categoryBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = (btn.getAttribute('data-search-category') || 'all').toLowerCase();
      activeCategory = activeCategory === next && next !== 'all' ? 'all' : next;
      syncControlUi();
      syncUrl();
      void runSearch();
    });
  });

  colorBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = (btn.getAttribute('data-search-color') || 'all').toLowerCase();
      activeColor = activeColor === next && next !== 'all' ? 'all' : next;
      syncControlUi();
      syncUrl();
      void runSearch();
    });
  });

  toggle4kBtn?.addEventListener('click', () => {
    activeRes = activeRes === '4k' ? 'all' : '4k';
    syncControlUi();
    syncUrl();
    void runSearch();
  });

  toggleAmoledBtn?.addEventListener('click', () => {
    activeAmoled = !activeAmoled;
    syncControlUi();
    syncUrl();
    void runSearch();
  });

  sortSelect?.addEventListener('change', () => {
    const next = sortSelect.value as SortMode;
    activeSort = VALID_SORTS.has(next) ? next : 'best';
    syncControlUi();
    syncUrl();
    void runSearch();
  });

  suggestBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const term = btn.getAttribute('data-suggest') || '';
      input.value = term;
      saveRecent(term);
      syncUrl();
      void runSearch();
      input.focus();
    });
  });

  window.addEventListener('popstate', () => {
    readStateFromUrl();
    void runSearch();
  });

  readStateFromUrl();
  renderRecent();
  void runSearch();
}
