import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VISION_FORMATS,
  clampGapPx,
  clampRadiusPx,
  computeCoverCrop,
  computeVisionGridCells,
  resolveGridDimensions,
  sanitizeYearTitle,
} from '../src/lib/vision-board.ts';

test('resolveGridDimensions adapts 6-tile grid to portrait (2x3) and landscape (3x2)', () => {
  assert.deepEqual(resolveGridDimensions(4, 'portrait'), { cols: 2, rows: 2 });
  assert.deepEqual(resolveGridDimensions(6, 'portrait'), { cols: 2, rows: 3 });
  assert.deepEqual(resolveGridDimensions(6, 'landscape'), { cols: 3, rows: 2 });
  assert.deepEqual(resolveGridDimensions(9, 'landscape'), { cols: 3, rows: 3 });
});

test('computeVisionGridCells generates non-overlapping cells inside canvas bounds for all formats and layouts', () => {
  for (const fmt of VISION_FORMATS) {
    for (const count of [4, 6, 9]) {
      const geom = computeVisionGridCells({
        width: fmt.width,
        height: fmt.height,
        count,
        gapPx: 12,
        radiusPx: 18,
        hasTitle: true,
        clockSafePadding: fmt.orientation === 'portrait',
      });
      assert.equal(geom.cells.length, count);
      for (const cell of geom.cells) {
        assert.ok(cell.x >= 0 && cell.y >= 0);
        assert.ok(cell.w > 0 && cell.h > 0);
        assert.ok(cell.x + cell.w <= fmt.width + 0.5);
        assert.ok(cell.y + cell.h <= fmt.height + 0.5);
      }
      if (fmt.orientation === 'portrait') {
        assert.ok(geom.cells[0].y >= fmt.height * 0.2, 'Portrait layout must reserve top clock zone');
      }
    }
  }
});

test('computeCoverCrop center-crops wide and tall images cleanly without distortion', () => {
  const wideIntoSquare = computeCoverCrop(3840, 2160, 500, 500);
  assert.equal(wideIntoSquare.sh, 2160);
  assert.equal(wideIntoSquare.sw, 2160);
  assert.equal(wideIntoSquare.sx, (3840 - 2160) / 2);

  const tallIntoWide = computeCoverCrop(1440, 3120, 1600, 900);
  assert.equal(tallIntoWide.sw, 1440);
  assert.equal(Math.round(tallIntoWide.sh), 810);
});

test('clamp helpers and sanitizeYearTitle enforce safe bounds', () => {
  assert.equal(clampGapPx(-5), 0);
  assert.equal(clampGapPx(40), 24);
  assert.equal(clampRadiusPx(-2), 0);
  assert.equal(clampRadiusPx(99), 28);
  assert.equal(sanitizeYearTitle('  2027\n  Calm   Focus  '), '2027 Calm Focus');
  assert.equal(sanitizeYearTitle('A'.repeat(50)).length, 32);
});
