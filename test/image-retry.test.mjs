import test from 'node:test';
import assert from 'node:assert/strict';
import { createImageRetry, hasFailed, RETRY_DELAYS_MS } from '../src/lib/image-retry.ts';

const THUMB = 'https://img.prettyscreens.com/wallpapers/a-b/thumb.webp';

const fakeImage = (over = {}) =>
  Object.assign(
    {
      complete: true,
      naturalWidth: 0,
      currentSrc: THUMB,
      isConnected: true,
      loads: 0,
      get src() { return THUMB; },
      set src(_) { this.loads += 1; },
    },
    over,
  );

test('only a finished wallpaper image without pixels counts as failed', () => {
  assert.equal(hasFailed(fakeImage()), true);
  assert.equal(hasFailed(fakeImage({ naturalWidth: 640 })), false);
  assert.equal(hasFailed(fakeImage({ complete: false })), false);
  assert.equal(hasFailed(fakeImage({ currentSrc: '' })), false);
  assert.equal(hasFailed(fakeImage({ currentSrc: 'https://prettyscreens.com/favicon.svg' })), false);
});

test('a failed thumbnail is loaded again, with a limit', () => {
  const waits = [];
  const retry = createImageRetry((run, ms) => waits.push({ run, ms }));
  const img = fakeImage();
  for (let i = 0; i < RETRY_DELAYS_MS.length; i++) {
    assert.equal(retry(img), true);
    waits[i].run();
    assert.equal(img.loads, i + 1);
  }
  assert.equal(retry(img), false);
  assert.deepEqual(waits.map((w) => w.ms), RETRY_DELAYS_MS);
});

test('an image that recovered or left the page is not loaded again', () => {
  const waits = [];
  const retry = createImageRetry((run) => waits.push(run));
  const recovered = fakeImage();
  const removed = fakeImage();
  retry(recovered);
  retry(removed);
  recovered.naturalWidth = 640;
  removed.isConnected = false;
  waits.forEach((run) => run());
  assert.equal(recovered.loads, 0);
  assert.equal(removed.loads, 0);
});

test('images outside the wallpaper library are left alone', () => {
  const retry = createImageRetry(() => assert.fail('must not schedule'));
  assert.equal(retry(fakeImage({ currentSrc: 'data:image/png;base64,AAAA' })), false);
});
