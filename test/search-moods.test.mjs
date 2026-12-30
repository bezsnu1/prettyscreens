import test from 'node:test';
import assert from 'node:assert/strict';
import { closeMatches, closestNote, closestSearches, correctWord, prepareSearchIndex, runSearchQuery } from '../src/lib/search-match.mjs';

const wp = (slug, title, tags, over = {}) => ({
  slug, title, tags, description: '', category: 'nature', orientation: 'landscape', width: 3840, height: 2160, color: '#101010', family: 'black',
  thumb: `/${slug}/thumb.webp`, ...over,
});
const shop = prepareSearchIndex([
  wp('boxing', 'Boxing Ring', ['sports', 'calm']),
  wp('note', 'City Street', ['city'], { description: 'A relaxing, calm evening.' }),
  wp('lake', 'Still Misty Lake', ['lake'], { moods: { calm: 9 } }),
  wp('pier', 'Pier at Dawn', ['pier'], { moods: { calm: 5 } }),
  wp('calm-sea', 'Calm Sea', ['sea'], { moods: { calm: 6 } }),
  wp('spa', 'Relaxing Hot Spring', ['spring']),
  wp('attic', 'Attic Bedroom', ['bedroom'], { moods: { cozy: 6 } }),
  wp('desert', 'Warm Desert', ['desert']),
  wp('latte', 'Latte Art on Oak', ['coffee'], { family: 'orange', color: '#483018', palette: ['786048', '604830'] }),
  wp('skyline', 'Golden Skyline', ['city'], { family: 'orange', color: '#483018', palette: ['786048', '604830'] }),
  wp('wren', 'Wren on a Brown Twig', ['bird'], { palette: ['604830'] }),
  wp('peak', 'Purple Mountain', ['mountains', 'purple'], { family: 'purple' }),
  wp('peak-phone', 'Mountain Trail', ['mountains'], { orientation: 'portrait', width: 1440, height: 3120 }),
  wp('pastel', 'Pastel Stairs', ['pastel']),
  wp('quote', 'Stay Calm', ['motivation'], { category: 'motivation', moods: { calm: 9 } }),
]);
const slugs = (state) => runSearchQuery(shop, state).ranked.items.map((i) => i.slug);
const closest = (query) => closestSearches(shop, { query }).options;

test('a mood search puts pictures with that mood first and a single word in a tag or description last', () => {
  assert.deepEqual(slugs({ query: 'calm' }), ['calm-sea', 'lake', 'pier', 'boxing', 'note']);
});

test('relaxing, peaceful and serene mean Calm, and the exact word still ranks first', () => {
  assert.deepEqual(slugs({ query: 'relaxing' }), ['spa', 'lake', 'calm-sea', 'pier', 'note']);
  for (const query of ['peaceful', 'serene']) assert.deepEqual(slugs({ query }), ['lake', 'calm-sea', 'pier'], query);
  assert.deepEqual(slugs({ query: 'serene lake' }), ['lake']);
});

test('warm and snug mean Cozy only beside a room or a drink', () => {
  assert.deepEqual(slugs({ query: 'warm bedroom' }), ['attic']);
  assert.deepEqual(slugs({ query: 'snug bedroom' }), ['attic']);
  assert.ok(!slugs({ query: 'warm' }).includes('attic'));
  assert.deepEqual(slugs({ query: 'warm desert' }), ['desert']);
  assert.deepEqual(slugs({ query: 'snug' }), []);
});

test('brown finds brown subjects after the exact word, not every picture with an orange palette', () => {
  assert.deepEqual(slugs({ query: 'brown' }), ['wren', 'latte']);
  assert.deepEqual(slugs({ query: 'brown coffee' }), ['latte']);
});

test('the mood filter narrows results, shows the clearest mood first and never opens /motivation/', () => {
  assert.deepEqual(slugs({ mood: 'calm' }), ['lake', 'calm-sea', 'pier']);
  assert.deepEqual(slugs({ query: 'lake', mood: 'calm' }), ['lake']);
  assert.deepEqual(slugs({ mood: 'nothing' }), []);
  assert.equal(slugs({ mood: 'all' }).length, 14);
});

test('without a full match the subject stays, then colour and screen, and the mood goes first', () => {
  assert.equal(closest('peaceful purple mountains')[0].query, 'purple mountains');
  assert.equal(closest('moody mountains phone')[0].query, 'mountains phone');
  assert.equal(closest('warm purple coffee')[0].query, 'coffee');
  assert.deepEqual(closest('warm purple coffee')[0].items.map((i) => i.slug), ['latte']);
});

test('the note names the words that were used and the ones that were not', () => {
  const [first] = closest('peaceful purple mountains');
  assert.deepEqual([first.used, first.missing], [['purple', 'mountains'], ['peaceful']]);
  assert.equal(closestNote(first), 'No wallpaper matches every word. These are the closest results for "purple", "mountains". Not matched: "peaceful".');
  assert.equal(closestNote(closest('cute')[0]), 'We have no wallpapers for "cute". These are the closest results: Pastel.');
  assert.deepEqual(closest('zzzz'), []);
});

test('mood words are never "corrected", and an index without moods still works', () => {
  assert.equal(correctWord('serene', new Map([['serena', 50]])), null);
  const old = prepareSearchIndex([wp('a', 'Calm Lake', ['lake']), wp('b', 'City', ['city'])]);
  assert.deepEqual(runSearchQuery(old, { query: 'calm' }).ranked.items.map((i) => i.slug), ['a']);
});

test('a bare mood shows that mood and the exact word, not loosely related pictures', () => {
  const b = prepareSearchIndex([
    wp('room', 'Attic Bedroom', ['bedroom'], { moods: { cozy: 6 } }), wp('exact', 'Cozy Harbor', ['sea']), wp('dune', 'Warm Dune', ['warm']),
    wp('cabin', 'Autumn Cabin', ['cabin', 'warm']), wp('cabin-phone', 'Rainy Alley', ['rainy'], { orientation: 'portrait', width: 1440, height: 3120 }),
  ]);
  const found = (query) => runSearchQuery(b, { query }).ranked.items.map((i) => i.slug);
  assert.deepEqual(found('cozy'), ['room', 'exact']);
  assert.deepEqual(found('cosy'), ['room', 'exact']);
  assert.deepEqual(found('cozy phone'), []);
  assert.deepEqual(found('cozy cabin'), ['cabin'], 'with a subject nothing changes');
});

test('warm brown coffee shows coffee even when no coffee is brown or warm', () => {
  const b = prepareSearchIndex([wp('espresso', 'Coffee on Marble', ['coffee']), wp('brown', 'Brown Bear', ['bear']), wp('warm', 'Warm Desert', ['desert'])]);
  assert.equal(runSearchQuery(b, { query: 'warm brown coffee' }).ranked.items.length, 0);
  assert.deepEqual(closestSearches(b, { query: 'warm brown coffee' }).options[0].items.map((i) => i.slug), ['espresso']);
});

test('brown leaves out pale rooms and a brown that is only a word, but a brown car is still found', () => {
  const b = prepareSearchIndex([
    wp('bowl', 'Bowl on an Oak Table', ['wood'], { family: 'orange', color: '#b8b8a8', palette: ['786048', '907860'] }),
    wp('cup', 'Cup on an Oak Table', ['wood'], { family: 'orange', color: '#181808', palette: ['483018', 'd8d8c0', '604830'] }),
    wp('car', 'Supercar', ['cars'], { description: 'Espresso-brown paint.', palette: ['909090'] }),
  ]);
  const found = (query) => runSearchQuery(b, { query }).ranked.items.map((i) => i.slug);
  assert.deepEqual(found('brown'), ['cup']);
  assert.deepEqual(found('brown car'), ['car']);
});

test('a few full matches get a named second group that never repeats them', () => {
  const query = 'calm lake';
  const b = prepareSearchIndex([wp('a', 'Lake', ['lake'], { moods: { calm: 5 } }), wp('b', 'Lake in a Storm', ['lake']), wp('c', 'Pier', ['pier'], { moods: { calm: 5 } })]);
  const full = runSearchQuery(b, { query }).ranked.items;
  assert.deepEqual(full.map((i) => i.slug), ['a']);
  const more = closeMatches(b, { query }, full);
  assert.deepEqual(more?.items.map((i) => i.slug), ['b']);
  assert.equal(more?.title, 'Close matches for "lake", without "calm"');
  assert.equal(closeMatches(b, { query: 'calm lake' }, []), null, 'no full match has its own message');
  const alone = prepareSearchIndex([wp('a', 'Attic Bedroom', ['bedroom'], { moods: { cozy: 5 } }), wp('d', 'Warm Desert', ['desert'])]);
  assert.equal(closeMatches(alone, { query: 'warm bedroom' }, runSearchQuery(alone, { query: 'warm bedroom' }).ranked.items), null);
});

test('mood counts follow every other filter and match what a click gives', () => {
  for (const base of [{}, { device: 'phone' }, { query: 'lake' }, { category: 'nature' }, { category: 'space' }, { mood: 'cozy' }]) {
    const { moodCounts } = runSearchQuery(shop, base).ranked;
    for (const mood of ['calm', 'cozy', 'bold']) assert.equal(moodCounts.get(mood) ?? 0, slugs({ ...base, mood }).length, JSON.stringify([base, mood]));
  }
});
