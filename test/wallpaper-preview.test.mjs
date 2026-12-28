import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assessDownloadScale,
  computeCenterCoverCrop,
  resolveDownloadHint,
  resolveSizePreview,
} from '../src/lib/wallpaper-preview.ts';
import { matchPaletteCommands, PALETTE_COMMANDS } from '../src/lib/command-palette.ts';
import { handleCrossOriginDownload } from '../src/scripts/download-helper.ts';
import { revokePendingDownloadUrls } from '../src/lib/tool-hardening.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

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

test('computeCenterCoverCrop clamps extreme ratios and invalid dimensions safely within source bounds', () => {
  // Extreme portrait target on small source must never produce sw === 0
  const narrow = computeCenterCoverCrop(100, 100, 1, 5000);
  assert.ok(narrow.sw >= 1 && narrow.sx >= 0 && narrow.sx + narrow.sw <= 100);
  assert.ok(narrow.sh >= 1 && narrow.sy >= 0 && narrow.sy + narrow.sh <= 100);

  // Extreme wide target on small source must never produce sh === 0
  const wide = computeCenterCoverCrop(100, 100, 5000, 1);
  assert.ok(wide.sw >= 1 && wide.sx >= 0 && wide.sx + wide.sw <= 100);
  assert.ok(wide.sh >= 1 && wide.sy >= 0 && wide.sy + wide.sh <= 100);

  // NaN / non-positive inputs safely fall back to 1x1 without NaN coordinates
  const bad = computeCenterCoverCrop(Number.NaN, -10, 0, Number.POSITIVE_INFINITY);
  assert.deepEqual(bad, { sx: 0, sy: 0, sw: 1, sh: 1 });
});

test('assessDownloadScale accurately classifies native, slightly enlarged (>2%), and soft (>15%) crops', () => {
  // Native / downscaled -> not enlarged
  assert.deepEqual(assessDownloadScale(3840, 2160, 3840, 2160), {
    scale: 1,
    enlargePct: 0,
    enlarged: false,
    soft: false,
    badge: null,
  });
  assert.equal(assessDownloadScale(3840, 2160, 3440, 1440).enlarged, false);
  assert.equal(assessDownloadScale(3840, 2160, 3840, 1080).enlarged, false);
  assert.equal(assessDownloadScale(5760, 1080, 5760, 1080).enlarged, false);

  // Mild enlargement (1.02 < scale <= 1.15): e.g. 5120x1440 -> 5760x1080 (1.125x) and 1290x2796 -> 1440x3200 (1.144x)
  const dualToTriple = assessDownloadScale(5120, 1440, 5760, 1080);
  assert.equal(dualToTriple.enlarged, true);
  assert.equal(dualToTriple.soft, false);
  assert.equal(dualToTriple.enlargePct, 13);
  assert.equal(dualToTriple.badge, 'enlarged');

  const iphoneToAndroid = assessDownloadScale(1290, 2796, 1440, 3200);
  assert.equal(iphoneToAndroid.enlarged, true);
  assert.equal(iphoneToAndroid.soft, false);
  assert.equal(iphoneToAndroid.badge, 'enlarged');

  // Noticeably softer (> 1.15): 4K -> Dual 2K (1.33x), Triple 1080p (1.5x), Triple 2K (2.0x), iPhone (1.29x)
  const fourKToTriple2k = assessDownloadScale(3840, 2160, 7680, 1440);
  assert.equal(fourKToTriple2k.scale, 2);
  assert.equal(fourKToTriple2k.enlarged, true);
  assert.equal(fourKToTriple2k.soft, true);
  assert.equal(fourKToTriple2k.enlargePct, 100);
  assert.equal(fourKToTriple2k.badge, 'softer');

  const fourKToPhone = assessDownloadScale(3840, 2160, 1290, 2796);
  assert.equal(fourKToPhone.soft, true);
  assert.equal(fourKToPhone.badge, 'softer');

  // Invalid dimensions never return NaN or false enlargement
  assert.deepEqual(assessDownloadScale(0, 2160, 3840, 2160), {
    scale: 1,
    enlargePct: 0,
    enlarged: false,
    soft: false,
    badge: null,
  });
});

test('resolveDownloadHint clears stale preselected hints and surfaces enlargement warnings for larger sizes', () => {
  const initialHint = 'Best fit for your 1920×1080 screen is preselected.';

  // 1. On initial preselected native size -> keeps initial hint
  assert.equal(
    resolveDownloadHint({
      selectedValue: 'dl:2',
      initialValue: 'dl:2',
      initialReason: 'best-fit',
      initialHint,
      isCrop: false,
      sourceW: 3840,
      sourceH: 2160,
      targetW: 1920,
      targetH: 1080,
    }),
    initialHint,
  );

  // 2. Switching to another native size clears the stale "preselected" claim
  assert.equal(
    resolveDownloadHint({
      selectedValue: 'dl:0',
      initialValue: 'dl:2',
      initialReason: 'best-fit',
      initialHint,
      isCrop: false,
      sourceW: 3840,
      sourceH: 2160,
      targetW: 3840,
      targetH: 2160,
    }),
    '',
  );

  // 3. Selecting a larger soft crop (e.g. Triple 2K from 4K) warns explicitly about enlargement & softness
  const softHint = resolveDownloadHint({
    selectedValue: 'crop:7680x1440',
    initialValue: 'dl:2',
    initialReason: 'best-fit',
    initialHint,
    isCrop: true,
    sourceW: 3840,
    sourceH: 2160,
    targetW: 7680,
    targetH: 1440,
  });
  assert.match(softHint, /Enlarged 2\.0× from 3840×2160/i);
  assert.match(softHint, /may look softer/i);
  assert.match(softHint, /7680×1440/);
  assert.doesNotMatch(softHint, /preselected/i);

  // 4. Selecting a mildly enlarged crop (5120x1440 -> 5760x1080 = 1.13x) still notes enlargement honestly
  const mildHint = resolveDownloadHint({
    selectedValue: 'crop:5760x1080',
    initialValue: 'dl:0',
    initialReason: 'best-fit',
    initialHint,
    isCrop: true,
    sourceW: 5120,
    sourceH: 1440,
    targetW: 5760,
    targetH: 1080,
  });
  assert.match(mildHint, /Enlarged 1\.13× from 5120×1440/i);
  assert.match(mildHint, /5760×1080/);

  // 5. Auto-selected phone upright crop on a 4K desktop image flags enlargement when screenH > 2160
  const phoneCropSoft = resolveDownloadHint({
    selectedValue: 'crop:auto',
    initialValue: 'crop:auto',
    initialReason: 'phone-crop',
    initialHint: 'Cut upright for your phone. The full wide picture is in More sizes.',
    isCrop: true,
    sourceW: 3840,
    sourceH: 2160,
    targetW: 1290,
    targetH: 2796,
  });
  assert.match(phoneCropSoft, /Cut upright for your phone/i);
  assert.match(phoneCropSoft, /enlarged 1\.29×/i);
  assert.match(phoneCropSoft, /may look softer/i);

  // 6. Auto-selected phone upright crop that does NOT enlarge keeps clean message
  const phoneCropSharp = resolveDownloadHint({
    selectedValue: 'crop:auto',
    initialValue: 'crop:auto',
    initialReason: 'phone-crop',
    initialHint: 'Cut upright for your phone. The full wide picture is in More sizes.',
    isCrop: true,
    sourceW: 3840,
    sourceH: 2160,
    targetW: 1080,
    targetH: 2160,
  });
  assert.equal(phoneCropSharp, 'Cut upright for your phone. The full wide picture is in More sizes.');
});

test('handleCrossOriginDownload blocks non-HTTP(S) schemes and flushes ObjectURLs via triggerSafeBlobDownload', async () => {
  const origWin = globalThis.window;
  const origDoc = globalThis.document;
  const origFetch = globalThis.fetch;
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;

  const assigned = [];
  const activeUrls = new Set();
  const downloads = [];
  let seq = 0;

  URL.createObjectURL = () => {
    const u = `blob:xorigin/${++seq}`;
    activeUrls.add(u);
    return u;
  };
  URL.revokeObjectURL = (u) => {
    activeUrls.delete(u);
  };
  globalThis.window = {
    location: {
      href: 'https://prettyscreens.com/wallpaper/demo/',
      origin: 'https://prettyscreens.com',
      assign: (url) => assigned.push(url),
    },
    addEventListener() {},
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  };
  globalThis.document = {
    body: { appendChild() {} },
    createElement() {
      return {
        href: '',
        download: '',
        click() {
          downloads.push(this.download);
        },
        remove() {},
      };
    },
  };
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    blob: async () => new Blob(['img-bytes']),
  });

  const makeLink = (href, dlName = '') => {
    const attrs = new Map([['href', href]]);
    if (dlName) attrs.set('download', dlName);
    return {
      dataset: {},
      getAttribute: (k) => attrs.get(k) ?? null,
      setAttribute: (k, v) => attrs.set(k, v),
      removeAttribute: (k) => attrs.delete(k),
    };
  };

  try {
    // 1. javascript: URI must be rejected immediately and never trigger fetch or location.assign
    let prevented = false;
    const jsLink = makeLink('javascript:alert(1)');
    const handledJs = handleCrossOriginDownload(jsLink, { preventDefault: () => { prevented = true; } });
    assert.equal(handledJs, false, 'Non-HTTP(S) javascript: scheme must be ignored');
    assert.equal(prevented, false);
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(assigned, [], 'javascript: URI must never reach window.location.assign');

    // 2. Valid cross-origin HTTPS download tracks ObjectURL so pagehide flush revokes it immediately
    prevented = false;
    const r2Link = makeLink('https://images.prettyscreens.com/wallpapers/demo/4k.jpg');
    const handledR2 = handleCrossOriginDownload(r2Link, { preventDefault: () => { prevented = true; } });
    assert.equal(handledR2, true);
    assert.equal(prevented, true);
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(downloads, ['4k.jpg']);
    assert.equal(activeUrls.size, 1, 'Pending cross-origin blob URL should be active until timeout/pagehide');
    revokePendingDownloadUrls();
    assert.equal(activeUrls.size, 0, 'revokePendingDownloadUrls must immediately release cross-origin blob URLs');
  } finally {
    revokePendingDownloadUrls();
    globalThis.window = origWin;
    globalThis.document = origDoc;
    globalThis.fetch = origFetch;
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  }
});

test('Wallpaper detail scripts enforce race-safe Keep exploring, scale hints, and zero raw ObjectURL / Canvas leaks', () => {
  const wpSrc = read('src/scripts/wallpaper-page.ts');
  const dlHelperSrc = read('src/scripts/download-helper.ts');
  const dlPanelSrc = read('src/components/wallpaper/DownloadPanel.astro');

  // Scaling & hint synchronization
  assert.ok(dlPanelSrc.includes('assessDownloadScale('), 'DownloadPanel.astro must use assessDownloadScale');
  assert.ok(dlPanelSrc.includes('data-src-w='), 'DownloadPanel.astro must expose native source width on #wp-dl-primary');
  assert.ok(dlPanelSrc.includes('aria-live="polite"'), '#best-screen-hint must announce scale updates politely');
  assert.ok(wpSrc.includes('resolveDownloadHint('), 'wallpaper-page.ts must update #best-screen-hint on every size selection');
  assert.ok(wpSrc.includes('assessDownloadScale('), 'wallpaper-page.ts must evaluate crop:auto and selected target scale');

  // Keep exploring async race safety & shared index loader
  assert.ok(wpSrc.includes('fetchSearchIndex'), 'wallpaper-page.ts must use shared retry-capable fetchSearchIndex()');
  assert.ok(wpSrc.includes('exploreSeq'), 'Keep exploring must guard async tab switches and Load more against races');
  assert.match(wpSrc, /if\s*\(seq\s*!==\s*exploreSeq\s*\|\|\s*tab\s*!==\s*activeTab\)\s*return;/);

  // Zero raw URL.createObjectURL and proper Canvas release
  assert.doesNotMatch(wpSrc, /URL\.createObjectURL\(/, 'wallpaper-page.ts must use triggerSafeBlobDownload');
  assert.doesNotMatch(dlHelperSrc, /URL\.createObjectURL\(/, 'download-helper.ts must use triggerSafeBlobDownload');
  assert.ok(wpSrc.includes('triggerSafeBlobDownload('), 'wallpaper-page.ts must track export Blob URLs');
  assert.ok(dlHelperSrc.includes('triggerSafeBlobDownload('), 'download-helper.ts must track cross-origin Blob URLs');
  assert.ok((wpSrc.match(/releaseCanvas\(/g) || []).length >= 3, 'wallpaper-page.ts must release export, palette, and AMOLED canvases');
});
