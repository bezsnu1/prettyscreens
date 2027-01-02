import test from 'node:test';
import assert from 'node:assert/strict';
import { MakerHistory } from '../src/lib/maker-state.ts';
import { El, app, byId, drawn } from './helpers/maker-page.mjs';

const live = new Map(); // object URL -> file name
URL.createObjectURL = (file) => { const url = `blob:${file.name}`; live.set(url, file.name); return url; };
URL.revokeObjectURL = (url) => live.delete(url);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RECORDED = 340; // Longer than the delay before typing becomes an undo step.
const last = () => drawn.at(-1);
const type = async (text, wait = RECORDED) => {
  byId('mk-text').value = text;
  const e = new Event('input');
  Object.defineProperty(e, 'target', { value: byId('mk-text') });
  byId('mk-form').dispatchEvent(e);
  await sleep(wait);
};
const upload = async (name) => {
  const input = byId('mk-file');
  input.files = [{ name, type: 'image/jpeg', size: 1000 }];
  input.dispatchEvent(new Event('change'));
  await sleep(RECORDED);
};
const step = async (which) => {
  byId(`mk-${which}`).click();
  await sleep(20);
  const { text, bg, photo } = last();
  return [text, bg === 'mine' ? photo : bg];
};

await import('../src/scripts/maker.ts');
await sleep(50);

test('Maker undo and redo walk through an uploaded photo and the edits around it', async () => {
  await type('AAA');
  await type('BBB');
  await upload('one.jpg');
  await type('CCC');
  await upload('two.jpg');
  await type('DDD');
  assert.equal(last().photo, 'blob:two.jpg');

  const back = [];
  for (let i = 0; i < 5; i++) back.push(await step('undo'));
  assert.deepEqual(back, [
    ['CCC', 'blob:two.jpg'],
    ['CCC', 'blob:one.jpg'],
    ['BBB', 'blob:one.jpg'],
    ['BBB', 'lake'],
    ['AAA', 'lake'],
  ]);
  const forward = [];
  for (let i = 0; i < 5; i++) forward.push(await step('redo'));
  assert.deepEqual(forward, [
    ['BBB', 'lake'],
    ['BBB', 'blob:one.jpg'],
    ['CCC', 'blob:one.jpg'],
    ['CCC', 'blob:two.jpg'],
    ['DDD', 'blob:two.jpg'],
  ]);
  assert.equal(byId('mk-redo').disabled, true);
  assert.equal(live.size, 0, 'temporary file addresses are released once a photo is decoded');
});

test('Maker undo brings the photo back after picking another background or starting over', async () => {
  const e = new Event('click');
  Object.defineProperty(e, 'target', { value: new El({ bg: 'black' }) });
  app.dispatchEvent(e);
  await sleep(RECORDED);
  assert.equal(last().bg, 'black');
  assert.deepEqual(await step('undo'), ['DDD', 'blob:two.jpg']);

  byId('mk-reset').click();
  await sleep(RECORDED);
  assert.equal(last().bg, 'lake');
  assert.deepEqual(await step('undo'), ['DDD', 'blob:two.jpg']);
});

test('Maker undo right after typing removes only what was just typed, and redo returns it', async () => {
  await type('EEE', 20);
  assert.deepEqual(await step('undo'), ['DDD', 'blob:two.jpg']);
  assert.deepEqual(await step('redo'), ['EEE', 'blob:two.jpg']);
});

test('MakerHistory forgets photos that no step needs any more', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((name) => ({ name }));
  const h = new MakerHistory({ n: 0 }, 4, 2);
  h.push({ n: 1 }, a);
  h.push({ n: 1 }, b); // Same settings, different photo: still its own step.
  assert.deepEqual(h.undo(), { n: 1 });
  assert.equal(h.photo(), a);
  h.undo();
  assert.equal(h.photo(), null);

  // A new edit after undo drops both photos from the abandoned branch.
  h.push({ n: 2 });
  assert.equal(h.photos().size, 0);

  // Steps pushed out by the step limit take their photo with them.
  h.push({ n: 3 }, a);
  for (const n of [4, 5, 6, 7]) h.push({ n });
  assert.equal(h.photos().size, 0);

  // Too many different photos: the oldest steps go first, the newest photos stay.
  h.push({ n: 8 }, a);
  h.push({ n: 9 }, b);
  h.push({ n: 10 }, c);
  assert.deepEqual([...h.photos()], [b, c]);
  assert.equal(h.photo(), c);
  assert.deepEqual(h.undo(), { n: 9 });
  assert.equal(h.canUndo(), false);
});
