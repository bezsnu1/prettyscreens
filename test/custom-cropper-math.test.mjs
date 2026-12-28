import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CROPPER_PRESETS,
  LEGACY_CROPPER_PRESETS,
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
  computePresetSchematicBoxes,
  computeScreenOverlays,
  fitCanvasScreenLabel,
  isKnownCropperPreset,
  resolveCropperPreset,
} from '../src/lib/custom-cropper-math.ts';

describe('Custom Multi-Monitor Studio — Presets & Clamping', () => {
  it('ships all 4 flagship desk presets first plus classic desktop presets with valid badges and dimensions', () => {
    assert.ok(CROPPER_PRESETS.length >= 8);
    assert.deepEqual(
      CROPPER_PRESETS.slice(0, 4).map((p) => p.id),
      [
        'dual-32x9-1440p',
        'ultrawide-34-plus-vertical-27',
        'triple-48x9-1440p',
        'iphone-16-pm-desktop-4k',
      ],
    );

    const ids = new Set(CROPPER_PRESETS.map((p) => p.id));
    assert.ok(ids.has('triple-48x9-1080p'));
    assert.ok(ids.has('dual-1440p-vertical-1080p'));
    assert.ok(ids.has('ultrawide-3440x1440'));
    assert.ok(ids.has('4k-plus-vertical-1080p'));
    assert.ok(ids.has('macbook-14-plus-4k'));

    for (const p of CROPPER_PRESETS) {
      assert.ok(p.badge && p.badge.length >= 8, `preset ${p.id} missing compact resolution badge`);
      assert.ok(p.screens.length >= 1 && p.screens.length <= 4);
      for (const s of p.screens) {
        assert.ok(s.width >= 320 && s.height >= 320);
      }
    }

    // Backward-compatible resolution for legacy preset IDs and safe unknown fallback
    assert.equal(isKnownCropperPreset('iphone-16-pm-desktop-1440p'), true);
    assert.equal(resolveCropperPreset('iphone-16-pm-desktop-1440p').id, 'iphone-16-pm-desktop-1440p');
    assert.equal(isKnownCropperPreset('unknown-id'), false);
    assert.equal(resolveCropperPreset('unknown-id').id, CROPPER_PRESETS[0].id);
  });

  it('contains ZERO tablet presets across visible and legacy presets (phones and monitors only)', () => {
    const tabletPattern = /\b(tablet|ipad|galaxy\s*tab|surface\s*pro|slate)\b/i;
    for (const p of [...CROPPER_PRESETS, ...LEGACY_CROPPER_PRESETS]) {
      const hay = `${p.id} ${p.name} ${p.shortLabel} ${p.badge} ${p.summary}`;
      assert.equal(tabletPattern.test(hay), false, `Found forbidden tablet preset reference in ${p.id}`);
      for (const s of p.screens) {
        assert.ok(s.kind === 'desktop' || s.kind === 'phone', `Unexpected screen kind ${String(s.kind)} in ${p.id}`);
        assert.equal(tabletPattern.test(s.label), false, `Found forbidden tablet screen label "${s.label}" in ${p.id}`);
      }
    }
  });

  it('computes non-overlapping proportional inline SVG mini-schematics for every desk preset', () => {
    for (const p of CROPPER_PRESETS) {
      const schematic = computePresetSchematicBoxes(p);
      assert.equal(schematic.boxes.length, p.screens.length);
      for (let i = 0; i < schematic.boxes.length; i++) {
        const b = schematic.boxes[i];
        assert.ok(b.x >= 0 && b.y >= 0 && b.w > 0 && b.h > 0);
        assert.ok(b.x + b.w <= schematic.viewW);
        assert.ok(b.y + b.h <= schematic.viewH);
        if (i < schematic.boxes.length - 1) {
          const next = schematic.boxes[i + 1];
          assert.ok(b.x + b.w < next.x, `Expected gap between schematic boxes in ${p.id}`);
          if (b.bezelLineX !== undefined) {
            assert.ok(b.bezelLineX > b.x + b.w && b.bezelLineX < next.x);
          }
        }
      }
    }

    const uwVert = computePresetSchematicBoxes(resolveCropperPreset('ultrawide-34-plus-vertical-27'));
    assert.equal(uwVert.boxes[0].isPortrait, false);
    assert.equal(uwVert.boxes[1].isPortrait, true);
    assert.ok(uwVert.boxes[0].w > uwVert.boxes[1].w);
    assert.ok(uwVert.boxes[1].h > uwVert.boxes[0].h);
    assert.ok(uwVert.boxes[0].bezelLineX !== undefined);

    const phone4k = computePresetSchematicBoxes(resolveCropperPreset('iphone-16-pm-desktop-4k'));
    assert.equal(phone4k.boxes[0].kind, 'phone');
    assert.equal(phone4k.boxes[0].isPortrait, true);
    assert.equal(phone4k.boxes[1].kind, 'desktop');
    assert.equal(phone4k.boxes[1].isPortrait, false);

    const triple = computePresetSchematicBoxes(resolveCropperPreset('triple-48x9-1440p'));
    assert.equal(triple.boxes.length, 3);
    assert.ok(triple.boxes[0].bezelLineX !== undefined && triple.boxes[1].bezelLineX !== undefined);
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

  it('computes Triple 1080p (5760x1080) and Triple 48:9 (7680x1440) dual-bezel cuts and recommends 48:9 sources when upscaling', () => {
    const triple1080 = resolveCropperPreset('triple-48x9-1080p');
    assert.equal(triple1080.screens.length, 3);
    assert.equal(triple1080.badge, '5760×1080 · 3× 1080p');
    const native1080 = computeMultiScreenCropLayout({
      imgW: 5760,
      imgH: 1080,
      screens: triple1080.screens,
      compensateBezel: false,
    });
    assert.equal(native1080.spanExport.width, 5760);
    assert.equal(native1080.spanExport.height, 1080);
    assert.equal(native1080.overallSharpness.level, 'sharp');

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
    assert.match(lowRes.overallSharpness.label, /48:9 triple-monitor/i);
    assert.doesNotMatch(lowRes.overallSharpness.label, /4K\/32:9/i);

    // FIX-09 (D7): Good (0.72..0.95) must clearly indicate slight upscale instead of "Crisp"
    const slightUpscale = computeMultiScreenCropLayout({
      imgW: 3840,
      imgH: 1440,
      screens: resolveCropperPreset('dual-32x9-1440p').screens,
      compensateBezel: false,
    });
    assert.equal(slightUpscale.overallSharpness.level, 'good');
    assert.doesNotMatch(slightUpscale.overallSharpness.label, /^Crisp\b/i);
    assert.match(slightUpscale.overallSharpness.label, /Good.*slight upscale/i);
  });

  it('fits canvas screen labels cleanly onto one line on desktop and two non-colliding lines on 375px mobile', () => {
    const fakeMeasure = (text, fontSize) => text.length * fontSize * 0.56;
    const desktop = fitCanvasScreenLabel('Left 27" 1440p', 2560, 1440, 320, fakeMeasure);
    assert.deepEqual(desktop.lines, ['Left 27" 1440p (2560×1440)']);
    assert.equal(desktop.fontSize, 11);

    const mobileDual = fitCanvasScreenLabel('Left 27" 1440p', 2560, 1440, 118, fakeMeasure);
    assert.equal(mobileDual.lines.length, 2);
    assert.equal(mobileDual.lines[1], '2560×1440');
    assert.ok(fakeMeasure(mobileDual.lines[0], mobileDual.fontSize) <= 118);

    const mobileTriple = fitCanvasScreenLabel('Very Long Monitor Label Name', 1920, 1080, 70, fakeMeasure);
    assert.equal(mobileTriple.lines.length, 2);
    assert.ok(mobileTriple.lines[0].endsWith('…'));
    assert.ok(fakeMeasure(mobileTriple.lines[0], mobileTriple.fontSize) <= 70);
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
