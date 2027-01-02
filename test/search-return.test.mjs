import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Runs the real src/scripts/search.ts on a small stand-in page with its own layout and browser history.
// Opening a wallpaper and going Back is a new page on the same history entry, as in a browser without bfcache.
registerHooks({
  resolve(specifier, context, next) {
    return next(/^\.{1,2}\//.test(specifier) && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context);
  },
});

const RESULTS_TOP = 500;
const CARD_HEIGHT = 100;
const VIEWPORT = 800;
const BELOW_RESULTS = 600; // tips and footer, also there when nothing matched

class El extends EventTarget {
  constructor() {
    super();
    Object.assign(this, { value: '', textContent: '', hidden: false, innerHTML: '', options: [], dataset: {}, style: {} });
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
    this.attrs = new Map();
  }
  setAttribute(k, v) { this.attrs.set(k, v); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  removeAttribute(k) { this.attrs.delete(k); }
  insertAdjacentHTML(_, html) { this.innerHTML += html; }
  querySelector() { return null; }
  replaceChildren() {}
  closest() { return null; }
  focus() {}
}
class Link extends El {
  closest(selector) { return selector === 'a' ? this : null; }
}

const wallpaper = (word, i) => ({
  slug: `${word}-${i}`, title: `${word} lake ${i}`, category: 'Nature', tags: [word], orientation: 'landscape',
  width: 3840, height: 2160, color: '#123456', thumb: `https://img.example.test/${word}-${i}/thumb.webp`,
});
const INDEX = ['blue', 'forest'].flatMap((word) => Array.from({ length: 200 }, (_, i) => wallpaper(word, i)));
let indexReady = Promise.resolve();

const startTimer = globalThis.setTimeout;
const sleep = (ms) => new Promise((resolve) => startTimer(resolve, ms));
// A closed page takes its timers with it; without this an old page would write into the next one.
const pageTimers = new Set();
globalThis.setTimeout = (...args) => {
  const timer = startTimer(...args);
  pageTimers.add(timer);
  return timer;
};
const closePage = () => {
  pageTimers.forEach((timer) => clearTimeout(timer));
  pageTimers.clear();
};
let visit = 0;

/** One browser tab: the history outlives the pages opened in it. */
class Tab {
  entries = [];
  at = -1;

  async open(address) {
    this.entries = [...this.entries.slice(0, this.at + 1), { url: new URL(address, 'https://example.test'), state: null }];
    this.at++;
    await this.load();
  }

  /** A new page on the current history entry (Back from a wallpaper, or reload). */
  async load(settle = true) {
    closePage();
    const tab = this;
    const ids = new Map();
    this.byId = (id) => ids.get(id) ?? ids.set(id, new El()).get(id);
    const results = this.byId('search-results');
    // As in search.css: an empty list is not displayed, and the browser then reports 0 for its position.
    results.getBoundingClientRect = () => ({ top: tab.cards() ? RESULTS_TOP - window.scrollY : 0 });
    results.parentElement = { getBoundingClientRect: () => ({ top: RESULTS_TOP - window.scrollY }) };
    const field = this.byId('search-page-input');
    field.autofocus = true;
    // Focus without preventScroll brings the field into view.
    field.focus = (options) => {
      document.activeElement = field;
      if (!options?.preventScroll) window.scrollTo({ top: 0 });
    };
    this.cards = () => results.innerHTML.match(/<article /g)?.length ?? 0;

    const put = (state, url, push) => {
      const next = { url: url ? new URL(url, tab.entries[tab.at].url) : tab.entries[tab.at].url, state: structuredClone(state) };
      if (push) tab.entries.splice(++tab.at, Infinity, next);
      else tab.entries[tab.at] = next;
    };
    const history = {
      get state() { return tab.entries[tab.at].state; },
      scrollRestoration: 'auto',
      pushState: (state, _, url) => put(state, url, true),
      replaceState: (state, _, url) => put(state, url, false),
    };
    let scrollY = 0;
    const matchMedia = () => ({ matches: false });
    const win = Object.assign(new EventTarget(), {
      history, matchMedia,
      setTimeout: (...a) => setTimeout(...a),
      clearTimeout: (id) => clearTimeout(id),
      scrollTo({ top }) {
        scrollY = Math.min(Math.max(0, top), Math.max(0, RESULTS_TOP + tab.cards() * CARD_HEIGHT + BELOW_RESULTS - VIEWPORT));
        win.dispatchEvent(new Event('scroll'));
      },
    });
    Object.defineProperties(win, {
      scrollY: { get: () => scrollY },
      location: { get: () => ({ href: tab.entries[tab.at].url.href, search: tab.entries[tab.at].url.search }) },
    });
    const stored = [];
    const body = new El();
    const storage = { getItem: () => null, setItem: (key) => stored.push(key), removeItem() {} };
    this.stored = stored;
    Object.assign(globalThis, {
      window: win, matchMedia, Element: El, localStorage: storage, sessionStorage: storage,
      document: Object.assign(new EventTarget(), {
        documentElement: new El(), body, activeElement: body,
        getElementById: this.byId, querySelector: () => null, querySelectorAll: () => [],
      }),
      fetch: async () => { await indexReady; return { ok: true, json: async () => structuredClone(INDEX) }; },
    });
    await import(`../src/scripts/search.ts?visit=${++visit}`);
    if (settle) await sleep(60);
    // Browsers handle autofocus late, and skip it when something already has focus.
    if (settle && document.activeElement === document.body) field.focus();
  }

  async back() {
    this.at--;
    window.dispatchEvent(new Event('popstate'));
    await sleep(60);
  }

  showMore() { this.byId('search-more').dispatchEvent(new Event('click')); }

  async search(words) {
    this.byId('search-page-input').value = words;
    this.byId('search-page-form').dispatchEvent(new Event('submit', { cancelable: true }));
    await sleep(60);
  }

  /** Clicks reach the document first, before the browser leaves the page. */
  openWallpaper() {
    const click = new Event('click');
    Object.defineProperty(click, 'target', { value: new Link() });
    document.dispatchEvent(click);
  }
}

const deepInBlue = async () => {
  const tab = new Tab();
  await tab.open('/search/?q=blue');
  assert.equal(tab.cards(), 48);
  assert.equal(window.scrollY, 0);
  tab.showMore();
  tab.showMore();
  assert.equal(tab.cards(), 144);
  window.scrollTo({ top: 9000 });
  return tab;
};

test('Back from a wallpaper brings back the loaded results and the place on the page', async () => {
  const tab = await deepInBlue();
  tab.openWallpaper(); // Right after scrolling, before any delayed save.
  await tab.load();
  assert.equal(tab.cards(), 144);
  assert.equal(window.scrollY, 9000);
  tab.showMore();
  assert.equal(tab.cards(), 192, '"Show more" continues after the restored results');
});

test('reload keeps the place even when the visitor left without a click', async () => {
  const tab = await deepInBlue();
  await sleep(300);
  await tab.load();
  assert.equal(tab.cards(), 144);
  assert.equal(window.scrollY, 9000);
});

test('scrolling while the results still load does not lose the place', async () => {
  const tab = await deepInBlue();
  tab.openWallpaper();
  const place = tab.entries[tab.at].state;
  let release;
  indexReady = new Promise((resolve) => (release = resolve));
  // A fresh copy of the index loader, so this page really waits for the network.
  const slow = registerHooks({
    resolve: (specifier, context, next) =>
      /\/(shared|search-client)$/.test(specifier) ? next(`${specifier}.ts?slow`, context) : next(specifier, context),
  });
  try {
    await tab.load(false);
    window.dispatchEvent(new Event('scroll'));
    tab.openWallpaper();
    await sleep(300);
    assert.equal(tab.cards(), 0);
    assert.deepEqual(tab.entries[tab.at].state, place);
  } finally {
    release();
    slow.deregister();
  }
  await sleep(60);
  assert.equal(tab.cards(), 144);
  assert.equal(window.scrollY, 9000);
});

test('a new search starts from the top, and Back returns to the old one', async () => {
  const tab = await deepInBlue();
  await tab.search('forest');
  assert.equal(tab.cards(), 48);
  assert.equal(window.scrollY, 0);
  await tab.back();
  assert.equal(tab.byId('search-page-input').value, 'blue');
  assert.equal(tab.cards(), 144);
  assert.equal(window.scrollY, 9000);
});

test('the same search sent again, or opened from a link, starts from the top', async () => {
  const tab = await deepInBlue();
  await tab.search('blue');
  assert.equal(tab.cards(), 48);
  assert.equal(window.scrollY, 0);
  await tab.open('/search/?q=blue');
  assert.equal(tab.cards(), 48);
  assert.equal(window.scrollY, 0);
});

test('the place stays in the history entry and is not written to browser storage', async () => {
  const tab = await deepInBlue();
  tab.openWallpaper();
  await sleep(300);
  assert.deepEqual(tab.stored, []);
  assert.deepEqual(tab.entries[tab.at].state, { searchPlace: { shown: 144, offset: 9000 - RESULTS_TOP } });
  assert.equal(tab.entries[tab.at].url.search, '?q=blue');
});

test('Back to a search without results keeps the place too', async () => {
  const tab = new Tab();
  await tab.open('/search/?q=zzqxv');
  assert.equal(tab.cards(), 0);
  window.scrollTo({ top: 250 });
  tab.openWallpaper();
  await tab.load();
  assert.equal(tab.cards(), 0);
  assert.equal(window.scrollY, 250);
});

test('the first cards load ahead of the rest, as AVIF, but not when going back further down', async () => {
  const count = (tab, text) => tab.byId('search-results').innerHTML.split(text).length - 1;
  const tab = new Tab();
  await tab.open('/search/?q=blue');
  assert.equal(count(tab, 'fetchpriority="high"'), 4);
  assert.equal(count(tab, 'loading="lazy"'), 44);
  assert.equal(count(tab, '/thumb.avif" type="image/avif"'), 48);
  tab.showMore();
  assert.equal(count(tab, 'fetchpriority="high"'), 4);
  window.scrollTo({ top: 5000 });
  tab.openWallpaper();
  await tab.load();
  assert.equal(count(tab, 'fetchpriority="high"'), 0);
});
