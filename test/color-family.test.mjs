import { test } from 'node:test';
import assert from 'node:assert/strict';
import { familyFromPixels } from '../scripts/color-family.mjs';

const pixels = (...parts) => Uint8Array.from(parts.flatMap(([rgb, n]) => Array(n).fill(rgb)).flat());

test('a dark picture with a strong violet area is purple, not black', () => {
  assert.equal(familyFromPixels(pixels([[8, 8, 8], 60], [[110, 60, 170], 40])), 'purple');
});

test('a small accent does not name a dark or pale picture', () => {
  assert.equal(familyFromPixels(pixels([[8, 8, 8], 90], [[0, 200, 90], 10])), 'black');
  assert.equal(familyFromPixels(pixels([[235, 235, 238], 90], [[200, 30, 30], 10])), 'white');
});
