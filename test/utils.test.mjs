import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../scripts/lib.mjs';

// Pure helper mirrors matching src/lib/utils.ts
const titleCase = (s) => s.replace(/(^|[-\s])\w/g, (m) => m.toUpperCase()).replace(/-/g, ' ');
const getResolutionTier = (width, height) => {
  const longEdge = Math.max(width, height);
  if (longEdge >= 3840) return '4K';
  if (longEdge >= 2560) return '2K';
  if (longEdge >= 1920) return 'HD';
  return null;
};

test('slugify normalizes diacritics, spaces, and punctuation', () => {
  assert.equal(slugify('Misty Nordic Alpine Lake!'), 'misty-nordic-alpine-lake');
  assert.equal(slugify('Café Résumé Naïve 4K'), 'cafe-resume-naive-4k');
  assert.equal(slugify('  --Hello___World--  '), 'hello-world');
});

test('titleCase formats slugs and lowercase phrases', () => {
  assert.equal(titleCase('dark-minimal'), 'Dark Minimal');
  assert.equal(titleCase('nature'), 'Nature');
  assert.equal(titleCase('deep space'), 'Deep Space');
});

test('getResolutionTier classifies landscape and portrait dimensions accurately', () => {
  assert.equal(getResolutionTier(3840, 2160), '4K');
  assert.equal(getResolutionTier(2560, 1440), '2K');
  assert.equal(getResolutionTier(1440, 2560), '2K');
  assert.equal(getResolutionTier(1920, 1080), 'HD');
  assert.equal(getResolutionTier(1080, 1920), 'HD');
  assert.equal(getResolutionTier(1408, 768), null);
});
