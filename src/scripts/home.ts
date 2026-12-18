import { RECENT_KEY, SAVED_KEY, escHtml, getSearchIndexUrl, readStringList, safeHex, type SearchIndexItem } from './shared';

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

// Device tabs: default to this screen's shape (phones / <=820px -> Phone, desktop -> Desktop), switchable.
const phoneMq = window.matchMedia('(max-width: 820px), (max-aspect-ratio: 1/1)');
const isPhoneView = () => phoneMq.matches;
const dev = document.getElementById('home-device-bar');
if (dev) {
  const dBtns = dev.querySelectorAll<HTMLElement>('[data-orient]');
  const setDev = (val: string) =>
    dBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-orient') === val)));
  let userPicked = new URLSearchParams(window.location.search).has('orient');
  const syncFromViewport = () => {
    const orient = new URLSearchParams(window.location.search).get('orient') || (isPhoneView() ? 'portrait' : 'landscape');
    setDev(orient);
    return orient;
  };
  syncFromViewport();
  phoneMq.addEventListener('change', () => {
    if (userPicked) return;
    const o = syncFromViewport();
    window.dispatchEvent(new CustomEvent('wh-grid-orient', { detail: { orient: o } }));
  });
  dBtns.forEach((b) =>
    b.addEventListener('click', () => {
      userPicked = true;
      const o = b.getAttribute('data-orient') || 'landscape';
      setDev(o);
      window.dispatchEvent(new CustomEvent('wh-grid-orient', { detail: { orient: o } }));
    }),
  );
  window.addEventListener('wh-grid-reset', (e) => {
    userPicked = false;
    const detail = (e as CustomEvent<{ orient?: string }>).detail;
    setDev(detail?.orient || (isPhoneView() ? 'portrait' : 'landscape'));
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
        .filter((w) => !seedSet.has(w.slug))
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
