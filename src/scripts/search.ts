import { limitSearchQuery } from '../lib/search-match.mjs';
import type { DeviceFilter, SearchFilterState, SortMode } from '../lib/search-match.mjs';
import { closeMatches, closestNote, closestSearches, countLabel, loadSearchBundle, matchAutocomplete, relatedLink, relaxFilters, runSearchQuery, screenOf, type SearchBundle } from './search-client';
import { SAVED_KEY, escHtml, quickDownloadSize, readStringList, safeHex, visitorScreen, type SearchIndexItem } from './shared';
import { isExcludedFromHome, isMangaInkWallpaper, isMotivationItem } from '../lib/wallpaper-predicates.mjs';
import { bestPaletteDeltaE, DEFAULT_HEX_MAX_DELTA_E, normalizeHex } from '../lib/color-match';
import { readFilterParam, writeSearchParams } from '../lib/search-url.mjs';
import { sanitizeSafeUrl } from '../lib/tool-hardening';
import {
  createDiscoverySetupController,
  isSafeDiscoveryItem,
  resolveSafePreviewUrl,
  resolveSearchDownloadUrl,
} from './discovery-setup';

const RECENT_SEARCH_KEY = 'wh_recent_searches_v1';
const DEBOUNCE_MS = 90;
const BATCH = 48;
/** Cards on the first screen of a phone. They load before the rest of the list. */
const LEAD_CARDS = 4;
const CLOSE_LIMIT = 12;
const PLACE_SAVE_MS = 200;

const form = document.getElementById('search-page-form');
const input = document.getElementById('search-page-input') as HTMLInputElement | null;
const status = document.getElementById('search-status');
const results = document.getElementById('search-results');
const emptyBox = document.getElementById('search-empty');
const emptyMsg = document.getElementById('search-empty-msg');
const clearBtn = document.getElementById('search-clear-btn');
const suggestedTitle = document.getElementById('search-suggested-title');
const suggestedGrid = document.getElementById('search-suggested');
const closestChips = document.getElementById('search-closest');
const keepQueryBtn = document.getElementById('search-keep-query') as HTMLButtonElement | null;
const dropMoodBtn = document.getElementById('search-drop-mood') as HTMLButtonElement | null;
const closeBox = document.getElementById('search-close');
const closeTitle = document.getElementById('search-close-title');
const closeGrid = document.getElementById('search-close-grid');
const relatedWrap = document.getElementById('search-related');
const deviceBtns = document.querySelectorAll<HTMLButtonElement>('[data-search-device]');
const categoryBtns = document.querySelectorAll<HTMLButtonElement>('[data-search-category]');
const moodBtns = document.querySelectorAll<HTMLButtonElement>('[data-search-mood]');
const colorBtns = document.querySelectorAll<HTMLButtonElement>('[data-search-color]');
const hexPicker = document.getElementById('search-hex-picker') as HTMLInputElement | null;
const hexInput = document.getElementById('search-hex-input') as HTMLInputElement | null;
const hexPresetBtns = document.querySelectorAll<HTMLButtonElement>('[data-search-hex]');
const hexClearBtn = document.getElementById('search-hex-clear') as HTMLButtonElement | null;
const toneBtns = document.querySelectorAll<HTMLButtonElement>('[data-search-tone]');
const seasonSelect = document.getElementById('search-season') as HTMLSelectElement | null;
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

type ToneFilter = 'all' | 'dark' | 'light';

const DEVICE_LABELS: Record<DeviceFilter, string> = {
  all: 'All',
  desktop: 'Desktop',
  ultrawide: 'Ultrawide 21:9',
  dual: 'Dual 32:9',
  triple: 'Triple 48:9',
  phone: 'Phone',
};

const TONE_LABELS: Record<ToneFilter, string> = { all: 'Any', dark: 'Dark', light: 'Light' };

/** How the status line names the visitor's own screen. */
const SCREEN_NAMES: Record<string, string> = { phone: 'phone', desktop: 'desktop', ultrawide: 'ultrawide monitor', dual: 'dual monitors', triple: 'triple monitors' };

const SORT_LABELS: Record<SortMode, string> = {
  best: 'Best match',
  newest: 'Newest',
  resolution: 'Highest resolution',
};

const VALID_DEVICES = new Set<string>(['all', 'desktop', 'ultrawide', 'dual', 'triple', 'phone']);
const VALID_SORTS = new Set<string>(['best', 'newest', 'resolution']);

if (form && input && status && results) {
  let activeDevice: DeviceFilter = 'all';
  let activeCategory = 'all';
  let activeMood = 'all';
  let activeColor = 'all';
  let activeHex = '';
  let activeRes: 'all' | '4k' = 'all';
  let activeAmoled = false;
  let activeTone: ToneFilter = 'all';
  let activeSeason = 'all';
  let activeSort: SortMode = 'best';

  let inputDebounce: ReturnType<typeof setTimeout> | undefined;

  const validCategories = new Set<string>(['all']);
  const categoryLabels = new Map<string, string>();
  categoryBtns.forEach((b) => {
    const slug = (b.getAttribute('data-search-category') || '').toLowerCase();
    if (!slug) return;
    validCategories.add(slug);
    categoryLabels.set(slug, b.getAttribute('data-cat-label') || slug);
  });

  const moodLabels = new Map<string, string>();
  moodBtns.forEach((b) => moodLabels.set(b.getAttribute('data-search-mood') || 'all', b.getAttribute('data-mood-label') || ''));

  const validColors = new Set<string>(['all']);
  const colorLabels = new Map<string, string>();
  colorBtns.forEach((b) => {
    const id = (b.getAttribute('data-search-color') || '').toLowerCase();
    if (!id) return;
    validColors.add(id);
    colorLabels.set(id, b.getAttribute('data-color-label') || id);
  });

  const seasonLabels = new Map<string, string>();
  for (const o of seasonSelect?.options || []) if (o.value !== 'all') seasonLabels.set(o.value, o.text);

  const readRecent = () => readStringList(RECENT_SEARCH_KEY).slice(0, 5).map(q => limitSearchQuery(q));
  const displayTerm = (q: string) => {
    // Leave room for the result count and filters. The field retains the full query.
    const max = matchMedia('(max-width: 640px)').matches ? 22 : 60;
    return q.length > max ? limitSearchQuery(q, max - 1) + '…' : q;
  };
  const readQuery = () => {
    const value = limitSearchQuery(input.value);
    if (value !== input.value) input.value = value;
    return value.trim();
  };

  const renderRecent = () => {
    if (!recentWrap || !recentChips) return;
    const list = readRecent();
    recentWrap.hidden = list.length === 0 || Boolean(input.value.trim());
    recentChips.innerHTML = list
      .map((term) => `<button type="button" class="filter-pill" data-recent-q="${escHtml(term)}">${escHtml(term)}</button>`)
      .join('');
  };

  const saveRecent = (q: string) => {
    const clean = limitSearchQuery(q.trim());
    if (clean.length < 2) return;
    const next = [clean, ...readRecent().filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
    try {
      localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
    } catch {}
    renderRecent();
  };

  const distance = (item: Pick<SearchIndexItem, 'color' | 'palette'>) =>
    bestPaletteDeltaE(activeHex, [item.color, ...(item.palette ?? []).map((h) => '#' + h)]);
  const renderAutocomplete = (bundle: SearchBundle, state: SearchFilterState) => {
    if (!acWrap || !acChips) return;
    const matches = [];
    for (const {term} of matchAutocomplete(bundle.vocab, state.query || '', 8)) {
      const {ranked, corrected} = runSearchQuery(bundle, {...state, query: term});
      const count = ranked.items.length;
      if (!count || corrected) continue;
      matches.push(`<button type="button" class="filter-pill search-ac-pill" data-ac-term="${escHtml(term)}"><span>${escHtml(term)}</span><span class="search-ac-count">(${count})</span></button>`);
      if (matches.length === 3) break;
    }
    acWrap.hidden = !matches.length;
    acChips.innerHTML = matches.join('');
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
    moodBtns.forEach((b) => {
      const active = (b.getAttribute('data-search-mood') || 'all') === activeMood;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    colorBtns.forEach((b) => {
      const active = (b.getAttribute('data-search-color') || 'all') === activeColor;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    hexPresetBtns.forEach((b) => {
      const active = Boolean(activeHex) && (b.getAttribute('data-search-hex') || '').toLowerCase() === activeHex;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    if (hexPicker && activeHex) hexPicker.value = activeHex;
    if (hexInput && document.activeElement !== hexInput) hexInput.value = activeHex ? activeHex.toUpperCase() : '';
    if (hexClearBtn) hexClearBtn.hidden = !activeHex;
    toneBtns.forEach((b) => {
      const active = b.getAttribute('data-search-tone') === activeTone;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    if (seasonSelect) {
      seasonSelect.value = activeSeason;
      seasonSelect.classList.toggle('is-active', activeSeason !== 'all');
    }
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
      (activeMood !== 'all' ? 1 : 0) +
      (activeColor !== 'all' ? 1 : 0) +
      (activeHex ? 1 : 0) +
      (activeRes === '4k' ? 1 : 0) +
      (activeAmoled ? 1 : 0) +
      (activeTone !== 'all' ? 1 : 0) +
      (activeSeason !== 'all' ? 1 : 0) +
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

  const closeFilters = () => {
    if (filtersToggle?.getAttribute('aria-expanded') === 'true') {
      filtersToggle.click();
      filtersToggle.focus();
    }
  };
  document.getElementById('search-done')?.addEventListener('click', closeFilters);
  facetsPanel?.addEventListener('keydown', e => { if (e.key === 'Escape') closeFilters(); });

  type FilterPill = { key: string; label: string };
  const activeFilterPills = (): FilterPill[] => {
    const pills: FilterPill[] = [];
    if (activeDevice !== 'all') pills.push({ key: 'device', label: `Device: ${DEVICE_LABELS[activeDevice]}` });
    if (activeCategory !== 'all') {
      pills.push({ key: 'category', label: `Category: ${categoryLabels.get(activeCategory) || activeCategory}` });
    }
    if (activeMood !== 'all') pills.push({ key: 'mood', label: `Mood: ${moodLabels.get(activeMood) || activeMood}` });
    if (activeRes === '4k') pills.push({ key: 'res', label: 'Quality: 4K+' });
    if (activeAmoled) pills.push({ key: 'amoled', label: 'AMOLED' });
    if (activeColor !== 'all') {
      pills.push({ key: 'color', label: `Color: ${colorLabels.get(activeColor) || activeColor}` });
    }
    if (activeHex) pills.push({ key: 'hex', label: `Desk LED: ${activeHex.toUpperCase()}` });
    if (activeTone !== 'all') pills.push({ key: 'tone', label: `Tone: ${TONE_LABELS[activeTone]}` });
    if (activeSeason !== 'all') pills.push({ key: 'season', label: `Season: ${seasonLabels.get(activeSeason) || activeSeason}` });
    return pills;
  };

  const renderActiveFilters = () => {
    if (!activeWrap || !activeChips) return;
    const pills = activeFilterPills();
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

  const updateMoodCounts = (counts: Map<string, number>, total: number) => {
    moodBtns.forEach((btn) => {
      const id = btn.getAttribute('data-search-mood') || 'all';
      const n = id === 'all' ? total : counts.get(id) || 0;
      const countEl = btn.querySelector<HTMLElement>('.search-facet-count');
      if (countEl) countEl.textContent = String(n);
      btn.classList.toggle('is-empty', id !== 'all' && n === 0);
    });
  };

  /**
   * How much of the list was open and how far down it the visitor was. It lives in this history entry only
   * (no storage), so Back and reload find it and a new search starts without it.
   */
  type Place = { shown: number; offset: number };
  let shown = 0;
  let placeTimer: ReturnType<typeof setTimeout> | undefined;
  // False while results are loading: the short page must not overwrite the place being restored.
  let placeReady = false;

  /**
   * Distance from the top of the results, so an open filter panel above them does not matter.
   * An empty list is not displayed and has no position, so then the box around it is measured.
   */
  const listOffset = () => Math.round(-(shown ? results : results.parentElement!).getBoundingClientRect().top);

  const readPlace = (): Place | null => {
    const place = window.history.state?.searchPlace;
    return Number.isInteger(place?.shown) && place.shown >= 0 && Number.isFinite(place.offset) ? place : null;
  };

  const savePlace = () => {
    if (placeTimer) clearTimeout(placeTimer);
    if (!placeReady) return;
    const offset = listOffset();
    const old = readPlace();
    if (old?.shown === shown && old.offset === offset) return;
    try {
      window.history.replaceState({ ...window.history.state, searchPlace: { shown, offset } }, '');
    } catch {} // Safari limits how often the history may change.
  };

  const scrollToTop = (top: number) => window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });

  let typingEntry = false;
  /**
   * Put the search into the address bar. Every finished step (search, filter, chip) is one Back step;
   * a word being typed is one step too, not one per letter.
   */
  const syncUrl = (typing = false) => {
    const url = new URL(window.location.href);
    const values: Record<string, string> = {
      q: readQuery(),
      device: activeDevice === 'all' ? '' : activeDevice,
      category: activeCategory === 'all' ? '' : activeCategory,
      mood: activeMood === 'all' ? '' : activeMood,
      color: activeColor === 'all' ? '' : activeColor,
      hex: activeHex ? activeHex.slice(1) : '',
      res: activeRes === '4k' ? '4k' : '',
      amoled: activeAmoled ? '1' : '',
      tone: activeTone === 'all' ? '' : activeTone,
      season: activeSeason === 'all' ? '' : activeSeason,
      sort: activeSort === 'best' ? '' : activeSort,
    };
    writeSearchParams(url, values);
    const same = url.searchParams.toString() === new URLSearchParams(window.location.search).toString();
    const sameEntry = typing && typingEntry;
    typingEntry = typing && (typingEntry || !same);
    if (same) return;
    savePlace();
    if (sameEntry) window.history.replaceState({}, '', url);
    else window.history.pushState({}, '', url);
  };

  /** A filter, chip or button changed the search. */
  const applyStep = () => {
    if (inputDebounce) clearTimeout(inputDebounce);
    syncControlUi();
    syncUrl();
    void runSearch();
  };

  /** Rapid continuous inputs (typing or dragging the color picker) coalesce into one history step. */
  const applyDebouncedStep = () => {
    syncControlUi();
    if (inputDebounce) clearTimeout(inputDebounce);
    inputDebounce = setTimeout(() => {
      syncUrl(true);
      void runSearch();
    }, DEBOUNCE_MS);
  };

  const readStateFromUrl = () => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('q') || '';
    input.value = limitSearchQuery(raw);
    if (input.value !== raw || params.getAll('q').length > 1) {
      const url = new URL(window.location.href);
      url.searchParams.set('q', input.value);
      window.history.replaceState(window.history.state, '', url);
    }

    const rawDevice = (params.get('device') || params.get('screen') || params.get('orient') || 'all').toLowerCase();
    if (rawDevice === 'landscape') activeDevice = 'desktop';
    else if (rawDevice === 'portrait') activeDevice = 'phone';
    else if (['32:9', '32-9', '32x9', 'dual-monitor', 'superwide'].includes(rawDevice)) activeDevice = 'dual';
    else if (['48:9', '48-9', '48x9', 'triple-monitor'].includes(rawDevice)) activeDevice = 'triple';
    else activeDevice = VALID_DEVICES.has(rawDevice) ? (rawDevice as DeviceFilter) : 'all';

    const rawCat = (params.get('category') || params.get('cat') || 'all').toLowerCase();
    activeCategory = validCategories.has(rawCat) ? rawCat : 'all';

    activeMood = readFilterParam(params, 'mood', moodLabels);

    const rawColor = (params.get('color') || 'all').toLowerCase();
    activeColor = validColors.has(rawColor) ? rawColor : 'all';

    activeHex = normalizeHex(params.get('hex')) || '';

    const rawRes = (params.get('res') || 'all').toLowerCase();
    activeRes = rawRes === '4k' ? '4k' : 'all';

    const rawAmoled = (params.get('amoled') || '').toLowerCase();
    activeAmoled = rawAmoled === '1' || rawAmoled === 'true';

    const rawTone = (params.get('tone') || 'all').toLowerCase();
    activeTone = rawTone === 'dark' || rawTone === 'light' ? rawTone : 'all';

    const rawSeason = (params.get('season') || 'all').toLowerCase();
    activeSeason = seasonLabels.has(rawSeason) ? rawSeason : 'all';

    const rawSort = (params.get('sort') || 'best').toLowerCase();
    activeSort = VALID_SORTS.has(rawSort) ? (rawSort as SortMode) : 'best';

    syncControlUi();
  };

  const renderedSearchItems = new Map<string, SearchIndexItem>();
  const setupController = createDiscoverySetupController({
    statusHost: document.getElementById('search-setup-status'),
    getFallbackFocus: () => input,
  });

  const renderCards = (items: SearchIndexItem[], lead = 0) => {
    const savedSet = new Set(readStringList(SAVED_KEY));
    return items
      .filter((item) => isSafeDiscoveryItem(item))
      .map((item, i) => {
        renderedSearchItems.set(item.slug, item);
        const safeWidth = Math.max(1, item.width);
        const thumbH = Math.round((600 * item.height) / safeWidth);
        const badge =
          (item.tier ? `<span class="badge badge-res">${escHtml(item.tier)}</span>` : '') +
          (item.oled && item.oled >= 45 ? `<span class="badge badge-oled">${item.oled}% OLED</span>` : '');
        const isSaved = savedSet.has(item.slug);
        const safeThumb = sanitizeSafeUrl(item.thumb);
        const safePreview = sanitizeSafeUrl(item.thumb.replace(/thumb\.webp$/, 'preview.webp')) || safeThumb;
        const dlHref =
          sanitizeSafeUrl(item.dl ? item.thumb.replace(/thumb\.webp$/, item.dl) : item.thumb.replace(/thumb\.webp$/, 'preview.webp')) ||
          safePreview;
        return `
          <article class="card search-card" data-slug="${escHtml(item.slug)}" style="--r:${Math.ceil((200 * item.height) / safeWidth)}">
            <a class="card-link" href="/wallpaper/${encodeURIComponent(item.slug)}/" aria-label="${escHtml(item.title)}" style="background:${safeHex(item.color)}">
              <picture style="display:contents">
                <source srcset="${escHtml(safeThumb.replace(/\.webp$/, '.avif'))}" type="image/avif" />
                <img class="card-img" src="${escHtml(safeThumb)}" alt="${escHtml(item.title)}" width="600" height="${thumbH}" ${i < lead ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />
              </picture>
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
              data-qp-src="${escHtml(safePreview)}"
              data-qp-title="${escHtml(item.title)}"
              data-qp-url="/wallpaper/${encodeURIComponent(item.slug)}/"
              data-qp-dl="${escHtml(dlHref)}"
              data-qp-dim="${escHtml(quickDownloadSize(item))}"
              aria-label="Quick preview ${escHtml(item.title)}"
              title="Quick preview"
            >
              <svg width="15" height="15" aria-hidden="true"><use href="#ic-eye" /></svg>
            </button>
            <div class="search-card-bar">
              <button
                type="button"
                class="search-setup-btn"
                data-screen-setup="${escHtml(item.slug)}"
                aria-haspopup="dialog"
                aria-label="Screen preview for ${escHtml(item.title)}"
                aria-description="Live Setup Preview"
              >
                <svg class="search-setup-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="2" y="4" width="14" height="10" rx="1.8" />
                  <path d="M6.5 17.5h5M9 14v3.5" />
                  <rect x="16.5" y="9" width="5.5" height="10.5" rx="1.3" />
                  <path d="M18.6 17.5h1.3" />
                </svg>
                <span class="search-setup-label">Screen preview</span>
              </button>
              <button
                type="button"
                class="card-save-btn search-card-save${isSaved ? ' is-saved' : ''}"
                data-quick-save="${escHtml(item.slug)}"
                aria-pressed="${isSaved ? 'true' : 'false'}"
                aria-label="${isSaved ? `Remove ${escHtml(item.title)} from saved` : `Save ${escHtml(item.title)}`}"
                title="Save to bookmarks"
              >
                <svg width="16" height="16" fill="none" aria-hidden="true"><use href="#ic-bookmark" /></svg>
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  };

  document.querySelector('.search-stage')?.addEventListener('click', (e) => {
    const btn = (e.target instanceof Element ? e.target : null)?.closest<HTMLButtonElement>('[data-screen-setup]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const slug = btn.getAttribute('data-screen-setup') || '';
    const item = renderedSearchItems.get(slug);
    if (!item || !isSafeDiscoveryItem(item)) return;
    const previewUrl = resolveSafePreviewUrl(item.thumb.replace(/thumb\.webp$/, 'preview.webp'));
    const downloadUrl = resolveSearchDownloadUrl(item.thumb, item.dl);
    const [dlW, dlH] = item.dlSize ?? [item.width, item.height];
    void setupController.open({
      slug: item.slug,
      title: item.title,
      category: item.category,
      tags: item.tags,
      width: item.width,
      height: item.height,
      previewUrl,
      downloadUrl,
      downloadWidth: dlW,
      downloadHeight: dlH,
      trigger: btn,
    });
  });

  let pending: SearchIndexItem[] = [];
  const showBatch = (size = BATCH, lead = 0) => {
    results.setAttribute('data-grid-container', '');
    results.insertAdjacentHTML('beforeend', renderCards(pending.slice(0, size), lead));
    shown += Math.min(size, pending.length);
    pending = pending.slice(size);
    if (moreWrap) moreWrap.hidden = pending.length === 0;
  };
  moreBtn?.addEventListener('click', () => {
    showBatch();
    savePlace();
  });

  /** The second group under a short list of full matches; the count above never includes it. */
  const renderCloseMatches = (close: ReturnType<typeof closeMatches>) => {
    if (!closeBox || !closeTitle || !closeGrid) return;
    closeBox.hidden = !close;
    closeTitle.textContent = close ? close.title : 'Close matches';
    closeGrid.innerHTML = close ? renderCards(close.items.slice(0, CLOSE_LIMIT)) : '';
  };

  const render = (items: SearchIndexItem[], query: string, bundle: SearchBundle, state: SearchFilterState, fitFirst: boolean, size: number, lead: number) => {
    shown = 0;
    setupController.cancelPending();
    renderedSearchItems.clear();
    const notes: string[] = [];
    if (activeDevice !== 'all') notes.push(DEVICE_LABELS[activeDevice]);
    if (activeCategory !== 'all') notes.push(categoryLabels.get(activeCategory) || activeCategory);
    if (activeMood !== 'all') notes.push(moodLabels.get(activeMood) || activeMood);
    if (activeRes === '4k') notes.push('4K+');
    if (activeAmoled) notes.push('AMOLED');
    if (activeColor !== 'all') notes.push(colorLabels.get(activeColor) || activeColor);
    if (activeHex) notes.push(`Desk LED ${activeHex.toUpperCase()}`);
    if (activeTone !== 'all') notes.push(TONE_LABELS[activeTone]);
    if (activeSeason !== 'all') notes.push(seasonLabels.get(activeSeason) || activeSeason);
    const noteStr = notes.length ? ` (${notes.join(', ')})` : '';

    // Reuse the starter row for matches or recent searches without moving the filters.
    const popular = document.getElementById('search-popular-wrap');
    if (popular) popular.hidden = Boolean(acWrap && !acWrap.hidden);
    if (recentWrap) recentWrap.hidden = Boolean(query) || readRecent().length === 0;

    const displayQuery = displayTerm(query);
    const screen = visitorScreen();
    const fits = (item: SearchIndexItem) => screenOf(item) === screen;
    const fitNote =
      fitFirst && SCREEN_NAMES[screen] && items.some(fits) && !items.every(fits) ? ` Best fits for your ${SCREEN_NAMES[screen]} come first.` : '';
    if (items.length === 0) {
      status.textContent = displayQuery ? `No wallpapers matched "${displayQuery}"${noteStr}.` : `No wallpapers matched these filters${noteStr}.`;
    } else {
      status.textContent = `${countLabel(items.length)}${displayQuery ? ` for "${displayQuery}"` : ''}${noteStr}.${fitNote}`;
    }

    renderCloseMatches(query && items.length ? closeMatches(bundle, { ...state, query }, items) : null);

    if (items.length === 0 && emptyBox && suggestedGrid) {
      results.innerHTML = '';
      pending = [];
      if (moreWrap) moreWrap.hidden = true;
      emptyBox.hidden = false;

      const { options, withoutFilters } = query ? closestSearches(bundle, state) : { options: [], withoutFilters: 0 };
      if (keepQueryBtn) {
        keepQueryBtn.hidden = withoutFilters === 0;
        if (withoutFilters > 0) keepQueryBtn.textContent = `Show ${countLabel(withoutFilters)} for "${displayQuery}" without filters`;
      }
      const withoutMood = activeMood === 'all' ? 0 : runSearchQuery(bundle, { ...state, mood: 'all' }).ranked.items.length;
      if (dropMoodBtn) {
        dropMoodBtn.hidden = withoutMood === 0;
        dropMoodBtn.textContent = `Show ${countLabel(withoutMood)} without ${moodLabels.get(activeMood) || 'this mood'}`;
      }
      const filterPills = activeFilterPills();
      // The words alone do have pictures (or there are none), so the filters are the reason.
      const relaxed = filterPills.length && (!query || withoutFilters > 0) ? relaxFilters(bundle, state) : null;
      if (closestChips) {
        closestChips.hidden = options.length === 0;
        closestChips.innerHTML = options
          .map(
            (o) =>
              `<button type="button" class="filter-pill search-ac-pill" data-ac-term="${escHtml(o.query)}"><span>${escHtml(o.label)}</span><span class="search-ac-count">(${o.count})</span></button>`,
          )
          .join('');
      }
      if (relaxed) {
        const names = filterPills.map((p) => p.label);
        const dropped = filterPills.filter((p) => relaxed.dropped.some((key) => key === p.key)).map((p) => p.label);
        if (emptyMsg) {
          emptyMsg.textContent =
            `No wallpapers${displayQuery ? ` for "${displayQuery}"` : ''} match ${names.length > 1 ? 'these filters together' : 'this filter'}: ${names.join(', ')}.` +
            (options.length ? ' Searches that work with the same filters:' : '');
        }
        if (suggestedTitle) suggestedTitle.textContent = `Closest wallpapers, without ${dropped.join(', ')}`;
        suggestedGrid.innerHTML = renderCards(relaxed.items.slice(0, CLOSE_LIMIT));
        return;
      }
      if (emptyMsg) {
        emptyMsg.innerHTML = options.length
          ? escHtml(closestNote(options[0]))
          : `Try fewer filters, a broader word (mountain, space, minimal, forest), or <a href="/create/">make your own →</a>`;
      }
      if (suggestedTitle) suggestedTitle.textContent = options.length ? `Closest match: ${options[0].label}` : 'Suggested wallpapers';
      if (options.length) {
        suggestedGrid.innerHTML = renderCards(options[0].items.slice(0, 8));
        return;
      }
      const ql = query.toLowerCase();
      const wantPhone = activeDevice === 'phone' || /\b(phone|iphone|android|samsung|galaxy|pixel|mobile|vertical)\b/.test(ql);
      const wantDesk = activeDevice === 'desktop' || activeDevice === 'ultrawide' || activeDevice === 'dual' || activeDevice === 'triple' || /\b(desktop|4k|ultrawide|dual|triple|mac|monitor|g9)\b/.test(ql);
      const wantDark = activeAmoled || activeColor === 'black' || /\b(dark|black|amoled|oled|night)\b/.test(ql);
      const safePrepared = bundle.items.filter(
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
      if (suggestedGrid) suggestedGrid.innerHTML = '';
      results.innerHTML = '';
      pending = items;
      showBatch(size, lead);
    }
  };

  let runCounter = 0;
  /** `restore` is set when an address is reopened (Back, reload, first visit); any other run is a new search. */
  const runSearch = async (restore?: { place: Place | null }) => {
    const seq = ++runCounter;
    placeReady = false;
    const query = readQuery();
    renderActiveFilters();
    const related = relatedLink(query);
    const safeRelatedHref = related ? sanitizeSafeUrl(related.href) : '';
    if (relatedWrap) {
      relatedWrap.hidden = !related || !safeRelatedHref;
      relatedWrap.innerHTML = related && safeRelatedHref ? `<a href="${escHtml(safeRelatedHref)}">${escHtml(related.label)} →</a>` : '';
    }

    try {
      const bundle = await loadSearchBundle();
      if (seq !== runCounter) return;

      const hexFilter = activeHex ? (item: Pick<SearchIndexItem, 'color' | 'palette'>) => distance(item) <= DEFAULT_HEX_MAX_DELTA_E : undefined;
      const state: SearchFilterState = {
        query,
        device: activeDevice,
        category: activeCategory,
        mood: activeMood,
        color: activeColor,
        res: activeRes,
        amoled: activeAmoled,
        tone: activeTone,
        season: activeSeason,
        sort: activeSort,
        prefer: visitorScreen(),
        itemFilter: hexFilter,
      };
      renderAutocomplete(bundle, state);
      const { ranked, corrected } = runSearchQuery(bundle, state);

      let finalItems = ranked.items;
      if (activeHex && activeSort === 'best') {
        finalItems = finalItems
          .map((item) => ({ item, dist: distance(item) }))
          .sort((a, b) => a.dist - b.dist)
          .map((x) => x.item);
      }

      updateCategoryCounts(ranked.categoryCounts, ranked.totalBeforeCategory);
      updateMoodCounts(ranked.moodCounts, ranked.totalBeforeMood);
      const done = document.getElementById('search-done');
      if (done) done.textContent = finalItems.length ? 'Show ' + countLabel(finalItems.length) : 'No matches';
      // Going back to a place further down: the first cards are off the screen and must not go first.
      const lead = (restore?.place?.offset ?? 0) > 0 ? 0 : LEAD_CARDS;
      render(finalItems, corrected || query, bundle, state, ranked.fitFirst, Math.max(BATCH, restore?.place?.shown ?? 0), lead);
      if (corrected) status.textContent = `No match for "${displayTerm(query)}". Showing ${status.textContent}`;
      if (restore?.place) scrollToTop(window.scrollY - listOffset() + restore.place.offset);
      else if (!restore && listOffset() > 0) scrollToTop(0);
      placeReady = true;
      savePlace();
    } catch {
      if (seq !== runCounter) return;
      status.textContent = 'Search could not load. Check your connection and press Search to try again.';
      results.innerHTML = '';
      renderCloseMatches(null);
      pending = [];
      if (acWrap) acWrap.hidden = true;
      if (acChips) acChips.innerHTML = '';
      if (moreWrap) moreWrap.hidden = true;
      if (emptyBox) emptyBox.hidden = true;
    }
  };

  const resetFilters = () => {
    activeDevice = 'all';
    activeCategory = 'all';
    activeMood = 'all';
    activeColor = 'all';
    activeHex = '';
    activeRes = 'all';
    activeAmoled = false;
    activeTone = 'all';
    activeSeason = 'all';
    activeSort = 'best';
  };

  const clearAllFilters = (focusInput = false) => {
    input.value = '';
    resetFilters();
    applyStep();
    if (focusInput) input.focus();
  };

  keepQueryBtn?.addEventListener('click', () => {
    resetFilters();
    applyStep();
  });

  dropMoodBtn?.addEventListener('click', () => {
    activeMood = 'all';
    applyStep();
    filtersToggle?.focus();
  });

  clearBtn?.addEventListener('click', () => clearAllFilters(true));
  clearAllBtn?.addEventListener('click', () => {
    resetFilters();
    applyStep();
    filtersToggle?.focus();
  });

  activeChips?.addEventListener('click', (e) => {
    const btn = (e.target instanceof Element ? e.target : null)?.closest<HTMLElement>('[data-remove-filter]');
    if (!btn) return;
    const key = btn.getAttribute('data-remove-filter');
    if (key === 'q') input.value = '';
    else if (key === 'device') activeDevice = 'all';
    else if (key === 'category') activeCategory = 'all';
    else if (key === 'mood') activeMood = 'all';
    else if (key === 'color') activeColor = 'all';
    else if (key === 'hex') activeHex = '';
    else if (key === 'res') activeRes = 'all';
    else if (key === 'amoled') activeAmoled = false;
    else if (key === 'tone') activeTone = 'all';
    else if (key === 'season') activeSeason = 'all';
    else if (key === 'sort') activeSort = 'best';
    applyStep();
  });

  input.addEventListener('input', () => {
    if (inputDebounce) clearTimeout(inputDebounce);
    inputDebounce = setTimeout(() => {
      syncUrl(true);
      void runSearch();
    }, DEBOUNCE_MS);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    saveRecent(readQuery());
    applyStep();
  });

  const onTermClick = (e: Event) => {
    const btn = (e.target instanceof Element ? e.target : null)?.closest<HTMLElement>('[data-ac-term]');
    if (!btn) return;
    const term = btn.getAttribute('data-ac-term') || '';
    input.value = limitSearchQuery(term);
    saveRecent(term);
    applyStep();
  };
  acChips?.addEventListener('click', onTermClick);
  closestChips?.addEventListener('click', onTermClick);

  recentChips?.addEventListener('click', (e) => {
    const btn = (e.target instanceof Element ? e.target : null)?.closest<HTMLElement>('[data-recent-q]');
    if (!btn) return;
    input.value = limitSearchQuery(btn.getAttribute('data-recent-q') || '');
    applyStep();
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
      applyStep();
    });
  });

  categoryBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = (btn.getAttribute('data-search-category') || 'all').toLowerCase();
      activeCategory = activeCategory === next && next !== 'all' ? 'all' : next;
      applyStep();
    });
  });

  moodBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-search-mood') || 'all';
      activeMood = activeMood === next ? 'all' : next;
      applyStep();
    });
  });

  colorBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = (btn.getAttribute('data-search-color') || 'all').toLowerCase();
      activeColor = activeColor === next && next !== 'all' ? 'all' : next;
      applyStep();
    });
  });

  const setSearchHex = (raw: string, debounced = false) => {
    const norm = normalizeHex(raw) || '';
    if (norm === activeHex) return;
    activeHex = norm;
    if (debounced) applyDebouncedStep();
    else applyStep();
  };
  hexPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = normalizeHex(btn.getAttribute('data-search-hex')) || '';
      setSearchHex(target === activeHex ? '' : target);
    });
  });
  hexPicker?.addEventListener('input', () => setSearchHex(hexPicker.value, true));
  hexInput?.addEventListener('input', () => {
    const raw = hexInput.value.trim();
    if (!raw) setSearchHex('', true);
    else {
      const norm = normalizeHex(raw);
      if (norm) setSearchHex(norm, true);
    }
  });
  hexClearBtn?.addEventListener('click', () => setSearchHex(''));

  toneBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-search-tone') as ToneFilter;
      activeTone = activeTone === next ? 'all' : next;
      applyStep();
    });
  });

  seasonSelect?.addEventListener('change', () => {
    activeSeason = seasonLabels.has(seasonSelect.value) ? seasonSelect.value : 'all';
    applyStep();
  });

  toggle4kBtn?.addEventListener('click', () => {
    activeRes = activeRes === '4k' ? 'all' : '4k';
    applyStep();
  });

  toggleAmoledBtn?.addEventListener('click', () => {
    activeAmoled = !activeAmoled;
    applyStep();
  });

  sortSelect?.addEventListener('change', () => {
    const next = sortSelect.value as SortMode;
    activeSort = VALID_SORTS.has(next) ? next : 'best';
    applyStep();
  });

  suggestBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const term = btn.getAttribute('data-suggest') || '';
      input.value = limitSearchQuery(term);
      saveRecent(term);
      applyStep();
      // On touch screens focus would open the keyboard over the results.
      if (!window.matchMedia('(pointer: coarse)').matches) input.focus();
    });
  });

  window.addEventListener('pagehide', () => {
    if (inputDebounce) clearTimeout(inputDebounce);
    setupController.cancelPending();
  });

  const restoreSearch = () => {
    if (inputDebounce) clearTimeout(inputDebounce);
    if (placeTimer) clearTimeout(placeTimer);
    typingEntry = false;
    readStateFromUrl();
    renderRecent();
    void runSearch({ place: readPlace() });
  };
  // The list is drawn after the page loads, so the browser cannot return to the right spot by itself.
  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  window.addEventListener('scroll', () => {
    if (placeTimer) clearTimeout(placeTimer);
    placeTimer = setTimeout(savePlace, PLACE_SAVE_MS);
  }, { passive: true });
  // A link may open before the scroll timer fires.
  document.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('a')) savePlace();
  }, true);
  window.addEventListener('popstate', restoreSearch);
  window.addEventListener('pageshow', event => { if (event.persisted) restoreSearch(); });
  // The browser may focus the autofocus field only after the place is restored, and would scroll up to it.
  // A field that already has focus is left alone.
  if (readPlace() && input.autofocus && document.activeElement === document.body) input.focus({ preventScroll: true });
  restoreSearch();
}
