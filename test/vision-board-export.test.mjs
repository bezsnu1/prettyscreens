import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Runs the real src/scripts/vision-board.ts on a small stand-in page where chosen photos fail to load.
registerHooks({
  resolve(specifier, context, next) {
    return next(/^\.{1,2}\//.test(specifier) && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context);
  },
});

let files = 0;
let drawnPhotos = 0;
class El extends EventTarget {
  constructor(data = {}) {
    super();
    Object.assign(this, { dataset: data, style: {}, value: '', textContent: '', disabled: false, attrs: new Map() });
    this.classList = { add() {}, remove() {} };
  }
  setAttribute(k, v) { this.attrs.set(k, v); }
  removeAttribute(k) { this.attrs.delete(k); }
  querySelectorAll() { return []; }
  append() {}
  appendChild() {}
  remove() {}
  click() { this.dispatchEvent(new Event('click')); }
}
class Canvas extends El {
  getContext() {
    return new Proxy({ drawImage: () => { drawnPhotos++; } }, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
  }
  toBlob(done) { files++; done(new Blob(['x'])); }
}

const photos = Array.from({ length: 9 }, (_, i) => ({
  slug: `p${i}`, title: `Photo ${i}`, thumb: `https://img.test/thumb-${i}.webp`, full: `https://img.test/full-${i}.jpg`, color: '#123456', category: 'x',
}));
const root = new El({ catalog: JSON.stringify(photos), presets: '[]' });
const pick = new El({ vbPick: 'p8' });
root.querySelectorAll = (s) => (s === '[data-vb-pick]' ? [pick] : []);
const ids = new Map([['vision-board-app', root], ['vb-canvas', new Canvas()]]);
const byId = (id) => ids.get(id) ?? ids.set(id, new El()).get(id);

const blocked = new Set();
Object.assign(globalThis, {
  window: Object.assign(new EventTarget(), { setTimeout: (...a) => setTimeout(...a) }),
  location: { search: '', hash: '', pathname: '/', href: 'https://example.test/', origin: 'https://example.test' },
  Image: class {
    naturalWidth = 1000;
    naturalHeight = 2000;
    set src(v) { setTimeout(() => (blocked.has(v) ? this.onerror(new Event('error')) : this.onload()), 1); }
  },
  document: Object.assign(new EventTarget(), {
    body: new El(),
    fonts: { load: async () => [] },
    getElementById: byId,
    createElement: (tag) => (tag === 'canvas' ? new Canvas() : new El()),
    querySelector: () => null,
    querySelectorAll: () => [],
  }),
});
URL.createObjectURL = () => 'blob:test';
URL.revokeObjectURL = () => {};

const settle = () => new Promise((r) => setTimeout(r, 40));
const status = () => byId('vb-status').textContent;
const download = async () => {
  files = 0;
  drawnPhotos = 0;
  byId('vb-download-btn').click();
  for (let i = 0; i < 200 && byId('vb-download-btn').disabled; i++) await new Promise((r) => setTimeout(r, 5));
  assert.equal(byId('vb-download-btn').disabled, false);
};

photos.forEach((p) => blocked.add(p.full));
await import('../src/scripts/vision-board.ts');
await settle();

test('Vision Board saves no file when the full photos do not load, and says so', async () => {
  await download();
  assert.equal(files, 0);
  assert.match(status(), /^Nothing was saved: 6 photos did not load\./);
});

test('Vision Board names the one photo that did not load, and saves the board once it does', async () => {
  blocked.clear();
  blocked.add(photos[2].full);
  await download();
  assert.equal(files, 0);
  assert.match(status(), /^Nothing was saved: “Photo 2” did not load\./);

  blocked.clear();
  await download();
  assert.equal(files, 1);
  assert.equal(drawnPhotos, 6);
  assert.match(status(), /^Downloaded /);
});

test('Vision Board ignores a failed photo that is not on the board', async () => {
  blocked.add(photos[7].full);
  await download();
  assert.equal(files, 1);
});

test('Vision Board preview says when a photo is missing and clears the message after it loads', async () => {
  blocked.add(photos[8].thumb).add(photos[8].full);
  pick.click();
  await settle();
  assert.match(status(), /^“Photo 8” did not load\./);

  blocked.clear();
  byId('vb-title').dispatchEvent(new Event('input'));
  await settle();
  assert.equal(status(), 'All photos loaded. Ready to download.');
});
