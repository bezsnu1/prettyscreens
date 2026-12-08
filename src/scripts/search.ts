import { correctWord, matchesGroup, termGroups, wordCounts } from '../lib/search-match.mjs';
import { SAVED_KEY, escHtml, readStringList, safeHex, type SearchIndexItem } from './shared';

const RECENT_SEARCH_KEY = 'wh_recent_searches_v1';
const form = document.getElementById('search-page-form');
const input = document.getElementById('search-page-input') as HTMLInputElement | null;
const status = document.getElementById('search-status');
const results = document.getElementById('search-results');
const emptyBox = document.getElementById('search-empty');
const emptyMsg = document.getElementById('search-empty-msg');
const clearBtn = document.getElementById('search-clear-btn');
const suggestedGrid = document.getElementById('search-suggested');
const orientBtns = document.querySelectorAll<HTMLElement>('[data-search-orientation]');
const colorBtns = document.querySelectorAll<HTMLElement>('[data-search-color]');
const suggestBtns = document.querySelectorAll<HTMLElement>('[data-suggest]');
const acWrap = document.getElementById('search-ac-wrap');
const acChips = document.getElementById('search-ac-chips');
const recentWrap = document.getElementById('search-recent-wrap');
const recentChips = document.getElementById('search-recent-chips');
const recentClearBtn = document.getElementById('search-recent-clear');
const moreWrap = document.getElementById('search-more-wrap');
const moreBtn = document.getElementById('search-more');

// Results arrive in batches: hundreds of cards at once make typing and scrolling crawl on phones.
const BATCH = 48;

if (form && input && status && results) {
  let activeOrientation = 'all';
  let activeColor = 'all';
  let vocab: string[] = [];
  let words = new Map<string, number>();
  let indexPromise: Promise<SearchIndexItem[]> | null = null;

  const fetchIndex = () =>
    fetch('/search-index.json').then((r) => {
      if (!r.ok) throw new Error('Failed to load index');
      return r.json() as Promise<SearchIndexItem[]>;
    });

  const loadIndex = () => {
    if (!indexPromise) {
      // One retry for a dropped connection; a failure is not cached, so the next keystroke tries again.
      indexPromise = fetchIndex()
        .catch(() => new Promise((resolve) => setTimeout(resolve, 800)).then(fetchIndex))
        .then((data) => {
          const set = new Set<string>();
          data.forEach((item) => {
            if (item.category) set.add(String(item.category).toLowerCase());
            (item.tags || []).forEach((t) => set.add(String(t).toLowerCase()));
          });
          vocab = [...set].sort();
          words = wordCounts(data.map((item) => `${item.title} ${(item.tags || []).join(' ')}`));
          return data;
        });
      indexPromise.catch(() => (indexPromise = null));
    }
    return indexPromise;
  };

  const readRecent = () => readStringList(RECENT_SEARCH_KEY).slice(0, 5);

  const renderRecent = () => {
    if (!recentWrap || !recentChips) return;
    const list = readRecent();
    recentWrap.hidden = list.length === 0 || Boolean(input?.value.trim());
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

  const renderAutocomplete = (raw: string) => {
    if (!acWrap || !acChips) return;
    const q = raw.trim().toLowerCase();
    if (!q || vocab.length === 0) {
      acWrap.hidden = true;
      return;
    }
    const matches = vocab.filter((v) => v.includes(q) && v !== q).slice(0, 8);
    acWrap.hidden = matches.length === 0;
    acChips.innerHTML = matches
      .map((m) => `<button type="button" class="filter-pill" data-ac-term="${escHtml(m)}">#${escHtml(m)}</button>`)
      .join('');
  };

  const orientAlias = (o: string) =>
    o === 'portrait'
      ? 'portrait phone mobile vertical'
      : o === 'landscape'
        ? 'landscape desktop widescreen horizontal'
        : 'square';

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
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
                <circle cx="12" cy="12" r="2.6" />
              </svg>
            </button>
            <button
              type="button"
              class="card-save-btn${isSaved ? ' is-saved' : ''}"
              data-quick-save="${escHtml(item.slug)}"
              aria-pressed="${isSaved ? 'true' : 'false'}"
              aria-label="${isSaved ? 'Remove from saved' : 'Save wallpaper'}"
              title="Save to bookmarks"
            >
              <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 3.5h10a1 1 0 0 1 1 1v12.5l-6-3.8-6 3.8V4.5a1 1 0 0 1 1-1z" />
              </svg>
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

  const render = (items: SearchIndexItem[], query: string, all: SearchIndexItem[]) => {
    const notes: string[] = [];
    if (activeOrientation === 'landscape') notes.push('Desktop');
    else if (activeOrientation === 'portrait') notes.push('Phone');
    if (activeColor !== 'all') notes.push(activeColor);
    const noteStr = notes.length ? ` (${notes.join(', ')})` : '';

    // With a query typed, starter chips only push the results off a phone screen.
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
        emptyMsg.innerHTML = `Try a broader word (mountain, space, minimal, forest) or <a href="/create/">make your own →</a>`;
      }
      suggestedGrid.innerHTML = renderCards(all.slice(0, 6));
    } else {
      if (emptyBox) emptyBox.hidden = true;
      results.innerHTML = '';
      pending = items;
      showBatch();
    }
  };

  const haystackOf = (item: SearchIndexItem) =>
    `${item.title} ${item.description || ''} ${item.category} ${(item.tags || []).join(' ')} ${orientAlias(item.orientation)} ${item.tier || ''}`.toLowerCase();

  const findMatches = (all: SearchIndexItem[], query: string) => {
    const groups = termGroups(query);
    const matched = all.filter((item) => {
      if (activeOrientation !== 'all' && item.orientation !== activeOrientation) return false;
      if (activeColor !== 'all' && item.family !== activeColor) return false;
      if (groups.length === 0) return true;
      const haystack = haystackOf(item);
      return groups.every((group) => matchesGroup(haystack, group));
    });
    // Pictures whose title or tags name the subject come before ones that only mention it
    // in the description. The sort is stable, so the index order stays inside each group.
    const named = (item: SearchIndexItem) => {
      const head = `${item.title} ${(item.tags || []).join(' ')}`.toLowerCase();
      return groups.filter((group) => matchesGroup(head, group)).length;
    };
    if (groups.length) matched.sort((a, b) => named(b) - named(a));
    return matched;
  };

  const runSearch = async (raw: string) => {
    const query = raw.trim();
    try {
      const all = await loadIndex();
      renderAutocomplete(query);
      let matched = findMatches(all, query);
      // Nothing found: try the catalog words the mistyped ones most likely meant.
      let corrected = '';
      if (query && matched.length === 0) {
        const fixed = query
          .toLowerCase()
          .split(/\s+/)
          .map((term) => correctWord(term, words) || term)
          .join(' ');
        if (fixed !== query.toLowerCase()) {
          matched = findMatches(all, fixed);
          if (matched.length) corrected = fixed;
        }
      }
      render(matched, corrected || query, all);
      if (corrected) status.textContent = `No match for "${query}". ${status.textContent}`;
    } catch {
      status.textContent = 'Search could not load. Check your connection and press Search to try again.';
      results.innerHTML = '';
    }
  };

  const syncUrl = (val: string) => {
    const url = new URL(window.location.href);
    if (val.trim()) url.searchParams.set('q', val.trim());
    else url.searchParams.delete('q');
    window.history.replaceState({}, '', url);
  };

  clearBtn?.addEventListener('click', () => {
    input.value = '';
    activeOrientation = 'all';
    activeColor = 'all';
    orientBtns.forEach((b) => {
      const active = b.getAttribute('data-search-orientation') === 'all';
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    colorBtns.forEach((b) => {
      const active = b.getAttribute('data-search-color') === 'all';
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    syncUrl('');
    void runSearch('');
    input.focus();
  });

  const params = new URLSearchParams(window.location.search);
  const initialQ = params.get('q') || '';
  input.value = initialQ;
  renderRecent();
  void runSearch(initialQ);

  input.addEventListener('input', () => {
    syncUrl(input.value);
    void runSearch(input.value);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    saveRecent(input.value);
    void runSearch(input.value);
  });

  acChips?.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const btn = target?.closest<HTMLElement>('[data-ac-term]');
    if (!btn) return;
    const term = btn.getAttribute('data-ac-term') || '';
    input.value = term;
    saveRecent(term);
    syncUrl(term);
    void runSearch(term);
  });

  recentChips?.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const btn = target?.closest<HTMLElement>('[data-recent-q]');
    if (!btn) return;
    const term = btn.getAttribute('data-recent-q') || '';
    input.value = term;
    syncUrl(term);
    void runSearch(term);
  });

  recentClearBtn?.addEventListener('click', () => {
    try {
      localStorage.removeItem(RECENT_SEARCH_KEY);
    } catch {}
    renderRecent();
  });

  orientBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeOrientation = btn.getAttribute('data-search-orientation') || 'all';
      orientBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      void runSearch(input.value);
    });
  });

  colorBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeColor = btn.getAttribute('data-search-color') || 'all';
      colorBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      void runSearch(input.value);
    });
  });

  suggestBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const term = btn.getAttribute('data-suggest') || '';
      input.value = term;
      saveRecent(term);
      syncUrl(term);
      void runSearch(term);
      input.focus();
    });
  });
}
