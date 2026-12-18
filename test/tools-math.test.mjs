import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeScreenMetrics,
  computeDualSplitLayout,
  formatAspectRatio,
  formatDprLabel,
} from '../src/lib/tools-math.ts';

test('computeDualSplitLayout splits identical 5120x1440 dual 1440p monitors 1:1 with zero bezel gap', () => {
  const layout = computeDualSplitLayout({
    imgW: 5120,
    imgH: 1440,
    leftW: 2560,
    leftH: 1440,
    rightW: 2560,
    rightH: 1440,
    bezelGap: 0,
    zoom: 100,
    panX: 0,
    panY: 0,
  });

  assert.equal(layout.totalW, 5120);
  assert.equal(layout.totalH, 1440);
  assert.deepEqual(layout.leftSrc, { sx: 0, sy: 0, sw: 2560, sh: 1440 });
  assert.deepEqual(layout.rightSrc, { sx: 2560, sy: 0, sw: 2560, sh: 1440 });
});

test('computeDualSplitLayout removes a clean center strip for bezelGap and respects vertical alignment on mixed monitors', () => {
  // Dual 1440p with 100px bezel gap on a 5120x1440 source
  const gapped = computeDualSplitLayout({
    imgW: 5120,
    imgH: 1440,
    leftW: 2560,
    leftH: 1440,
    rightW: 2560,
    rightH: 1440,
    bezelGap: 100,
    zoom: 100,
  });
  const leftEnd = gapped.leftSrc.sx + gapped.leftSrc.sw;
  assert.ok(gapped.rightSrc.sx > leftEnd, 'bezel gap must leave a skipped horizontal strip between left and right crops');
  assert.ok(Math.abs((gapped.rightSrc.sx - leftEnd) / gapped.leftSrc.sw - 100 / 2560) < 0.001);

  // Mixed monitors: 27" 1440p + 24" 1080p under top, center, and bottom alignment
  for (const align of ['top', 'center', 'bottom']) {
    const mixed = computeDualSplitLayout({
      imgW: 5120,
      imgH: 1440,
      leftW: 2560,
      leftH: 1440,
      rightW: 1920,
      rightH: 1080,
      bezelGap: 40,
      align,
    });
    assert.equal(mixed.totalH, 1440);
    if (align === 'top') {
      assert.equal(mixed.rightVirt.y, 0);
      assert.ok(Math.abs(mixed.leftSrc.sy - mixed.rightSrc.sy) < 0.01);
    } else if (align === 'center') {
      assert.equal(mixed.rightVirt.y, 180);
      const leftMid = mixed.leftSrc.sy + mixed.leftSrc.sh / 2;
      const rightMid = mixed.rightSrc.sy + mixed.rightSrc.sh / 2;
      assert.ok(Math.abs(leftMid - rightMid) < 0.5);
    } else {
      assert.equal(mixed.rightVirt.y, 360);
      const leftBot = mixed.leftSrc.sy + mixed.leftSrc.sh;
      const rightBot = mixed.rightSrc.sy + mixed.rightSrc.sh;
      assert.ok(Math.abs(leftBot - rightBot) < 0.5);
    }
  }
});

test('computeDualSplitLayout clamps zoom, pan, bezel gap, and custom dimensions safely', () => {
  const layout = computeDualSplitLayout({
    imgW: 3840,
    imgH: 2160,
    leftW: 100,
    leftH: 99999,
    rightW: 1920,
    rightH: 1080,
    bezelGap: 999,
    zoom: 500,
    panX: 250,
    panY: -250,
  });
  assert.equal(layout.leftVirt.w, 640);
  assert.equal(layout.leftVirt.h, 7680);
  assert.equal(layout.bezelGap, 200);
  assert.equal(layout.zoom, 200);
  assert.equal(layout.panX, 100);
  assert.equal(layout.panY, -100);
  assert.ok(layout.leftSrc.sx >= 0 && layout.rightSrc.sx + layout.rightSrc.sw <= 3840.01);
});

test('analyzeScreenMetrics detects Retina MacBooks, 4K Windows 150% DPI, ultrawide, 32:9, and iPhone Pro Max', () => {
  // 4K Windows monitor running at 150% scaling (logical 2560x1440 @ 1.5x -> 3840x2160)
  const win4k = analyzeScreenMetrics({ screenWidth: 2560, screenHeight: 1440, viewportWidth: 2560, viewportHeight: 1320, dpr: 1.5 });
  assert.equal(win4k.physicalW, 3840);
  assert.equal(win4k.physicalH, 2160);
  assert.equal(win4k.aspectRatio, '16:9');
  assert.equal(win4k.ctaHref, '/resolution/3840x2160/');

  // MacBook Pro 14" Retina (1512x982 @ 2x -> 3024x1964)
  const mbp = analyzeScreenMetrics({ screenWidth: 1512, screenHeight: 982, viewportWidth: 1512, viewportHeight: 880, dpr: 2 });
  assert.equal(mbp.physicalW, 3024);
  assert.equal(mbp.physicalH, 1964);
  assert.equal(mbp.aspectRatio, '16:10');
  assert.equal(mbp.ctaHref, '/devices/macbook-pro/');

  // iPhone 16 Pro Max (440x956 @ 3x -> 1320x2868)
  const iphone = analyzeScreenMetrics({ screenWidth: 440, screenHeight: 956, viewportWidth: 440, viewportHeight: 780, dpr: 3 });
  assert.equal(iphone.physicalW, 1320);
  assert.equal(iphone.physicalH, 2868);
  assert.equal(iphone.aspectRatio, '9:19.5');
  assert.equal(iphone.ctaHref, '/devices/iphone-pro-max/');

  // 34" Ultrawide (3440x1440 @ 1x)
  const uw = analyzeScreenMetrics({ screenWidth: 3440, screenHeight: 1440, viewportWidth: 3440, viewportHeight: 1320, dpr: 1 });
  assert.equal(uw.aspectRatio, '21:9');
  assert.equal(uw.ctaHref, '/resolution/3440x1440/');

  // 49" Odyssey G9 (5120x1440 @ 1x)
  const g9 = analyzeScreenMetrics({ screenWidth: 5120, screenHeight: 1440, viewportWidth: 5120, viewportHeight: 1320, dpr: 1 });
  assert.equal(g9.aspectRatio, '32:9');
  assert.equal(g9.ctaHref, '/devices/odyssey-g9/');

  assert.equal(formatAspectRatio(1920, 1080), '16:9');
  assert.equal(formatDprLabel(2), '2× (200% Retina / HiDPI)');
});
