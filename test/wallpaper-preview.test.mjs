import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCenterCoverCrop, resolveSizePreview } from '../src/lib/wallpaper-preview.ts';
import { matchPaletteCommands, PALETTE_COMMANDS } from '../src/lib/command-palette.ts';

test('resolveSizePreview maps More sizes device presets to exact preview modes and ratios', () => {
  // iPhone & Android crops on a 4K landscape wallpaper -> phone mockup with exact aspect ratio
  assert.deepEqual(
    resolveSizePreview({ value: 'crop:1290x2796', targetW: 1290, targetH: 2796, sourceW: 3840, sourceH: 2160, label: 'iPhone' }),
    { mode: 'phone', activeTab: 'phone', aspectRatio: '1290 / 2796', orientation: 'portrait' },
  );
  assert.deepEqual(
    resolveSizePreview({ value: 'crop:1440x3200', targetW: 1440, targetH: 3200, sourceW: 3840, sourceH: 2160, label: 'Android' }),
    { mode: 'phone', activeTab: 'phone', aspectRatio: '1440 / 3200', orientation: 'portrait' },
  );

  // iPad / tablet crop -> portrait ipad mode with 2048/2732 aspect ratio
  assert.deepEqual(
    resolveSizePreview({ value: 'crop:2048x2732', targetW: 2048, targetH: 2732, sourceW: 3840, sourceH: 2160, label: 'iPad / tablet' }),
    { mode: 'ipad', activeTab: 'ipad', aspectRatio: '2048 / 2732', orientation: 'portrait' },
  );

  // Ultrawide 21:9
  assert.deepEqual(
    resolveSizePreview({ value: 'crop:3440x1440', targetW: 3440, targetH: 1440, sourceW: 3840, sourceH: 2160, label: 'Ultrawide monitor' }),
    { mode: 'ultrawide', activeTab: 'ultrawide', aspectRatio: '3440 / 1440', orientation: 'landscape' },
  );

  // Two monitors 32:9 -> dedicated dual tab
  assert.deepEqual(
    resolveSizePreview({ value: 'crop:3840x1080', targetW: 3840, targetH: 1080, sourceW: 3840, sourceH: 2160, label: 'Two monitors (2 × Full HD)' }),
    { mode: 'dual', activeTab: 'dual', aspectRatio: '3840 / 1080', orientation: 'landscape' },
  );
  assert.deepEqual(
    resolveSizePreview({ value: 'dl:0', targetW: 5120, targetH: 1440, sourceW: 5120, sourceH: 1440, label: 'Two monitors (2 × 2K)' }),
    { mode: 'dual', activeTab: 'dual', aspectRatio: '5120 / 1440', orientation: 'landscape' },
  );

  // Three monitors 48:9 -> dedicated triple tab
  assert.deepEqual(
    resolveSizePreview({ value: 'crop:5760x1080', targetW: 5760, targetH: 1080, sourceW: 5760, sourceH: 1080, label: 'Three monitors (3 × Full HD)' }),
    { mode: 'triple', activeTab: 'triple', aspectRatio: '5760 / 1080', orientation: 'landscape' },
  );
  assert.deepEqual(
    resolveSizePreview({ value: 'crop:11520x2160', targetW: 11520, targetH: 2160, sourceW: 11520, sourceH: 2160, label: 'Three monitors (3 × 4K)' }),
    { mode: 'triple', activeTab: 'triple', aspectRatio: '11520 / 2160', orientation: 'landscape' },
  );

  // MacBook / laptop -> desktop 16:10
  assert.deepEqual(
    resolveSizePreview({ value: 'crop:2880x1800', targetW: 2880, targetH: 1800, sourceW: 3840, sourceH: 2160, label: 'MacBook / laptop' }),
    { mode: 'desktop', activeTab: 'desktop', aspectRatio: '2880 / 1800', orientation: 'landscape' },
  );
});

test('resolveSizePreview returns original for matching aspect ratios and crops 32:9 / 21:9 panoramas cut to 16:9', () => {
  // 4K 16:9 wallpaper selecting 4K / 2K / Full HD -> original
  assert.deepEqual(
    resolveSizePreview({ value: 'dl:0', targetW: 3840, targetH: 2160, sourceW: 3840, sourceH: 2160, label: '4K monitor' }),
    { mode: 'original', activeTab: 'original', aspectRatio: null, orientation: 'landscape' },
  );
  assert.deepEqual(
    resolveSizePreview({ value: 'dl:2', targetW: 1920, targetH: 1080, sourceW: 3840, sourceH: 2160, label: 'Full HD monitor' }),
    { mode: 'original', activeTab: 'original', aspectRatio: null, orientation: 'landscape' },
  );

  // 32:9 dual-monitor panorama cut to 16:9 -> explicit crop mode showing the 16:9 center slice
  assert.deepEqual(
    resolveSizePreview({ value: 'dl:2', targetW: 2560, targetH: 1440, sourceW: 5120, sourceH: 1440, label: '2K monitor' }),
    { mode: 'crop', activeTab: null, aspectRatio: '2560 / 1440', orientation: 'landscape' },
  );

  // 21:9 ultrawide panorama cut to 16:9 -> explicit crop mode
  assert.deepEqual(
    resolveSizePreview({ value: 'dl:1', targetW: 3840, targetH: 2160, sourceW: 3840, sourceH: 1600, label: '4K monitor' }),
    { mode: 'crop', activeTab: null, aspectRatio: '3840 / 2160', orientation: 'landscape' },
  );

  // Fit my screen exactly (crop:auto) for portrait phone and landscape monitor
  assert.deepEqual(
    resolveSizePreview({ value: 'crop:auto', targetW: 1170, targetH: 2532, sourceW: 3840, sourceH: 2160, label: 'Fit my screen exactly' }),
    { mode: 'phone', activeTab: 'phone', aspectRatio: '1170 / 2532', orientation: 'portrait' },
  );
  assert.deepEqual(
    resolveSizePreview({ value: 'crop:auto', targetW: 1920, targetH: 1080, sourceW: 5120, sourceH: 1440, label: 'Fit my screen exactly' }),
    { mode: 'crop', activeTab: null, aspectRatio: '1920 / 1080', orientation: 'landscape' },
  );
});

test('computeCenterCoverCrop mirrors object-fit:cover center framing accurately', () => {
  // 3840x2160 cropped to 1290x2796 portrait phone -> keeps full height 2160, centers width
  const phoneCrop = computeCenterCoverCrop(3840, 2160, 1290, 2796);
  assert.equal(phoneCrop.sy, 0);
  assert.equal(phoneCrop.sh, 2160);
  assert.equal(phoneCrop.sw, Math.round(2160 * (1290 / 2796)));
  assert.equal(phoneCrop.sx, Math.round((3840 - phoneCrop.sw) / 2));

  // 1440x3120 cropped to 3840x2160 landscape -> keeps full width 1440, centers height
  const deskCrop = computeCenterCoverCrop(1440, 3120, 3840, 2160);
  assert.equal(deskCrop.sx, 0);
  assert.equal(deskCrop.sw, 1440);
  assert.equal(deskCrop.sh, Math.round(1440 / (3840 / 2160)));
  assert.equal(deskCrop.sy, Math.round((3120 - deskCrop.sh) / 2));
});

test('matchPaletteCommands handles > command discovery and filtering cleanly', () => {
  assert.equal(matchPaletteCommands('dark'), null);
  assert.equal(matchPaletteCommands('  '), null);
  assert.equal(matchPaletteCommands('>')?.length, PALETTE_COMMANDS.length);
  assert.deepEqual(
    matchPaletteCommands('>da')?.map((c) => c.id),
    ['dark'],
  );
  assert.deepEqual(
    matchPaletteCommands('>LIGHT')?.map((c) => c.id),
    ['light'],
  );
  assert.deepEqual(
    matchPaletteCommands('>rand')?.map((c) => c.id),
    ['random'],
  );
  assert.deepEqual(matchPaletteCommands('>nonexistent'), []);
});
