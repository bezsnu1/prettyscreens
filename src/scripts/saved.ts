import { savedPicks } from '../lib/saved-picks.mjs';
import {
  MAX_FOLDER_ITEMS,
  MAX_IMPORT_BYTES,
  MAX_SHARED_SLUGS,
  addToFolder,
  buildSavedShareLink,
  countFolderOverflow,
  describeImportOmissions,
  filterImportedByCatalog,
  formatTasteCardFooter,
  isValidFolderName,
  mergeImportedFolders,
  normalizeFolderName,
  parseSavedImportJson,
  sanitizeStoredFolders,
} from '../lib/saved-utils';
import {
  releaseCanvas,
  revokePendingDownloadUrls,
  sanitizeSafeUrl,
  triggerSafeBlobDownload,
  validateDecodedImageDimensions,
  yieldToMain,
} from '../lib/tool-hardening';
import { computeCenterCoverCrop } from '../lib/wallpaper-preview';
import { createComparison } from './compare';
import { FOLDERS_KEY, RECENT_KEY, SAVED_KEY, escHtml, fetchSearchIndex, readStringList, safeHex, trackHit, type SearchIndexItem } from './shared';
import { isExcludedFromHome, isMangaInkWallpaper, isMotivationItem } from '../lib/wallpaper-predicates.mjs';

// CSS columns fill top to bottom, so mixed phone/desktop shapes can leave one column far shorter.
// Take the first candidates in order and deal them into two stacks of equal height (greedy by
// aspect ratio); stacks are output one after the other so the two columns end at the same level.
function balancedPicks(items: SearchIndexItem[], count: number): SearchIndexItem[] {
  const half = Math.ceil(count / 2);
  const stacks: { items: SearchIndexItem[]; h: number }[] = [
    { items: [], h: 0 },
    { items: [], h: 0 },
  ];
  for (const item of items.slice(0, count * 3)) {
    const open = stacks.filter((s) => s.items.length < half);
    if (open.length === 0) break;
    const target = open.reduce((a, b) => (b.h < a.h ? b : a));
    target.items.push(item);
    target.h += item.height / Math.max(1, item.width);
  }
  return [...stacks[0].items, ...stacks[1].items].slice(0, count);
}

const grid = document.getElementById('saved-grid');
const status = document.getElementById('saved-status');
const importNote = document.getElementById('saved-import-note');
const emptyEl = document.getElementById('saved-empty');
const suggestedGrid = document.getElementById('saved-suggested');
const controlsBar = document.getElementById('saved-controls');
const searchInput = document.getElementById('saved-search-input') as HTMLInputElement | null;
const folderPills = document.getElementById('saved-folder-pills');
const newFolderBtn = document.getElementById('new-folder-btn');
const shareBtn = document.getElementById('share-saved-btn');
const exportJsonBtn = document.getElementById('export-saved-json');
const importJsonBtn = document.getElementById('import-saved-json');
const importFileInput = document.getElementById('import-saved-file') as HTMLInputElement | null;
const clearBtn = document.getElementById('clear-saved-btn');
const sharedBanner = document.getElementById('shared-list-banner');
const sharedText = document.getElementById('shared-list-text');
const sharedGrid = document.getElementById('shared-grid');
const importSharedBtn = document.getElementById('import-shared-btn');
const dismissSharedBtn = document.getElementById('dismiss-shared-btn');
const recentSection = document.getElementById('recent-section');
const recentGrid = document.getElementById('recent-grid');
const clearRecentBtn = document.getElementById('clear-recent-btn');
const actionsEl = document.getElementById('saved-actions');
const moreMenu = document.getElementById('saved-more') as HTMLDetailsElement | null;

if (grid && status && emptyEl) {
  const compareEl = document.querySelector<HTMLDetailsElement>('#compare');
  const compare = compareEl ? createComparison(compareEl) : () => {};
  let activeOrient = 'all';
  let activeFolder = 'all';
  let searchQuery = '';

  const readFolders = (): Record<string, string[]> => {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(FOLDERS_KEY) || '{}');
      return sanitizeStoredFolders(parsed);
    } catch {
      return {};
    }
  };

  const saveFolders = (obj: Record<string, string[]>): boolean => {
    try {
      localStorage.setItem(FOLDERS_KEY, JSON.stringify(obj));
      return true;
    } catch {
      return false;
    }
  };

  const saveStringList = (key: string, list: string[]): boolean => {
    try {
      localStorage.setItem(key, JSON.stringify(list));
      return true;
    } catch {
      return false;
    }
  };

  const parseSharedSlugs = (): string[] => {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#s=')) return [];
    const raw = hash.slice(3);
    const out: string[] = [];
    const seen = new Set<string>();
    for (const part of raw.split(',')) {
      let slug = '';
      try {
        slug = decodeURIComponent(part).trim();
      } catch {
        continue;
      }
      if (!slug || seen.has(slug) || !/^[a-z0-9-]+$/i.test(slug)) continue;
      seen.add(slug);
      out.push(slug);
      if (out.length >= MAX_SHARED_SLUGS) break;
    }
    return out;
  };

  const clearSharedHash = () => {
    if (window.location.hash.startsWith('#s=')) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  let activeSharedSlugs: string[] = [];
  let renderSeq = 0;

  const cardHtml = (item: SearchIndexItem, isSaved: boolean, allowFolderAssign = false) => {
    const thumbH = Math.round((600 * item.height) / Math.max(1, item.width));
    const safeThumb = sanitizeSafeUrl(item.thumb);
    const badge = item.tier ? `<span class="badge badge-res">${escHtml(item.tier)}</span>` : '';
    const folderBtn = allowFolderAssign
      ? `<button type="button" class="card-folder-btn" data-assign-folder="${escHtml(item.slug)}" aria-label="Add ${escHtml(item.title)} to folder" title="Add to folder">+</button>`
      : '';
    return `
      <article class="card" style="background:${safeHex(item.color)}">
        <a class="card-link" href="/wallpaper/${encodeURIComponent(item.slug)}/" aria-label="${escHtml(item.title)}">
          <img src="${escHtml(safeThumb)}" alt="${escHtml(item.title)}" width="600" height="${thumbH}" loading="lazy" decoding="async" />
          <span class="card-badges" aria-hidden="true">${badge}</span>
          <span class="card-overlay">
            <span class="card-title">${escHtml(item.title)}</span>
            <span class="card-sub">${escHtml(item.category)} · ${item.width}×${item.height}</span>
          </span>
        </a>
        ${folderBtn}
        <button
          type="button"
          class="card-save-btn${isSaved ? ' is-saved' : ''}"
          data-quick-save="${escHtml(item.slug)}"
          aria-pressed="${isSaved ? 'true' : 'false'}"
          aria-label="${isSaved ? 'Remove from saved' : 'Save wallpaper'}"
          title="${isSaved ? 'Remove from saved' : 'Save to bookmarks'}"
        >
          <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 3.5h10a1 1 0 0 1 1 1v12.5l-6-3.8-6 3.8V4.5a1 1 0 0 1 1-1z" />
          </svg>
        </button>
      </article>
    `;
  };

  const pruneFolders = (savedSet: Set<string>): Record<string, string[]> => {
    const raw = readFolders();
    const cleaned: Record<string, string[]> = {};
    let changed = false;
    for (const [name, list] of Object.entries(raw)) {
      const arr = Array.isArray(list) ? list : [];
      const next = arr.filter((slug) => savedSet.has(slug));
      if (next.length !== arr.length) changed = true;
      cleaned[name] = next;
    }
    if (changed) saveFolders(cleaned);
    return cleaned;
  };

  const renderFoldersBar = (folders: Record<string, string[]>) => {
    if (!folderPills) return;
    const names = Object.keys(folders);
    if (activeFolder !== 'all' && !folders[activeFolder]) activeFolder = 'all';
    folderPills.innerHTML = [
      `<button type="button" class="filter-pill${activeFolder === 'all' ? ' is-active' : ''}" data-folder="all" aria-pressed="${activeFolder === 'all' ? 'true' : 'false'}">All</button>`,
      ...names.map(
        (n) =>
          `<span style="display:inline-flex;align-items:center;gap:2px;"><button type="button" class="filter-pill${activeFolder === n ? ' is-active' : ''}" data-folder="${escHtml(n)}" aria-pressed="${activeFolder === n ? 'true' : 'false'}">${escHtml(n)} (${(folders[n] || []).length})</button><button type="button" class="copy-hex-btn" data-del-folder="${escHtml(n)}" aria-label="Delete folder ${escHtml(n)}" title="Delete folder" style="padding:0.15rem 0.38rem;">×</button></span>`,
      ),
    ].join('');
  };

  const similar = document.getElementById('saved-matches') as HTMLDetailsElement;
  const matches = document.getElementById('saved-match-grid')!;
  const next = document.getElementById('saved-next')!;
  let picks: SearchIndexItem[] = [];
  let offset = 0;
  const renderPicks = () => {
    matches.innerHTML = similar.open ? picks.slice(offset, offset + 4).map(w => cardHtml(w, false)).join('') : '';
    next.hidden = picks.length <= 4;
    next.textContent = offset + 4 >= picks.length ? 'Back to first matches' : 'Show other matches';
  };
  similar.addEventListener('toggle', renderPicks);
  next.addEventListener('click', () => {
    offset = offset + 4 >= picks.length ? 0 : offset + 4;
    renderPicks();
  });

  const render = async () => {
    const seq = ++renderSeq;
    const savedSlugs = readStringList(SAVED_KEY);
    const recentSlugs = readStringList(RECENT_KEY);

    let all: SearchIndexItem[] = [];
    try {
      all = await fetchSearchIndex();
    } catch {
      if (seq !== renderSeq) return;
      status.classList.remove('sr-only');
      if (actionsEl) actionsEl.hidden = true;
      if (controlsBar) controlsBar.hidden = true;
      status.textContent = 'Could not load your saved wallpapers right now. Please refresh and try again.';
      return;
    }
    if (seq !== renderSeq) return;

    for (const control of [actionsEl, shareBtn, controlsBar]) {
      if (control) control.inert = false;
    }
    const bySlug = new Map(all.map((item) => [item.slug, item]));
    const savedSet = new Set(savedSlugs);
    const folders = pruneFolders(savedSet);
    const savedItems = savedSlugs.map((s) => bySlug.get(s)).filter((w): w is SearchIndexItem => Boolean(w));

    // Shared list preview & one-click import from #s=slug1,slug2
    const sharedItems = parseSharedSlugs()
      .map((s) => bySlug.get(s))
      .filter((w): w is SearchIndexItem => Boolean(w));
    const recentItems = recentSlugs.map((s) => bySlug.get(s)).filter((w): w is SearchIndexItem => Boolean(w));
    compare(all, savedItems, recentItems, sharedItems);
    activeSharedSlugs = sharedItems.map((item) => item.slug);
    if (sharedBanner && sharedGrid && sharedText) {
      if (sharedItems.length > 0) {
        const newCount = sharedItems.filter((item) => !savedSet.has(item.slug)).length;
        sharedText.textContent = `Shared collection with ${sharedItems.length} ${sharedItems.length === 1 ? 'wallpaper' : 'wallpapers'}${newCount > 0 ? ` (${newCount} new)` : ' (all already saved)'}.`;
        sharedBanner.hidden = false;
        sharedBanner.style.display = 'flex';
        sharedGrid.hidden = false;
        sharedGrid.innerHTML = sharedItems.map((item) => cardHtml(item, savedSet.has(item.slug))).join('');
      } else {
        sharedBanner.hidden = true;
        sharedBanner.style.display = 'none';
        sharedGrid.hidden = true;
        sharedGrid.innerHTML = '';
      }
    }

    renderFoldersBar(folders);
    picks = [];
    offset = 0;

    if (savedItems.length === 0) {
      grid.innerHTML = '';
      status.textContent = '0 saved wallpapers (stored privately in your browser).';
      // The empty state says this already; the line stays for screen readers only.
      status.classList.add('sr-only');
      emptyEl.hidden = false;
      if (actionsEl) actionsEl.hidden = true;
      if (controlsBar) controlsBar.hidden = true;
      if (clearBtn) clearBtn.hidden = true;
      if (shareBtn) shareBtn.hidden = true;
      if (exportJsonBtn) exportJsonBtn.hidden = true;
      if (suggestedGrid) {
        const safeAll = all.filter((w) => !isMotivationItem(w) && !isExcludedFromHome(w) && !isMangaInkWallpaper(w));
        suggestedGrid.innerHTML = balancedPicks(safeAll, 6).map((item) => cardHtml(item, false)).join('');
      }
    } else {
      emptyEl.hidden = true;
      status.classList.remove('sr-only');
      if (actionsEl) actionsEl.hidden = false;
      if (controlsBar) controlsBar.hidden = false;
      if (clearBtn) clearBtn.hidden = false;
      if (shareBtn) shareBtn.hidden = false;
      if (exportJsonBtn) exportJsonBtn.hidden = false;

      const folderSet = activeFolder === 'all' ? null : new Set(folders[activeFolder] || []);
      const q = searchQuery.trim().toLowerCase();
      const filtered = savedItems.filter((item) => {
        if (activeOrient !== 'all' && item.orientation !== activeOrient) return false;
        if (folderSet && !folderSet.has(item.slug)) return false;
        if (q && !`${item.title} ${item.category} ${(item.tags || []).join(' ')}`.toLowerCase().includes(q)) return false;
        return true;
      });

      status.textContent =
        filtered.length === savedItems.length
          ? `${savedItems.length} saved ${savedItems.length === 1 ? 'wallpaper' : 'wallpapers'} (stored privately in your browser).`
          : `Showing ${filtered.length} of ${savedItems.length} saved wallpapers.`;
      if (filtered.length === 0) {
        grid.innerHTML =
          '<div class="filter-empty" style="grid-column:1 / -1;"><p class="muted">No saved wallpapers match these filters.</p><button type="button" class="btn secondary" data-reset-saved-filters>Reset filters</button></div>';
      } else {
        picks = savedPicks(all, filtered, [...savedItems, ...recentItems, ...sharedItems]);
        grid.innerHTML = filtered.map((item) => cardHtml(item, true, true)).join('');
      }
    }

    similar.hidden = !picks.length;
    renderPicks();
    if (recentSection && recentGrid) {
      if (recentItems.length === 0) {
        recentSection.hidden = true;
        recentGrid.innerHTML = '';
      } else {
        recentSection.hidden = false;
        recentGrid.innerHTML = recentItems.map((item) => cardHtml(item, savedSet.has(item.slug))).join('');
      }
    }
  };

  // Saved device filter, search & folders
  document.querySelectorAll<HTMLElement>('[data-saved-orient]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeOrient = btn.getAttribute('data-saved-orient') || 'all';
      document.querySelectorAll<HTMLElement>('[data-saved-orient]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      void render();
    });
  });

  searchInput?.addEventListener('input', () => {
    searchQuery = searchInput.value;
    void render();
  });

  folderPills?.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const delBtn = target?.closest<HTMLElement>('[data-del-folder]');
    if (delBtn) {
      const name = delBtn.getAttribute('data-del-folder') || '';
      const folders = readFolders();
      delete folders[name];
      saveFolders(folders);
      if (activeFolder === name) activeFolder = 'all';
      window.whToast?.(`Deleted folder "${name}"`);
      void render();
      return;
    }
    const btn = target?.closest<HTMLElement>('[data-folder]');
    if (!btn) return;
    activeFolder = btn.getAttribute('data-folder') || 'all';
    void render();
  });

  newFolderBtn?.addEventListener('click', () => {
    const name = normalizeFolderName(window.prompt('New folder name (e.g. Work Desktop, Phone Lock):'));
    if (!isValidFolderName(name)) {
      if (name) window.whToast?.('That folder name is reserved');
      return;
    }
    const folders = readFolders();
    if (!Object.prototype.hasOwnProperty.call(folders, name)) folders[name] = [];
    if (!saveFolders(folders)) {
      window.whToast?.('Could not save folder to browser storage');
      return;
    }
    activeFolder = name;
    window.whToast?.(`Created folder "${name}"`);
    void render();
  });

  grid.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest('[data-reset-saved-filters]')) {
      activeOrient = 'all';
      activeFolder = 'all';
      searchQuery = '';
      if (searchInput) searchInput.value = '';
      document.querySelectorAll<HTMLElement>('[data-saved-orient]').forEach((b) => {
        const active = b.getAttribute('data-saved-orient') === 'all';
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      void render();
      return;
    }
    const btn = target?.closest<HTMLElement>('[data-assign-folder]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const slug = btn.getAttribute('data-assign-folder');
    if (!slug) return;
    const folders = readFolders();
    const names = Object.keys(folders);
    const promptHint = names.length ? `Existing: ${names.join(', ')}` : 'e.g. Work Desktop';
    const targetName = normalizeFolderName(window.prompt(`Add wallpaper to folder (${promptHint}):`, names[0] || 'Favorites'));
    if (!isValidFolderName(targetName)) {
      if (targetName) window.whToast?.('That folder name is reserved');
      return;
    }
    const added = addToFolder(folders, targetName, slug);
    if (added.full) {
      window.whToast?.(`"${targetName}" is full: a folder holds up to ${MAX_FOLDER_ITEMS} wallpapers`);
      return;
    }
    if (!saveFolders(added.folders)) {
      window.whToast?.('Could not save folder to browser storage');
      return;
    }
    window.whToast?.(`Added to "${targetName}"`);
    void render();
  });

  // Export & Import JSON
  exportJsonBtn?.addEventListener('click', () => {
    const btn = exportJsonBtn as HTMLButtonElement;
    if (btn.disabled) return;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    try {
      const payload = {
        version: 1,
        saved: readStringList(SAVED_KEY),
        folders: readFolders(),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      triggerSafeBlobDownload(blob, 'prettyscreens-saved.json');
      window.whToast?.('Exported saved list (.json)');
    } catch {
      window.whToast?.('Could not export saved list');
    } finally {
      btn.disabled = false;
      btn.setAttribute('aria-busy', 'false');
    }
  });

  importJsonBtn?.addEventListener('click', () => importFileInput?.click());
  document.getElementById('import-saved-empty')?.addEventListener('click', () => importFileInput?.click());
  // The "More" menu closes after a choice, on an outside click and with Escape.
  document.addEventListener('click', (e) => {
    if (!moreMenu?.open || !(e.target instanceof Element)) return;
    if (!moreMenu.contains(e.target) || e.target.closest('.saved-more-menu button')) moreMenu.open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && moreMenu?.open) {
      moreMenu.open = false;
      moreMenu.querySelector('summary')?.focus();
    }
  });
  // Stays on the page, because a toast is gone in two seconds and can be missed.
  const showImportNote = (text: string) => {
    if (!importNote) return;
    importNote.textContent = text;
    importNote.hidden = !text;
  };
  importFileInput?.addEventListener('change', async () => {
    const file = importFileInput.files?.[0];
    if (!file) return;
    showImportNote('');
    try {
      if (file.size > MAX_IMPORT_BYTES) {
        window.whToast?.(`Saved JSON file is too large (over ${MAX_IMPORT_BYTES / 1_000_000} MB)`);
        return;
      }
      const text = await file.text();
      const parsed = parseSavedImportJson(text);
      if (!parsed) {
        window.whToast?.('Invalid Saved JSON file');
        return;
      }
      let importedSaved = parsed.saved;
      let importedFolders = parsed.folders;
      let skippedCount = 0;
      try {
        const catalog = await fetchSearchIndex();
        const validSlugs = new Set(catalog.map((w) => w.slug));
        const filtered = filterImportedByCatalog(parsed, validSlugs);
        importedSaved = filtered.saved;
        importedFolders = filtered.folders;
        skippedCount = filtered.skipped;
      } catch {
        // Offline fallback: keep syntactically valid slugs when catalog index is unreachable.
      }
      const omitted = {
        unavailable: skippedCount,
        invalid: parsed.invalid,
        overLimit: parsed.overLimit,
        hasDesigns: parsed.hasDesigns,
      };
      if (importedSaved.length === 0) {
        showImportNote(describeImportOmissions(omitted));
        window.whToast?.(
          skippedCount > 0
            ? `No matching wallpapers found (${skippedCount} unavailable ${skippedCount === 1 ? 'entry' : 'entries'} skipped)`
            : 'No valid wallpapers found in backup',
        );
        return;
      }
      const merged = Array.from(new Set([...importedSaved, ...readStringList(SAVED_KEY)]));
      if (!saveStringList(SAVED_KEY, merged)) {
        window.whToast?.('Could not save imported list to browser storage');
        return;
      }
      let folderOverflow = 0;
      let foldersNotSaved = false;
      if (importedFolders) {
        const currentFolders = readFolders();
        foldersNotSaved = !saveFolders(mergeImportedFolders(currentFolders, importedFolders));
        if (!foldersNotSaved) folderOverflow = countFolderOverflow(currentFolders, importedFolders);
      }
      showImportNote(describeImportOmissions({ ...omitted, folderOverflow, foldersNotSaved }));
      window.dispatchEvent(new Event('wh-saved-updated'));
      const count = importedSaved.length;
      const skipSuffix = skippedCount > 0 ? ` (${skippedCount} unavailable skipped)` : '';
      window.whToast?.(`Imported ${count} saved ${count === 1 ? 'wallpaper' : 'wallpapers'}${skipSuffix}`);
      void render();
    } catch {
      window.whToast?.('Invalid Saved JSON file');
    } finally {
      importFileInput.value = '';
    }
  });

  shareBtn?.addEventListener('click', async () => {
    const savedSlugs = readStringList(SAVED_KEY);
    if (savedSlugs.length === 0) return;
    const { url, includedCount, truncated } = buildSavedShareLink(window.location.origin, savedSlugs);
    if (includedCount === 0) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      window.whToast?.(
        truncated
          ? `Saved list link copied (includes the first ${includedCount} wallpapers)`
          : 'Saved list link copied — open it on any device',
      );
    } catch {
      window.whToast?.('Could not copy link');
    }
  });

  importSharedBtn?.addEventListener('click', () => {
    if (activeSharedSlugs.length === 0) return;
    const current = readStringList(SAVED_KEY);
    const merged = Array.from(new Set([...activeSharedSlugs, ...current]));
    const addedCount = merged.length - current.length;
    if (!saveStringList(SAVED_KEY, merged)) {
      window.whToast?.('Could not save to browser storage');
      return;
    }
    clearSharedHash();
    window.dispatchEvent(new Event('wh-saved-updated'));
    window.whToast?.(
      addedCount > 0
        ? `Imported ${addedCount} ${addedCount === 1 ? 'wallpaper' : 'wallpapers'} to Saved`
        : 'All shared wallpapers were already in Saved',
    );
    void render();
  });

  dismissSharedBtn?.addEventListener('click', () => {
    clearSharedHash();
    void render();
  });

  clearBtn?.addEventListener('click', () => {
    if (!window.confirm('Remove every saved wallpaper from this browser?')) return;
    try {
      localStorage.removeItem(SAVED_KEY);
      localStorage.removeItem(FOLDERS_KEY);
    } catch {}
    activeFolder = 'all';
    window.dispatchEvent(new Event('wh-saved-updated'));
    showImportNote('');
    window.whToast?.('Cleared saved bookmarks');
    void render();
  });

  clearRecentBtn?.addEventListener('click', () => {
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {}
    window.whToast?.('Cleared viewing history');
    void render();
  });

  const tasteCardBtn = document.getElementById('taste-card-btn') as HTMLButtonElement | null;
  const syncTasteBtn = () => {
    if (tasteCardBtn) tasteCardBtn.hidden = readStringList(SAVED_KEY).length === 0;
  };
  tasteCardBtn?.addEventListener('click', async () => {
    if (tasteCardBtn.disabled) return;
    const allSaved = readStringList(SAVED_KEY);
    const totalSaved = allSaved.length;
    const slugs = allSaved.slice(0, 4);
    if (!slugs.length) return;
    tasteCardBtn.disabled = true;
    tasteCardBtn.setAttribute('aria-busy', 'true');
    let canvas: HTMLCanvasElement | null = null;
    try {
      await yieldToMain();
      const all = await fetchSearchIndex();
      const bySlug = new Map(all.map((w) => [w.slug, w]));
      const cardPicks = slugs.map((s) => bySlug.get(s)).filter((w): w is SearchIndexItem => Boolean(w));
      if (!cardPicks.length) return;
      canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 630;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#0b0b0c';
      ctx.fillRect(0, 0, 1200, 630);
      const loadIm = (rawSrc: string) =>
        new Promise<HTMLImageElement | null>((res) => {
          const src = sanitizeSafeUrl(rawSrc);
          if (!src) {
            res(null);
            return;
          }
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.decoding = 'async';
          im.onload = () => {
            const dim = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
            if (!dim.ok) {
              im.src = '';
              res(null);
              return;
            }
            res(im);
          };
          im.onerror = () => {
            im.src = '';
            res(null);
          };
          im.src = src;
        });
      const imgs = await Promise.all(cardPicks.map((p) => loadIm(p.thumb)));
      if (imgs.every((im) => !im)) {
        window.whToast?.('Could not load thumbnails for Taste Card');
        return;
      }
      const cols = Math.min(4, cardPicks.length);
      const tileW = Math.floor((1120 - (cols - 1) * 16) / cols);
      imgs.forEach((im, i) => {
        const x = 40 + i * (tileW + 16);
        const tileColor = safeHex(cardPicks[i].color);
        ctx.fillStyle = tileColor;
        ctx.fillRect(x, 100, tileW, 380);
        if (im && im.naturalWidth && im.naturalHeight) {
          const crop = computeCenterCoverCrop(im.naturalWidth, im.naturalHeight, tileW, 380);
          ctx.drawImage(im, crop.sx, crop.sy, crop.sw, crop.sh, x, 100, tileW, 380);
        }
        ctx.fillStyle = tileColor;
        ctx.fillRect(x, 496, 28, 28);
        ctx.fillStyle = '#d4d4d8';
        ctx.font = '600 18px ui-monospace, monospace';
        ctx.fillText(tileColor.toUpperCase(), x + 38, 517);
      });
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 32px system-ui, sans-serif';
      ctx.fillText('My PrettyScreens Taste Card', 40, 62);
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '500 18px system-ui, sans-serif';
      ctx.fillText(formatTasteCardFooter(totalSaved), 40, 585);
      const blob = await new Promise<Blob | null>((res) => canvas!.toBlob(res, 'image/png'));
      if (!blob) {
        window.whToast?.('Could not generate Taste Card');
        return;
      }
      triggerSafeBlobDownload(blob, 'prettyscreens-taste-card.png');
      trackHit('tool-taste-card', 'download', '1200x630');
      window.whToast?.('Downloaded your taste card');
    } catch {
      window.whToast?.('Could not generate Taste Card');
    } finally {
      releaseCanvas(canvas);
      tasteCardBtn.disabled = false;
      tasteCardBtn.setAttribute('aria-busy', 'false');
    }
  });

  window.addEventListener('pagehide', () => revokePendingDownloadUrls());
  window.addEventListener('hashchange', () => void render());
  window.addEventListener('wh-saved-updated', () => {
    void render();
    syncTasteBtn();
  });
  void render();
  syncTasteBtn();
}
