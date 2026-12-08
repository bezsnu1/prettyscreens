import test from 'node:test';
import assert from 'node:assert/strict';
import { containsTerm, correctWord, matchesGroup, termGroups, wordCounts } from '../src/lib/search-match.mjs';

const finds = (query, text) => termGroups(query).every((g) => matchesGroup(text, g));

test('plurals find the singular word', () => {
  assert.ok(finds('cats', 'a cat asleep on a sill'));
  assert.ok(finds('leaves', 'one leaf with water beads'));
  assert.ok(finds('mountains', 'a mountain at dawn'));
});

test('short singulars only match whole words', () => {
  assert.equal(finds('cars', 'a carved pumpkin'), false);
  assert.equal(finds('cats', 'a gothic cathedral'), false);
  assert.equal(containsTerm('thin slice of lemon', 'ice'), false);
});

test('synonyms count as the same subject', () => {
  assert.ok(finds('xmas', 'christmas lights'));
  assert.ok(finds('ocean', 'calm sea at night'));
});

test('typos are corrected to the most common catalog word', () => {
  const counts = wordCounts(['mountain lake', 'mountain forest', 'aurora sky', 'star anise bundle']);
  assert.equal(correctWord('mountian', counts), 'mountain');
  assert.equal(correctWord('forrest', counts), 'forest');
  assert.equal(correctWord('aurura', counts), 'aurora');
  assert.equal(correctWord('anime', counts), null);
  assert.equal(correctWord('lake', counts), null);
});
