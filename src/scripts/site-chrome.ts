import { pickRandomWallpaper, type RandomOrientation } from '../lib/random-wallpaper';
import { matchPaletteCommands, PALETTE_COMMANDS, type PaletteCommandId } from '../lib/command-palette';
import { escHtml, fetchSearchIndex, safeHex, trackHit, visitorScreen } from './shared';
import { handleCrossOriginDownload } from './download-helper';
import { trackLocalTaste } from '../lib/home-rank';
import { installImageRetry } from '../lib/image-retry';

installImageRetry();

interface WindowWithChrome extends Window {
  whToast?: (msg: string) => void;
}

const win = window as WindowWithChrome;
const STORAGE_KEY = 'wh_saved_wallpapers_v1';
const toastEl = document.getElementById('wh-toast');
let toastTimer: ReturnType<typeof setTimeout> | undefined;

const hideToast = () => {
  if (!toastEl) return;
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.classList.remove('is-visible');
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 180);
};

win.whToast = (msg: string) => {
  if (!toastEl || !msg) return;
  toastEl.textContent = msg;
  toastEl.hidden = false;
  toastEl.classList.add('is-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 2100);
};

// Swipe-to-dismiss toast
if (toastEl) {
  let tx = 0;
  let ty = 0;
  toastEl.addEventListener('pointerdown', (e) => {
    tx = e.clientX;
    ty = e.clientY;
  });
  toastEl.addEventListener('pointerup', (e) => {
    if (Math.abs(e.clientX - tx) > 35 || e.clientY - ty > 20) hideToast();
  });
}

const readSaved = (): string[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const syncAllSavedUi = () => {
  const list = readSaved();
  const savedSet = new Set(list);
  const count = list.length;
  document.querySelectorAll<HTMLElement>('[data-saved-badge]').forEach((badge) => {
    badge.textContent = String(count);
    badge.hidden = count === 0;
  });
  document.querySelectorAll<HTMLElement>('[data-quick-save]').forEach((btn) => {
    const slug = btn.getAttribute('data-quick-save');
    const active = Boolean(slug && savedSet.has(slug));
    btn.classList.toggle('is-saved', active);
    btn.setAttribute('aria-pressed', String(active));
    if (btn.id === 'wh-qp-save') {
      const qpTitleText = qpTitle?.textContent?.trim();
      btn.textContent = active ? 'Saved ✓' : 'Save';
      btn.setAttribute(
        'aria-label',
        qpTitleText
          ? active
            ? `Remove ${qpTitleText} from saved`
            : `Save ${qpTitleText}`
          : active
            ? 'Remove from saved'
            : 'Save wallpaper',
      );
      return;
    }
    if (!btn.dataset.saveTitle) {
      const cardTitle = btn.closest('.card')?.querySelector('.card-title')?.textContent?.trim() || '';
      const orig = btn.getAttribute('aria-label') || '';
      const stripped = cardTitle || orig.replace(/^(Save|Remove)\s+/i, '').replace(/\s+from saved$/i, '').trim();
      if (stripped && !/^wallpaper$/i.test(stripped)) btn.dataset.saveTitle = stripped;
    }
    const labelName = btn.dataset.saveTitle;
    btn.setAttribute(
      'aria-label',
      labelName ? (active ? `Remove ${labelName} from saved` : `Save ${labelName}`) : active ? 'Remove from saved' : 'Save wallpaper',
    );
  });
};

document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-quick-save]');
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  const slug = btn.getAttribute('data-quick-save');
  if (!slug) return;
  const list = readSaved();
  const wasSaved = list.includes(slug);
  const next = wasSaved ? list.filter((s) => s !== slug) : [slug, ...list];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    win.whToast?.('Could not update saved wallpapers');
    return;
  }
  syncAllSavedUi();
  if (!wasSaved) {
    trackHit(slug, 'save');
    const card = btn.closest<HTMLElement>('.card');
    const cat = (card?.getAttribute('data-category') || '').toLowerCase();
    if (cat && cat !== 'motivation') {
      trackLocalTaste(
        {
          id: slug,
          title: card?.querySelector('.card-title')?.textContent?.trim() || '',
          category: cat,
          tags: (card?.getAttribute('data-tags') || '').split(',').filter(Boolean),
          colorFamily: card?.getAttribute('data-color-family') || '',
        },
        'save',
      );
    }
  }
  window.dispatchEvent(new Event('wh-saved-updated'));
  win.whToast?.(wasSaved ? 'Removed from saved' : 'Saved to bookmarks');
});

// Quick Preview Modal
const qpModal = document.getElementById('wh-qp-modal');
const qpImg = document.getElementById('wh-qp-img');
const qpTitle = document.getElementById('wh-qp-title');
const qpDim = document.getElementById('wh-qp-dim');
const qpOpen = document.getElementById('wh-qp-open');
const qpDl = document.getElementById('wh-qp-dl');
const qpSave = document.getElementById('wh-qp-save');
const qpCompare = document.querySelector<HTMLAnchorElement>('#wh-qp-compare');
qpCompare?.addEventListener('click', () => {
  if (location.pathname === '/saved/') {
    closeQp(false);
    const comparison = document.querySelector<HTMLDetailsElement>('#compare');
    if (comparison) {
      comparison.open = true;
      comparison.scrollIntoView({ block: 'center' });
    }
  }
});
const qpRemix = document.getElementById('wh-qp-remix');

const qpClose = document.getElementById('wh-qp-close');
let qpLastFocused: HTMLElement | null = null;

const closeQp = (restoreFocus = true) => {
  if (!qpModal || qpModal.hidden) return;
  qpModal.hidden = true;
  document.body.style.overflow = '';
  if (restoreFocus && qpLastFocused && typeof qpLastFocused.focus === 'function') qpLastFocused.focus();
  qpLastFocused = null;
};
qpClose?.addEventListener('click', () => closeQp(true));
qpDl?.addEventListener('click', (e) => {
  const slug = qpDl.dataset.slug || '';
  const variant = qpDl.dataset.variant || 'original';
  if (slug) {
    const cat = qpDl.dataset.cat || '';
    if (cat && cat !== 'motivation') {
      trackLocalTaste(
        {
          id: slug,
          title: qpTitle?.textContent?.trim() || '',
          category: cat,
          tags: (qpDl.dataset.tags || '').split(',').filter(Boolean),
          colorFamily: qpDl.dataset.family || '',
        },
        'download',
      );
    }
  }
  const fireHit = () => { if (slug) trackHit(slug, 'download', variant); };
  if (qpDl instanceof HTMLAnchorElement) {
    if (!handleCrossOriginDownload(qpDl, e, fireHit)) fireHit();
  } else {
    fireHit();
  }
});
qpModal?.addEventListener('click', (e) => {
  if (e.target === qpModal) closeQp(true);
});
const resolveQpData = (btn: HTMLElement) => {
  const card = btn.closest<HTMLElement>('.card');
  const slug =
    btn.getAttribute('data-qp-slug') ||
    card?.querySelector<HTMLElement>('[data-quick-save]')?.getAttribute('data-quick-save') ||
    '';
  const col =
    btn.getAttribute('data-qp-color') ||
    card?.getAttribute('style')?.match(/#([0-9a-f]{6})/i)?.[1] ||
    '';
  const thumbSrc = card?.querySelector<HTMLImageElement>('img.card-img')?.getAttribute('src') || '';
  const src = btn.getAttribute('data-qp-src') || thumbSrc.replace(/thumb\.webp$/, 'preview.webp');
  const title = btn.getAttribute('data-qp-title') || card?.querySelector('.card-title')?.textContent?.trim() || 'Preview';
  const url = btn.getAttribute('data-qp-url') || card?.querySelector<HTMLAnchorElement>('.card-link')?.getAttribute('href') || '/';
  const rawDl = btn.getAttribute('data-qp-dl') || '';
  const imageBase = document.documentElement.dataset.imageBase || '';
  const dl = !rawDl
    ? '/'
    : rawDl.startsWith('/') || /^https?:\/\//i.test(rawDl)
      ? rawDl
      : thumbSrc
        ? thumbSrc.replace(/\/[^/]+$/, `/${rawDl}`)
        : `${imageBase}/wallpapers/${encodeURIComponent(slug)}/${rawDl}`;
  const sub = card?.querySelector('.card-sub')?.textContent || '';
  const dim = btn.getAttribute('data-qp-dim') || (sub.includes('·') ? sub.split('·').pop()?.trim() || '' : '');
  return { slug, col, src, title, url, dl, dim };
};

document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-quick-preview]');
  if (!btn || !qpModal) return;
  e.preventDefault();
  e.stopPropagation();
  const wasHidden = qpModal.hidden;
  if (wasHidden) {
    closeMobMenu(false);
    closeShortcuts(false);
    closeCmd(false);
    window.dispatchEvent(new CustomEvent('wh-close-lightbox'));
    qpLastFocused = (document.activeElement as HTMLElement | null) || btn;
  }
  const { slug, col, src, title, url, dl, dim } = resolveQpData(btn);
  if (qpImg) {
    qpImg.setAttribute('src', src);
    qpImg.setAttribute('alt', title);
  }
  if (qpTitle) qpTitle.textContent = title;
  if (qpDim) qpDim.textContent = dim;
  if (qpOpen) qpOpen.setAttribute('href', url);
  if (qpDl) {
    qpDl.setAttribute('href', dl);
    qpDl.dataset.slug = slug;
    qpDl.dataset.variant = dim.replace(/×/g, 'x');
    const card = btn.closest<HTMLElement>('.card');
    qpDl.dataset.cat = (card?.getAttribute('data-category') || '').toLowerCase();
    qpDl.dataset.tags = card?.getAttribute('data-tags') || '';
    qpDl.dataset.family = card?.getAttribute('data-color-family') || '';
  }
  if (qpSave) {
    qpSave.setAttribute('data-quick-save', slug);
    qpSave.hidden = !slug;
  }
  if (qpCompare) {
    qpCompare.hidden = !slug;
    qpCompare.href = '/saved/#compare=' + encodeURIComponent(slug);
  }
  if (qpRemix) {
    qpRemix.setAttribute(
      'href',
      slug ? `/create/#bg=${encodeURIComponent(slug)}` : col ? `/create/#remix=${encodeURIComponent(col)}` : '/create/',
    );
  }
  syncAllSavedUi();
  qpModal.hidden = false;
  document.body.style.overflow = 'hidden';
  if (wasHidden) qpClose?.focus();
});

// Theme toggle
const syncThemeButtons = (theme: 'light' | 'dark') => {
  const isLight = theme === 'light';
  const label = isLight ? 'Switch to dark theme' : 'Switch to light theme';
  for (const id of ['theme-toggle', 'footer-theme-toggle']) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.setAttribute('aria-pressed', String(isLight));
    el.setAttribute('aria-label', label);
    el.setAttribute('title', label);
  }
};

const applyTheme = (next: 'light' | 'dark') => {
  const commit = () => {
    document.documentElement.setAttribute('data-theme', next);
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', next === 'light' ? '#ffffff' : '#141416');
    syncThemeButtons(next);
    try {
      localStorage.setItem('wh_theme_v1', next);
    } catch {}
  };
  const docWithVT = document as Document & {
    startViewTransition?: (cb: () => void) => {
      ready?: Promise<unknown>;
      finished?: Promise<unknown>;
      updateCallbackDone?: Promise<unknown>;
    } | void;
  };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (docWithVT.startViewTransition && !reduceMotion) {
    try {
      const vt = docWithVT.startViewTransition(commit);
      if (vt) {
        vt.ready?.catch(() => {});
        vt.finished?.catch(() => {});
        vt.updateCallbackDone?.catch(() => {});
      }
      return;
    } catch {}
  }
  commit();
};

syncThemeButtons(document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

const toggleTheme = () => {
  const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  applyTheme(current === 'light' ? 'dark' : 'light');
};
document.getElementById('theme-toggle')?.addEventListener('click', toggleTheme);
document.getElementById('footer-theme-toggle')?.addEventListener('click', toggleTheme);

// Header Tools dropdown (click, desktop hover bridge, keyboard Esc & outside click)
const navDropdowns = Array.from(document.querySelectorAll<HTMLElement>('[data-nav-dropdown]'));
const closeAllNavDropdowns = (restoreFocus = false) => {
  navDropdowns.forEach((dd) => {
    const trigger = dd.querySelector<HTMLButtonElement>('.nav-drop-trigger');
    const panel = dd.querySelector<HTMLElement>('.nav-drop-panel');
    if (!dd.classList.contains('is-open')) return;
    dd.classList.remove('is-open');
    trigger?.setAttribute('aria-expanded', 'false');
    if (panel) panel.hidden = true;
    if (restoreFocus) trigger?.focus();
  });
};
navDropdowns.forEach((dd) => {
  const trigger = dd.querySelector<HTMLButtonElement>('.nav-drop-trigger');
  const panel = dd.querySelector<HTMLElement>('.nav-drop-panel');
  if (!trigger || !panel) return;
  // Hovering opens the menu for a moment; a click keeps it open until the next click, Esc or a click outside.
  let pinned = false;
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  const openMenu = () => {
    if (closeTimer) clearTimeout(closeTimer);
    if (!dd.classList.contains('is-open')) pinned = false;
    navDropdowns.forEach((other) => {
      if (other !== dd && other.classList.contains('is-open')) {
        other.classList.remove('is-open');
        other.querySelector('.nav-drop-trigger')?.setAttribute('aria-expanded', 'false');
        const otherPanel = other.querySelector<HTMLElement>('.nav-drop-panel');
        if (otherPanel) otherPanel.hidden = true;
      }
    });
    dd.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
  };
  const closeMenu = () => {
    if (closeTimer) clearTimeout(closeTimer);
    pinned = false;
    dd.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
  };
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (pinned && dd.classList.contains('is-open')) {
      closeMenu();
      return;
    }
    openMenu();
    pinned = true;
  });
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  dd.addEventListener('mouseenter', () => {
    if (canHover.matches) openMenu();
  });
  dd.addEventListener('mouseleave', () => {
    if (!canHover.matches || pinned) return;
    closeTimer = setTimeout(closeMenu, 140);
  });
  dd.addEventListener('focusout', (e) => {
    const next = e.relatedTarget as Node | null;
    if (next && !dd.contains(next)) closeMenu();
  });
});
document.addEventListener('click', (e) => {
  const target = e.target as Node | null;
  if (!navDropdowns.some((dd) => target && dd.contains(target))) closeAllNavDropdowns(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const openDd = navDropdowns.find((dd) => dd.classList.contains('is-open'));
  if (!openDd) return;
  const inside = Boolean(document.activeElement && openDd.contains(document.activeElement));
  closeAllNavDropdowns(inside);
});

// Instant Command Palette (Ctrl+K / /)
const cmdModal = document.getElementById('wh-cmd-modal');
const cmdInput = document.getElementById('wh-cmd-input') as HTMLInputElement | null;
const cmdResults = document.getElementById('wh-cmd-results');
/** The /search/ engine with its index, loaded when the palette opens for the first time. */
let cmdSearch: { api: typeof import('./search-client'); bundle: import('./search-client').SearchBundle } | null = null;
const quickRoutes = [
  { title: 'Random Wallpaper', sub: 'Jump to a surprise pick for your screen (R)', href: '#random-wallpaper' },
  { title: 'Feed', sub: 'Full-screen vertical wallpaper feed', href: '/discover/' },
  { title: 'Wallpaper Maker', sub: 'Add your own words to a wallpaper', href: '/create/' },
  { title: '4K UHD Wallpapers', sub: 'Verified 3840×2160 widescreen backgrounds', href: '/4k/' },
  { title: 'Green 4K Desktop', sub: 'Forest, moss, jade & sage 4K monitor picks', href: '/4k/green/' },
  { title: 'Dark AMOLED & OLED', sub: 'Low-glare dark picks for OLED phones & monitors', href: '/amoled/' },
  { title: 'Foldable Phone Wallpapers', sub: 'Galaxy Z Fold, Z Flip & Pixel Fold screens', href: '/foldable/' },
  { title: 'Wallpapers by Device', sub: 'iPhone Pro Max, Galaxy Ultra, Pixel, MacBook, Ultrawide & TV', href: '/devices/' },
  { title: 'Samsung Galaxy S25 & S26 Ultra', sub: 'QHD+ AMOLED vertical frames', href: '/devices/samsung-galaxy-ultra/' },
  { title: 'iPhone 16 & 17 Pro Max', sub: '1320×2868 Depth Effect OLED picks', href: '/devices/iphone-pro-max/' },
  { title: 'Samsung Odyssey G9 49"', sub: 'Native 5120×1440 32:9 panoramas', href: '/devices/odyssey-g9/' },
  { title: 'Matching Sets', sub: 'Coordinated 4K desktop & QHD+ phone pairs', href: '/matching/' },
  { title: 'Browse by Color', sub: 'Black, Blue, Purple, Red, Pink, Warm & Gold, Green, White', href: '/color/' },
  { title: 'Saved Wallpapers', sub: 'Your bookmarks & custom folders', href: '/saved/' },
];
const cmdSection = (title: string, rows: string[]) => (rows.length ? `<div class="wh-cmd-sec">${title}</div>${rows.join('')}` : '');
const cmdRow = (href: string, title: string, sub: string, img = '') => {
  const text = `<span><strong>${escHtml(title)}</strong><small>${escHtml(sub)}</small></span>`;
  return `<a class="wh-cmd-item" href="${escHtml(href)}">${img ? `<span class="wh-cmd-pic">${img}${text}</span>` : text}<span aria-hidden="true">→</span></a>`;
};

const runPaletteCommand = (cmd: PaletteCommandId | string) => {
  closeCmd(false);
  if (cmd === 'dark' || cmd === 'light') {
    applyTheme(cmd);
    return;
  }
  if (cmd === 'create') {
    window.location.href = '/create/';
    return;
  }
  if (cmd === 'saved') {
    window.location.href = '/saved/';
    return;
  }
  if (cmd === 'random') {
    void openRandomWallpaper();
  }
};

const cmdThumb = (w: { thumb: string; color: string }) =>
  `<img src="${escHtml(w.thumb)}" alt="" width="48" height="32" loading="lazy" style="background:${safeHex(w.color)}" />`;

const renderCmd = (q = '') => {
  if (!cmdResults) return;
  const clean = q.trim().toLowerCase();
  if (!clean) {
    cmdResults.innerHTML = cmdSection('Quick jump', quickRoutes.map((r) => cmdRow(r.href, r.title, r.sub)));
    return;
  }
  const matchedCommands = matchPaletteCommands(q);
  if (matchedCommands !== null) {
    const list = matchedCommands.length ? matchedCommands : PALETTE_COMMANDS;
    const heading = matchedCommands.length ? 'Commands' : 'Available commands';
    cmdResults.innerHTML =
      `<div class="wh-cmd-sec">${heading}</div>` +
      list
        .map(
          (c) =>
            `<a class="wh-cmd-item" href="#cmd-${c.id}" data-cmd="${c.id}"><span><strong>${escHtml(c.cmd)}</strong><small>${escHtml(c.title)} · ${escHtml(c.sub)}</small></span><span>↵</span></a>`,
        )
        .join('');
    return;
  }
  const typed = q.trim();
  const searchUrl = (query: string) => `/search/?q=${encodeURIComponent(query)}`;
  const matchedRoutes = quickRoutes.filter((r) => `${r.title} ${r.sub}`.toLowerCase().includes(clean));
  const pages = cmdSection('Pages', matchedRoutes.map((r) => cmdRow(r.href, r.title, r.sub)));
  // A page typed by name ("saved", "feed") opens on Enter; anything else opens the search.
  const pageFirst = matchedRoutes.some((r) => r.title.toLowerCase().startsWith(clean));

  let found = cmdRow(searchUrl(typed), `Search "${typed}"`, 'Open full search page');
  if (cmdSearch) {
    const { api, bundle } = cmdSearch;
    const state = { query: typed, prefer: visitorScreen() };
    const { ranked, corrected } = api.runSearchQuery(bundle, state);
    const query = corrected || typed;
    const link = api.relatedLink(typed);
    const rows = link ? [cmdRow(link.href, link.label, 'Open page')] : [];
    if (ranked.items.length) {
      rows.push(cmdRow(searchUrl(query), `See all ${ranked.items.length} results for "${query}"`, corrected ? `No match for "${typed}"` : 'Open full search page'));
      const pics = ranked.items
        .slice(0, 8)
        .map((w) => cmdRow(`/wallpaper/${encodeURIComponent(w.slug)}/`, w.title, `${w.category} · ${w.width}×${w.height}`, cmdThumb(w)));
      found = rows.join('') + cmdSection('Wallpapers', pics);
    } else {
      const { options } = api.closestSearches(bundle, state);
      const near = options.map((o) => cmdRow(searchUrl(o.query), o.label, api.countLabel(o.count), cmdThumb(o.items[0])));
      found = near.length || rows.length
        ? `${rows.join('')}${cmdSection(`No match for "${escHtml(typed)}". Closest searches`, near)}`
        : cmdRow('/search/', `No match for "${typed}"`, 'Browse all wallpapers');
    }
  }
  cmdResults.innerHTML = pageFirst ? pages + found : found + pages;
};

let cmdLastFocused: HTMLElement | null = null;
let cmdSelIdx = -1;

const RANDOM_SEEN_KEY = 'wh_random_seen_v1';
let randomBusy = false;

const resolveRandomOrientation = (triggerEl?: HTMLElement | null): RandomOrientation => {
  const homePressed = document.querySelector<HTMLElement>('#home-device-bar [data-orient][aria-pressed="true"]');
  const homeOrient = homePressed?.getAttribute('data-orient');
  if (homeOrient === 'portrait' || homeOrient === 'landscape') return homeOrient;

  const gridWrap = triggerEl?.closest<HTMLElement>('[data-grid-wrapper]');
  const gridOrient = gridWrap
    ?.querySelector<HTMLElement>('[data-filter-orientation][aria-pressed="true"]')
    ?.getAttribute('data-filter-orientation');
  if (gridOrient === 'portrait' || gridOrient === 'landscape') return gridOrient;

  const p = window.location.pathname;
  if (/^\/(phone|iphone|android)\b/.test(p)) return 'portrait';
  if (/^\/(desktop|4k|ultrawide|mac)\b/.test(p)) return 'landscape';
  return window.matchMedia('(max-aspect-ratio: 1/1)').matches ? 'portrait' : 'landscape';
};

const openRandomWallpaper = async (triggerEl?: HTMLElement | null) => {
  if (randomBusy) return;
  randomBusy = true;
  triggerEl?.classList.add('is-loading');
  try {
    const index = await fetchSearchIndex().catch(() => []);
    if (!index.length) {
      win.whToast?.('Could not load wallpapers right now');
      return;
    }
    let seenSlugs: string[] = [];
    try {
      const parsed = JSON.parse(sessionStorage.getItem(RANDOM_SEEN_KEY) || '[]');
      if (Array.isArray(parsed)) seenSlugs = parsed.filter((s): s is string => typeof s === 'string');
    } catch {}
    const currentMatch = window.location.pathname.match(/^\/wallpaper\/([^/]+)\/?$/);
    const currentSlug = currentMatch ? decodeURIComponent(currentMatch[1]) : '';
    const orientation = resolveRandomOrientation(triggerEl);
    const gallery = document.querySelector<HTMLButtonElement>('[data-device-default="1"] [data-random-wallpaper]');
    if (gallery?.disabled) {
      win.whToast?.('No matching wallpapers found');
      return;
    }
    const matches = gallery?.dataset.matching;
    const slugs = matches ? new Set(matches.split(' ')) : null;
    const pool = gallery ? index.filter((item) => {
      if (slugs) return slugs.has(item.slug);
      const ratio = item.width / Math.max(1, item.height);
      const profile = item.orientation === 'portrait' ? 'phone' : ratio >= 4.4 ? 'triple' : ratio >= 2.85 ? 'dual' : ratio >= 2 ? 'ultrawide' : 'desktop';
      return profile === visitorScreen();
    }) : index;
    const { pick, nextSeen } = pickRandomWallpaper(pool, { orientation, seenSlugs, currentSlug });
    if (!pick) {
      win.whToast?.('No matching wallpapers found');
      return;
    }
    try {
      sessionStorage.setItem(RANDOM_SEEN_KEY, JSON.stringify(nextSeen));
    } catch {}
    window.location.href = `/wallpaper/${encodeURIComponent(pick.slug)}/`;
  } finally {
    randomBusy = false;
    triggerEl?.classList.remove('is-loading');
  }
};

document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-random-wallpaper]');
  if (!btn) return;
  e.preventDefault();
  void openRandomWallpaper(btn);
});

const openCmd = async () => {
  if (!cmdModal || !cmdInput) return;
  closeMobMenu(false);
  closeShortcuts(false);
  closeQp(false);
  window.dispatchEvent(new CustomEvent('wh-close-lightbox'));
  cmdLastFocused = document.activeElement as HTMLElement | null;
  cmdModal.hidden = false;
  document.body.style.overflow = 'hidden';
  cmdInput.value = '';
  cmdSelIdx = -1;
  renderCmd('');
  cmdInput.focus();
  if (cmdSearch) return;
  try {
    const api = await import('./search-client');
    cmdSearch = { api, bundle: await api.loadSearchBundle() };
    if (!cmdModal.hidden && cmdInput.value.trim()) {
      renderCmd(cmdInput.value);
      syncCmdSel();
    }
  } catch {
    // Offline or a dropped connection: the "Search …" row still opens the search page.
  }
};

const closeCmd = (restoreFocus = true) => {
  if (!cmdModal || cmdModal.hidden) return;
  cmdModal.hidden = true;
  document.body.style.overflow = '';
  if (restoreFocus && cmdLastFocused && typeof cmdLastFocused.focus === 'function') cmdLastFocused.focus();
  cmdLastFocused = null;
};

cmdModal?.addEventListener('click', (e) => {
  if (e.target === cmdModal) {
    closeCmd(true);
    return;
  }
  const link = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a.wh-cmd-item');
  const cmdId = link?.getAttribute('data-cmd');
  if (cmdId) {
    e.preventDefault();
    runPaletteCommand(cmdId);
    return;
  }
  if (link?.getAttribute('href') === '#random-wallpaper') {
    e.preventDefault();
    closeCmd(false);
    void openRandomWallpaper();
  }
});

const syncCmdSel = () => {
  const items = Array.from(cmdResults?.querySelectorAll<HTMLAnchorElement>('a.wh-cmd-item') || []);
  items.forEach((el, i) => el.classList.toggle('is-selected', i === cmdSelIdx));
  if (cmdSelIdx >= 0 && items[cmdSelIdx]) items[cmdSelIdx].scrollIntoView({ block: 'nearest' });
};

let cmdDebounce: ReturnType<typeof setTimeout> | undefined;
const renderCmdNow = () => {
  if (cmdDebounce) clearTimeout(cmdDebounce);
  cmdDebounce = undefined;
  if (cmdInput) renderCmd(cmdInput.value);
};
cmdInput?.addEventListener('input', () => {
  cmdSelIdx = -1;
  if (cmdDebounce) clearTimeout(cmdDebounce);
  cmdDebounce = setTimeout(renderCmdNow, 80);
});

cmdInput?.addEventListener('keydown', (e) => {
  // Enter right after the last letter must act on that word, not on the list from before it.
  if (cmdDebounce && (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp')) renderCmdNow();
  const items = Array.from(cmdResults?.querySelectorAll<HTMLAnchorElement>('a.wh-cmd-item') || []);
  if (e.key === 'ArrowDown' && items.length) {
    e.preventDefault();
    cmdSelIdx = (cmdSelIdx + 1) % items.length;
    syncCmdSel();
    return;
  }
  if (e.key === 'ArrowUp' && items.length) {
    e.preventDefault();
    cmdSelIdx = (cmdSelIdx - 1 + items.length) % items.length;
    syncCmdSel();
    return;
  }
  if (e.key === 'Enter') {
    const rawVal = (cmdInput.value || '').trim().toLowerCase();
    if (rawVal.startsWith('>')) {
      e.preventDefault();
      const target = cmdSelIdx >= 0 ? items[cmdSelIdx] : items[0];
      const cmdAttr = target?.getAttribute('data-cmd');
      if (cmdAttr) {
        runPaletteCommand(cmdAttr);
        return;
      }
      const cmd = rawVal.slice(1).trim();
      if (cmd === 'dark' || cmd === 'light' || cmd === 'create' || cmd === 'saved' || cmd === 'random') {
        runPaletteCommand(cmd);
        return;
      }
      closeCmd();
      return;
    }
    const target = cmdSelIdx >= 0 ? items[cmdSelIdx] : items[0];
    if (target) {
      e.preventDefault();
      const href = target.getAttribute('href') || '/search/';
      if (href === '#random-wallpaper') {
        closeCmd(false);
        void openRandomWallpaper();
        return;
      }
      window.location.href = href;
    }
  }
});

// Quick Preview Prev / Next across visible cards
const stepQp = (dir: number) => {
  const btns = Array.from(document.querySelectorAll<HTMLElement>('[data-quick-preview]')).filter(
    (b) => !b.closest<HTMLElement>('.card')?.hidden,
  );
  if (!btns.length || !qpSave) return;
  const curSlug = qpSave.getAttribute('data-quick-save') || '';
  const idx = btns.findIndex((b) => resolveQpData(b).slug === curSlug);
  const nextBtn = btns[(idx + dir + btns.length) % btns.length];
  nextBtn?.click();
};
document.getElementById('wh-qp-prev')?.addEventListener('click', () => stepQp(-1));
document.getElementById('wh-qp-next')?.addEventListener('click', () => stepQp(1));

syncAllSavedUi();
window.addEventListener('wh-saved-updated', syncAllSavedUi);
window.addEventListener('storage', syncAllSavedUi);

// Keyboard shortcuts help dialog (?) + / and Ctrl+K command palette
const shortcutsDialog = document.getElementById('shortcuts-dialog');
const openShortcutsBtn = document.getElementById('open-shortcuts-btn');
const closeShortcutsBtn = document.getElementById('close-shortcuts-btn');
let lastFocused: HTMLElement | null = null;

// Mobile navigation menu (<= 860px)
const mobMenuBtn = document.getElementById('mobile-menu-btn');
const mobMenuDialog = document.getElementById('mobile-menu-dialog');
const mobMenuClose = document.getElementById('close-mobile-menu-btn');
const closeMobMenu = (restoreFocus = true) => {
  if (!mobMenuDialog || mobMenuDialog.hidden) return;
  mobMenuDialog.hidden = true;
  mobMenuBtn?.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
  if (restoreFocus) mobMenuBtn?.focus();
};
const openMobMenu = () => {
  if (!mobMenuDialog) return;
  closeShortcuts(false);
  closeQp(false);
  closeCmd(false);
  closeAllNavDropdowns(false);
  mobMenuDialog.hidden = false;
  mobMenuBtn?.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
  mobMenuClose?.focus();
};
mobMenuBtn?.addEventListener('click', () => {
  if (mobMenuDialog?.hidden) openMobMenu();
  else closeMobMenu(true);
});
mobMenuClose?.addEventListener('click', () => closeMobMenu(true));
mobMenuDialog?.addEventListener('click', (e) => {
  if (e.target === mobMenuDialog) closeMobMenu(true);
});

const openShortcuts = () => {
  if (!shortcutsDialog) return;
  closeMobMenu(false);
  closeQp(false);
  closeCmd(false);
  window.dispatchEvent(new CustomEvent('wh-close-lightbox'));
  lastFocused = document.activeElement as HTMLElement | null;
  shortcutsDialog.hidden = false;
  document.body.style.overflow = 'hidden';
  closeShortcutsBtn?.focus();
};

const closeShortcuts = (restoreFocus = true) => {
  if (!shortcutsDialog || shortcutsDialog.hidden) return;
  shortcutsDialog.hidden = true;
  document.body.style.overflow = '';
  if (restoreFocus && lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  lastFocused = null;
};

openShortcutsBtn?.addEventListener('click', openShortcuts);
closeShortcutsBtn?.addEventListener('click', () => closeShortcuts(true));
shortcutsDialog?.addEventListener('click', (e) => {
  if (e.target === shortcutsDialog) closeShortcuts(true);
});

const openQuickSearch = () => {
  const searchInput = document.getElementById('search-page-input');
  if (searchInput) searchInput.focus();
  else void openCmd();
};

const FOCUSABLE_SEL = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const getActiveModal = (): HTMLElement | null => {
  const candidates = [
    mobMenuDialog,
    shortcutsDialog,
    qpModal,
    cmdModal,
    document.getElementById('wp-lightbox'),
    document.querySelector<HTMLElement>('[data-feed-sheet]:not([hidden])'),
  ];
  return candidates.find((el): el is HTMLElement => Boolean(el && !el.hidden)) ?? null;
};

document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
    const tab = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('[role="tab"]');
    const list = tab?.closest<HTMLElement>('[role="tablist"]');
    if (tab && list) {
      const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])')).filter(
        (el) => !el.hidden && el.offsetParent !== null,
      );
      const idx = tabs.indexOf(tab);
      if (idx >= 0 && tabs.length >= 2) {
        e.preventDefault();
        const nextIdx =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? tabs.length - 1
              : (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[nextIdx].focus();
        tabs[nextIdx].click();
        return;
      }
    }
  }
  if (e.key === 'Tab') {
    const modal = getActiveModal();
    if (modal && !modal.hasAttribute('data-feed-sheet')) {
      const focusable = Array.from(modal.querySelectorAll<HTMLElement>(FOCUSABLE_SEL)).filter(
        (el) => !el.hidden && el.offsetParent !== null,
      );
      if (focusable.length) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (!active || !modal.contains(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
  }
  if (e.key === 'Escape') {
    const hadOwnModal = Boolean(
      (mobMenuDialog && !mobMenuDialog.hidden) ||
      (shortcutsDialog && !shortcutsDialog.hidden) ||
      (qpModal && !qpModal.hidden) ||
      (cmdModal && !cmdModal.hidden),
    );
    closeMobMenu();
    closeShortcuts();
    closeQp();
    closeCmd();
    if (hadOwnModal && !getActiveModal()) document.body.style.overflow = '';
    return;
  }
  if (qpModal && !qpModal.hidden) {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepQp(-1);
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepQp(1);
      return;
    }
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openQuickSearch();
    return;
  }
  const activeEl = document.activeElement as HTMLElement | null;
  const tag = activeEl?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || activeEl?.isContentEditable) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const activeModal = getActiveModal();
  if (e.key === '?') {
    if (activeModal && activeModal !== shortcutsDialog) return;
    e.preventDefault();
    if (shortcutsDialog?.hidden) openShortcuts();
    else closeShortcuts();
    return;
  }
  if (activeModal) return;
  if (e.key === 'r' || e.key === 'R') {
    if (e.defaultPrevented || document.getElementById('dual-splitter-app') || document.getElementById('split-random-btn')) return;
    e.preventDefault();
    void openRandomWallpaper();
    return;
  }
  if (e.key !== '/') return;
  e.preventDefault();
  openQuickSearch();
});

const backToTop = document.getElementById('back-to-top');
if (backToTop) {
  let scrollTick = false;
  const syncScrollUi = () => {
    scrollTick = false;
    backToTop.hidden = window.scrollY < Math.max(480, window.innerHeight * 1.5);
  };
  const onScroll = () => {
    if (!scrollTick) {
      scrollTick = true;
      requestAnimationFrame(syncScrollUi);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  backToTop.addEventListener('click', () => {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  });
  syncScrollUi();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
