import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPackZipEntryName,
  computeYearProgressMetrics,
  parseExportDimensions,
  sanitizeGoalText,
} from '../src/lib/motivation-export.ts';

test('parseExportDimensions parses auto and explicit WxH presets while rejecting malformed or oversized values', () => {
  assert.deepEqual(parseExportDimensions('auto', [1920, 1080]), [1920, 1080]);
  assert.deepEqual(parseExportDimensions('auto', [320, 240]), [1290, 2796]);
  assert.deepEqual(parseExportDimensions('3840x2160', [1920, 1080]), [3840, 2160]);
  assert.deepEqual(parseExportDimensions('1290x2796', [1920, 1080]), [1290, 2796]);

  // Malformed, negative, sub-minimum, and Canvas-bomb dimensions must fall back cleanly
  assert.deepEqual(parseExportDimensions('not-a-size', [1920, 1080]), [1290, 2796]);
  assert.deepEqual(parseExportDimensions('0x0', [1920, 1080]), [1290, 2796]);
  assert.deepEqual(parseExportDimensions('-1920x1080', [1920, 1080]), [1290, 2796]);
  assert.deepEqual(parseExportDimensions('20000x20000', [1920, 1080]), [1290, 2796]);
  assert.deepEqual(parseExportDimensions('10000x9000', [1920, 1080]), [1290, 2796]);
});

test('sanitizeGoalText strips control characters and enforces maxlength limits on hash-restored strings', () => {
  assert.equal(sanitizeGoalText('  Run 1000 km  ', 48), 'Run 1000 km');
  assert.equal(sanitizeGoalText('Line 1\n\r\tLine 2\u0000!', 48), 'Line 1 Line 2 !');
  assert.equal(sanitizeGoalText('A'.repeat(120), 32), 'A'.repeat(32));
  assert.equal(sanitizeGoalText('B'.repeat(120), 40).length, 40);
  assert.equal(sanitizeGoalText(null, 40), '');
  assert.equal(sanitizeGoalText(undefined, 40), '');
});

test('computeYearProgressMetrics handles regular years, leap years, future/past years, and DST-safe month lengths', () => {
  // Future year (Dec 28, 2026 viewing 2027)
  const dec2026 = new Date(2026, 11, 28, 20, 20, 0);
  const future2027 = computeYearProgressMetrics(2027, dec2026);
  assert.equal(future2027.totalDays, 365);
  assert.equal(future2027.dayIndex, -4);
  assert.equal(future2027.passedDays, 0);
  assert.equal(future2027.remainingDays, 365);
  assert.equal(future2027.percent, 0);
  assert.equal(future2027.statusLabel, '365 days ahead');
  assert.equal(future2027.monthDays[1], 28);
  assert.equal(future2027.monthDays.reduce((a, b) => a + b, 0), 365);

  // Mid-year in a leap year (Mar 1, 2028 = 31 + 29 = dayIndex 60)
  const mar1Leap = new Date(2028, 2, 1, 12, 0, 0);
  const leap2028 = computeYearProgressMetrics(2028, mar1Leap);
  assert.equal(leap2028.totalDays, 366);
  assert.equal(leap2028.dayIndex, 60);
  assert.equal(leap2028.passedDays, 60);
  assert.equal(leap2028.remainingDays, 306);
  assert.equal(leap2028.percent, Math.round((60 / 366) * 100));
  assert.equal(leap2028.statusLabel, '16% gone · 306 days left');
  assert.equal(leap2028.monthDays[1], 29);
  assert.equal(leap2028.monthDays.reduce((a, b) => a + b, 0), 366);

  // First day of year (Jan 1, 2027)
  const jan1 = computeYearProgressMetrics(2027, new Date(2027, 0, 1, 0, 5, 0));
  assert.equal(jan1.dayIndex, 0);
  assert.equal(jan1.passedDays, 0);
  assert.equal(jan1.remainingDays, 365);
  assert.equal(jan1.statusLabel, '0% gone · 365 days left');

  // Last day of year (Dec 31, 2027)
  const dec31 = computeYearProgressMetrics(2027, new Date(2027, 11, 31, 23, 55, 0));
  assert.equal(dec31.dayIndex, 364);
  assert.equal(dec31.passedDays, 364);
  assert.equal(dec31.remainingDays, 1);
  assert.equal(dec31.statusLabel, '100% gone · 1 days left');

  // Completed past year (Jan 2, 2028 viewing 2027)
  const past = computeYearProgressMetrics(2027, new Date(2028, 0, 2, 8, 0, 0));
  assert.equal(past.dayIndex, 366);
  assert.equal(past.passedDays, 365);
  assert.equal(past.remainingDays, 0);
  assert.equal(past.statusLabel, 'Complete');
});

test('buildPackZipEntryName strips query/hash/path traversal and preserves safe image extensions', () => {
  assert.equal(
    buildPackZipEntryName(0, 'https://img.prettyscreens.com/wallpapers/dunes/dunes-3840x2160.jpg?v=42#top', 'image/jpeg'),
    'desktop-dunes-3840x2160.jpg',
  );
  assert.equal(
    buildPackZipEntryName(1, '/wallpapers/canyon/canyon-5760x1080.PNG', 'image/png'),
    'panorama-canyon-5760x1080.png',
  );
  assert.equal(
    buildPackZipEntryName(2, 'https://img.prettyscreens.com/wallpapers/phone/moon?download=1', 'image/webp; charset=binary'),
    'phone-moon.webp',
  );
  // Path traversal or weird characters in path are neutralized
  assert.equal(
    buildPackZipEntryName(0, 'https://img.prettyscreens.com/..%2F..%2Fevil%20name.avif', 'image/avif'),
    'desktop-2f-2fevil-20name.avif',
  );
  // Unknown slot index falls back cleanly
  assert.equal(
    buildPackZipEntryName(3, 'https://img.prettyscreens.com/wallpapers/extra.jpeg', 'image/jpeg'),
    'screen-4-extra.jpg',
  );
});
