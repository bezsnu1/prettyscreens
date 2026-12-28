import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeScreenMetrics,
  buildHowToSetWallpaperTxt,
  buildZipArchive,
  classifyScreenProfile,
  computeDualSplitLayout,
  computeMultiSplitLayout,
  crc32,
  detectBrowserZoomHint,
  formatAspectRatio,
  formatDprLabel,
  parseSplitterState,
  resolveMonitorDrag2D,
  resolveSplitterPreset,
  serializeSplitterState,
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
  assert.equal(layout.zoom, 250);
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
  assert.equal(win4k.profile, 'desktop');
  assert.equal(mbp.profile, 'desktop');
  assert.equal(iphone.profile, 'phone');
  assert.equal(uw.profile, 'ultrawide');
  assert.equal(g9.profile, 'dual');
  assert.equal(classifyScreenProfile(1440, 3120), 'phone');
  assert.equal(classifyScreenProfile(2560, 1440), 'desktop');
  assert.equal(classifyScreenProfile(3440, 1440), 'ultrawide');
  assert.equal(classifyScreenProfile(5120, 1440), 'dual');
  assert.equal(classifyScreenProfile(5760, 1080), 'triple');
  assert.equal(classifyScreenProfile(7680, 1440), 'triple');
});

test('analyzeScreenMetrics tells near-identical MacBook Pro panels apart', () => {
  for (const [w, h] of [[1512, 982], [1512, 993], [1728, 1117], [1736, 1133]]) {
    const { physicalW, physicalH } = analyzeScreenMetrics({ screenWidth: w, screenHeight: h, viewportWidth: w, viewportHeight: h - 90, dpr: 2 });
    assert.deepEqual([physicalW, physicalH], [w * 2, h * 2]);
  }
});

test('computeMultiSplitLayout handles triple monitors, stacked top/bottom, physical PPI scaling, vertical offset, flipH, and sharpness', () => {
  // 1. Triple 1440p with dual bezel gaps (50px each)
  const triple = computeMultiSplitLayout({
    imgW: 7680,
    imgH: 1440,
    arrangement: 'horizontal',
    bezelGap: 50,
    monitors: [
      { id: 'm1', label: 'Left', width: 2560, height: 1440 },
      { id: 'm2', label: 'Center', width: 2560, height: 1440 },
      { id: 'm3', label: 'Right', width: 2560, height: 1440 },
    ],
  });
  assert.equal(triple.monitors.length, 3);
  assert.equal(triple.totalW, 2560 * 3 + 100);
  assert.equal(triple.totalH, 1440);
  assert.ok(triple.monitors[1].src.sx > triple.monitors[0].src.sx + triple.monitors[0].src.sw);
  assert.ok(triple.monitors[2].src.sx > triple.monitors[1].src.sx + triple.monitors[1].src.sw);
  assert.equal(triple.sharpness.level, 'sharp');

  // 2. Physical inch / PPI scaling: MacBook 14.2" (254 PPI) + External 27" 4K (163 PPI)
  const macDual = computeMultiSplitLayout({
    imgW: 5120,
    imgH: 2880,
    arrangement: 'horizontal',
    usePhysicalScale: true,
    bezelGap: 56,
    monitors: [
      { id: 'm1', label: 'MacBook', width: 3024, height: 1964, diagonalIn: 14.2, offsetY: 120 },
      { id: 'm2', label: 'External', width: 3840, height: 2160, diagonalIn: 27, offsetY: 0 },
    ],
  });
  assert.equal(macDual.usePhysicalScale, true);
  assert.equal(macDual.monitors[0].physScale, 1);
  assert.ok(macDual.monitors[1].physScale > 1.5, '27" 4K must occupy larger physical virtual area than 14.2" MacBook');
  assert.ok(macDual.monitors[1].virt.h > macDual.monitors[0].virt.h);

  // 3. Stacked top & bottom monitors
  const stacked = computeMultiSplitLayout({
    imgW: 3840,
    imgH: 2160,
    arrangement: 'stacked',
    bezelGap: 40,
    monitors: [
      { id: 'm1', label: 'Top', width: 2560, height: 1440 },
      { id: 'm2', label: 'Bottom', width: 2560, height: 1440 },
    ],
  });
  assert.equal(stacked.totalW, 2560);
  assert.equal(stacked.totalH, 2880 + 40);
  assert.equal(stacked.monitors[0].virt.y, 0);
  assert.equal(stacked.monitors[1].virt.y, 1480);
  assert.equal(stacked.sharpness.level, 'good', '3840x2160 across 2560x2920 (~74% source detail) should be rated good');

  const softCheck = computeMultiSplitLayout({
    imgW: 1920,
    imgH: 1080,
    arrangement: 'horizontal',
    monitors: [
      { id: 'm1', label: 'Left', width: 3840, height: 2160 },
      { id: 'm2', label: 'Right', width: 3840, height: 2160 },
    ],
  });
  assert.equal(softCheck.sharpness.level, 'soft', '1080p source stretched across dual 4K must flag soft upscaling');

  // 4. Flip horizontal mirrors source crops cleanly across monitors
  const flipped = computeMultiSplitLayout({
    imgW: 5120,
    imgH: 1440,
    flipH: true,
    dimPct: 16,
    monitors: [
      { id: 'm1', label: 'Left', width: 2560, height: 1440 },
      { id: 'm2', label: 'Right', width: 2560, height: 1440 },
    ],
  });
  assert.equal(flipped.dimPct, 16);
  assert.equal(flipped.monitors[0].drawSx, 2560);
  assert.equal(flipped.monitors[1].drawSx, 0);
});

test('serializeSplitterState and parseSplitterState round-trip shareable URLs and resolve preset aliases', () => {
  const qs = serializeSplitterState({
    bg: 'amoled-brushed-titanium-curved-blades-linear-rim-dual-32x9',
    preset: 'custom',
    arrangement: 'stacked',
    bezelGap: 64,
    zoom: 120,
    panX: -14,
    panY: 22,
    align: 'bottom',
    usePhysicalScale: true,
    flipH: true,
    dimPct: 12,
    monitors: [
      { width: 2560, height: 1440, diagonalIn: 27, offsetY: 0 },
      { width: 1080, height: 1920, diagonalIn: 24, offsetY: 80 },
    ],
  });
  const parsed = parseSplitterState(`?${qs}`);
  assert.equal(parsed.bg, 'amoled-brushed-titanium-curved-blades-linear-rim-dual-32x9');
  assert.equal(parsed.arrangement, 'stacked');
  assert.equal(parsed.bezelGap, 64);
  assert.equal(parsed.zoom, 120);
  assert.equal(parsed.panX, -14);
  assert.equal(parsed.panY, 22);
  assert.equal(parsed.align, 'bottom');
  assert.equal(parsed.usePhysicalScale, true);
  assert.equal(parsed.flipH, true);
  assert.equal(parsed.dimPct, 12);
  assert.equal(parsed.monitors?.length, 2);
  assert.equal(parsed.monitors?.[1].width, 1080);
  assert.equal(parsed.monitors?.[1].offsetY, 80);

  // Preset alias resolution & #hash deep-link support (FIX-06)
  assert.equal(resolveSplitterPreset('vh-27-1440p-24-1080p-vertical').id, 'vh-1440-1080');
  assert.equal(resolveSplitterPreset('macbook-14-plus-27-4k').id, 'mac-14-4k');
  assert.equal(parseSplitterState('?preset=macbook-14-plus-27-4k').preset, 'mac-14-4k');
  assert.equal(parseSplitterState('', '#bg=nordic-fjord-4k&preset=mac-14-4k').bg, 'nordic-fjord-4k');
  assert.equal(parseSplitterState('', '#bg=nordic-fjord-4k&preset=mac-14-4k').preset, 'mac-14-4k');
  assert.equal(parseSplitterState('?bg=old-bg', '#bg=new-bg').bg, 'new-bg');
});

test('detectBrowserZoomHint flags non-standard zoomed resolutions and fractional DPR with common desktop sizes (FIX-09)', () => {
  const zoomed = detectBrowserZoomHint(2400, 1350, 1.25);
  assert.equal(zoomed.suspected, true);
  assert.match(zoomed.note, /zoom|scaling/i);
  assert.deepEqual(zoomed.commonSizes, ['1920×1080', '2560×1440', '3840×2160']);

  const zoomed2 = detectBrowserZoomHint(2880, 1620, 1.5);
  assert.equal(zoomed2.suspected, true);

  const fractionalStd = detectBrowserZoomHint(1920, 1080, 1.25);
  assert.equal(fractionalStd.suspected, true);

  assert.equal(detectBrowserZoomHint(1920, 1080, 1).suspected, false);
  assert.equal(detectBrowserZoomHint(3840, 2160, 2).suspected, false);
  assert.equal(detectBrowserZoomHint(1290, 2796, 3).suspected, false);
});

test('buildZipArchive produces valid STORE ZIP headers, CRC-32 checksums, and setup instructions', () => {
  const encoder = new TextEncoder();
  const payloadA = encoder.encode('PNG-DATA-LEFT');
  const readmeText = buildHowToSetWallpaperTxt(['01-left-2560x1440.png', '02-right-2560x1440.png']);
  assert.ok(readmeText.includes('https://prettyscreens.com/tools/dual-monitor-splitter/'));
  const payloadB = encoder.encode(readmeText);

  // Standard CRC-32 check vector for "123456789" === 0xcbf43926
  assert.equal(crc32(encoder.encode('123456789')), 0xcbf43926);

  const zip = buildZipArchive([
    { name: '01-left-2560x1440.png', data: payloadA },
    { name: 'how-to-set-wallpaper.txt', data: payloadB },
  ]);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // Starts with Local File Header PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // Ends with End of Central Directory PK\x05\x06 (22 bytes)
  const eocdOff = zip.length - 22;
  assert.equal(view.getUint32(eocdOff, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOff + 8, true), 2);
  assert.equal(view.getUint16(eocdOff + 10, true), 2);
  // Central directory starts with PK\x01\x02 at the offset recorded in EOCD
  const cdOff = view.getUint32(eocdOff + 16, true);
  assert.equal(view.getUint32(cdOff, true), 0x02014b50);
  // Verify stored payload bytes appear verbatim after first local header
  const firstNameLen = view.getUint16(26, true);
  const extractedA = zip.slice(30 + firstNameLen, 30 + firstNameLen + payloadA.length);
  assert.deepEqual(extractedA, payloadA);
});

test('2D Arrange Screens layout: computeMultiSplitLayout posX/posY, anti-overlap, snap, gap limit, and URL round-trip', () => {
  const layout2d = computeMultiSplitLayout({
    imgW: 5120,
    imgH: 2880,
    bezelGap: 40,
    monitors: [
      { id: 'm1', label: 'Main', width: 2560, height: 1440, posX: 0, posY: 0 },
      { id: 'm2', label: 'Side', width: 1920, height: 1080, posX: 2600, posY: 500 },
    ],
  });
  assert.equal(layout2d.totalW, 2600 + 1920);
  assert.equal(layout2d.totalH, 500 + 1080);
  assert.equal(layout2d.monitors[0].virt.x, 0);
  assert.equal(layout2d.monitors[0].virt.y, 0);
  assert.equal(layout2d.monitors[1].virt.x, 2600);
  assert.equal(layout2d.monitors[1].virt.y, 500);

  // Anti-overlap: dragging monitor 2 onto monitor 1 pushes it cleanly outside with bezelGap
  const rects = [
    { x: 0, y: 0, w: 2560, h: 1440 },
    { x: 2600, y: 0, w: 1920, h: 1080 },
  ];
  const pushed = resolveMonitorDrag2D(rects, 1, 2000, 100, 40);
  const overlaps =
    pushed.x < rects[0].x + rects[0].w + 40 &&
    pushed.x + rects[1].w > rects[0].x - 40 &&
    pushed.y < rects[0].y + rects[0].h + 40 &&
    pushed.y + rects[1].h > rects[0].y - 40;
  assert.equal(overlaps, false, 'pushed monitor must never overlap neighbor or its bezel gap');

  // Magnetic snap: dragging near top edge (y=18) snaps to y=0 and emits a guide
  const snapped = resolveMonitorDrag2D(rects, 1, 2610, 18, 40);
  assert.equal(snapped.x, 2600);
  assert.equal(snapped.y, 0);
  assert.ok(snapped.guides.length >= 1);

  // Gap limit: dragging monitor 2 far into empty space clamps it back near monitor 1
  const clamped = resolveMonitorDrag2D(rects, 1, 9000, 0, 40);
  assert.ok(clamped.x < 4000, `expected gap clamp to pull monitor back from 9000, got ${clamped.x}`);

  // URL serialization & parsing round-trips 2D positions cleanly
  const qs = serializeSplitterState({
    preset: 'custom',
    bezelGap: 40,
    monitors: [
      { width: 2560, height: 1440, diagonalIn: 27, posX: 0, posY: 0 },
      { width: 1920, height: 1080, diagonalIn: 24, posX: 2600, posY: 480 },
    ],
  });
  const parsed = parseSplitterState(`?${qs}`);
  assert.deepEqual(parsed.positions, [
    { x: 0, y: 0 },
    { x: 2600, y: 480 },
  ]);
  assert.equal(parsed.monitors?.[1].posX, 2600);
  assert.equal(parsed.monitors?.[1].posY, 480);
});
