// Runs the real src/scripts/dual-splitter.ts in a tiny fake page, so tests can use the splitter
// like a visitor: open a link, click, drag with a pointer, copy the setup link.
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { resolveSplitterPreset } from '../../src/lib/tools-math.ts';

const entry = fileURLToPath(new URL('../../src/scripts/dual-splitter.ts', import.meta.url));
let bundle;
const loadBundle = () =>
  (bundle ??= build({ entryPoints: [entry], bundle: true, write: false, format: 'iife', logLevel: 'silent', loader: { '.css': 'empty' } }).then(
    (r) => r.outputFiles[0].text,
  ));

const drawing = () =>
  new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {}, data: [0, 0, 0, 255], width: 10 })),
    set: (t, k, v) => ((t[k] = v), true),
  });

class FakeElement extends EventTarget {
  attrs = new Map();
  dataset = {};
  hidden = false;
  open = false;
  disabled = false;
  checked = false;
  value = '';
  textContent = '';
  innerHTML = '';
  children = [];
  classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  style = { setProperty() {}, removeProperty() {} };
  #parent = null;
  get parentElement() { return (this.#parent ??= new FakeElement()); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  removeAttribute(k) { this.attrs.delete(k); }
  hasAttribute(k) { return this.attrs.has(k); }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  closest() { return null; }
  append() {}
  appendChild() {}
  replaceChildren() {}
  focus() {}
  scrollIntoView() {}
  setPointerCapture() {}
  releasePointerCapture() {}
  close() { this.open = false; }
  click() { this.dispatchEvent(new Event('click')); this.onclick?.(new Event('click')); }
}

class FakeCanvas extends FakeElement {
  #ctx = drawing();
  getContext() { return this.#ctx; }
  // Laid out like the page: as wide as its max-width, but never wider than the 900 px column.
  getBoundingClientRect() {
    const [cw, ch] = (this.style.aspectRatio || '920 / 360').split('/').map(Number);
    const width = Math.min(900, cw);
    return { left: 0, top: 0, width, height: (width * ch) / cw };
  }
}

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
};

/** Opens a splitter page. `link` is a full shared URL or a query string. */
export async function openSplitter({ page = 'dual-1440p', bezel, link = '' } = {}) {
  const url = new URL(link, 'https://example.test/tools/dual-monitor-splitter/');
  const preset = resolveSplitterPreset(page);
  const byId = new Map();
  const el = (id) => {
    if (!byId.has(id)) byId.set(id, id === 'split-preview-canvas' ? new FakeCanvas() : new FakeElement());
    return byId.get(id);
  };
  const button = (attrs) => {
    const b = new FakeElement();
    for (const [k, v] of Object.entries(attrs)) b.setAttribute(k, v);
    return b;
  };
  const lists = {
    '[data-stage-mode]': ['frame', 'arrange'].map((v) => button({ 'data-stage-mode': v })),
    '[data-split-layout]': ['dual', 'triple', 'stacked'].map((v) => button({ 'data-split-layout': v })),
    '[data-split-align]': ['top', 'center', 'bottom'].map((v) => button({ 'data-split-align': v })),
  };
  const presetButtons = new Map();

  const root = el('dual-splitter-app');
  root.setAttribute('data-default-preset', preset.id);
  root.setAttribute('data-default-bezel', bezel ?? preset.bezelGap ?? 40);
  root.querySelectorAll = (s) => {
    if (s !== '[data-split-preset]') return lists[s] ?? [];
    for (const id of ['dual-1440p', 'dual-1440p-1080p', 'mac-14-4k', 'stacked-dual-1440p', 'triple-1440p']) {
      if (!presetButtons.has(id)) presetButtons.set(id, button({ 'data-split-preset': id }));
    }
    return [...presetButtons.values()];
  };
  root.querySelector = (s) => el(s);
  Object.assign(el('split-zoom'), { value: '100' });
  for (const id of ['split-panx', 'split-pany', 'split-dim']) el(id).value = '0';
  for (const i of [0, 1, 2]) {
    const m = preset.monitors[i] ?? { width: 2560, height: 1440, diagonalIn: 27 };
    el(`split-m${i}-w`).value = String(m.width);
    el(`split-m${i}-h`).value = String(m.height);
    el(`split-m${i}-in`).value = String(m.diagonalIn);
    el(`split-m${i}-off`).value = String(m.offsetY ?? 0);
  }
  const pick = button({
    'data-src': 'https://example.test/p.jpg', 'data-slug': 'test-panorama', 'data-title': 'Test',
    'data-orig-w': 7680, 'data-orig-h': 2160,
  });
  el('split-picker-grid').querySelector = () => pick;

  let copied = '';
  const win = new EventTarget();
  Object.assign(win, {
    location: url, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
  });
  const documentElement = new FakeElement();
  const globals = {
    window: win, location: url, console, URL, URLSearchParams, Event, CustomEvent, AbortController,
    setTimeout, clearTimeout, queueMicrotask, TextEncoder, Blob, HTMLElement: FakeElement,
    CSS: { escape: String },
    MutationObserver: class { observe() {} },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    history: { replaceState() {} },
    navigator: { userAgent: 'test', clipboard: { writeText: async (t) => { copied = t; } } },
    fetch: async () => ({ ok: true, status: 200, json: async () => [] }),
    requestAnimationFrame: (f) => setTimeout(f, 0),
    Image: class {
      naturalWidth = 7680;
      naturalHeight = 2160;
      complete = true;
      set src(v) { if (v) setImmediate(() => this.onload?.()); }
      async decode() {}
    },
    document: Object.assign(new EventTarget(), {
      documentElement, body: new FakeElement(), getElementById: el,
      querySelector: () => null, querySelectorAll: () => [],
      createElement: (t) => (t === 'canvas' ? new FakeCanvas() : new FakeElement()),
    }),
  };
  globals.globalThis = globals;
  vm.runInNewContext(await loadBundle(), globals);
  await settle();

  const pointer = (type, clientX, clientY) =>
    el('split-preview-canvas').dispatchEvent(
      Object.assign(new Event(type), { clientX, clientY, pointerId: 1, pointerType: 'mouse' }),
    );
  const api = {
    el,
    pointer,
    canvasBox: () => el('split-preview-canvas').getBoundingClientRect(),
    click: (attr, value) => root.querySelectorAll(`[${attr}]`).find((b) => b.getAttribute(attr) === value).click(),
    type: (id, value) => { el(id).value = String(value); el(id).dispatchEvent(new Event('input')); },
    setPpi: (on) => { el('split-ppi-toggle').checked = on; el('split-ppi-toggle').dispatchEvent(new Event('change')); },
    copyLink: async () => { el('split-share-btn').click(); await settle(); return copied; },
    /** Everything a visitor sees in the layout controls. */
    settings: () => {
      const layout = root.querySelectorAll('[data-split-layout]').find((b) => b.getAttribute('aria-pressed') === 'true');
      const count = layout.getAttribute('data-split-layout') === 'triple' ? 3 : 2;
      return {
        layout: layout.getAttribute('data-split-layout'),
        bezel: Number(el('split-bezel').value),
        ppi: el('split-ppi-toggle').checked,
        monitors: Array.from({ length: count }, (_, i) =>
          ['w', 'h', 'in', 'off'].map((k) => Number(el(`split-m${i}-${k}`).value)).join('x')),
      };
    },
  };
  return api;
}
