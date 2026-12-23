import { RECENT_KEY, SAVED_KEY, escHtml, getSearchIndexUrl, readStringList, safeHex, type SearchIndexItem } from './shared';
import { analyzeScreenMetrics, type ScreenProfile } from '../lib/tools-math';
import { isExcludedFromHome, isMangaInkWallpaper, isMotivationItem } from '../lib/wallpaper-predicates.mjs';

const SCREEN_STORAGE_KEY = 'wh_screen_profile_v1';
const isValidScreen = (v: string | null | undefined): v is ScreenProfile =>
  v === 'desktop' || v === 'phone' || v === 'ultrawide' || v === 'dual';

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

// Discreet manual Hero wallpaper switcher (zero auto-slider, zero CLS).
{
  interface HeroSlide {
    title: string;
    href: string;
    src: string;
    srcsetWebp: string;
    srcsetAvif: string;
    width: number;
    height: number;
    color: string;
  }
  interface HeroSlidesPayload {
    desktop: HeroSlide[];
    phone: HeroSlide[];
    desktopIndex: number;
    phoneIndex: number;
  }
  const nextBtn = document.getElementById('hero-next-btn');
  const dataEl = document.getElementById('hero-slides-data');
  const heroImg = document.getElementById('hero-img') as HTMLImageElement | null;
  const heroPic = document.getElementById('hero-picture');
  if (nextBtn && dataEl?.textContent && heroImg && heroPic) {
    try {
      const payload = JSON.parse(dataEl.textContent) as HeroSlidesPayload;
      let dIdx = Number(payload.desktopIndex) || 0;
      let pIdx = Number(payload.phoneIndex) || 0;
      const srcDesktopAvif = heroPic.querySelector<HTMLSourceElement>('[data-hero-source="desktop-avif"]');
      const srcPhoneAvif = heroPic.querySelector<HTMLSourceElement>('[data-hero-source="phone-avif"]');
      const srcPhoneWebp = heroPic.querySelector<HTMLSourceElement>('[data-hero-source="phone-webp"]');
      const creditDesktop = document.getElementById('hero-credit-desktop') as HTMLAnchorElement | null;
      const creditPhone = document.getElementById('hero-credit-phone') as HTMLAnchorElement | null;
      let swapTimer: ReturnType<typeof setTimeout> | undefined;

      const finishSwap = () => {
        if (swapTimer) clearTimeout(swapTimer);
        heroImg.classList.remove('is-swapping');
      };
      heroImg.addEventListener('load', finishSwap);
      heroImg.addEventListener('error', finishSwap);

      nextBtn.addEventListener('click', () => {
        const isPhoneView = window.matchMedia('(max-aspect-ratio: 1/1)').matches && payload.phone.length > 1;
        nextBtn.classList.remove('is-spinning');
        void nextBtn.offsetWidth;
        nextBtn.classList.add('is-spinning');

        heroImg.classList.add('is-swapping');
        if (swapTimer) clearTimeout(swapTimer);
        swapTimer = setTimeout(finishSwap, 380);

        if (isPhoneView) {
          pIdx = (pIdx + 1) % payload.phone.length;
          const slide = payload.phone[pIdx];
          if (!slide) return;
          if (srcPhoneAvif) srcPhoneAvif.srcset = slide.srcsetAvif;
          if (srcPhoneWebp) srcPhoneWebp.srcset = slide.srcsetWebp;
          heroImg.style.background = slide.color;
          if (creditPhone) {
            creditPhone.href = slide.href;
            creditPhone.textContent = `${slide.title} →`;
          }
        } else if (payload.desktop.length > 1) {
          dIdx = (dIdx + 1) % payload.desktop.length;
          const slide = payload.desktop[dIdx];
          if (!slide) return;
          if (srcDesktopAvif) srcDesktopAvif.srcset = slide.srcsetAvif;
          heroImg.srcset = slide.srcsetWebp;
          heroImg.src = slide.src;
          heroImg.width = slide.width;
          heroImg.height = slide.height;
          heroImg.style.background = slide.color;
          if (creditDesktop) {
            creditDesktop.href = slide.href;
            creditDesktop.textContent = `${slide.title} →`;
          }
        }
      });
    } catch {}
  }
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
      ? `${metrics.physicalW}×${metrics.physicalH}`
      : `Matched to your display: ${metrics.physicalW}×${metrics.physicalH} (${metrics.aspectRatio})`;
};
syncScreenText();
window.addEventListener('resize', syncScreenText, { passive: true });

// 4-tab screen profile switcher (Desktop 16:9, Phone, Ultrawide 21:9, Dual 32:9).
const dev = document.getElementById('home-device-bar');
if (dev) {
  const dBtns = dev.querySelectorAll<HTMLElement>('[data-screen]');
  const setDev = (val: ScreenProfile) => {
    dBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-screen') === val)));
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

  window.addEventListener('wh-grid-reset', (e) => {
    const detail = (e as CustomEvent<{ screen?: string }>).detail;
    const next: ScreenProfile = isValidScreen(detail?.screen) ? detail.screen : detectedProfile;
    try {
      sessionStorage.removeItem(SCREEN_STORAGE_KEY);
    } catch {}
    setDev(next);
  });
}

// Quick filter tabs drive the Grid below.
const bar = document.getElementById('home-quick-bar');
if (bar) {
  const btns = bar.querySelectorAll<HTMLElement>('[data-quick]');
  const setActive = (val: string) =>
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-quick') === val)));
  setActive(new URLSearchParams(window.location.search).get('quick') || 'all');
  btns.forEach((b) =>
    b.addEventListener('click', () => {
      const q = b.getAttribute('data-quick') || 'all';
      setActive(q);
      window.dispatchEvent(new CustomEvent('wh-grid-quick-filter', { detail: { quick: q } }));
    }),
  );
  window.addEventListener('wh-grid-reset', () => setActive('all'));
}

// "Picked for you" from saved + recently viewed (local only, nothing leaves the device).
const seeds = [...new Set([...readStringList(SAVED_KEY), ...readStringList(RECENT_KEY)])];
const sec = document.getElementById('home-personal');
const pGrid = document.getElementById('personal-grid');

if (seeds.length && sec && pGrid) {
  fetch(getSearchIndexUrl())
    .then((r) => (r.ok ? r.json() : []))
    .then((all: unknown) => {
      if (!Array.isArray(all) || !all.length) return;
      const items = all as SearchIndexItem[];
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
          const dlAttr = item.dl ? ` data-qp-dl="${escHtml(item.dl)}"` : '';
          return `<article class="card" style="background:${safeHex(item.color)}"><a class="card-link" href="/wallpaper/${encodeURIComponent(item.slug)}/" aria-label="${escHtml(item.title)}"><img class="card-img is-loaded" src="${escHtml(item.thumb)}" alt="${escHtml(item.title)}" width="600" height="${h}" loading="lazy" decoding="async" /><span class="card-overlay"><span class="card-title">${escHtml(item.title)}</span><span class="card-sub">${escHtml(item.category)} · ${item.width}×${item.height}</span></span></a><button type="button" class="card-preview-btn" data-quick-preview${dlAttr} aria-label="Quick preview" title="Quick preview"><svg width="15" height="15" aria-hidden="true"><use href="#ic-eye" /></svg></button><button type="button" class="card-save-btn" data-quick-save="${escHtml(item.slug)}" aria-pressed="false" aria-label="Save ${escHtml(item.title)}" title="Save to bookmarks"><svg width="15" height="15" fill="none" aria-hidden="true"><use href="#ic-bookmark" /></svg></button></article>`;
        })
        .join('');
      sec.hidden = false;
      window.dispatchEvent(new Event('wh-saved-updated'));
    })
    .catch(() => {});
}
