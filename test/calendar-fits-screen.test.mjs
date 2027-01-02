import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// Runs the real script of CalendarMakerApp.astro on a small stand-in page and records where the downloaded
// picture gets its text and its card.
const file = new URL('../src/components/CalendarMakerApp.astro', import.meta.url);
const script = readFileSync(file, 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'calendar-script') return { url: new URL('calendar-script.ts', file).href, format: 'module-typescript', shortCircuit: true };
    return next(/^\.{1,2}\//.test(specifier) && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context);
  },
  load(url, context, next) {
    if (url.endsWith('/calendar-script.ts')) return { format: 'module-typescript', source: script, shortCircuit: true };
    return next(url, context);
  },
});

class El extends EventTarget {
  constructor(data = {}) {
    super();
    Object.assign(this, { dataset: data, style: {}, options: [], value: '', textContent: '', disabled: false, attrs: new Map() });
  }
  add(o) { this.options.push(o); }
  setAttribute(k, v) { this.attrs.set(k, v); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  removeAttribute(k) { this.attrs.delete(k); }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  append() {}
  appendChild() {}
  remove() {}
  click() { this.dispatchEvent(new Event('click')); }
}
class Canvas extends El {
  marks = [];
  getContext() {
    const marks = (this.marks = []);
    return new Proxy({
      fillText: (text, x, y) => marks.push({ text, left: x, right: x, bottom: y }),
      roundRect: (x, y, w, h) => marks.push({ text: 'card', left: x, right: x + w, top: y, bottom: y + h }),
    }, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
  }
  toBlob(done) { saved = { W: this.width, H: this.height, marks: this.marks }; done(new Blob(['x'])); }
}

let saved = null;
const ids = new Map([['cal-canvas', new Canvas()]]);
const byId = (id) => ids.get(id) ?? ids.set(id, new El()).get(id);
const fields = { month: new El(), size: new El(), start: new El() };
fields.size.value = 'auto';
byId('cal-form').elements = { namedItem: (n) => fields[n] };
const styles = ['minimal', 'productivity'].map((calStyle) => new El({ calStyle }));
const black = new El({ bg: 'black' });
const app = new El({ backgrounds: '[]', defaultMonth: '2027-01' });
app.querySelectorAll = (s) => (s === '[data-cal-style]' ? styles : s === '[data-bg]' ? [black] : []);

const screen = { width: 1290, height: 2796 };
Object.assign(globalThis, {
  window: Object.assign(new EventTarget(), { devicePixelRatio: 1, setTimeout: (...a) => setTimeout(...a) }),
  screen,
  location: { search: '', hash: '', pathname: '/calendar/', href: 'https://example.test/calendar/', origin: 'https://example.test' },
  history: { replaceState() {} },
  Option: class { constructor(text, value) { Object.assign(this, { text, value }); } },
  document: Object.assign(new EventTarget(), {
    body: new El(),
    fonts: { load: async () => [] },
    getElementById: byId,
    createElement: (tag) => (tag === 'canvas' ? new Canvas() : new El()),
    querySelector: (s) => (s === '[data-calendar-app]' ? app : null),
    querySelectorAll: () => [],
  }),
});
URL.createObjectURL = () => 'blob:test';
URL.revokeObjectURL = () => {};
await import('calendar-script');

const download = async ({ size: [w, h], month, start, style }) => {
  Object.assign(screen, { width: w, height: h });
  fields.month.value = month;
  fields.start.value = start;
  styles.find((b) => b.dataset.calStyle === style).click();
  saved = null;
  byId('cal-download').click();
  for (let i = 0; i < 200 && (!saved || byId('cal-download').disabled); i++) await new Promise((r) => setTimeout(r, 1));
  assert.ok(saved, `no file: ${byId('cal-status').textContent}`);
  return saved;
};

const MONTHS = Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`);
const SCREENS = {
  'iPad 3:4': [1536, 2048],
  'iPad mini': [1488, 2266],
  foldable: [1768, 2208],
  square: [1000, 1000],
  'phone 9:16': [750, 1334],
  'tall phone': [1290, 2796],
  'iPad on its side': [2048, 1536],
  desktop: [1920, 1080],
  ultrawide: [2560, 1080],
};

for (const [name, size] of Object.entries(SCREENS)) {
  test(`Calendar download shows every day of every 2027 month inside the picture (${name})`, async () => {
    for (const style of ['minimal', 'productivity']) {
      for (const start of ['0', '1']) {
        for (const month of MONTHS) {
          const { W, H, marks } = await download({ size, month, start, style });
          const where = `${name}, ${month}, week starts ${start}, ${style}`;
          assert.deepEqual([W, H], size);
          const days = new Date(2027, Number(month.slice(5)), 0).getDate();
          assert.ok(marks.some((m) => m.text === String(days)), `${where}: day ${days} is drawn`);
          assert.equal(marks.some((m) => m.text === 'card'), style === 'productivity');
          for (const m of marks) {
            assert.ok(m.bottom <= H * 0.951, `${where}: "${m.text}" ends at ${(m.bottom / H).toFixed(3)} of the height`);
            assert.ok(m.left >= 0 && m.right <= W, `${where}: "${m.text}" is inside the width`);
          }
        }
      }
    }
  });
}

test('Calendar keeps its 80% width on tall phones', async () => {
  for (const size of [[1290, 2796], [1080, 2400]]) {
    const { W, marks } = await download({ size, month: '2027-05', start: '1', style: 'minimal' });
    const sunday = marks.find((m) => m.text === '2').left;
    const monday = marks.find((m) => m.text === '3').left;
    assert.ok(Math.abs((sunday - monday) / 6 - (W * 0.8) / 7) < 0.01);
  }
});
