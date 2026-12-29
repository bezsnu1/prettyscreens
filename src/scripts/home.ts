import { RECENT_KEY, SAVED_KEY, escHtml, fetchSearchIndex, quickDownloadSize, readStringList, safeHex, type SearchIndexItem } from './shared';
import { analyzeScreenMetrics, isValidScreen, type ScreenProfile } from '../lib/tools-math';
import { isExcludedFromHome, isMangaInkWallpaper, isMotivationItem } from '../lib/wallpaper-predicates.mjs';

const SCREEN_STORAGE_KEY = 'wh_screen_profile_v1';

// Seasonal hero link: show the first in-season page (links are pre-sorted by priority).
{
  const month = new Date().getMonth() + 1;
  // The build already shows the links for the build month; correct them only if the visitor's month differs.
  const seasonal = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-season-months]'));
  const link = seasonal.find((a) => (a.dataset.seasonMonths || '').split(',').map(Number).includes(month));
  seasonal.forEach((a) => {
    if (a.hidden !== (a !== link)) a.hidden = a !== link;
  });
  // Independent in-season links (e.g. the New Year goals maker in Nov–Jan).
  document.querySelectorAll<HTMLAnchorElement>('[data-inseason-months]').forEach((a) => {
    const show = (a.dataset.inseasonMonths || '').split(',').map(Number).includes(month);
    if (a.hidden === show) a.hidden = !show;
  });
}

// Suggestions under the big search box: the engine and its index load when the visitor first enters it.
{
  const box = document.getElementById('hero-search-input') as HTMLInputElement | null;
  if (box) {
    const syncHeroPlaceholder = () => {
      box.placeholder = window.innerWidth <= 340 ? '4K, cars, dark…' : 'Try “4K” or “cars”';
    };
    syncHeroPlaceholder();
    window.addEventListener('resize', syncHeroPlaceholder, { passive: true });
  }
  const load = () => void import('./hero-suggest').catch(() => {});
  if (box && document.activeElement === box) load();
  else box?.addEventListener('focus', load, { once: true });
}

// Physical display detection (consistent with analyzeScreenMetrics, never fooled by narrowed desktop windows).
const metrics = analyzeScreenMetrics({
  screenWidth: window.screen?.width || window.innerWidth,
  screenHeight: window.screen?.height || window.innerHeight,
  viewportWidth: window.innerWidth,
  viewportHeight: window.innerHeight,
  dpr: window.devicePixelRatio || 1,
});
const detectedProfile: ScreenProfile = metrics.profile;
document.documentElement.setAttribute('data-screen-profile', detectedProfile);

const screenTextEl = document.getElementById('home-screen-text');
const syncScreenText = () => {
  if (!screenTextEl) return;
  screenTextEl.textContent =
    window.innerWidth <= 520
      ? `Your screen: ${metrics.physicalW}×${metrics.physicalH}`
      : `Your display: ${metrics.physicalW}×${metrics.physicalH} (${metrics.aspectRatio})`;
};
syncScreenText();
window.addEventListener('resize', syncScreenText, { passive: true });

// One profile per gallery format, shared with the grid and the page URL.
const dev = document.getElementById('home-device-bar');
if (dev) {
  const dBtns = dev.querySelectorAll<HTMLElement>('[data-screen]');
  const select = document.querySelector<HTMLSelectElement>("#home-format");
  select?.addEventListener("change", () => Array.from(dBtns).find(b => b.dataset.screen === select.value)?.click());
  const setDev = (val: ScreenProfile) => {
    if (select) select.value = val;
    dBtns.forEach((b) => {
      const active = b.dataset.screen === val;
      b.setAttribute('aria-pressed', String(active));
      b.classList.toggle('is-active', active);
    });
    const banner = document.querySelector<HTMLElement>('[data-live-triple-banner]');
    if (banner) banner.hidden = val !== 'triple';
    document.documentElement.setAttribute('data-home-screen', val);
  };
  const resolveInitialScreen = (): ScreenProfile => {
    const params = new URLSearchParams(window.location.search);
    const qScreen = params.get('screen');
    if (isValidScreen(qScreen)) return qScreen;
    const qOrient = params.get('orient');
    if (qOrient === 'portrait') return 'phone';
    if (qOrient === 'landscape') return 'desktop';
    try {
      const saved = sessionStorage.getItem(SCREEN_STORAGE_KEY);
      if (isValidScreen(saved)) return saved;
    } catch {}
    const attr = document.documentElement.getAttribute('data-home-screen');
    if (isValidScreen(attr)) return attr;
    return detectedProfile;
  };
  setDev(resolveInitialScreen());
  dev.setAttribute('data-tabs-init', '1');

  dBtns.forEach((b) =>
    b.addEventListener('click', () => {
      const raw = b.getAttribute('data-screen');
      const next: ScreenProfile = isValidScreen(raw) ? raw : 'desktop';
      setDev(next);
      try {
        sessionStorage.setItem(SCREEN_STORAGE_KEY, next);
      } catch {}
      window.dispatchEvent(new CustomEvent('wh-grid-screen', { detail: { screen: next } }));
    }),
  );
}

// "Picked for you" from saved + recently viewed (local only, nothing leaves the device).
const seeds = [...new Set([...readStringList(SAVED_KEY), ...readStringList(RECENT_KEY)])];
const sec = document.getElementById('home-personal');
const pGrid = document.getElementById('personal-grid');

if (seeds.length && sec && pGrid) {
  fetchSearchIndex()
    .then((items) => {
      const bySlug = new Map(items.map((w) => [w.slug, w]));
      const seedItems = seeds.map((s) => bySlug.get(s)).filter((w): w is SearchIndexItem => Boolean(w));
      if (!seedItems.length) return;
      const favCats = new Set(seedItems.map((w) => w.category));
      const favTags = new Set(seedItems.flatMap((w) => w.tags || []));
      const seedSet = new Set(seeds);
      const ranked = items
        .filter((w) => !seedSet.has(w.slug) && !isMotivationItem(w) && !isExcludedFromHome(w) && !isMangaInkWallpaper(w))
        .map((w) => {
          let score = favCats.has(w.category) ? 2.5 : 0;
          for (const t of w.tags || []) if (favTags.has(t)) score += 1.2;
          return { w, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map((x) => x.w);
      if (!ranked.length) return;
      pGrid.innerHTML = ranked
        .map((item) => {
          const h = Math.round((600 * item.height) / item.width);
          const dlAttr = item.dl ? ` data-qp-dl="${escHtml(item.dl)}" data-qp-dim="${escHtml(quickDownloadSize(item))}"` : '';
          return `<article class="card" style="background:${safeHex(item.color)}"><a class="card-link" href="/wallpaper/${encodeURIComponent(item.slug)}/" aria-label="${escHtml(item.title)}"><img class="card-img is-loaded" src="${escHtml(item.thumb)}" alt="${escHtml(item.title)}" width="600" height="${h}" loading="lazy" decoding="async" /><span class="card-overlay"><span class="card-title">${escHtml(item.title)}</span><span class="card-sub">${escHtml(item.category)} · ${item.width}×${item.height}</span></span></a><button type="button" class="card-preview-btn" data-quick-preview${dlAttr} aria-label="Quick preview" title="Quick preview"><svg width="15" height="15" aria-hidden="true"><use href="#ic-eye" /></svg></button><button type="button" class="card-save-btn" data-quick-save="${escHtml(item.slug)}" aria-pressed="false" aria-label="Save ${escHtml(item.title)}" title="Save to bookmarks"><svg width="15" height="15" fill="none" aria-hidden="true"><use href="#ic-bookmark" /></svg></button></article>`;
        })
        .join('');
      sec.hidden = false;
      window.dispatchEvent(new Event('wh-saved-updated'));
    })
    .catch(() => {});
}
