import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closestFormat, COMPARE_FORMATS, comparisonHash, previewTone, resolveComparison, retainedPercent } from '../src/lib/comparison.ts';

const examples = [
  { slug: 'leaf', width: 1440, height: 3200 },
  { slug: 'mountain', width: 3840, height: 2160 },
  { slug: 'hill', width: 3440, height: 1440 },
  { slug: 'sand', width: 5120, height: 1440 },
  { slug: 'stone', width: 7680, height: 1440 },
];

test('centered cover preview measures visible area in either crop direction', () => {
  assert.deepEqual(examples.map((p) => closestFormat(p).id), ['phone', 'desktop', 'ultrawide', 'dual', 'triple']);
  assert.equal(retainedPercent(examples[1], COMPARE_FORMATS[3]), 50);
  assert.equal(retainedPercent(examples[3], COMPARE_FORMATS[1]), 50);
  assert.equal(retainedPercent(examples[4], COMPARE_FORMATS[4]), 100);
  assert.equal(retainedPercent(examples[0], COMPARE_FORMATS[0]), 80);
  assert.equal(retainedPercent({ width: 1, height: 0 }, COMPARE_FORMATS[0]), 0);
});

test('comparison links restore a pair, crop, and divider independently of local favorites', () => {
  for (const format of COMPARE_FORMATS) {
    for (const split of [0, 27, 50, 100]) {
      const [a, b] = [examples[1], examples[4]];
      const hash = comparisonHash(a, b, format, split);
      assert.deepEqual(resolveComparison([...examples].reverse(), hash), { a, b, format, split, open: true });
    }
  }
});

test('optional overlays survive sharing and preserve legacy links by default', () => {
  for (const screen of COMPARE_FORMATS) {
    const args = [examples[0], examples[1], screen, 25];
    assert.equal(comparisonHash(...args), comparisonHash(...args, 'off'));
    assert.ok(!comparisonHash(...args).includes('preview'));
    for (const tone of ['light', 'dark', 'off']) {
      const link = comparisonHash(...args, tone);
      assert.equal(previewTone(link), tone);
      assert.equal(resolveComparison(examples, link).split, 25);
    }
  }
  assert.equal(previewTone('#preview=unknown'), 'off');
});

test('a single quick preview prefers a second wallpaper with the same shape', () => {
  const match = { ...examples[4], slug: 'mist' };
  const pair = resolveComparison([...examples, match], '#compare=stone');
  assert.equal(pair.a.slug, 'stone');
  assert.equal(pair.b.slug, 'mist');
  assert.equal(pair.format.id, 'triple');
  assert.equal(pair.split, 50);
});

test('unknown, repeated and malformed inputs never introduce arbitrary image URLs', () => {
  const bad = resolveComparison(examples, '#compare=https://example.com/image.jpg&screen=invalid&split=NaN');
  assert.equal(bad.a, examples[0]);
  assert.equal(bad.open, false);
  assert.equal(bad.split, 50);
  assert.equal(resolveComparison(examples, '#compare=leaf,leaf&split=-55').split, 0);
  assert.equal(resolveComparison(examples, '#compare=leaf,leaf&split=666').split, 100);
  assert.notEqual(resolveComparison(examples, '#compare=leaf,leaf').b.slug, 'leaf');
  assert.equal(resolveComparison([], '#compare=leaf'), null);
  assert.equal(resolveComparison([examples[0]], ''), null);
  assert.equal(resolveComparison(examples, '#s=leaf,stone').open, false);
});
