import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../scripts/lib.mjs';

// Pure helper mirrors matching src/lib/utils.ts
const titleCase = (s) => s.replace(/(^|[-\s])\w/g, (m) => m.toUpperCase()).replace(/-/g, ' ');
const getResolutionTier = (width, height) => {
  const ratio = width / Math.max(1, height);
  if (ratio >= 4.4) return '48:9';
  if (ratio >= 2.85) return '32:9';
  if (ratio >= 2.0) return '21:9';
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

test('getResolutionTier classifies landscape, portrait, and panoramic dimensions accurately', () => {
  assert.equal(getResolutionTier(3840, 2160), '4K');
  assert.equal(getResolutionTier(2560, 1440), '2K');
  assert.equal(getResolutionTier(1440, 2560), '2K');
  assert.equal(getResolutionTier(1920, 1080), 'HD');
  assert.equal(getResolutionTier(1080, 1920), 'HD');
  assert.equal(getResolutionTier(1408, 768), null);
  assert.equal(getResolutionTier(3840, 1600), '21:9');
  assert.equal(getResolutionTier(3440, 1440), '21:9');
  assert.equal(getResolutionTier(5120, 1440), '32:9');
  assert.equal(getResolutionTier(5760, 1080), '48:9');
  assert.equal(getResolutionTier(7680, 1440), '48:9');
});

test('getColorFamily classifies black, blue, purple, red, green, orange, gray, and white accurately', () => {
  const getColorFamily = (hex) => {
    const clean = String(hex || '').replace('#', '');
    if (clean.length !== 6) return 'gray';
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if (l < 0.14) return 'black';
    if (max - min < 0.1) return l > 0.85 ? 'white' : 'gray';
    const d = max - min;
    let h = 0;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
    if (h < 18 || h >= 340) return 'red';
    if (h < 52) return 'orange';
    if (h < 168) return 'green';
    if (h < 252) return 'blue';
    return 'purple';
  };
  assert.equal(getColorFamily('#050508'), 'black');
  assert.equal(getColorFamily('#1e40af'), 'blue');
  assert.equal(getColorFamily('#7c3aed'), 'purple');
  assert.equal(getColorFamily('#dc2626'), 'red');
  assert.equal(getColorFamily('#16a34a'), 'green');
  assert.equal(getColorFamily('#ea580c'), 'orange');
  assert.equal(getColorFamily('#f5f5f5'), 'white');
});

test('parseSharedSlugs sanitizes untrusted hash payloads against XSS and oversized lists', () => {
  const parseSharedSlugs = (hash) => {
    if (!hash.startsWith('#s=')) return [];
    const out = [];
    const seen = new Set();
    for (const part of hash.slice(3).split(',')) {
      let slug = '';
      try { slug = decodeURIComponent(part).trim(); } catch { continue; }
      if (!slug || seen.has(slug) || !/^[a-z0-9-]+$/i.test(slug)) continue;
      seen.add(slug);
      out.push(slug);
      if (out.length >= 100) break;
    }
    return out;
  };
  assert.deepEqual(
    parseSharedSlugs('#s=valid-slug,<script>alert(1)</script>,valid-slug,another-one,../etc/passwd'),
    ['valid-slug', 'another-one'],
  );
  const huge = '#s=' + Array.from({ length: 200 }, (_, i) => `wp-${i}`).join(',');
  assert.equal(parseSharedSlugs(huge).length, 100);
});

test('AMOLED luminance helper identifies pitch-black vs bright colors accurately', () => {
  const getLuma = (hex) => {
    const c = String(hex || '').replace('#', '');
    if (c.length !== 6) return 128;
    return Math.round(
      0.299 * parseInt(c.slice(0, 2), 16) +
        0.587 * parseInt(c.slice(2, 4), 16) +
        0.114 * parseInt(c.slice(4, 6), 16),
    );
  };
  assert.ok(getLuma('#000000') === 0);
  assert.ok(getLuma('#0b0c10') < 25, 'AMOLED dark should have luma < 25');
  assert.ok(getLuma('#f5f3ee') > 230, 'Light porcelain should have luma > 230');
});

test('storage helpers toggle saved slugs and track daily streak cleanly', async () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
    clear: () => mem.clear(),
  };
  const { toggleSaved, readSaved, touchDailyStreak } = await import('../src/lib/storage.ts');
  assert.deepEqual(readSaved(), []);
  assert.equal(toggleSaved('alpha-4k').saved, true);
  assert.deepEqual(readSaved(), ['alpha-4k']);
  assert.equal(toggleSaved('alpha-4k').saved, false);
  assert.deepEqual(readSaved(), []);

  const day1 = touchDailyStreak(new Date('2026-12-01T10:00:00Z'));
  assert.equal(day1.count, 1);
  const day2 = touchDailyStreak(new Date('2026-12-02T10:00:00Z'));
  assert.equal(day2.count, 2);
  const day5 = touchDailyStreak(new Date('2026-12-05T10:00:00Z'));
  assert.equal(day5.count, 1);
});
