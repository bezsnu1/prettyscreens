import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getIndexableTagSlugs, getTagPool, MIN_INDEXABLE_TAG_COUNT } from '../src/lib/tags.ts';

test('getIndexableTagSlugs excludes thin tags (<3) and mixed tags whose browse pool is <3', () => {
  const sample = [
    { data: { category: 'nature', tags: ['forest', 'rare-one', 'mixed-tag'] } },
    { data: { category: 'nature', tags: ['forest', 'rare-two', 'mixed-tag'] } },
    { data: { category: 'nature', tags: ['forest', 'rare-two'] } },
    { data: { category: 'motivation', tags: ['motivation', 'mixed-tag', 'stoic-quote'] } },
    { data: { category: 'motivation', tags: ['motivation', 'stoic-quote'] } },
    { data: { category: 'motivation', tags: ['motivation', 'stoic-quote'] } },
  ];

  const indexable = getIndexableTagSlugs(sample);
  assert.equal(indexable.has('forest'), true);
  assert.equal(indexable.has('stoic-quote'), true);
  assert.equal(indexable.has('rare-one'), false);
  assert.equal(indexable.has('rare-two'), false);
  // 2 general + 1 quote -> pool is the 2 general wallpapers -> noindex -> must not be linked
  assert.equal(indexable.has('mixed-tag'), false);
  assert.equal(getTagPool(sample, 'mixed-tag').length, 2);
});

test('real catalog: every indexable tag slug resolves to >= 3 wallpapers in its pool', () => {
  const root = process.cwd();
  const retired = new Set(JSON.parse(fs.readFileSync(path.join(root, 'src/data/retired.json'), 'utf8')));
  const dir = path.join(root, 'src/content/wallpapers');
  const wallpapers = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .filter((f) => !retired.has(f.replace(/\.json$/, '')))
    .map((f) => ({ data: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) }));

  const indexable = getIndexableTagSlugs(wallpapers);
  assert.ok(indexable.size > 50, `Expected >50 indexable tags, got ${indexable.size}`);
  for (const slug of indexable) {
    const pool = getTagPool(wallpapers, slug);
    assert.ok(
      pool.length >= MIN_INDEXABLE_TAG_COUNT,
      `Tag /tag/${slug}/ marked indexable but pool has only ${pool.length} wallpapers`,
    );
  }
});
