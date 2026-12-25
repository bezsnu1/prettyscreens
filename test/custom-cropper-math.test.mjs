import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CROPPER_PRESETS,
  applyDragDeltaToPan,
  bezelMmToPixels,
  buildScreenExportFilename,
  buildSpanExportFilename,
  clampBezelPx,
  clampOffsetY,
  clampPan,
  clampScreenDim,
  clampZoom,
  computeMultiScreenCropLayout,
  computeScreenOverlays,
  resolveCropperPreset,
} from '../src/lib/custom-cropper-math.ts';

describe('Custom Multi-Monitor Studio — Presets & Clamping', () => {
  it('ships all flagship presets with valid non-empty dimensions', () => {
    assert.ok(CROPPER_PRESETS.length >= 7);
    const ids = new Set(CROPPER_PRESETS.map((p) => p.id));
    assert.ok(ids.has('dual-1440p-vertical-1080p'));
    assert.ok(ids.has('iphone-16-pm-desktop-1440p'));
    assert.ok(ids.has('triple-48x9-1440p'));
    assert.ok(ids.has('ultrawide-3440x1440'));
    assert.ok(ids.has('dual-32x9-1440p'));

    for (const p of CROPPER_PRESETS) {
      assert.ok(p.screens.length >= 1 && p.screens.length <= 4);
      for (const s of p.screens) {
        assert.ok(s.width >= 320 && s.height >= 320);
      }
    }
    assert.equal(resolveCropperPreset('unknown-id').id, CROPPER_PRESETS[0].id);
  });

  it('clamps dimensions, bezel width, vertical offsets, zoom, and pan cleanly', () => {
    assert.equal(clampScreenDim(100), 320);
    assert.equal(clampScreenDim(99999), 11520);
    assert.equal(clampScreenDim(Number.NaN, 1920), 1920);
    assert.equal(clampBezelPx(-20), 0);
    assert.equal(clampBezelPx(999), 300);
    assert.equal(clampOffsetY(-5000), -2400);
    assert.equal(clampOffsetY(5000), 2400);
    assert.equal(clampZoom(50), 100);
    assert.equal(clampZoom(450), 300);
    assert.equal(clampPan(-200), -100);
    assert.equal(clampPan(200), 100);
  });

  it('converts physical bezel mm to exact virtual pixels from panel PPI', () => {
    // 27-inch 2560x1440 is ~108.79 PPI -> 10mm = 10 / 25.4 * 108.79 = ~43px
    const px27 = bezelMmToPixels(10, 2560, 1440, 27);
    assert.ok(px27 >= 42 && px27 <= 44, `expected ~43px, got ${px27}`);

    // 27-inch 3840x2160 (4K) is ~163.18 PPI -> 10mm = ~64px
    const px4k = bezelMmToPixels(10, 3840, 2160, 27);
    assert.ok(px4k >= 63 && px4k <= 65, `expected ~64px, got ${px4k}`);

    assert.equal(bezelMmToPixels(0, 2560, 1440, 27), 0);
  });
});

describe('Custom Multi-Monitor Studio — Exact Cropping & Bezel Compensation Math', () => {
  it('trims exact bezel gap pixels between adjacent dual 1440p screens while keeping horizons level', () => {
    const layout = computeMultiScreenCropLayout({
      imgW: 5200,
      imgH: 1440,
      screens: [
        { label: 'Left', width: 2560, height: 1440, bezelRightPx: 80 },
        { label: 'Right', width: 2560, height: 1440, bezelRightPx: 0 },
      ],
      compensateBezel: true,
      zoom: 100,
      panX: 0,
      panY: 0,
    });

    // Virtual width includes bezel gap (2560 + 80 + 2560 = 5200), span export removes it (5120)
    assert.equal(layout.virtualWidth, 5200);
    assert.equal(layout.virtualHeight, 1440);
    assert.equal(layout.spanExport.width, 5120);
    assert.equal(layout.spanExport.height, 1440);
    assert.equal(layout.spanExport.totalBezelTrimmedPx, 80);
    assert.equal(layout.bezelGaps.length, 1);
    assert.equal(layout.bezelGaps[0].bezelPx, 80);

    const [left, right] = layout.screens;
    // Exact 1:1 native sampling with 80px skipped across the physical bezel seam!
    assert.equal(left.src.sx, 0);
    assert.equal(left.src.sw, 2560);
    assert.equal(right.src.sx, 2640);
    assert.equal(right.src.sw, 2560);
    // Horizon alignment invariant: exact same sy & sh across both screens
    assert.equal(left.src.sy, right.src.sy);
    assert.equal(left.src.sh, right.src.sh);
    assert.equal(left.sharpnessLevel, 'sharp');
    assert.equal(right.sharpnessLevel, 'sharp');
    // Span destinations sit edge-to-edge without any blank gap
    assert.equal(left.spanDest.x, 0);
    assert.equal(right.spanDest.x, 2560);
  });

  it('disables bezel trim cleanly when compensateBezel is false (continuous edge mode)', () => {
    const layout = computeMultiScreenCropLayout({
      imgW: 5120,
      imgH: 1440,
      screens: [
        { label: 'Left', width: 2560, height: 1440, bezelRightPx: 60 },
        { label: 'Right', width: 2560, height: 1440, bezelRightPx: 0 },
      ],
      compensateBezel: false,
    });

    assert.equal(layout.virtualWidth, 5120);
    assert.equal(layout.bezelGaps.length, 0);
    assert.equal(layout.spanExport.totalBezelTrimmedPx, 0);
    assert.equal(layout.screens[0].src.sx + layout.screens[0].src.sw, layout.screens[1].src.sx);
  });

  it('computes accurate mixed Dual 1440p + Vertical 1080p geometry with vertical alignment & per-screen offsetY', () => {
    const preset = resolveCropperPreset('dual-1440p-vertical-1080p');
    const layoutCenter = computeMultiScreenCropLayout({
      imgW: 7680,
      imgH: 2400,
      screens: preset.screens,
      align: 'center',
      compensateBezel: true,
    });

    // Virtual width = 2560 + 44 + 2560 + 44 + 1080 = 6288; height = 1920 (tallest vertical screen)
    assert.equal(layoutCenter.virtualWidth, 6288);
    assert.equal(layoutCenter.virtualHeight, 1920);
    assert.equal(layoutCenter.spanExport.width, 6200);
    assert.equal(layoutCenter.spanExport.totalBezelTrimmedPx, 88);
    assert.equal(layoutCenter.bezelGaps.length, 2);

    // Center align puts 1440p monitors at y = (1920 - 1440) / 2 = 240 and vertical 1080p at y = 0
    assert.equal(layoutCenter.screens[0].virtual.y, 240);
    assert.equal(layoutCenter.screens[1].virtual.y, 240);
    assert.equal(layoutCenter.screens[2].virtual.y, 0);

    // Bottom align shifts 1440p monitors down to y = 480
    const layoutBottom = computeMultiScreenCropLayout({
      imgW: 7680,
      imgH: 2400,
      screens: preset.screens,
      align: 'bottom',
      compensateBezel: true,
    });
    assert.equal(layoutBottom.screens[0].virtual.y, 480);
    assert.equal(layoutBottom.screens[2].virtual.y, 0);

    // Every source crop stays strictly inside [0..imgW, 0..imgH]
    for (const s of layoutBottom.screens) {
      assert.ok(s.src.sx >= 0 && s.src.sx + s.src.sw <= 7680.01);
      assert.ok(s.src.sy >= 0 && s.src.sy + s.src.sh <= 2400.01);
    }
  });

  it('handles iPhone 16 Pro Max + Desktop 2560x1440 paired crop with zoom, pan, and horizontal flip', () => {
    const preset = resolveCropperPreset('iphone-16-pm-desktop-1440p');
    const base = computeMultiScreenCropLayout({
      imgW: 5120,
      imgH: 2880,
      screens: preset.screens,
      zoom: 150,
      panX: -50,
      panY: 50,
      flipH: false,
    });

    assert.equal(base.screens[0].kind, 'phone');
    assert.equal(base.screens[0].width, 1320);
    assert.equal(base.screens[0].height, 2868);
    assert.equal(base.screens[1].kind, 'desktop');
    assert.ok(base.slackX > 0 && base.slackY > 0);

    // Dragging right on canvas moves crop window left (decreases panX)
    const afterDrag = applyDragDeltaToPan(base, 80, -40, 2);
    assert.ok(afterDrag.panX < base.panX);
    assert.ok(afterDrag.panY > base.panY);

    // Flipping horizontally mirrors sx cleanly inside image bounds
    const flipped = computeMultiScreenCropLayout({
      imgW: 5120,
      imgH: 2880,
      screens: preset.screens,
      zoom: 150,
      panX: -50,
      panY: 50,
      flipH: true,
    });
    const expectedMirrorSx = Math.round((5120 - base.screens[0].src.sx - base.screens[0].src.sw) * 100) / 100;
    assert.ok(Math.abs(flipped.screens[0].src.sx - expectedMirrorSx) < 0.1);
  });

  it('computes Triple 48:9 (7680x1440) dual-bezel cuts and reports upscaling warning on low-res sources', () => {
    const preset = resolveCropperPreset('triple-48x9-1440p');
    const lowRes = computeMultiScreenCropLayout({
      imgW: 3840,
      imgH: 1080,
      screens: preset.screens,
      compensateBezel: true,
    });
    assert.equal(lowRes.spanExport.width, 7680);
    assert.equal(lowRes.spanExport.height, 1440);
    assert.equal(lowRes.bezelGaps.length, 2);
    assert.equal(lowRes.overallSharpness.level, 'soft');
    assert.ok(lowRes.overallSharpness.minRatio < 0.72);
  });

  it('generates accurate safe-zone UI overlays (clock, Dynamic Island, Windows taskbar, macOS menu/dock) and clean export filenames', () => {
    const phoneZones = computeScreenOverlays(
      { kind: 'phone', width: 1320, height: 2868 },
      { showClock: true, showTaskbar: true, showIcons: true },
    );
    assert.ok(phoneZones.some((z) => z.kind === 'notch'));
    assert.ok(phoneZones.some((z) => z.kind === 'clock' && z.y + z.h <= 0.32));
    assert.equal(phoneZones.some((z) => z.kind === 'taskbar'), false);

    const macZones = computeScreenOverlays(
      { kind: 'desktop', width: 3840, height: 2160 },
      { showClock: true, showTaskbar: true, showIcons: true, taskbarOs: 'macos' },
    );
    assert.ok(macZones.some((z) => z.kind === 'menubar'));
    assert.ok(macZones.some((z) => z.kind === 'taskbar'));
    assert.ok(macZones.some((z) => z.kind === 'icons'));

    assert.equal(
      buildScreenExportFilename('Kyoto Canal Dusk', 0, 'iPhone 16 Pro Max', 1320, 2868, 'webp'),
      'kyoto-canal-dusk-screen1-iphone-16-pro-max-1320x2868.webp',
    );
    assert.equal(
      buildSpanExportFilename('Kyoto Canal Dusk', 6200, 1920, 'png'),
      'kyoto-canal-dusk-span-6200x1920.png',
    );
  });
});
