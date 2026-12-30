import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { closestSearches, isGeneralSearchItem, prepareSearchIndex, relaxFilters, runSearchQuery } from '../src/lib/search-match.mjs';
import { MOODS, moodField, moodsFor } from '../src/lib/moods.mjs';
import { readFilterParam, writeSearchParams } from '../src/lib/search-url.mjs';

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const index = json('dist/search-index.json');
const bySlug = new Map(index.map((i) => [i.slug, i]));
const approved = json('test/fixtures/approved-moods.json');
const queries = json('test/fixtures/search-queries.json');
const bundle = prepareSearchIndex(index);
const run = (state) => runSearchQuery(bundle, { prefer: 'desktop', ...state }).ranked;

test('every approved mood is still in the index, with the approved totals', () => {
  const totals = Object.fromEntries(Object.entries(approved).map(([id, slugs]) => [id, slugs.length]));
  assert.deepEqual(totals, { calm: 71, cozy: 57, moody: 49, dreamy: 92, fresh: 48, bold: 40 });
  // New and retired wallpapers may change the live numbers, but never the mood of an approved picture.
  for (const [id, slugs] of Object.entries(approved)) {
    for (const slug of slugs) if (bySlug.has(slug)) assert.ok(bySlug.get(slug).moods?.[id], `${slug}: ${id}`);
  }
});

test('index moods come from the rules, at most two for a picture and never for quote wallpapers', () => {
  const ids = new Set(MOODS.map((m) => m.id));
  for (const item of index) {
    assert.deepEqual(item.moods ?? null, moodField(item), item.slug);
    const own = Object.keys(item.moods ?? {});
    assert.ok(own.length <= 2 && own.every((id) => ids.has(id)), item.slug);
    if (!isGeneralSearchItem(item)) assert.equal(own.length, 0, item.slug);
  }
  assert.deepEqual(moodsFor({ slug: 'x', title: 'Calm Lake Mirror', category: 'nature', tags: ['calm', 'motivation'] }), []);
});

test('device tags change no mood', () => {
  const devices = ['steam-deck', 'phone', 'desktop', 'ultrawide', 'dual monitor', '4k', 'amoled', '32x9'];
  for (const item of index) {
    const none = (item.tags ?? []).filter((t) => !devices.includes(t));
    assert.deepEqual(moodsFor({ ...item, tags: [...none, ...devices] }), moodsFor({ ...item, tags: none }), item.slug);
  }
});

test('mood button counts equal what a click shows, with and without other filters', () => {
  for (const state of [{}, { device: 'phone' }, { category: 'nature', color: 'blue' }, { query: 'lake' }]) {
    const { moodCounts, totalBeforeMood, items } = run(state);
    assert.equal(totalBeforeMood, items.length);
    for (const { id } of MOODS) {
      const picked = run({ ...state, mood: id });
      assert.equal(picked.items.length, moodCounts.get(id) || 0, `${JSON.stringify(state)} ${id}`);
      assert.equal(picked.totalBeforeMood, items.length);
    }
  }
});

test('the 40 reviewed searches keep their results and their subject', () => {
  assert.equal(queries.length, 40);
  for (const { q, topic, results } of queries) {
    const { items } = run({ query: q });
    assert.equal(items.length > 0, results || items.length > 0, `${q}: lost its results`);
    const shown = items.length ? items : (closestSearches(bundle, { query: q, prefer: 'desktop' }).options[0]?.items ?? []);
    assert.ok(shown.length, `${q}: an empty page`);
    assert.ok(shown.every(isGeneralSearchItem), `${q}: a quote wallpaper`);
    if (!topic) continue;
    const re = new RegExp(topic, 'i');
    const top = shown.slice(0, 12);
    const hits = top.filter((i) => re.test([i.title, i.description, i.tags.join(' '), i.category, i.family].join(' ')));
    assert.ok(hits.length >= top.length * 0.75, `${q}: ${hits.length} of ${top.length} on topic`);
  }
});

test('filters that leave nothing always lead to the nearest pictures, giving up the mood first', () => {
  const wp = (slug, orientation, category, moods) => ({
    slug, title: slug, tags: ['lake'], category, orientation, width: 3840, height: 2160, color: '#101010', family: 'blue', thumb: `/${slug}/thumb.webp`, moods,
  });
  const shop = prepareSearchIndex([wp('a', 'landscape', 'nature', { calm: 5 }), wp('b', 'portrait', 'space', { bold: 5 }), wp('c', 'square', 'cars', {})]);
  const relax = (state) => {
    const r = relaxFilters(shop, state);
    return r && [r.dropped, r.items.map((i) => i.slug)];
  };
  assert.deepEqual(relax({ mood: 'calm', device: 'phone' }), [['mood'], ['b']]);
  assert.deepEqual(relax({ mood: 'cozy', device: 'phone', query: 'lake' }), [['mood'], ['b']]);
  assert.deepEqual(relax({ mood: 'calm', color: 'red' }), [['color'], ['a']]);
  assert.deepEqual(relax({ mood: 'cozy', color: 'red', device: 'phone' }), [['mood', 'color'], ['b']]);
  assert.deepEqual(relax({ mood: 'calm', category: 'space', itemFilter: () => false })?.[0], ['mood', 'hex']);
  assert.equal(relax({ mood: 'calm', query: 'zeppelin' }), null);
});

test('the address keeps one valid mood and ignores an unknown one', () => {
  const valid = new Set(['all', ...MOODS.map((m) => m.id)]);
  const read = (search) => readFilterParam(new URLSearchParams(search), 'mood', valid);
  assert.equal(read('?mood=calm'), 'calm');
  assert.equal(read('?mood=CALM&q=lake'), 'calm');
  for (const bad of ['', '?mood=', '?mood=sleepy', '?mood=%3Cb%3E', '?mood=constructor']) assert.equal(read(bad), 'all', bad);

  const url = new URL('https://x.test/search/?qa=1&cat=nature&color=blue');
  writeSearchParams(url, { q: 'lake', mood: 'calm', category: 'nature', color: '' });
  assert.equal(url.search, '?qa=1&q=lake&mood=calm&category=nature');
  assert.equal(read(url.search), 'calm');
  writeSearchParams(url, { q: 'lake', mood: '' });
  assert.equal(url.search, '?qa=1&q=lake&category=nature');
});

test('the search page has one row with every mood between Category and Color', () => {
  const page = readFileSync('dist/search/index.html', 'utf8');
  const ids = [...page.matchAll(/data-search-mood="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['all', 'calm', 'cozy', 'moody', 'dreamy', 'fresh', 'bold']);
  const at = (text) => page.indexOf(text);
  assert.ok(at('Filter by category') < at('Filter by mood') && at('Filter by mood') < at('Filter by color'));
  for (const { id } of MOODS) {
    const count = Number(page.match(new RegExp(`data-search-mood="${id}"[\\s\\S]*?search-facet-count[^>]*>(\\d+)<`))[1]);
    assert.equal(count, index.filter((i) => isGeneralSearchItem(i) && i.moods?.[id]).length, id);
  }
});
