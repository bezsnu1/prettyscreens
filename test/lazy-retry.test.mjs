import test from 'node:test';
import assert from 'node:assert/strict';
import { createRetryingLoader } from '../src/lib/lazy-retry.ts';

function fixture(failures) {
  const delays = [];
  let calls = 0;
  const load = createRetryingLoader(async () => {
    if (++calls <= failures) throw new Error('offline');
    return 'ready';
  }, undefined, async ms => { delays.push(ms); });
  return { load, delays, calls: () => calls };
}

test('retries one transient failure after 300 ms', async () => {
  const f = fixture(1);
  assert.equal(await f.load(), 'ready');
  assert.equal(f.calls(), 2);
  assert.deepEqual(f.delays, [300]);
});

test('rejects after three failed attempts', async () => {
  const f = fixture(3);
  await assert.rejects(f.load(), /offline/);
  assert.equal(f.calls(), 3);
  assert.deepEqual(f.delays, [300, 1200]);
});

test('starts a new load after exhausting retries', async () => {
  const f = fixture(3);
  await assert.rejects(f.load(), /offline/);
  assert.equal(await f.load(), 'ready');
  assert.equal(f.calls(), 4);
});

test('shares one pending request among five callers', async () => {
  const f = fixture(0);
  const requests = Array.from({ length: 5 }, () => f.load());
  assert.equal(new Set(requests).size, 1);
  assert.deepEqual(await Promise.all(requests), Array(5).fill('ready'));
  assert.equal(f.calls(), 1);
});

test('reuses a successful load', async () => {
  const f = fixture(0);
  await f.load();
  assert.equal(await f.load(), 'ready');
  assert.equal(f.calls(), 1);
});
