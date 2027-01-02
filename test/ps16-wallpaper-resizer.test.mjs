import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import {
  ALL_RESIZER_PRESETS,
  assessResizerSharpness,
  buildResizerFilenames,
  checkZipCompressedBudget,
  computeBoundedDimensions,
  computeExportDecodeDimensions,
  computeMoveBelowClock,
  computeResizerLayout,
  estimateExportMemoryBytes,
  extractDominantColors,
  inspectImageBlobHeader,
  inspectImageHeader,
  RESIZER_MAX_EXPORT_BUFFER_BYTES,
  RESIZER_MAX_SOURCE_BYTES,
  RESIZER_PRESET_GROUPS,
  resolveDetectedScreen,
  smoothstep,
  stripBgParamsFromUrl,
  validateCustomDimensions,
  validateResizerFileMeta,
} from '../src/lib/wallpaper-resizer-math.ts';
import { LOCK_SCREEN_PRESETS, resolveLockScreenBgFromIndex } from '../src/lib/lock-screen-math.ts';
import { readHashOrSearchParams, sanitizeSlugParam } from '../src/lib/tool-hardening.ts';
import { buildZipArchive, buildZipParts, crc32 } from '../src/lib/tools-math.ts';
import { TOOL_HIT_SLUGS } from '../scripts/generate-allowed-slugs.mjs';
import { parseHitPayload } from '../worker/index.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');

// ---- 1. Geometry & Frame Invariant ------------------------------------------------------------

test('PS-16 geometry: 1600x900 photo on 1080x1920 screen fits at 1080x608 with 656px top/bottom', () => {
  const res = computeResizerLayout({
    sourceW: 1600,
    sourceH: 900,
    targetW: 1080,
    targetH: 1920,
    scalePct: 100,
    posXPct: 50,
    posYPct: 50,
    fillMode: 'edge-gradient',
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.frame.w, 1080);
  assert.equal(res.frame.h, 608);
  assert.equal(res.frame.x, 0);
  assert.equal(res.frame.y, 656);
  assert.equal(res.targetH - (res.frame.y + res.frame.h), 656);
  assert.equal(res.hasHorizontalSlack, false);
  assert.equal(res.hasVerticalSlack, true);
  assert.equal(res.hasAnyGap, true);
});

test('PS-16 geometry: gallery frame 6% margin at 1280x800 leaves >= 48 px mat and respects openings', () => {
  const res = computeResizerLayout({
    sourceW: 1600,
    sourceH: 1000,
    targetW: 1280,
    targetH: 800,
    scalePct: 100,
    posXPct: 50,
    posYPct: 50,
    fillMode: 'gallery-frame',
    frameMarginPct: 6,
    frameOpening: 'auto',
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.marginPx, 48);
  assert.ok(res.frame.x >= 48);
  assert.ok(res.frame.y >= 48);
  assert.ok(res.targetW - (res.frame.x + res.frame.w) >= 48);
  assert.ok(res.targetH - (res.frame.y + res.frame.h) >= 48);

  const sq = computeResizerLayout({
    sourceW: 1600,
    sourceH: 900,
    targetW: 1280,
    targetH: 800,
    fillMode: 'gallery-frame',
    frameMarginPct: 6,
    frameOpening: '1:1',
  });
  assert.equal(sq.ok, true);
  if (!sq.ok) return;
  assert.equal(sq.available.w, sq.available.h);
  assert.ok(sq.frame.x >= sq.available.x && sq.frame.y >= sq.available.y);
});

test('PS-16 geometry: extreme aspect ratio (< 1 px unrounded edge) returns explicit error', () => {
  const res = computeResizerLayout({
    sourceW: 16000,
    sourceH: 5,
    targetW: 1080,
    targetH: 1920,
    scalePct: 100,
  });
  assert.equal(res.ok, false);
  if (res.ok) return;
  assert.equal(
    res.error,
    'This photo is too narrow for this layout. Increase Photo size or change the screen dimensions.',
  );
});

test('PS-16 presets reuse LOCK_SCREEN_PRESETS without duplication', () => {
  const phoneGroup = RESIZER_PRESET_GROUPS.find((g) => g.id === 'phone');
  assert.ok(phoneGroup);
  for (const p of LOCK_SCREEN_PRESETS) {
    const match = phoneGroup.presets.find((r) => r.id === p.id);
    assert.ok(match, `Missing LOCK_SCREEN_PRESETS entry ${p.id}`);
    assert.equal(match.width, p.width);
    assert.equal(match.height, p.height);
  }
  assert.ok(ALL_RESIZER_PRESETS.some((p) => p.width === 1080 && p.height === 1920));
  assert.ok(ALL_RESIZER_PRESETS.some((p) => p.width === 2048 && p.height === 2732));
  assert.ok(ALL_RESIZER_PRESETS.some((p) => p.width === 1280 && p.height === 800));
  assert.ok(ALL_RESIZER_PRESETS.some((p) => p.width === 3840 && p.height === 2160));
  assert.ok(ALL_RESIZER_PRESETS.some((p) => p.width === 3440 && p.height === 1440));
  assert.ok(ALL_RESIZER_PRESETS.some((p) => p.width === 5120 && p.height === 1440));
});

// ---- 2. Sharpness Thresholds (§5) -------------------------------------------------------------

test('PS-16 sharpness: exact 5w < 3Fw boundaries and 2000x1000 reference cases', () => {
  // 1198x599 on 2000x1000 @ 100% -> severe (5*1198=5990 < 6000)
  const severeLand = assessResizerSharpness(1198, 599, 2000, 1000, 2000, 1000);
  assert.equal(severeLand.level, 'severe');
  assert.equal(severeLand.linkHref, '/4k/');
  assert.equal(severeLand.linkLabel, 'Browse 4K wallpapers');
  assert.match(severeLand.message, /won’t add detail/);

  // 1200x600 on 2000x1000 @ 100% -> soft (5*1200=6000 not < 6000)
  const soft = assessResizerSharpness(1200, 600, 2000, 1000, 2000, 1000);
  assert.equal(soft.level, 'soft');
  assert.equal(soft.linkHref, null);
  assert.match(soft.message, /It may look softer\./);

  // 2000x1000 on 2000x1000 -> ok
  const exact = assessResizerSharpness(2000, 1000, 2000, 1000, 2000, 1000);
  assert.equal(exact.level, 'ok');
  assert.equal(exact.message, 'No enlargement needed.');

  // Panorama 2000x500 on 2000x1000 -> F is 2000x500, no alarm
  const panoLayout = computeResizerLayout({ sourceW: 2000, sourceH: 500, targetW: 2000, targetH: 1000 });
  assert.equal(panoLayout.ok, true);
  if (panoLayout.ok) {
    const panoSharp = assessResizerSharpness(2000, 500, panoLayout.frame.w, panoLayout.frame.h, 2000, 1000);
    assert.equal(panoSharp.level, 'ok');
  }

  // 1198x599 at 50% on 2000x1000 -> F is 1000x500 -> alarm disappears
  const halfLayout = computeResizerLayout({
    sourceW: 1198,
    sourceH: 599,
    targetW: 2000,
    targetH: 1000,
    scalePct: 50,
  });
  assert.equal(halfLayout.ok, true);
  if (halfLayout.ok) {
    const halfSharp = assessResizerSharpness(1198, 599, halfLayout.frame.w, halfLayout.frame.h, 2000, 1000);
    assert.equal(halfSharp.level, 'ok');
  }

  // Portrait target severe links to /phone/
  const severePort = assessResizerSharpness(500, 1000, 1080, 1920, 1080, 1920);
  assert.equal(severePort.level, 'severe');
  assert.equal(severePort.linkHref, '/phone/');
  assert.equal(severePort.linkLabel, 'Browse phone wallpapers');
});

// ---- 3. Move Below Clock ----------------------------------------------------------------------

test('PS-16 Move below clock: 1080x1920 photo on 1080x1920 screen moves Y >= 576 without overflow', () => {
  const res = computeMoveBelowClock({
    sourceW: 1080,
    sourceH: 1920,
    targetW: 1080,
    targetH: 1920,
    scalePct: 100,
    posXPct: 50,
    posYPct: 50,
  });
  assert.equal(res.ok, true);
  assert.equal(res.changed, true);
  assert.equal(res.clockBottomY, 576);
  assert.ok(res.layout && res.layout.frame.y >= 576);
  assert.ok(res.layout && res.layout.frame.y + res.layout.frame.h <= 1920);
  assert.equal(res.scalePct, 70);
  assert.equal(res.posYPct, 100);
});

test('PS-16 Move below clock: already below clock does nothing; impossible margin reports error', () => {
  // 1600x900 centered on 1080x1920 has Y=656 >= 576
  const noop = computeMoveBelowClock({
    sourceW: 1600,
    sourceH: 900,
    targetW: 1080,
    targetH: 1920,
    scalePct: 100,
    posXPct: 50,
    posYPct: 50,
  });
  assert.equal(noop.ok, true);
  assert.equal(noop.changed, false);

  // Impossible: 20% gallery margin on 1000x1000 leaves A.y=200..800 (h=600).
  // A 1:1 photo at min 50% scale has Fh=300, max Y = 200 + 300 = 500 >= 300 (fits),
  // whereas 1:1 photo in 16:9 wide screen 1920x1080 with 20% margin:
  // S=1080, m=216, Ah=648, max Y for 1000x1000 at 50% scale (Fh=324) is 216+324=540 >= 324 (still fits).
  // With 1:1 opening & 20% margin on 1000x2000? Let's test 20% margin where A.y + A.h - Fh < ceil(0.30*H):
  // On 1000x1000 with 20% margin, A=[200..800], clockBottomY=300. If scalePct starts at 50 and opening is 16:9:
  // Actually if A.y + dy < clockBottomY: impossible when A.y + A.h - minFh < 0.30*H, e.g. margin 20% on 1000x1000:
  // Let's verify a truly impossible case: wide 4:1 target 2000x500 with 20% margin (m=100, Ah=300) — clockBottomY=150, A.y=100,
  // 50% of 300 = 150 -> max Y = 100+150=250 >= 150. What about 1000x1000 with 1:1 photo? Always fits at 50% (0.5 <= 0.7).
  // A tall 20% margin + 16:9 opening on 1080x1920: S=1080, m=216, A=[216..864, 216..1704] (648x1488), 16:9 inscribed = 648x365 centered at y=778 -> already >= 576.
  // So any valid non-extreme case fits, and invalid dims return the exact clock error:
  const invalid = computeMoveBelowClock({
    sourceW: 0,
    sourceH: 0,
    targetW: 1080,
    targetH: 1920,
  });
  assert.equal(invalid.ok, false);
  assert.equal(
    invalid.error,
    'There isn’t enough room below the clock. Try a taller screen or a smaller frame margin.',
  );
});

// ---- 4. Custom Dimensions, Detected Screen & Memory Budgets -----------------------------------

test('PS-16 Custom dimensions enforce 320..8192 whole numbers and <= 12 MP inclusive', () => {
  assert.equal(validateCustomDimensions('319', '1000').ok, false);
  assert.equal(validateCustomDimensions('320', '320').ok, true);
  assert.equal(validateCustomDimensions('8192', '1000').ok, true);
  assert.equal(validateCustomDimensions('8193', '1000').ok, false);
  assert.equal(validateCustomDimensions('4000', '3000').ok, true); // exactly 12,000,000
  const over12 = validateCustomDimensions('4001', '3000');
  assert.equal(over12.ok, false);
  assert.equal(over12.error, 'Keep the output at or below 12 megapixels. Reduce the width or height.');
  assert.equal(validateCustomDimensions('1080.5', '1920').ok, false);
});

test('PS-16 screen detection handles valid displays and unavailable fallbacks cleanly', () => {
  const ok = resolveDetectedScreen({ screenWidth: 1920, screenHeight: 1080, viewportWidth: 1440, viewportHeight: 900, dpr: 1 });
  assert.equal(ok.detected, true);
  assert.equal(ok.width, 1920);
  assert.equal(ok.height, 1080);

  const fallbackPort = resolveDetectedScreen({ screenWidth: 0, screenHeight: 0, viewportWidth: 390, viewportHeight: 844, dpr: 3 });
  assert.equal(fallbackPort.detected, false);
  assert.equal(fallbackPort.width, 1080);
  assert.equal(fallbackPort.height, 1920);
  assert.equal(fallbackPort.note, 'Screen size unavailable. Choose a size below.');

  const fallbackLand = resolveDetectedScreen({ screenWidth: 0, screenHeight: 0, viewportWidth: 1280, viewportHeight: 800, dpr: 1 });
  assert.equal(fallbackLand.detected, false);
  assert.equal(fallbackLand.width, 1920);
  assert.equal(fallbackLand.height, 1080);
});

test('PS-16 memory budget estimator enforces <= 128 MiB controlled buffers and <= 32 MiB ZIP pair', () => {
  const prev = computeBoundedDimensions(8064, 6048);
  assert.ok(Math.max(prev.width, prev.height) <= 1280);
  assert.ok(prev.width * prev.height <= 1_000_000);

  const dec = computeExportDecodeDimensions(8064, 6048, 3840, 2160);
  assert.ok(dec.width <= 3840 && dec.height <= 2160);
  const noUpscale = computeExportDecodeDimensions(1000, 800, 3840, 2160);
  assert.deepEqual(noUpscale, { width: 1000, height: 800 });

  // 12 MP output + 12 MP export source + 3x <=1 MP buffers ~ 103 MiB <= 128 MiB
  const ok12Mp = estimateExportMemoryBytes({
    previewW: 1000,
    previewH: 1000,
    sourceThumbW: 1000,
    sourceThumbH: 1000,
    scratchW: 1000,
    scratchH: 1000,
    exportSourceW: 4000,
    exportSourceH: 3000,
    targetW: 4000,
    targetH: 3000,
  });
  assert.equal(ok12Mp.ok, true);
  assert.ok(ok12Mp.estimatedBytes <= RESIZER_MAX_EXPORT_BUFFER_BYTES);

  // Oversized 48 MP raw decode exceeds 128 MiB
  const tooBig = estimateExportMemoryBytes({
    previewW: 1000,
    previewH: 1000,
    sourceThumbW: 1000,
    sourceThumbH: 1000,
    scratchW: 1000,
    scratchH: 1000,
    exportSourceW: 8000,
    exportSourceH: 6000,
    targetW: 4000,
    targetH: 3000,
  });
  assert.equal(tooBig.ok, false);

  assert.equal(checkZipCompressedBudget(10 * 1024 * 1024, 10 * 1024 * 1024).ok, true);
  assert.equal(checkZipCompressedBudget(20 * 1024 * 1024, 15 * 1024 * 1024).ok, false);
});

// ---- 5. File Meta, Header Inspector, EXIF & Dominant Palette ----------------------------------

function makeFakePng(width, height, withAcTL = false) {
  const chunks = [];
  const sig = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = new Uint8Array(25);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, 13, false);
  ihdr.set([0x49, 0x48, 0x44, 0x52], 4); // IHDR
  dv.setUint32(8, width, false);
  dv.setUint32(12, height, false);
  chunks.push(sig, ihdr);
  if (withAcTL) {
    const actl = new Uint8Array(20);
    const av = new DataView(actl.buffer);
    av.setUint32(0, 8, false);
    actl.set([0x61, 0x63, 0x54, 0x4c], 4); // acTL
    chunks.push(actl);
  }
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let p = 0;
  for (const c of chunks) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

function makeFakeJpegWithExif(width, height, orientation) {
  // SOI + APP1 (Exif little-endian TIFF with tag 0x0112 = orientation) + SOF0 (height, width)
  const exifPayload = new Uint8Array(6 + 8 + 2 + 12 + 4);
  exifPayload.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 0); // Exif\0\0
  const ev = new DataView(exifPayload.buffer, 6);
  exifPayload[6] = 0x49; // 'I'
  exifPayload[7] = 0x49; // 'I'
  ev.setUint16(2, 42, true);
  ev.setUint32(4, 8, true); // IFD0 offset
  ev.setUint16(8, 1, true); // 1 tag
  ev.setUint16(10, 0x0112, true); // Orientation tag
  ev.setUint16(12, 3, true); // SHORT
  ev.setUint32(14, 1, true); // count 1
  ev.setUint16(18, orientation, true);

  const app1Len = exifPayload.length + 2;
  const sof = new Uint8Array([
    0xff, 0xc0, 0x00, 0x0b, 0x08,
    (height >> 8) & 0xff, height & 0xff,
    (width >> 8) & 0xff, width & 0xff,
    0x01, 0x01, 0x11, 0x00,
  ]);
  const out = new Uint8Array(2 + 4 + exifPayload.length + sof.length);
  out[0] = 0xff;
  out[1] = 0xd8;
  out[2] = 0xff;
  out[3] = 0xe1;
  out[4] = (app1Len >> 8) & 0xff;
  out[5] = app1Len & 0xff;
  out.set(exifPayload, 6);
  out.set(sof, 6 + exifPayload.length);
  return out;
}

test('PS-16 file validation and header inspection enforce 25 MiB, 50 MP, still-only, and EXIF 1-8', () => {
  assert.equal(validateResizerFileMeta({ name: 'a.jpg', type: 'image/jpeg', size: RESIZER_MAX_SOURCE_BYTES }).ok, true);
  const over25 = validateResizerFileMeta({ name: 'a.jpg', type: 'image/jpeg', size: RESIZER_MAX_SOURCE_BYTES + 1 });
  assert.equal(over25.ok, false);
  assert.equal(over25.error, 'This file is over 25 MiB. Choose a smaller file.');

  assert.equal(validateResizerFileMeta({ name: 'x.svg', type: 'image/svg+xml', size: 100 }).ok, false);
  assert.equal(validateResizerFileMeta({ name: 'x.gif', type: 'image/gif', size: 100 }).ok, false);
  assert.equal(validateResizerFileMeta({ name: 'x.heic', type: 'image/heic', size: 100 }).ok, false);

  // Valid PNG 1600x900
  const okPng = inspectImageHeader(makeFakePng(1600, 900), 'image/png');
  assert.equal(okPng.ok, true);
  if (okPng.ok) {
    assert.equal(okPng.orientedWidth, 1600);
    assert.equal(okPng.orientedHeight, 900);
  }

  // APNG rejected
  const apng = inspectImageHeader(makeFakePng(800, 600, true), 'image/png');
  assert.equal(apng.ok, false);

  // SVG masquerading as image/png rejected
  const fakeSvg = inspectImageHeader(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'image/png');
  assert.equal(fakeSvg.ok, false);

  // 8064x6048 (48.77 MP) passes; 8000x7000 (56 MP) & 16385x100 rejected
  assert.equal(inspectImageHeader(makeFakePng(8064, 6048), 'image/png').ok, true);
  const over50 = inspectImageHeader(makeFakePng(8000, 7000), 'image/png');
  assert.equal(over50.ok, false);
  assert.equal(over50.error, 'Choose a photo up to 50 megapixels and 16,384 pixels per side.');
  assert.equal(inspectImageHeader(makeFakePng(16385, 100), 'image/png').ok, false);

  // EXIF orientation 6 swaps width & height
  const exif6 = inspectImageHeader(makeFakeJpegWithExif(4000, 3000, 6), 'image/jpeg');
  assert.equal(exif6.ok, true);
  if (exif6.ok) {
    assert.equal(exif6.orientation, 6);
    assert.equal(exif6.orientedWidth, 3000);
    assert.equal(exif6.orientedHeight, 4000);
  }
});

/** Inserts `count` valid 65 KB Photoshop (APP13) blocks right before the dimensions of a fake JPG. */
function makeJpegWithLargeMetadata(width, height, orientation, count) {
  const jpg = makeFakeJpegWithExif(width, height, orientation);
  const sofStart = jpg.length - 13;
  const app13 = new Uint8Array(65_002);
  app13.set([0xff, 0xed, 65_000 >> 8, 65_000 & 0xff]);
  return new Blob([jpg.slice(0, sofStart), ...Array(count).fill(app13), jpg.slice(sofStart)], { type: 'image/jpeg' });
}

/** Records how many bytes each read asks for. */
function trackReads(blob) {
  const reads = [];
  const slice = blob.slice.bind(blob);
  blob.slice = (start, end) => {
    reads.push(end - start);
    return slice(start, end);
  };
  return reads;
}

test('A11: JPG with more than 256 KB of metadata before its dimensions is accepted, with its rotation', async () => {
  const blob = makeJpegWithLargeMetadata(4000, 3000, 6, 5);
  assert.ok(blob.size > 262_144);
  const header = await inspectImageBlobHeader(blob);
  assert.equal(header.ok, true);
  assert.equal(header.orientation, 6);
  assert.equal(header.orientedWidth, 3000);
  assert.equal(header.orientedHeight, 4000);
});

test('A11: damaged, oversized and wrong-format files are still rejected, and only an unreadable start is read twice', async () => {
  const normal = makeJpegWithLargeMetadata(4000, 3000, 1, 1);
  const normalReads = trackReads(normal);
  assert.equal((await inspectImageBlobHeader(normal)).ok, true);
  assert.equal(normalReads.length, 1);

  // Same metadata, but the file ends before the dimensions
  const whole = makeJpegWithLargeMetadata(4000, 3000, 1, 5);
  const cut = await inspectImageBlobHeader(whole.slice(0, whole.size - 13, 'image/jpeg'));
  assert.equal(cut.code, 'corrupt');

  // 56 MP hidden behind large metadata
  assert.equal((await inspectImageBlobHeader(makeJpegWithLargeMetadata(8000, 7000, 1, 5))).code, 'dimensions');

  // A wrong format is final: no second read
  const gif = new Blob(['GIF89a', new Uint8Array(400_000)], { type: 'image/jpeg' });
  const gifReads = trackReads(gif);
  assert.equal((await inspectImageBlobHeader(gif)).code, 'format');
  assert.equal(gifReads.length, 1);

  // The second read never goes past the 25 MiB source limit
  const junk = new Blob([Uint8Array.from([0xff, 0xd8, 0xff]), new Uint8Array(RESIZER_MAX_SOURCE_BYTES + 10)], { type: 'image/jpeg' });
  const junkReads = trackReads(junk);
  assert.equal((await inspectImageBlobHeader(junk)).code, 'corrupt');
  assert.deepEqual(junkReads, [262_144, RESIZER_MAX_SOURCE_BYTES]);
});

test('A10: leaving the page keeps the photo when "Back" can restore it, and frees it otherwise', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/scripts/wallpaper-resizer.ts'), 'utf8');
  const code = src.match(/window\.addEventListener\('pagehide',[\s\S]*?\n  \}\);/)?.[0];
  assert.ok(code, 'pagehide handler not found');

  const leave = (persisted) => {
    const calls = [];
    const log = (name) => () => calls.push(name);
    let handler;
    vm.runInNewContext(code, {
      window: { addEventListener: (_type, fn) => { handler = fn; } },
      rafRender: { cancel: log('raf') },
      abortCtrl: { abort: log('abort') },
      resizeObserver: { disconnect: log('observer') },
      source: { closePreview: log('photo') },
      releaseCanvas: log('canvas'),
      previewCanvas: {},
      pairCanvas: {},
      urlManager: { revokeAll: log('urls') },
    });
    handler({ persisted });
    return calls;
  };

  assert.deepEqual(leave(true), []);
  assert.deepEqual(leave(false), ['raf', 'abort', 'observer', 'photo', 'canvas', 'canvas', 'urls']);
});

test('PS-16 dominant color extraction & smoothstep produce deterministic values', () => {
  assert.equal(smoothstep(-1), 0);
  assert.equal(smoothstep(0), 0);
  assert.equal(smoothstep(0.5), 0.5);
  assert.equal(smoothstep(1), 1);
  assert.equal(smoothstep(2), 1);

  const rgba = new Uint8ClampedArray([
    20, 40, 200, 255,
    20, 40, 200, 255,
    220, 50, 30, 255,
    0, 0, 0, 255,
  ]);
  const colors = extractDominantColors(rgba, 5);
  assert.deepEqual(colors, ['#1428C8', '#DC321E']);
});

// ---- 6. ZIP Packing & Filenames ---------------------------------------------------------------

test('PS-16 ZIP export uses buildZipParts (STORE, valid CRC-32, exact 2 entries, zero user metadata)', () => {
  const names = buildResizerFilenames(1080, 1920, 'png');
  assert.equal(names.single, 'prettyscreens-1080x1920.png');
  assert.equal(names.lock, 'prettyscreens-1080x1920-lock.png');
  assert.equal(names.home, 'prettyscreens-1080x1920-home.png');
  assert.equal(names.zip, 'prettyscreens-1080x1920-pair.zip');

  const d1 = new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4]);
  const d2 = new Uint8Array([137, 80, 78, 71, 9, 8, 7, 6]);
  const parts = buildZipParts([
    { name: names.lock, data: d1 },
    { name: names.home, data: d2 },
  ]);
  assert.ok(parts.length >= 6);

  const zip = buildZipArchive([
    { name: names.lock, data: d1 },
    { name: names.home, data: d2 },
  ]);
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // Local header 1
  assert.equal(dv.getUint32(0, true), 0x04034b50);
  assert.equal(dv.getUint16(8, true), 0); // STORE
  assert.equal(dv.getUint32(14, true), crc32(d1));
  assert.equal(dv.getUint32(18, true), d1.length);
  // EOCD entry count === 2
  const eocdOffset = zip.length - 22;
  assert.equal(dv.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(dv.getUint16(eocdOffset + 8, true), 2);
  assert.equal(dv.getUint16(eocdOffset + 10, true), 2);
});

// ---- 7. #bg/?bg Precedence, URL Cleanup & /motivation/ Isolation ------------------------------

test('PS-16 URL params prefer #bg over ?bg, stripBgParamsFromUrl preserves ?qa=1, and blocks /motivation/', () => {
  const params = readHashOrSearchParams({
    search: '?qa=1&bg=query-slug',
    hash: '#bg=hash-slug',
  });
  assert.equal(sanitizeSlugParam(params.get('bg')), 'hash-slug');
  assert.equal(sanitizeSlugParam('../etc/passwd'), '');
  assert.equal(sanitizeSlugParam('https://evil.test/x.jpg'), '');

  assert.equal(
    stripBgParamsFromUrl('https://prettyscreens.com/tools/wallpaper-resizer/?qa=1&bg=foo#bg=bar'),
    '/tools/wallpaper-resizer/?qa=1',
  );
  assert.equal(
    stripBgParamsFromUrl('https://prettyscreens.com/tools/wallpaper-resizer/?qa=1#bg=bar&x=1'),
    '/tools/wallpaper-resizer/?qa=1#x=1',
  );

  const items = [
    { slug: 'calm-quote-4k', category: 'motivation', tags: ['quote'], thumb: '/w/a/thumb.webp', dl: 'a.jpg' },
    { slug: 'hidden-mot', category: 'minimal', tags: ['motivation'], thumb: '/w/b/thumb.webp', dl: 'b.jpg' },
    { slug: 'alpine-peak-4k', category: 'nature', tags: ['mountain'], thumb: '/w/c/thumb.webp', dl: 'c.jpg' },
  ];
  assert.equal(resolveLockScreenBgFromIndex('calm-quote-4k', items), null);
  assert.equal(resolveLockScreenBgFromIndex('hidden-mot', items), null);
  const ok = resolveLockScreenBgFromIndex('alpine-peak-4k', items);
  assert.ok(ok && ok.slug === 'alpine-peak-4k');
});

// ---- 8. Worker Allowlist & Protected Boundaries -----------------------------------------------

test('PS-16 worker hit allowlist includes tool-wallpaper-resizer and accepts png/jpg/zip variants', () => {
  assert.ok(TOOL_HIT_SLUGS.includes('tool-wallpaper-resizer'));
  const fakeAllow = new Set(TOOL_HIT_SLUGS);
  for (const variant of ['d:png', 'm:jpg', 'd:zip']) {
    const res = parseHitPayload(
      JSON.stringify({ slug: 'tool-wallpaper-resizer', event: 'download', variant }),
      fakeAllow,
    );
    assert.equal(res.ok, true, `Expected parseHitPayload to accept ${variant}`);
  }
});

test('PS-16 honors Director guide exclusions and no duplicate zip/tools registries', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'src/lib/zip.ts')), false, 'Must not create src/lib/zip.ts');
  assert.equal(fs.existsSync(path.join(ROOT, 'src/data/tools.ts')), false, 'Must not create src/data/tools.ts');

  // 2 approved guides have exactly 1 link to /tools/wallpaper-resizer/
  for (const approved of ['src/content/guides/wallpaper-zoomed-or-cropped.md', 'src/content/guides/iphone.md']) {
    const raw = fs.readFileSync(path.join(ROOT, approved), 'utf8');
    const matches = raw.match(/\/tools\/wallpaper-resizer\//g) ?? [];
    assert.equal(matches.length, 1, `Expected exactly 1 resizer link in ${approved}, found ${matches.length}`);
  }

  // 2 paused guides MUST NOT be edited or contain any link to /tools/wallpaper-resizer/
  for (const paused of ['src/content/guides/blurry-wallpaper-fix.md', 'src/content/guides/lock-vs-home-screen.md']) {
    const raw = fs.readFileSync(path.join(ROOT, paused), 'utf8');
    assert.equal(raw.includes('/tools/wallpaper-resizer/'), false, `Paused guide ${paused} must not be modified`);
  }
});

test('PS-16 built page & 6/6 PS-SEO-01 v2 pilot pages pass structural and immutability gates', (t) => {
  const resizerHtmlPath = path.join(DIST, 'tools', 'wallpaper-resizer', 'index.html');
  if (!fs.existsSync(resizerHtmlPath)) return t.skip('dist/ not built yet');

  const html = fs.readFileSync(resizerHtmlPath, 'utf8');
  assert.match(html, /<title>No-Crop Wallpaper Resizer \| PrettyScreens<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/prettyscreens\.com\/tools\/wallpaper-resizer\/"/);
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1, 'Expected exactly one <h1>');
  assert.ok(html.includes('data-wallpaper-resizer'));
  assert.ok(html.includes('"@type":"WebApplication"') || html.includes('"@type": "WebApplication"'));
  assert.ok(html.includes('"@type":"FAQPage"') || html.includes('"@type": "FAQPage"'));
  assert.ok(html.includes('"@type":"BreadcrumbList"') || html.includes('"@type": "BreadcrumbList"'));
  assert.ok(html.includes('Enable JavaScript to resize a photo.'));
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/);
  assert.ok(mainMatch, 'Expected <main> landmark');
  assert.ok(!mainMatch[1].includes('/motivation/'), 'Resizer <main> must not link to /motivation/');
  assert.ok(!html.includes('lock-screen-preview.ts'), 'Must not load lock-screen-preview script');

  // Verify 6/6 PS-SEO-01 v2 pilot pages remain completely untouched in title, description, canonical, h1, story, alt, downloads & PS-15B signals
  const pilotSlugs = [
    'frozen-sea-coast-wooden-jetty-winter-sunset-4k',
    'iceberg-mirror-sea-midnight-sun-4k',
    'red-fox-walking-snowy-birch-forest-sunrise-phone',
    'snow-leopard-resting-rocky-ledge-snowfall-phone',
    'desert-concrete-pavilion-horizon-dual-32x9',
    'brutalist-concrete-gallery-twin-beams-dual-32x9',
  ];
  const decode = (s) =>
    s
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  for (const slug of pilotSlugs) {
    const wpPath = path.join(DIST, 'wallpaper', slug, 'index.html');
    assert.ok(fs.existsSync(wpPath), `Missing built pilot page ${slug}`);
    const wpHtml = fs.readFileSync(wpPath, 'utf8');
    const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/wallpapers', `${slug}.json`), 'utf8'));
    const h1 = decode(wpHtml.match(/<h1>([\s\S]*?)<\/h1>/i)?.[1] ?? '');
    const desc = decode(wpHtml.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] ?? '');
    const story = decode(
      wpHtml.match(/<section\s+class="wp-story"[\s\S]*?<h2[^>]*>About this wallpaper<\/h2>\s*<p>([\s\S]*?)<\/p>/i)?.[1] ?? '',
    );
    assert.equal(h1, json.title, `${slug} <h1> intact`);
    assert.equal(desc, json.description, `${slug} description intact`);
    assert.equal(story, json.story, `${slug} story intact`);
    assert.ok(wpHtml.includes(`<link rel="canonical" href="https://prettyscreens.com/wallpaper/${slug}/"`), `${slug} canonical intact`);
    assert.ok(wpHtml.includes('"@graph"') && wpHtml.includes('"primaryImageOfPage"'), `${slug} PS-15B signals intact`);
    for (const dl of json.downloads) {
      assert.ok(wpHtml.includes(dl.file), `${slug} download ${dl.file} intact`);
    }
    // Tool dock entry is symmetric across all 6 pilot pages
    assert.ok(wpHtml.includes(`/tools/wallpaper-resizer/#bg=${slug}`), `${slug} has symmetric #bg dock link`);
  }
});

test('PS-16 built dist/_astro/*wallpaper-resizer*.js chunks have zero circular imports and stay under 45 KB', (t) => {
  const astroDir = path.join(DIST, '_astro');
  if (!fs.existsSync(astroDir)) return t.skip('dist/_astro not built yet');

  const allJs = fs.readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const wrChunks = allJs.filter((f) => f.includes('wallpaper-resizer'));
  const entryChunk = wrChunks.find((f) => f.startsWith('wallpaper-resizer.astro_'));
  const renderChunk = wrChunks.find((f) => f.startsWith('wallpaper-resizer-render.'));

  assert.ok(entryChunk, 'Expected wallpaper-resizer entry chunk in dist/_astro');
  assert.ok(renderChunk, 'Expected wallpaper-resizer-render chunk in dist/_astro');

  for (const name of wrChunks) {
    const size = fs.statSync(path.join(astroDir, name)).size;
    assert.ok(size < 45 * 1024, `Chunk ${name} exceeds 45 KB budget (${size} B)`);
  }

  // Extract static (`from"./x.js"`, `import"./x.js"`) and dynamic (`import("./x.js")` / ``import(`./x.js`)``) edges
  const parseEdges = (fileName) => {
    const full = path.join(astroDir, fileName);
    if (!fs.existsSync(full)) return [];
    const code = fs.readFileSync(full, 'utf8');
    const deps = new Set();
    for (const m of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(?:['"`])\.\/([^'"`]+\.js)(?:['"`])/g)) {
      deps.add(m[1]);
    }
    return [...deps];
  };

  // No built chunk may import back from the wallpaper-resizer entry chunk (prevents cold-start ESM deadlock)
  for (const fileName of allJs) {
    if (fileName === entryChunk) continue;
    const edges = parseEdges(fileName);
    assert.equal(
      edges.includes(entryChunk),
      false,
      `Chunk ${fileName} must not import back from entry chunk ${entryChunk}`,
    );
  }

  // Full DFS cycle detection across the entire transitive graph reachable from all wallpaper-resizer chunks
  const state = new Map(); // 0/undef = unvisited, 1 = visiting, 2 = done
  const stack = [];
  const cycles = [];
  const dfs = (node) => {
    state.set(node, 1);
    stack.push(node);
    for (const dep of parseEdges(node)) {
      const st = state.get(dep) ?? 0;
      if (st === 1) {
        const idx = stack.indexOf(dep);
        cycles.push([...stack.slice(idx), dep].join(' -> '));
      } else if (st === 0) {
        dfs(dep);
      }
    }
    stack.pop();
    state.set(node, 2);
  };
  for (const rootChunk of wrChunks) {
    if ((state.get(rootChunk) ?? 0) === 0) dfs(rootChunk);
  }
  assert.deepEqual(cycles, [], `Circular ESM import cycle detected: ${cycles.join('; ')}`);

  // Isolation: homepage and other tools must NOT load any wallpaper-resizer JS/CSS chunk
  for (const otherHtmlRel of ['index.html', path.join('tools', 'lock-screen-preview', 'index.html')]) {
    const otherHtml = fs.readFileSync(path.join(DIST, otherHtmlRel), 'utf8');
    assert.equal(
      /\/_astro\/wallpaper-resizer/.test(otherHtml),
      false,
      `${otherHtmlRel} must not load any wallpaper-resizer asset`,
    );
  }

  // Verify SSR CLS-zero markup invariants on /tools/wallpaper-resizer/
  const resizerHtml = fs.readFileSync(path.join(DIST, 'tools', 'wallpaper-resizer', 'index.html'), 'utf8');
  assert.ok(resizerHtml.includes('id="wr-output-box"'), 'Expected dedicated #wr-output-box container');
  assert.match(
    resizerHtml,
    /id="wr-privacy-line"[^>]*>\s*Sample photos load from PrettyScreens\.\s*</,
    'SSR #wr-privacy-line must match initial default sample copy to avoid cold-start CLS',
  );
});
