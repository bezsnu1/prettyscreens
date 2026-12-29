import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {
  buildHowToSetWallpaperTxt,
  buildZipArchive,
  buildZipParts,
  computeMultiSplitLayout,
  crc32,
  resolveSplitterPreset,
} from '../src/lib/tools-math.ts';
import {
  applyDragDeltaToPan,
  computeMultiScreenCropLayout,
  computeSafeSpanCanvasSize,
  resolveCropperPreset,
} from '../src/lib/custom-cropper-math.ts';
import {
  MAX_IMAGE_EDGE_PX,
  MAX_IMAGE_TOTAL_PIXELS,
  createObjectUrlManager,
  loadVerifiedImage,
  revokePendingDownloadUrls,
  triggerSafeBlobDownload,
} from '../src/lib/tool-hardening.ts';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Splitter rejects missing, failed, undecodable or resized originals and permits a retry', async () => {
  const ImageCtor = globalThis.Image;
  let mode = 'error';
  let requests = 0;
  globalThis.Image = class {
    complete = true;
    naturalWidth = 5120;
    naturalHeight = 1440;
    set src(url) {
      assert.equal(url, '/full.jpg');
      requests++;
      if (mode === 'error') return this.onerror();
      if (mode === 'preview') [this.naturalWidth, this.naturalHeight] = [2400, 675];
      if (mode === 'partial') this.complete = false;
      if (mode === 'wrong-height') this.naturalHeight = 1080;
      this.onload();
    }
    async decode() {
      if (mode === 'decode') throw new Error('Bad JPEG');
    }
  };
  try {
    assert.equal(await loadVerifiedImage('', 5120, 1440), null);
    assert.equal(await loadVerifiedImage('/full.jpg', MAX_IMAGE_EDGE_PX + 1, 1440), null);
    assert.equal(requests, 0);
    for (mode of ['error', 'decode', 'preview', 'partial', 'wrong-height']) {
      assert.equal(await loadVerifiedImage('/full.jpg', 5120, 1440), null, mode);
    }
    mode = 'retry';
    const original = await loadVerifiedImage('/full.jpg', 5120, 1440);
    assert.equal(original.naturalWidth, 5120);
    assert.equal(original.naturalHeight, 1440);
  } finally {
    if (ImageCtor) globalThis.Image = ImageCtor;
    else delete globalThis.Image;
  }
});

test('All four splitter consumers guard stale selections before rendering and saving', () => {
  const src = read('src/scripts/dual-splitter.ts');
  const resolver = src.slice(src.indexOf('const resolveExportImage'), src.indexOf('// ---- Interactive canvas'));
  assert.match(resolver, /if \(!currentIsPreviewOnly\) return currentImg/);
  assert.match(resolver, /await loadVerifiedImage[\s\S]*?if \(seq !== loadSeq\) return null/);
  assert.doesNotMatch(resolver, /resolve\(currentImg\)|\|\| currentImg|\?\? currentImg/);
  assert.equal(src.match(/await resolveExportImage\(seq\)/g)?.length, 4);
  assert.equal(src.match(/if \(!sourceImg \|\| seq !== loadSeq\) return/g)?.length, 3);
  assert.equal(src.match(/triggerSafeBlobDownload\([^;]+;\s*trackHit\(/g)?.length, 3);
});

/** Minimal independent ZIP parser checking EOCD, Central Directory, Local Headers, and CRC-32. */
function parseZip(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  assert.ok(u8.length >= 22, 'ZIP shorter than EOCD');
  const eocdOff = u8.length - 22;
  assert.equal(dv.getUint32(eocdOff, true), 0x06054b50, 'Invalid EOCD signature');
  const diskEntries = dv.getUint16(eocdOff + 8, true);
  const totalEntries = dv.getUint16(eocdOff + 10, true);
  assert.equal(diskEntries, totalEntries);
  const cdSize = dv.getUint32(eocdOff + 12, true);
  const cdOff = dv.getUint32(eocdOff + 16, true);
  assert.equal(cdOff + cdSize, eocdOff, 'Central directory must end right at EOCD');

  const dec = new TextDecoder();
  const entries = [];
  let pos = cdOff;
  for (let i = 0; i < totalEntries; i++) {
    assert.equal(dv.getUint32(pos, true), 0x02014b50, `Invalid CD header at entry ${i}`);
    const flags = dv.getUint16(pos + 8, true);
    const method = dv.getUint16(pos + 10, true);
    const crc = dv.getUint32(pos + 16, true);
    const compSize = dv.getUint32(pos + 20, true);
    const uncompSize = dv.getUint32(pos + 24, true);
    const nameLen = dv.getUint16(pos + 28, true);
    const extraLen = dv.getUint16(pos + 30, true);
    const commentLen = dv.getUint16(pos + 32, true);
    const localOff = dv.getUint32(pos + 42, true);
    const name = dec.decode(u8.subarray(pos + 46, pos + 46 + nameLen));

    assert.equal(method, 0, 'Expected STORE compression method');
    assert.equal(flags & 0x0800, 0x0800, 'Expected UTF-8 filename flag');
    assert.equal(compSize, uncompSize, 'STORE compressed size must equal uncompressed size');

    assert.equal(dv.getUint32(localOff, true), 0x04034b50, `Invalid local header at entry ${i}`);
    assert.equal(dv.getUint32(localOff + 14, true), crc, `Local vs CD CRC mismatch at ${name}`);
    assert.equal(dv.getUint32(localOff + 18, true), compSize);
    assert.equal(dv.getUint32(localOff + 22, true), uncompSize);
    const localNameLen = dv.getUint16(localOff + 26, true);
    const localExtraLen = dv.getUint16(localOff + 28, true);
    const localName = dec.decode(u8.subarray(localOff + 30, localOff + 30 + localNameLen));
    assert.equal(localName, name, 'Local header filename must match central directory');

    const dataStart = localOff + 30 + localNameLen + localExtraLen;
    const data = u8.subarray(dataStart, dataStart + compSize);
    assert.equal(crc32(data), crc, `CRC-32 mismatch for ${name}`);

    entries.push({ name, data, size: uncompSize, crc });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  assert.equal(pos, cdOff + cdSize);
  return entries;
}

/** Builds a synthetic RGB chart buffer with distinct left/center/right zones, yellow horizon, and magenta seam strips. */
function makeSyntheticChartRaw(w, h) {
  const buf = Buffer.alloc(w * h * 3);
  const midY = Math.floor(h / 2);
  const t1 = Math.floor(w / 3);
  const t2 = Math.floor((2 * w) / 3);
  for (let y = 0; y < h; y++) {
    const horizon = y >= midY - 1 && y <= midY + 1;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 3;
      if (horizon) {
        buf[idx] = 255; buf[idx + 1] = 230; buf[idx + 2] = 0;
      } else if (Math.abs(x - t1) < 8 || Math.abs(x - t2) < 8) {
        buf[idx] = 240; buf[idx + 1] = 0; buf[idx + 2] = 240;
      } else if (x < t1) {
        buf[idx] = 220; buf[idx + 1] = 40; buf[idx + 2] = 40;
      } else if (x < t2) {
        buf[idx] = 40; buf[idx + 1] = 200; buf[idx + 2] = 60;
      } else {
        buf[idx] = 40; buf[idx + 1] = 80; buf[idx + 2] = 230;
      }
    }
  }
  return buf;
}

test('buildZipParts produces zero-copy parts identical to buildZipArchive, handles subarrays and safe entry names', () => {
  const backing = new Uint8Array([99, 99, 10, 20, 30, 40, 88, 88]);
  const subarray = backing.subarray(2, 6); // [10, 20, 30, 40] with byteOffset = 2
  const txt = new TextEncoder().encode('hello');

  const input = [
    { name: '../unsafe\\path//01-left.png', data: subarray },
    { name: '02-right.png', data: txt },
  ];
  const parts = buildZipParts(input);
  const archive = buildZipArchive(input);

  // Concatenated parts must match buildZipArchive byte-for-byte
  const totalLen = parts.reduce((sum, p) => sum + p.byteLength, 0);
  assert.equal(totalLen, archive.byteLength);
  const joined = new Uint8Array(totalLen);
  let off = 0;
  for (const p of parts) {
    joined.set(p, off);
    off += p.byteLength;
  }
  assert.deepEqual(joined, archive);

  // Verify parsed ZIP integrity, safe entry names, and exact subarray payload bytes
  const parsed = parseZip(archive);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].name, 'unsafe/path/01-left.png');
  assert.deepEqual(Array.from(parsed[0].data), [10, 20, 30, 40]);
  assert.equal(parsed[1].name, '02-right.png');
  assert.equal(new TextDecoder().decode(parsed[1].data), 'hello');

  // Entry data parts are zero-copy references to input Uint8Arrays
  assert.ok(parts.includes(subarray), 'buildZipParts should reference input data buffers without duplicating them');
});

test('Triple 48:9 ZIP export preserves monitor order, exact dimensions, bezel skip, horizon continuity, and flipH', async () => {
  const imgW = 2880;
  const imgH = 540;
  const raw = makeSyntheticChartRaw(imgW, imgH);
  const srcImg = sharp(raw, { raw: { width: imgW, height: imgH, channels: 3 } });

  // 1. Triple 1080p with 48px bezel gap and flipH = true
  const preset = resolveSplitterPreset('triple-1080p');
  const layout = computeMultiSplitLayout({
    imgW,
    imgH,
    monitors: preset.monitors.map((m, i) => ({ id: `m${i + 1}`, ...m })),
    arrangement: preset.arrangement,
    bezelGap: 48,
    flipH: true,
  });

  const entries = [];
  const names = [];
  for (let i = 0; i < layout.monitors.length; i++) {
    const mon = layout.monitors[i];
    const left = Math.max(0, Math.min(imgW - 1, Math.round(mon.drawSx)));
    const top = Math.max(0, Math.min(imgH - 1, Math.round(mon.src.sy)));
    const width = Math.max(1, Math.min(imgW - left, Math.round(mon.src.sw)));
    const height = Math.max(1, Math.min(imgH - top, Math.round(mon.src.sh)));
    const pngBuf = await srcImg
      .clone()
      .extract({ left, top, width, height })
      .flop() // flipH = true
      .resize(mon.width, mon.height, { kernel: 'nearest' })
      .png({ compressionLevel: 1 })
      .toBuffer();
    const name = `0${i + 1}-${mon.label.toLowerCase()}-chart-${mon.width}x${mon.height}.png`;
    names.push(name);
    entries.push({ name, data: new Uint8Array(pngBuf.buffer, pngBuf.byteOffset, pngBuf.byteLength) });
  }
  entries.push({ name: 'how-to-set-wallpaper.txt', data: new TextEncoder().encode(buildHowToSetWallpaperTxt(names)) });

  const zip = buildZipArchive(entries);
  const parsed = parseZip(zip);

  assert.deepEqual(
    parsed.map((e) => e.name),
    [
      '01-left-chart-1920x1080.png',
      '02-center-chart-1920x1080.png',
      '03-right-chart-1920x1080.png',
      'how-to-set-wallpaper.txt',
    ],
  );

  // Decode each PNG from the ZIP and verify exact 1920x1080 dimensions + flipped zones (Blue, Green, Red) + yellow horizon
  const expectedZones = [
    [40, 80, 230], // flipped Left = original Right (Blue)
    [40, 200, 60], // flipped Center = original Center (Green)
    [220, 40, 40], // flipped Right = original Left (Red)
  ];
  for (let i = 0; i < 3; i++) {
    const { data, info } = await sharp(Buffer.from(parsed[i].data)).raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, 1920);
    assert.equal(info.height, 1080);
    const sample = (x, y) => {
      const o = (y * info.width + x) * info.channels;
      return [data[o], data[o + 1], data[o + 2]];
    };
    assert.deepEqual(sample(960, 270), expectedZones[i], `Zone color mismatch on monitor ${i + 1}`);
    assert.deepEqual(sample(960, 540), [255, 230, 0], `Yellow horizon misaligned on monitor ${i + 1}`);
    // Seam edges must skip the magenta bezel marker strip
    assert.notDeepEqual(sample(1919, 270), [240, 0, 240], `Right seam leaked bezel strip on monitor ${i + 1}`);
    assert.notDeepEqual(sample(0, 270), [240, 0, 240], `Left seam leaked bezel strip on monitor ${i + 1}`);
  }
  const readme = new TextDecoder().decode(parsed[3].data);
  for (const n of names) assert.ok(readme.includes(n), `README missing ${n}`);
});

test('applyDragDeltaToPan drags in the natural direction when flipH is true and crop rects stay strictly within bounds', () => {
  const preset = resolveCropperPreset('dual-32x9-1440p');
  const flipped = computeMultiScreenCropLayout({
    imgW: 5120,
    imgH: 1440,
    screens: preset.screens,
    zoom: 200,
    panX: 0,
    panY: 0,
    flipH: true,
  });

  // Dragging image RIGHT (+80 px) must pull the mirrored left side into view (decrease panX, increase finalSx)
  const afterDragRight = applyDragDeltaToPan(flipped, 80, 0, 2);
  assert.ok(
    afterDragRight.panX < flipped.panX,
    `Expected dragging right with flipH=true to decrease panX (< 0), got ${afterDragRight.panX}`,
  );

  const afterLayout = computeMultiScreenCropLayout({
    imgW: 5120,
    imgH: 1440,
    screens: preset.screens,
    zoom: 200,
    panX: afterDragRight.panX,
    panY: afterDragRight.panY,
    flipH: true,
  });
  assert.ok(
    afterLayout.screens[0].src.sx > flipped.screens[0].src.sx,
    'Dragging right on a flipped image must move source crop window toward the right side of original (left side of mirror)',
  );

  // Strict bounds check on awkward odd source dimensions & extreme pan (+100 / -100)
  for (const panX of [-100, 0, 100]) {
    for (const panY of [-100, 0, 100]) {
      for (const flipH of [false, true]) {
        const odd = computeMultiScreenCropLayout({
          imgW: 3841,
          imgH: 2161,
          screens: resolveCropperPreset('triple-48x9-1440p').screens,
          zoom: 137,
          panX,
          panY,
          flipH,
        });
        for (const s of odd.screens) {
          assert.ok(s.src.sx >= 0 && s.src.sy >= 0, 'Crop origin must be >= 0');
          assert.ok(s.src.sx + s.src.sw <= 3841, `Crop sx+sw (${s.src.sx + s.src.sw}) exceeded imgW (3841)`);
          assert.ok(s.src.sy + s.src.sh <= 2161, `Crop sy+sh (${s.src.sy + s.src.sh}) exceeded imgH (2161)`);
        }
      }
    }
  }
});

test('computeSafeSpanCanvasSize caps oversized 4-screen span canvases proportionally within browser limits', () => {
  // Normal Triple 1080p (5760x1080) & Triple 4K (11520x2160) remain untouched at scale 1
  const t4k = computeSafeSpanCanvasSize(11520, 2160);
  assert.deepEqual(t4k, { width: 11520, height: 2160, scale: 1, capped: false });

  // Oversized 4x 5120x2160 (20480x2160) exceeds MAX_IMAGE_EDGE_PX (16384) -> proportionally scaled down
  const huge = computeSafeSpanCanvasSize(20480, 2160);
  assert.equal(huge.capped, true);
  assert.ok(huge.width <= MAX_IMAGE_EDGE_PX);
  assert.ok(huge.width * huge.height <= MAX_IMAGE_TOTAL_PIXELS);
  assert.ok(Math.abs(huge.width / huge.height - 20480 / 2160) < 0.02, 'Aspect ratio must be preserved');

  // Extreme pixel count (12000x8000 = 96 MP > 80 MP) -> capped within total pixel budget
  const hugeArea = computeSafeSpanCanvasSize(12000, 8000);
  assert.equal(hugeArea.capped, true);
  assert.ok(hugeArea.width * hugeArea.height <= MAX_IMAGE_TOTAL_PIXELS);
});

test('ObjectUrlManager staged uploads preserve active URL on failed/corrupt upload and revoke all on cleanup', () => {
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  let seq = 0;
  const active = new Set();
  const revoked = [];
  URL.createObjectURL = () => {
    const u = `blob:staged/${++seq}`;
    active.add(u);
    return u;
  };
  URL.revokeObjectURL = (u) => {
    active.delete(u);
    revoked.push(u);
  };

  try {
    const mgr = createObjectUrlManager();
    // 1. Valid upload A is staged and committed
    const uA = mgr.stage(new Blob(['valid-a']), 'upload');
    mgr.commit(uA, 'upload');
    assert.ok(active.has(uA));

    // 2. Corrupt upload B is staged and fails -> discarded; uA MUST remain alive!
    const uB = mgr.stage(new Blob(['corrupt-b']), 'upload');
    assert.ok(active.has(uA), 'Staging a new upload must not revoke the currently committed URL');
    assert.ok(active.has(uB));
    mgr.discard(uB, 'upload');
    assert.ok(!active.has(uB), 'Discarded staged URL must be revoked');
    assert.ok(active.has(uA), 'Previously committed URL must stay alive after a failed upload');

    // 3. Rapid double-stage: C superseded by D before commit -> C revoked immediately, A still alive until D commits
    const uC = mgr.stage(new Blob(['slow-c']), 'upload');
    const uD = mgr.stage(new Blob(['fast-d']), 'upload');
    assert.ok(!active.has(uC), 'Superseded staged URL must be revoked immediately');
    assert.ok(active.has(uA), 'Committed URL stays alive until replacement commits');
    assert.ok(active.has(uD));
    mgr.commit(uD, 'upload');
    assert.ok(!active.has(uA), 'Old committed URL must be revoked once replacement commits');
    assert.deepEqual(Array.from(active), [uD]);

    // 4. revokeAll cleans both committed and any pending staged URL
    const uE = mgr.stage(new Blob(['inflight-e']), 'upload');
    assert.equal(active.size, 2);
    mgr.revokeAll();
    assert.equal(active.size, 0);
    assert.ok(revoked.includes(uD) && revoked.includes(uE));
  } finally {
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  }
});

test('triggerSafeBlobDownload cleans up repeated downloads via timer and immediate pagehide flush without leaks', async () => {
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  const origDoc = globalThis.document;
  const origWin = globalThis.window;

  let seq = 0;
  const active = new Set();
  const clicks = [];
  URL.createObjectURL = () => {
    const u = `blob:dl/${++seq}`;
    active.add(u);
    return u;
  };
  URL.revokeObjectURL = (u) => {
    active.delete(u);
  };

  let throwOnClick = false;
  globalThis.window = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
  globalThis.document = {
    body: { appendChild() {} },
    createElement() {
      return {
        href: '',
        download: '',
        click() {
          clicks.push(this.download);
          if (throwOnClick) throw new Error('simulated click error');
        },
        remove() {},
      };
    },
  };

  try {
    // 3 repeated downloads with short revoke delay -> all 3 revoke automatically
    triggerSafeBlobDownload(new Blob(['1']), 'pack-1.zip', 25);
    triggerSafeBlobDownload(new Blob(['2']), 'pack-2.zip', 25);
    triggerSafeBlobDownload(new Blob(['3']), 'pack-3.zip', 25);
    assert.equal(active.size, 3);
    assert.deepEqual(clicks, ['pack-1.zip', 'pack-2.zip', 'pack-3.zip']);

    await new Promise((r) => setTimeout(r, 60));
    assert.equal(active.size, 0, 'All repeated download ObjectURLs must be revoked after timeout');

    // Immediate flush (pagehide) revokes long-lived pending download URLs cleanly
    triggerSafeBlobDownload(new Blob(['4']), 'pack-4.zip', 60_000);
    triggerSafeBlobDownload(new Blob(['5']), 'pack-5.zip', 60_000);
    assert.equal(active.size, 2);
    revokePendingDownloadUrls();
    assert.equal(active.size, 0, 'revokePendingDownloadUrls must immediately release all pending download URLs');

    // Even if a.click() throws, URL is still tracked and cleaned up
    throwOnClick = true;
    assert.throws(() => triggerSafeBlobDownload(new Blob(['6']), 'pack-6.zip', 60_000));
    assert.equal(active.size, 1);
    revokePendingDownloadUrls();
    assert.equal(active.size, 0);
  } finally {
    revokePendingDownloadUrls();
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
    globalThis.document = origDoc;
    globalThis.window = origWin;
  }
});

test('Splitter, Cropper, Lock-Screen, and Pixel Preview scripts enforce staged uploads, zero-copy ZIP parts, and leak guards', () => {
  for (const rel of ['src/scripts/dual-splitter.ts', 'src/scripts/custom-cropper.ts', 'src/scripts/lock-screen-preview.ts']) {
    const src = read(rel);
    assert.ok(src.includes('buildZipParts'), `${rel} should use buildZipParts to avoid 2x ZIP RAM duplication`);
    assert.ok(src.includes('triggerSafeBlobDownload'), `${rel} should use triggerSafeBlobDownload for tracked download URL cleanup`);
    assert.ok(src.includes('.stage(') && src.includes('.commit(') && src.includes('.discard('), `${rel} must use staged ObjectURL lifecycle so failed uploads never revoke active photo`);
  }

  const pixelSrc = read('src/scripts/pixel-preview.ts');
  assert.ok(pixelSrc.includes('pagehide'), 'pixel-preview.ts must clean up active Blob URLs on pagehide');
  assert.ok(pixelSrc.includes("image.src = ''") || pixelSrc.includes('removeAttribute'), 'pixel-preview.ts should clear decoded img src on cleanup');
});

test('All 8 Canvas tool scripts enforce staged ObjectURLs, race-safe async loads, snapshot exports, and shared catalog fetch', () => {
  const allCanvasTools = [
    'src/scripts/dual-splitter.ts',
    'src/scripts/custom-cropper.ts',
    'src/scripts/lock-screen-preview.ts',
    'src/scripts/amoled-checker.ts',
    'src/scripts/color-palette.ts',
    'src/scripts/print-dpi-checker.ts',
    'src/scripts/desk-rgb-matcher.ts',
    'src/scripts/vision-board.ts',
  ];

  for (const rel of allCanvasTools) {
    const src = read(rel);
    assert.doesNotMatch(src, /\burlManager\.replace\(/, `${rel} must use urlManager.stage/commit/discard instead of destructive replace()`);
    assert.ok(src.includes('urlManager.stage('), `${rel} must stage local upload ObjectURLs before decode`);
    assert.ok(src.includes('urlManager.commit('), `${rel} must commit ObjectURLs only after successful decode`);
    assert.ok(src.includes('urlManager.discard('), `${rel} must discard failed/superseded staged ObjectURLs`);
    assert.ok(src.includes('pagehide'), `${rel} must clean up pending resources on pagehide`);
  }

  for (const rel of ['src/scripts/amoled-checker.ts', 'src/scripts/color-palette.ts', 'src/scripts/desk-rgb-matcher.ts', 'src/scripts/vision-board.ts']) {
    const src = read(rel);
    assert.doesNotMatch(src, /URL\.createObjectURL\(/, `${rel} must use triggerSafeBlobDownload / urlManager instead of raw URL.createObjectURL`);
    assert.ok(src.includes('triggerSafeBlobDownload('), `${rel} must route PNG exports through triggerSafeBlobDownload`);
    assert.ok(src.includes('revokePendingDownloadUrls('), `${rel} must flush pending download URLs on pagehide`);
    assert.ok(src.includes('releaseCanvas('), `${rel} must release offscreen export canvases in finally`);
    assert.ok(src.includes("'aria-busy'"), `${rel} should expose aria-busy while exporting`);
  }

  for (const rel of ['src/scripts/print-dpi-checker.ts', 'src/scripts/desk-rgb-matcher.ts', 'src/scripts/custom-cropper.ts']) {
    const src = read(rel);
    assert.doesNotMatch(src, /fetch\(['"]\/search-index\.json['"]\)/, `${rel} must use versioned fetchSearchIndex() instead of raw /search-index.json`);
    assert.doesNotMatch(src, /\bcatalogLoading\b/, `${rel} must not use non-awaited catalogLoading flag that drops concurrent filter queries`);
    assert.ok(src.includes('fetchSearchIndex()'), `${rel} must share the coalesced fetchSearchIndex() loader`);
    assert.ok(src.includes('filterSeq'), `${rel} must guard async gallery filter renders with filterSeq`);
    assert.ok(src.includes('loadSeq !== 0'), `${rel} boot flow must not overwrite user actions after async catalog load`);
  }

  for (const rel of ['src/scripts/amoled-checker.ts', 'src/scripts/color-palette.ts', 'src/scripts/print-dpi-checker.ts', 'src/scripts/desk-rgb-matcher.ts']) {
    const src = read(rel);
    assert.ok(src.includes('syncPickerPressed()'), `${rel} must restore aria-pressed state when a sample or upload fails`);
    assert.ok(src.includes('cancelPendingImage()'), `${rel} must cancel superseded in-flight Image decodes`);
  }

  assert.match(read('src/scripts/color-palette.ts'), /const applied = await analyzeImage\(im, seq\);\s*if \(!applied \|\| seq !== loadSeq\) return;/);
  assert.match(read('src/scripts/desk-rgb-matcher.ts'), /const applied = await extractAndRender\(im, seq\);\s*if \(!applied \|\| seq !== loadSeq\) return;/);
});

test('Multi-slot createObjectUrlManager isolates per-tile vision board uploads when one slot fails', () => {
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  let seq = 0;
  const active = new Set();
  URL.createObjectURL = () => {
    const u = `blob:vb/${++seq}`;
    active.add(u);
    return u;
  };
  URL.revokeObjectURL = (u) => {
    active.delete(u);
  };
  try {
    const mgr = createObjectUrlManager();
    const u0 = mgr.stage(new Blob(['tile-0-ok']), 'slot-0');
    mgr.commit(u0, 'slot-0');
    const u1 = mgr.stage(new Blob(['tile-1-ok']), 'slot-1');
    mgr.commit(u1, 'slot-1');

    // Corrupt upload dropped onto slot-0 must NOT revoke slot-0's committed photo or touch slot-1
    const uBad = mgr.stage(new Blob(['corrupt']), 'slot-0');
    mgr.discard(uBad, 'slot-0');
    assert.ok(active.has(u0), 'Committed slot-0 URL must survive failed upload on same slot');
    assert.ok(active.has(u1), 'Committed slot-1 URL must remain untouched');
    assert.ok(!active.has(uBad), 'Failed staged URL must be revoked immediately');

    mgr.revokeAll();
    assert.equal(active.size, 0);
  } finally {
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  }
});

test('fetchSearchIndex coalesces concurrent focus + input calls on versioned URL and recovers after failure', async () => {
  const origDoc = globalThis.document;
  const origFetch = globalThis.fetch;
  const requestedUrls = [];
  let failOnce = true;

  globalThis.document = {
    getElementById: () => null,
    documentElement: {
      getAttribute: (name) => (name === 'data-search-index' ? '/search-index.json?v=test123' : null),
    },
  };
  globalThis.fetch = async (url) => {
    requestedUrls.push(String(url));
    await new Promise((r) => setTimeout(r, 20));
    if (failOnce) {
      return { ok: false, status: 503, json: async () => [] };
    }
    return {
      ok: true,
      status: 200,
      json: async () => [{ slug: 'neon-cyber-4k', title: 'Neon Cyber', category: 'abstract', orientation: 'landscape', width: 3840, height: 2160, color: '#000000', thumb: '/t.webp', dl: 'full.jpg' }],
    };
  };

  try {
    // Dynamic import with cache-busting query ensures clean module state for indexPromise
    const { fetchSearchIndex } = await import(`../src/scripts/shared.ts?t=${Date.now()}`);

    // 1. Failing fetch (with built-in retry) rejects cleanly and resets cached promise
    await assert.rejects(() => fetchSearchIndex(), /Failed to load index/);
    assert.equal(requestedUrls.length, 2, 'Initial failure should retry once then clear cache');
    assert.ok(requestedUrls.every((u) => u === '/search-index.json?v=test123'));

    // 2. Subsequent concurrent calls (focus + input race) coalesce into 1 network request and both receive full catalog
    failOnce = false;
    requestedUrls.length = 0;
    const [a, b] = await Promise.all([fetchSearchIndex(), fetchSearchIndex()]);
    assert.equal(requestedUrls.length, 1, 'Concurrent callers must share one in-flight fetch');
    assert.equal(a.length, 1);
    assert.deepEqual(a, b);
  } finally {
    globalThis.document = origDoc;
    globalThis.fetch = origFetch;
  }
});

test('CalendarMakerApp, Desktop Icon Organizer, Depth-Effect Crop Checker, and Discover enforce staged uploads, safe exports, scaling badges, and pagehide cleanup', () => {
  const localUploadTools = [
    'src/components/CalendarMakerApp.astro',
    'src/pages/tools/desktop-icon-organizer.astro',
    'src/pages/tools/depth-effect-crop-checker.astro',
  ];

  for (const rel of localUploadTools) {
    const src = read(rel);
    assert.doesNotMatch(src, /\burlManager\.replace\(/, `${rel} must use urlManager.stage/commit/discard instead of destructive replace()`);
    assert.doesNotMatch(src, /URL\.createObjectURL\(/, `${rel} must use urlManager / triggerSafeBlobDownload instead of raw URL.createObjectURL`);
    assert.ok(src.includes('urlManager.stage('), `${rel} must stage local upload ObjectURLs before decode`);
    assert.ok(src.includes('urlManager.commit('), `${rel} must commit local ObjectURLs only after successful decode`);
    assert.ok(src.includes('urlManager.discard('), `${rel} must discard failed/superseded staged ObjectURLs`);
    assert.ok(src.includes('triggerSafeBlobDownload('), `${rel} must route PNG exports through triggerSafeBlobDownload`);
    assert.ok(src.includes('revokePendingDownloadUrls('), `${rel} must flush pending download URLs on pagehide`);
    assert.ok(src.includes('releaseCanvas('), `${rel} must release offscreen export canvases in finally`);
    assert.ok(src.includes("'aria-busy'"), `${rel} must expose aria-busy while exporting`);
    assert.ok(src.includes('pagehide'), `${rel} must clean up pending resources on pagehide`);
    assert.ok(src.includes('cancelPending'), `${rel} must cancel superseded in-flight Image decodes`);
  }

  // CalendarMakerApp: shared fetchSearchIndex, race-safe initBg, and non-shareable custom-upload guard
  const calSrc = read('src/components/CalendarMakerApp.astro');
  assert.doesNotMatch(calSrc, /fetch\(getSearchIndexUrl\(\)\)/, 'CalendarMakerApp.astro must use shared fetchSearchIndex()');
  assert.ok(calSrc.includes('fetchSearchIndex()'), 'CalendarMakerApp.astro must use shared fetchSearchIndex()');
  assert.ok(calSrc.includes('isShareableCalendarBg('), 'CalendarMakerApp.astro must exclude custom-upload from hash & built-in lookup');
  assert.ok(calSrc.includes('userInteracted'), 'CalendarMakerApp.astro initBg must not overwrite user interaction after async catalog fetch');

  // Desktop Icon Organizer: picker aria-pressed sync & Solid theme cancels in-flight image decode
  const orgSrc = read('src/pages/tools/desktop-icon-organizer.astro');
  assert.ok(orgSrc.includes('syncPickerPressed()'), 'desktop-icon-organizer.astro must keep sample aria-pressed synchronized');
  assert.match(orgSrc, /org-clear-bg[\s\S]*?cancelPendingImage\(\)/, 'Switching to Solid theme must cancel any in-flight image load');

  // Depth-Effect Crop Checker: picker aria-pressed sync & guard against exporting an empty black canvas
  const depSrc = read('src/pages/tools/depth-effect-crop-checker.astro');
  assert.ok(depSrc.includes('syncPickerPressed()'), 'depth-effect-crop-checker.astro must keep sample aria-pressed synchronized');
  assert.match(depSrc, /if\s*\(!imgEl\s*\|\|\s*imgEl\.naturalWidth\s*<=\s*0\)/, 'depth-effect-crop-checker.astro must block PNG export when no image is loaded');

  // Discover feed: shared assessDownloadScale & computeCenterCoverCrop, safe Blob/Canvas lifecycle, no raw ObjectURL
  const discoverSrc = read('src/scripts/discover.ts');
  assert.doesNotMatch(discoverSrc, /URL\.createObjectURL\(/, 'discover.ts must route crop downloads through triggerSafeBlobDownload');
  assert.ok(discoverSrc.includes('assessDownloadScale('), 'discover.ts must use shared assessDownloadScale for softer/enlarged badges');
  assert.ok(discoverSrc.includes('computeCenterCoverCrop('), 'discover.ts must use clamped computeCenterCoverCrop');
  assert.ok(discoverSrc.includes('triggerSafeBlobDownload('), 'discover.ts must use triggerSafeBlobDownload');
  assert.ok(discoverSrc.includes('revokePendingDownloadUrls('), 'discover.ts must flush pending download URLs on pagehide');
  assert.ok(discoverSrc.includes('releaseCanvas('), 'discover.ts must release crop canvas via releaseCanvas');
  assert.ok(discoverSrc.includes('validateDecodedImageDimensions('), 'discover.ts must validate decoded crop image dimensions');
  assert.ok(discoverSrc.includes('sanitizeSafeUrl('), 'discover.ts must validate URLs before network/open/anchor use');
  assert.ok(discoverSrc.includes('sanitizeDownloadFilename('), 'discover.ts must sanitize crop download filenames');
  assert.ok(discoverSrc.includes("'aria-busy'"), 'discover.ts crop button must expose aria-busy while rendering');
  assert.ok(discoverSrc.includes('pagehide'), 'discover.ts must register pagehide cleanup');
});

test('Packs, 2027 Goals, Year Progress, and Privacy pages enforce zero-copy ZIP, snapshot exports, aria-busy, and zero raw URL.createObjectURL across src/', () => {
  // 1. packs.astro: zero-copy buildZipParts, URL sanitization, safe entry names, AbortController cleanup on pagehide
  const packsSrc = read('src/pages/packs.astro');
  assert.doesNotMatch(packsSrc, /\bbuildZipArchive\b/, 'packs.astro must use zero-copy buildZipParts instead of buildZipArchive');
  assert.doesNotMatch(packsSrc, /URL\.createObjectURL\(/, 'packs.astro must route ZIP downloads through triggerSafeBlobDownload');
  assert.ok(packsSrc.includes('buildZipParts('), 'packs.astro must assemble ZIP with buildZipParts');
  assert.ok(packsSrc.includes('buildPackZipEntryName('), 'packs.astro must sanitize ZIP entry filenames');
  assert.ok(packsSrc.includes('sanitizeSafeUrl('), 'packs.astro must validate URLs before fetching pack images');
  assert.ok(packsSrc.includes('sanitizeDownloadFilename('), 'packs.astro must sanitize ZIP archive filename');
  assert.ok(packsSrc.includes('triggerSafeBlobDownload('), 'packs.astro must route ZIP downloads through triggerSafeBlobDownload');
  assert.ok(packsSrc.includes('revokePendingDownloadUrls('), 'packs.astro must flush pending download URLs on pagehide');
  assert.ok(packsSrc.includes('yieldToMain('), 'packs.astro must yield before heavy ZIP assembly');
  assert.ok(packsSrc.includes("'aria-busy'"), 'packs.astro must expose aria-busy while preparing ZIP');
  assert.ok(packsSrc.includes('pagehide'), 'packs.astro must abort in-flight fetches and flush URLs on pagehide');

  // 2. motivation/2027-goals.astro: snapshot draw, safe image validation, max-width text guard, safe download & pagehide cleanup
  const goalsSrc = read('src/pages/motivation/2027-goals.astro');
  assert.doesNotMatch(goalsSrc, /URL\.createObjectURL\(/, '2027-goals.astro must route PNG exports through triggerSafeBlobDownload');
  assert.ok(goalsSrc.includes('parseExportDimensions('), '2027-goals.astro must validate export dimensions safely');
  assert.ok(goalsSrc.includes('sanitizeGoalText('), '2027-goals.astro must enforce text length/control-char limits on hash restore');
  assert.ok(goalsSrc.includes('sanitizeSafeUrl('), '2027-goals.astro must validate background image URLs');
  assert.ok(goalsSrc.includes('validateDecodedImageDimensions('), '2027-goals.astro must guard decoded background dimensions');
  assert.ok(goalsSrc.includes('triggerSafeBlobDownload('), '2027-goals.astro must route PNG downloads through triggerSafeBlobDownload');
  assert.ok(goalsSrc.includes('revokePendingDownloadUrls('), '2027-goals.astro must flush pending download URLs on pagehide');
  assert.ok(goalsSrc.includes('releaseCanvas('), '2027-goals.astro must release offscreen export canvas in finally');
  assert.ok(goalsSrc.includes('yieldToMain('), '2027-goals.astro must yield before offscreen PNG render');
  assert.ok(goalsSrc.includes("'aria-busy'"), '2027-goals.astro must expose aria-busy while exporting');
  assert.ok(goalsSrc.includes('pagehide'), '2027-goals.astro must clean up timers/caches/URLs on pagehide');
  assert.match(goalsSrc, /const draw = async \([^)]*snapshot:/, '2027-goals.astro draw() must accept an immutable snapshot parameter');

  // 3. motivation/year-progress.astro: drawToken race guard, snapshot draw, UTC progress metrics, safe download & pagehide cleanup
  const ypSrc = read('src/pages/motivation/year-progress.astro');
  assert.doesNotMatch(ypSrc, /URL\.createObjectURL\(/, 'year-progress.astro must route PNG exports through triggerSafeBlobDownload');
  assert.ok(ypSrc.includes('drawToken'), 'year-progress.astro must guard async font-load preview draws with drawToken');
  assert.ok(ypSrc.includes('computeYearProgressMetrics('), 'year-progress.astro must compute calendar metrics with UTC helper');
  assert.ok(ypSrc.includes('parseExportDimensions('), 'year-progress.astro must validate export dimensions safely');
  assert.ok(ypSrc.includes('sanitizeGoalText('), 'year-progress.astro must enforce goal text limits on hash restore');
  assert.ok(ypSrc.includes('triggerSafeBlobDownload('), 'year-progress.astro must route PNG downloads through triggerSafeBlobDownload');
  assert.ok(ypSrc.includes('revokePendingDownloadUrls('), 'year-progress.astro must flush pending download URLs on pagehide');
  assert.ok(ypSrc.includes('releaseCanvas('), 'year-progress.astro must release offscreen export canvas in finally');
  assert.ok(ypSrc.includes('yieldToMain('), 'year-progress.astro must yield before offscreen PNG render');
  assert.ok(ypSrc.includes("'aria-busy'"), 'year-progress.astro must expose aria-busy while exporting');
  assert.ok(ypSrc.includes('pagehide'), 'year-progress.astro must clean up timers/URLs on pagehide');
  assert.match(ypSrc, /const draw = async \([^)]*snapshot:/, 'year-progress.astro draw() must accept an immutable snapshot parameter');

  // 4. privacy.astro: safe JSON export download, pagehide cleanup, and aria-busy guards
  const privSrc = read('src/pages/privacy.astro');
  assert.doesNotMatch(privSrc, /URL\.createObjectURL\(/, 'privacy.astro must route JSON export through triggerSafeBlobDownload');
  assert.ok(privSrc.includes('triggerSafeBlobDownload('), 'privacy.astro must route JSON export through triggerSafeBlobDownload');
  assert.ok(privSrc.includes('revokePendingDownloadUrls'), 'privacy.astro must flush pending download URLs on pagehide');
  assert.ok(privSrc.includes("'aria-busy'"), 'privacy.astro must expose aria-busy on async clear/export buttons');
  assert.ok(privSrc.includes('pagehide'), 'privacy.astro must register pagehide cleanup');

  // 5. Global codebase guard: no raw URL.createObjectURL anywhere in src/ outside central lifecycle helpers
  const allowedRawObjectUrlFiles = new Set([
    'src/lib/tool-hardening.ts',
    'src/scripts/pixel-preview.ts',
  ]);
  const offenders = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(ts|astro|mjs|js)$/.test(entry.name)) {
        const rel = path.relative(ROOT, full).replace(/\\/g, '/');
        if (allowedRawObjectUrlFiles.has(rel)) continue;
        const text = fs.readFileSync(full, 'utf8');
        // Strip single-line JSDoc/comment mentions like "before calling URL.createObjectURL()"
        const codeOnly = text
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/\/\/[^\n]*/g, '');
        if (/\bURL\.createObjectURL\s*\(/.test(codeOnly)) {
          offenders.push(rel);
        }
      }
    }
  };
  walk(path.join(ROOT, 'src'));
  assert.deepEqual(
    offenders,
    [],
    `Found raw URL.createObjectURL() outside central lifecycle helpers: ${offenders.join(', ')}`,
  );
});
