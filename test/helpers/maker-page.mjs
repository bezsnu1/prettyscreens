import { registerHooks } from 'node:module';

// Runs the real src/scripts/maker.ts on a small stand-in page. Only the drawing chunk is replaced: it reports
// which text and which picture the preview was asked to draw.
export const drawn = [];
globalThis.__makerDrawn = drawn;
const RENDERER = `export const releaseMakerGrain = () => {};
export const renderMakerCanvas = async ({ state, photo }) => {
  globalThis.__makerDrawn.push({ text: state.text, bg: state.bg, zoom: state.zoom, photo: photo?.src ?? null });
  return { aborted: false, geom: { W: 1, H: 1, ex: 0, ey: 0 }, textBox: null };
};`;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.endsWith('/maker-renderer'))
      return { url: `data:text/javascript,${encodeURIComponent(RENDERER)}`, shortCircuit: true };
    return next(/^\.{1,2}\//.test(specifier) && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context);
  },
});

export class El extends EventTarget {
  constructor(data = {}) {
    super();
    Object.assign(this, { dataset: data, style: {}, children: [], value: '', textContent: '', hidden: false, disabled: false });
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
    this.attrs = new Map();
  }
  setAttribute(k, v) { this.attrs.set(k, v); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  removeAttribute(k) { this.attrs.delete(k); }
  getAttributeNames() { return []; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  closest() { return this.dataset.bg ? this : null; }
  append() {}
  prepend() {}
  appendChild() {}
  insertBefore() {}
  focus() {}
  click() { this.dispatchEvent(new Event('click')); }
}
const ids = new Map();
export const byId = (id) => ids.get(id) ?? ids.set(id, new El()).get(id);

export const app = new El({
  sources: JSON.stringify([{ slug: 'lake', title: 'Lake', color: '#123', thumb: 't', preview: 'lake.jpg', full: 'f', o: 'landscape', w: 3840, h: 2160 }]),
  gradients: JSON.stringify([{ id: 'black', css: '#000' }]),
});
byId('mk-canvas').autoSize = () => [1920, 1080];
byId('mk-photo-grid').sortByFit = (list) => list;
export const named = {};
byId('mk-form').elements = { namedItem: (n) => (named[n] ??= new El()) };

const win = new EventTarget();
Object.assign(globalThis, {
  window: Object.assign(win, {
    innerWidth: 1440, innerHeight: 900, scrollTo() {},
    matchMedia: () => ({ matches: false }),
    setTimeout: (...a) => setTimeout(...a),
  }),
  matchMedia: () => ({ matches: false }),
  location: { search: '', hash: '', pathname: '/create/', href: 'https://example.test/create/' },
  history: { state: null, replaceState() {} },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  CSS: { escape: (s) => s },
  // Decoding finishes a moment after src is set, as in a browser.
  Image: class extends El {
    naturalWidth = 4000;
    naturalHeight = 3000;
    set src(v) { this.url = v; if (v) setTimeout(() => this.onload?.(), 5); }
    get src() { return this.url; }
  },
  document: Object.assign(new EventTarget(), {
    readyState: 'complete', body: new El(), activeElement: null,
    getElementById: byId,
    createElement: () => new El(),
    querySelector: (s) => (s === '[data-mk-app]' ? app : null),
    querySelectorAll: () => [],
  }),
});

for (const [id, v] of Object.entries({ 'mk-fsize': 100, 'mk-topacity': 100, 'mk-twidth': 76, 'mk-contrast': 100, 'mk-sat': 100 }))
  byId(id).value = String(v);
