import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { app, byId, named } from './helpers/maker-page.mjs';
import { createDefaultMakerState, inferMakerSizeForSource, parseMakerState, serializeMakerHash } from '../src/lib/maker-state.ts';

test('the address keeps "Fit my screen", so a refresh does not guess a size from the photo', () => {
  const base = createDefaultMakerState('lake');
  const hash = serializeMakerHash(base);
  assert.equal(new URLSearchParams(hash).get('s'), 'auto');
  assert.equal(parseMakerState('', `#${hash}`, base, () => true).size, 'auto');
  // Gallery links carry no size and still open in the shape of their photo.
  assert.equal(inferMakerSizeForSource({ w: 3840, h: 2160 }, true), '3840x2160');
});

test('the browser may not refill the words, or a refresh would look like early typing', () => {
  const html = fs.readFileSync('src/components/Maker.astro', 'utf8');
  assert.match(html, /<textarea id="mk-text"[^>]*autocomplete="off"[^>]*><\/textarea>/);
  assert.match(html, /<input name="author"[^>]*autocomplete="off"/);
});

// The quote maker (real maker.ts on a stand-in page) opened from a link, with the quote typed before it starts.
app.dataset.defaultText = 'Example quote';
app.extension = {
  key: 'k', active: () => false, ready: async () => {}, valid: () => true, invalidate() {}, connect() {},
  size: () => true, hash: (h) => h, save: () => ({}), restore() {}, paint: () => null,
};
location.hash = '#t=From+link&a=Bob&s=auto';
location.href = 'https://example.test/motivation/create/#s=auto';
byId('mk-text').value = 'Early words';
let bar = '';
history.replaceState = (_state, _title, url) => (bar = url);
let copied = '';
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (v) => (copied = v) } } });
await import('../src/scripts/maker.ts');
const wait = () => new Promise((r) => setTimeout(r, 200));
await wait();

const copy = async () => {
  byId('mk-copy').click();
  await wait();
  return new URLSearchParams(copied.split('#')[1]);
};

test('words typed before the editor starts stay, and win over the link', () => {
  assert.equal(byId('mk-text').value, 'Early words');
  assert.equal(named.author.value, 'Bob', 'an untouched field keeps what the link says');
});

test('Copy link in the quote maker carries the words, the address bar does not', async () => {
  const link = await copy();
  assert.equal(link.get('t'), 'Early words');
  assert.equal(link.get('a'), 'Bob');
  assert.match(bar, /s=auto/);
  assert.doesNotMatch(bar, /Early|Bob/);

  byId('mk-clear').click();
  await wait();
  assert.equal((await copy()).get('t'), '', 'an emptied quote must not open as the example quote');
});
