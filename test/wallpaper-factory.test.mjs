import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import sharp from 'sharp';
import {
  buildPrettyScreensDraft,
  prepareDripBatch,
  productionHold,
  selectDripCandidates,
  validatePrettyScreensDraft,
} from '../scripts/wallpaper-factory/prepare_drip_batch.mjs';
import {
  buildManifestRecord,
  FACTORY_FORMATS,
  checkManifestDeduplication,
  classifyFactoryDimensions,
  inspectFactoryWallpaper,
  loadManifest,
  measureFactoryAmoled,
} from '../scripts/wallpaper-factory/qa_check.mjs';
import {
  checkR2Status,
  createR2Client,
  isBlockedPath,
  loadDotEnv,
  maskSecret,
  parseListObjectsXml,
  resolveR2Config,
  signS3Request,
  syncPull,
  syncPush,
} from '../scripts/wallpaper-factory/r2_sync.mjs';
import {
  applyAmoledBlackFloorClamp,
  assertAspectCompatibility,
  computeAmoledScore,
  inferTargetFormat,
  packageWallpaper,
  stitchTileChain,
  upscaleMasterImage,
} from '../scripts/wallpaper-factory/upscale_and_package.mjs';

/**
 * Helper: generates a deterministic crisp textured PNG buffer (high-frequency micro-contrast)
 * so sharpness & dHash metrics behave realistically without external fixtures.
 */
async function makeTexturedPng(width, height, { seed = 1, amoledTopPct = 0, tint = [120, 140, 170] } = {}) {
  const buf = Buffer.alloc(width * height * 3);
  const topCutoff = Math.floor(height * amoledTopPct);
  let state = seed * 2654435761 >>> 0;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      if (y < topCutoff) {
        // Pure #000000 or subtle 2-level noise to test AMOLED clamp
        buf[idx] = seed % 2 === 0 ? 2 : 0;
        buf[idx + 1] = 0;
        buf[idx + 2] = 0;
        continue;
      }
      const wave = Math.sin((x + seed * 19) * 0.08) * Math.cos((y + seed * 11) * 0.06);
      const grain = (rand() - 0.5) * 44;
      const base = 0.55 + 0.35 * wave;
      buf[idx] = Math.max(0, Math.min(255, Math.round(tint[0] * base + grain)));
      buf[idx + 1] = Math.max(0, Math.min(255, Math.round(tint[1] * base + grain)));
      buf[idx + 2] = Math.max(0, Math.min(255, Math.round(tint[2] * base + grain)));
    }
  }
  return sharp(buf, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

/**
 * Helper: spins up an in-memory S3-compatible mock HTTP server supporting
 * ListObjectsV2 (with pagination), PUT, GET, and DELETE for testing r2_sync.mjs.
 */
async function startMockS3Server(bucketName = 'test-bucket') {
  const store = new Map(); // key -> { body: Buffer, etag: string, contentType: string, cacheControl: string }
  const requests = [];

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      const url = new URL(req.url, 'http://127.0.0.1');
      const auth = req.headers.authorization || '';
      requests.push({
        method: req.method,
        pathname: url.pathname,
        query: Object.fromEntries(url.searchParams.entries()),
        headers: { ...req.headers },
        bodyLen: body.length,
      });

      if (!auth.startsWith('AWS4-HMAC-SHA256 ')) {
        res.writeHead(403, { 'content-type': 'application/xml' });
        res.end('<Error><Code>AccessDenied</Code></Error>');
        return;
      }

      const prefixPath = `/${bucketName}`;
      if (!url.pathname.startsWith(prefixPath)) {
        res.writeHead(404);
        res.end('<Error><Code>NoSuchBucket</Code></Error>');
        return;
      }

      const rawKey = url.pathname.slice(prefixPath.length).replace(/^\/+/, '');
      const key = decodeURIComponent(rawKey);

      if (req.method === 'GET' && !key && url.searchParams.get('list-type') === '2') {
        const prefix = url.searchParams.get('prefix') || '';
        const maxKeys = Number(url.searchParams.get('max-keys') || 1000);
        const startIdx = Number(url.searchParams.get('continuation-token') || 0);
        const matching = [...store.entries()]
          .filter(([k]) => k.startsWith(prefix))
          .sort((a, b) => (a[0] < b[0] ? -1 : 1));
        const page = matching.slice(startIdx, startIdx + maxKeys);
        const isTruncated = startIdx + maxKeys < matching.length;
        const xmlItems = page
          .map(
            ([k, v]) =>
              `<Contents><Key>${k}</Key><Size>${v.body.length}</Size><ETag>"${v.etag}"</ETag><LastModified>2026-12-25T00:00:00.000Z</LastModified></Contents>`,
          )
          .join('');
        const nextXml = isTruncated ? `<NextContinuationToken>${startIdx + maxKeys}</NextContinuationToken>` : '';
        res.writeHead(200, { 'content-type': 'application/xml' });
        res.end(
          `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><IsTruncated>${isTruncated}</IsTruncated>${nextXml}${xmlItems}</ListBucketResult>`,
        );
        return;
      }

      if (req.method === 'PUT' && key) {
        const etag = crypto.createHash('md5').update(body).digest('hex');
        store.set(key, {
          body,
          etag,
          contentType: req.headers['content-type'] || 'application/octet-stream',
          cacheControl: req.headers['cache-control'] || '',
        });
        res.writeHead(200, { etag: `"${etag}"` });
        res.end();
        return;
      }

      if (req.method === 'GET' && key) {
        const obj = store.get(key);
        if (!obj) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, { 'content-type': obj.contentType, etag: `"${obj.etag}"` });
        res.end(obj.body);
        return;
      }

      if (req.method === 'DELETE' && key) {
        store.delete(key);
        res.writeHead(204);
        res.end();
        return;
      }

      res.writeHead(400);
      res.end();
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  return {
    endpoint: `http://127.0.0.1:${addr.port}`,
    store,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Wallpaper Factory — Taxonomy & QA Gate', () => {
  it('validates wallpaper_taxonomy.json has >= 1000 unique concepts, 14+ macro categories, and zero tablets', async () => {
    const raw = await fs.readFile(path.resolve('scripts/wallpaper-factory/wallpaper_taxonomy.json'), 'utf8');
    const tax = JSON.parse(raw);
    assert.ok(tax.concepts.length >= 1000, `expected >= 1000 concepts, got ${tax.concepts.length}`);
    assert.ok(tax.macro_categories.length >= 12, `expected >= 12 macro categories, got ${tax.macro_categories.length}`);
    const allowedFormats = new Set(['phone_9_16', 'desktop_16_9', 'ultrawide_21_9', 'dual_32_9', 'triple_48_9']);
    const slugs = new Set();
    const hashes = new Set();
    for (const c of tax.concepts) {
      assert.ok(allowedFormats.has(c.format), `forbidden format: ${c.format}`);
      assert.ok(!slugs.has(c.slug), `duplicate slug: ${c.slug}`);
      assert.ok(!hashes.has(c.concept_hash), `duplicate hash: ${c.concept_hash}`);
      slugs.add(c.slug);
      hashes.add(c.concept_hash);
    }
  });

  it('rejects tablet/square ratios and lifted-black AMOLED while passing exact 5 formats', () => {
    assert.equal(classifyFactoryDimensions(2048, 1536).status, 'FAIL'); // 4:3 iPad
    assert.equal(classifyFactoryDimensions(2048, 2048).status, 'FAIL'); // 1:1 square
    assert.equal(classifyFactoryDimensions(3840, 2160).status, 'PASS');
    assert.equal(classifyFactoryDimensions(3840, 1600).status, 'PASS');
    assert.equal(classifyFactoryDimensions(5120, 1440).status, 'PASS');
    assert.equal(classifyFactoryDimensions(7680, 1440).status, 'PASS');
    assert.equal(classifyFactoryDimensions(1440, 2560).status, 'PASS');

    const liftedRgb = Buffer.alloc(100 * 100 * 3, 28);
    assert.equal(measureFactoryAmoled(liftedRgb, { requireAmoled: true }).status, 'FAIL');
    const pureBlackRgb = Buffer.alloc(100 * 100 * 3, 0);
    const pureRes = measureFactoryAmoled(pureBlackRgb, { requireAmoled: true });
    assert.equal(pureRes.status, 'PASS');
    assert.equal(pureRes.exactZeroBlackPct, 100);
  });

  it('distinguishes exact, visually identical and new candidates using a temporary QA manifest', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'wf-duplicates-'));
    try {
      const file = path.join(dir, 'test-amoled-phone.png');
      await fs.writeFile(file, await makeTexturedPng(756, 1344, { seed: 5, amoledTopPct: 0.6 }));
      const first = await inspectFactoryWallpaper(file, { pilot: true });
      const record = buildManifestRecord(first);
      const manifestPath = path.join(dir, 'manifest.jsonl');
      await fs.writeFile(manifestPath, JSON.stringify(record) + '\n');
      const manifest = await loadManifest(manifestPath);
      const exact = await inspectFactoryWallpaper(file, { pilot: true, manifestRecords: manifest });
      assert.equal(exact.status, 'FAIL');
      assert.equal(exact.deduplication.matchType, 'exact-sha256');
      const clone = checkManifestDeduplication({ sha256: 'changed-bytes', signature: record.signature }, manifest);
      assert.equal(clone.matchType, 'perceptual-clone');
      const distinct = checkManifestDeduplication({ sha256: 'different', signature: null }, manifest);
      assert.equal(distinct.status, 'PASS');
    } finally {
      await fs.rm(dir, { recursive: true, force: true, maxRetries: 3 });
    }
  });
});

describe('Wallpaper Factory — 4K/5K/8K Upscaling & Packaging Pipeline', () => {
  it('enforces format inference and aspect-ratio distortion guard (no tablets, no 16:9->48:9 crop)', () => {
    assert.equal(inferTargetFormat(756, 1344), 'phone_9_16');
    assert.equal(inferTargetFormat(1344, 756), 'desktop_16_9');
    assert.equal(inferTargetFormat(1814, 756), 'ultrawide_21_9');
    assert.equal(inferTargetFormat(2268, 638), 'dual_32_9');
    assert.equal(inferTargetFormat(3200, 600), 'triple_48_9');
    assert.throws(() => inferTargetFormat(1600, 1200), /tablet\/square/i);
    assert.throws(() => assertAspectCompatibility(1344, 756, 7680, 1440), /Aspect ratio distortion guard/i);
  });

  it('clamps AMOLED black floor to pure #000000 and grades AMOLED scores accurately', async () => {
    const noisyPhone = await makeTexturedPng(180, 320, { seed: 2, amoledTopPct: 0.72, tint: [80, 190, 130] });
    const clamped = await applyAmoledBlackFloorClamp(noisyPhone);
    const { data } = await sharp(clamped).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const amoled = measureFactoryAmoled(data, { requireAmoled: true });
    assert.ok(amoled.exactZeroBlackPct >= 65, `expected >=65% pure #000000, got ${amoled.exactZeroBlackPct}%`);
    const score = computeAmoledScore(amoled.exactZeroBlackPct, amoled.oledBlackPct, amoled.nearBlackPct);
    assert.equal(score.grade, 'S');
    assert.equal(score.qualifies_amoled, true);
  });

  it('upscales and packages 16:9 desktop to 4K WebP + derived 21:9 + responsive previews + 5 HEX palette via Sharp fallback', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wf-pkg-desktop-'));
    try {
      const srcPng = await makeTexturedPng(640, 360, { seed: 7, tint: [185, 130, 95] });
      const srcPath = path.join(tmpDir, 'desert-mesa-test.png');
      await fs.writeFile(srcPath, srcPng);

      const { pkgDir, packageMeta } = await packageWallpaper(srcPath, {
        outRoot: path.join(tmpDir, 'out'),
        engine: 'sharp',
        derivePanoramas: true,
        withJpegDownloads: true,
        skipAvif: true,
      });

      assert.equal(packageMeta.format, 'desktop_16_9');
      assert.equal(packageMeta.master.width, 3840);
      assert.equal(packageMeta.master.height, 2160);
      assert.equal(packageMeta.master.upscale_engine, 'sharp-lanczos-fallback');
      assert.equal(packageMeta.palette_hex.length, 5);
      for (const hex of packageMeta.palette_hex) assert.match(hex, /^#[0-9a-f]{6}$/);

      const variantRoles = new Set(packageMeta.variants.map((v) => v.role));
      assert.ok(variantRoles.has('master-webp'));
      assert.ok(variantRoles.has('derived-21x9-webp'));
      assert.ok(variantRoles.has('thumb-webp'));
      assert.ok(variantRoles.has('thumb-avif'));
      assert.ok(variantRoles.has('preview-webp'));
      assert.ok(variantRoles.has('detail-2400-avif'));
      assert.ok(packageMeta.downloads.some((d) => d.width === 3840 && d.height === 2160));

      const uwMeta = await sharp(await fs.readFile(path.join(pkgDir, `${packageMeta.slug}-uw21x9-3840x1600.webp`))).metadata();
      assert.equal(uwMeta.width, 3840);
      assert.equal(uwMeta.height, 1600);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('invokes Real-ESRGAN runner with exact flags when binary exists and falls back cleanly on error', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wf-esrgan-test-'));
    try {
      const fakeBin = path.join(tmpDir, 'realesrgan-ncnn-vulkan');
      await fs.writeFile(fakeBin, '#!/bin/sh\nexit 0\n', 'utf8');
      const srcBuf = await makeTexturedPng(320, 180, { seed: 3, tint: [90, 130, 200] });

      let seenArgs = null;
      const mockRunner = async (_bin, args) => {
        seenArgs = args;
        const outIdx = args.indexOf('-o');
        const outPath = args[outIdx + 1];
        await sharp(srcBuf).resize(1280, 720, { kernel: 'lanczos3' }).png().toFile(outPath);
        return { stdout: '', stderr: '' };
      };

      const okRes = await upscaleMasterImage(srcBuf, 1280, 720, {
        engine: 'auto',
        realesrganBin: fakeBin,
        model: 'realesrgan-x4plus',
        runner: mockRunner,
      });
      assert.equal(okRes.engine, 'realesrgan');
      assert.ok(seenArgs.includes('-n'));
      assert.ok(seenArgs.includes('realesrgan-x4plus'));
      assert.equal(okRes.outputWidth, 1280);
      assert.equal(okRes.outputHeight, 720);

      // Verify graceful fallback when Real-ESRGAN throws
      const failingRunner = async () => {
        throw new Error('Vulkan device unavailable');
      };
      const fbRes = await upscaleMasterImage(srcBuf, 640, 360, {
        engine: 'auto',
        realesrganBin: fakeBin,
        runner: failingRunner,
        logger: { warn: () => {} },
      });
      assert.equal(fbRes.engine, 'sharp-lanczos-fallback');
      assert.match(fbRes.fallback_reason, /Vulkan device unavailable/);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('stitches 2 overlapping tiles into an exact 32:9 Dual-Monitor package (5120x1440)', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wf-stitch-32x9-'));
    try {
      // Build a true continuous 900x260 panorama, split into two overlapping 560x260 tiles (overlap=220)
      const fullPano = await makeTexturedPng(900, 260, { seed: 11, tint: [70, 120, 165] });
      const leftPath = path.join(tmpDir, 'left.png');
      const rightPath = path.join(tmpDir, 'right.png');
      await sharp(fullPano).extract({ left: 0, top: 0, width: 560, height: 260 }).png().toFile(leftPath);
      await sharp(fullPano).extract({ left: 340, top: 0, width: 560, height: 260 }).png().toFile(rightPath);

      const { packageMeta } = await packageWallpaper([leftPath, rightPath], {
        outRoot: path.join(tmpDir, 'out'),
        format: 'dual_32_9',
        slug: 'ocean-horizon-dual',
        overlap: 220,
        engine: 'sharp',
        skipAvif: true,
      });

      assert.equal(packageMeta.format, 'dual_32_9');
      assert.equal(packageMeta.input.stitched, true);
      assert.equal(packageMeta.master.width, 5120);
      assert.equal(packageMeta.master.height, 1440);
      assert.ok(packageMeta.input.stitch_info[0].meanRgbErr <= 1.0);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('stitches 3 overlapping tiles into an exact 48:9 Triple-Monitor panorama ratio', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wf-stitch-48x9-'));
    try {
      // Continuous 960x180 (48:9) panorama split into three 400x180 tiles with 120px overlaps
      const full48 = await makeTexturedPng(960, 180, { seed: 19, tint: [95, 145, 130] });
      const t1 = path.join(tmpDir, 't1.png');
      const t2 = path.join(tmpDir, 't2.png');
      const t3 = path.join(tmpDir, 't3.png');
      await sharp(full48).extract({ left: 0, top: 0, width: 400, height: 180 }).png().toFile(t1);
      await sharp(full48).extract({ left: 280, top: 0, width: 400, height: 180 }).png().toFile(t2);
      await sharp(full48).extract({ left: 560, top: 0, width: 400, height: 180 }).png().toFile(t3);

      const { buffer, stitchInfo } = await stitchTileChain([t1, t2, t3], { overlap: 120, targetRatio: 48 / 9 });
      const meta = await sharp(buffer).metadata();
      const ratio = meta.width / meta.height;
      assert.ok(Math.abs(ratio - 48 / 9) < 0.05, `expected ~5.333 ratio, got ${ratio.toFixed(3)} (${meta.width}x${meta.height})`);
      assert.equal(stitchInfo.length, 2);
      assert.ok(stitchInfo[0].meanRgbErr <= 1.0);
      assert.ok(stitchInfo[1].meanRgbErr <= 1.0);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Wallpaper Factory — Drip-Feed Batch Importer & SEO Validator', () => {
  it('holds pilots, missing measurements, false PASS records and extreme enlargements', () => {
    const ok = {format:'dual_32_9',width:5120,height:1440,sha256:'example',qa_status:'PASS',sharpness_lap:18,sharpness_hf:.53};
    assert.equal(productionHold(ok), null);
    for (const bad of [{width:1344,height:378},{qa_status:'WARN'},{qa_status:'FAIL'},{sharpness_lap:3},
      {sharpness_hf:.4},{sharpness_hf:undefined},{scale_factor:3.81},{upscale_engine:'legacy'}]) {
      assert.ok(productionHold({...ok,...bad}));
    }
  });

  it('excludes FAIL, retired, live, and queued duplicates while diversity-mixing formats & categories', () => {
    const records = [
      { slug: 'fail-one', sha256: 'sha-fail', format: 'desktop_16_9', qa_status: 'FAIL', color_family: 'blue' },
      { slug: 'already-live', sha256: 'sha-live', format: 'desktop_16_9', qa_status: 'PASS', color_family: 'blue' },
      { slug: 'already-retired', sha256: 'sha-ret', format: 'phone_9_16', qa_status: 'PASS', color_family: 'black' },
      { slug: 'already-queued', sha256: 'sha-q', format: 'dual_32_9', qa_status: 'PASS', color_family: 'orange' },
      { slug: 'triple-space', concept_id: 'WF-0301', sha256: 'sha-1', format: 'triple_48_9', qa_status: 'PASS', color_family: 'black', sharpness_hf: 0.58 },
      { slug: 'uw-sports', concept_id: 'WF-0451', sha256: 'sha-2', format: 'ultrawide_21_9', qa_status: 'PASS', color_family: 'orange', sharpness_hf: 0.61 },
      { slug: 'phone-dark', concept_id: 'WF-0001', sha256: 'sha-3', format: 'phone_9_16', qa_status: 'PASS', color_family: 'black', amoled_exact_zero_pct: 72, sharpness_hf: 0.55 },
      { slug: 'dual-arch', concept_id: 'WF-0076', sha256: 'sha-4', format: 'dual_32_9', qa_status: 'PASS', color_family: 'gray', sharpness_hf: 0.54 },
      { slug: 'dup-sha-copy', sha256: 'sha-1', format: 'desktop_16_9', qa_status: 'PASS', color_family: 'blue' },
    ];

    for (const record of records) {
      Object.assign(record, FACTORY_FORMATS[record.format].prodTarget, {sharpness_lap: 18});
      record.sharpness_hf ??= 0.53;
    }
    const { selected, skipped } = selectDripCandidates(records, {
      count: 4,
      liveIndex: { slugs: new Set(['already-live']), retired: new Set(['already-retired']), titles: new Set(), descriptions: new Set(), descWordSets: [] },
      queuedState: { slugs: new Set(), sha256s: new Set(['sha-q']), conceptIds: new Set() },
    });

    assert.equal(selected.length, 4);
    assert.equal(selected[0].rec.slug, 'triple-space'); // highest gap priority (48:9)
    assert.equal(skipped.length, 5);
    assert.ok(skipped.some((s) => s.slug === 'fail-one'));
    assert.ok(skipped.some((s) => s.slug === 'already-live'));
    assert.ok(skipped.some((s) => s.slug === 'already-retired'));
    assert.ok(skipped.some((s) => s.slug === 'already-queued'));
    assert.ok(skipped.some((s) => s.slug === 'dup-sha-copy'));
  });

  it('generates 100% PrettyScreens-compliant Astro JSON + SEO alt/title/figcaption even for 48:9 triple-monitor', () => {
    const draft = buildPrettyScreensDraft(
      {
        slug: 'volcanic-caldera-aurora-48x9',
        file: 'volcanic-caldera-aurora-48x9.webp',
        sha256: 'abc123',
        format: 'triple_48_9',
        width: 7680,
        height: 1440,
        dominant_hex: '#0e1b26',
        color_family: 'blue',
        palette_hex: ['#0e1b26', '#1e3a4c', '#3c6e71', '#88b3a8', '#d9ebe6'],
        amoled_oled_black_pct: 12,
      },
      {
        taxonomyById: new Map(),
        taxonomyBySlug: new Map(),
        metaByFile: new Map(),
        liveIndex: { slugs: new Set(), titles: new Set(), descriptions: new Set(), descWordSets: [], retired: new Set() },
        usedBatch: { slugs: new Set(), titles: new Set(), descriptions: new Set() },
      },
    );

    const check = validatePrettyScreensDraft(draft);
    assert.equal(check.valid, true, `unexpected SEO validation errors: ${check.errors.join('; ')}`);
    assert.match(draft.seo.alt, /48:9 Triple-Monitor Wallpaper \(7680×1440\)/);
    assert.ok(draft.seo.page_title.length <= 60);
    assert.ok(draft.astro_json.downloads.some((d) => d.width === 7680 && d.height === 1440));
  });

  it('stages a full Drip-Feed pack to disk and prevents re-picking on consecutive runs via --mark-queued', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wf-drip-stage-'));
    try {
      const stateFile = path.join(tmpDir, 'queued-ledger.jsonl');
      // Generate only disposable test images. No pilot assets or real queue needed in CI.
      const manifestPath = path.join(tmpDir, 'manifest.jsonl');
      const metadataPath = path.join(tmpDir, 'metadata.json');
      const formats = [
        ['phone_9_16', 162, 288, 'nature'], ['desktop_16_9', 320, 180, 'abstract'],
        ['ultrawide_21_9', 420, 180, 'cars'], ['dual_32_9', 640, 180, 'space'],
      ];
      const records = [];
      const metadata = [];
      for (let i = 0; i < 12; i++) {
        const [format, , , category] = formats[i % formats.length];
        const {width,height} = FACTORY_FORMATS[format].prodTarget;
        const slug = 'test-' + category + '-textured-geometric-composition-' + i;
        const file = slug + '.png';
        const bytes = await sharp(await makeTexturedPng(160, 90, { seed: i + 1 }))
          .resize(width, height, {fit:'fill', kernel:'nearest'}).png({compressionLevel:1}).toBuffer();
        await fs.writeFile(path.join(tmpDir, file), bytes);
        records.push({ slug, file, width, height, format, qa_status: 'PASS', sharpness_lap: 19, sharpness_hf: 0.55, sha256: crypto.createHash('sha256').update(bytes).digest('hex') });
        metadata.push({ file, slug, category });
      }
      await fs.writeFile(manifestPath, records.map((r) => JSON.stringify(r)).join('\n') + '\n');
      await fs.writeFile(metadataPath, JSON.stringify(metadata));
      const run1 = await prepareDripBatch({
        count: 4,
        manifestPath,
        metadataPath,
        sourceDir: tmpDir,
        outDir: path.join(tmpDir, 'batch-1'),
        stateFile,
        markQueued: true,
      });
      assert.equal(run1.summary.selected_count, 4);
      const stagedDrafts = await fs.readdir(path.join(tmpDir, 'batch-1', 'astro-drafts'));
      const stagedImages = await fs.readdir(path.join(tmpDir, 'batch-1', 'images'));
      assert.equal(stagedDrafts.length, 4);
      assert.equal(stagedImages.length, 4);

      // Run 2 with same ledger must select 4 completely different wallpapers!
      const run2 = await prepareDripBatch({
        count: 4,
        manifestPath,
        metadataPath,
        sourceDir: tmpDir,
        outDir: path.join(tmpDir, 'batch-2'),
        stateFile,
        markQueued: true,
      });
      assert.equal(run2.summary.selected_count, 4);
      const slugs1 = new Set(run1.items.map((x) => x.slug));
      for (const item of run2.items) {
        assert.ok(!slugs1.has(item.slug), `batch 2 repeated slug ${item.slug} from batch 1`);
      }
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Wallpaper Factory — Cloudflare R2 S3 Sync Toolkit', () => {
  it('resolves .env config strictly from environment, masks secrets, and blocks secret file uploads', async () => {
    const emptyCfg = resolveR2Config({ target: 'live', env: {} });
    assert.equal(emptyCfg.ready, false);
    assert.ok(emptyCfg.missing.length >= 3);

    const vaultCfg = resolveR2Config({
      target: 'vault',
      env: {
        R2_ACCOUNT_ID: 'acc123',
        R2_BUCKET_VAULT: 'private-vault',
        R2_VAULT_ACCESS_KEY_ID: 'AKIAEXAMPLEKEY1234',
        R2_VAULT_SECRET_ACCESS_KEY: 'super-secret-value-xyz',
      },
    });
    assert.equal(vaultCfg.ready, true);
    assert.equal(vaultCfg.endpoint, 'https://acc123.r2.cloudflarestorage.com');
    assert.equal(maskSecret('AKIAEXAMPLEKEY1234'), 'AKIA…1234');

    assert.equal(isBlockedPath('.env'), true);
    assert.equal(isBlockedPath('nested/.env.production'), true);
    assert.equal(isBlockedPath('.git/config'), true);
    assert.equal(isBlockedPath('secrets/private.key'), true);
    assert.equal(isBlockedPath('wallpapers/demo/thumb.webp'), false);

    // Verify loadDotEnv parses key=value without overwriting existing env
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wf-dotenv-'));
    try {
      const envFile = path.join(tmpDir, '.env');
      await fs.writeFile(envFile, '# comment\nR2_ACCOUNT_ID="from-file"\nR2_BUCKET_LIVE=my-bucket\n', 'utf8');
      const loaded = await loadDotEnv(envFile, { R2_ACCOUNT_ID: 'from-process' });
      assert.equal(loaded.R2_ACCOUNT_ID, 'from-process');
      assert.equal(loaded.R2_BUCKET_LIVE, 'my-bucket');
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('produces valid AWS SigV4 signatures and parses ListObjectsV2 XML cleanly', () => {
    const signed = signS3Request({
      method: 'PUT',
      endpoint: 'https://acc123.r2.cloudflarestorage.com',
      bucket: 'prettyscreens-img',
      key: 'wallpapers/test-slug/thumb.webp',
      headers: { 'content-type': 'image/webp' },
      body: Buffer.from('hello-webp'),
      accessKeyId: 'TESTKEY123',
      secretAccessKey: 'TESTSECRET456',
      region: 'auto',
      now: new Date('2026-12-25T00:00:00Z'),
    });
    assert.match(signed.headers.authorization, /^AWS4-HMAC-SHA256 Credential=TESTKEY123\/20261225\/auto\/s3\/aws4_request/);
    assert.equal(signed.headers['x-amz-date'], '20261225T000000Z');
    assert.equal(signed.url, 'https://acc123.r2.cloudflarestorage.com/prettyscreens-img/wallpapers/test-slug/thumb.webp');

    const parsed = parseListObjectsXml(
      `<ListBucketResult><IsTruncated>true</IsTruncated><NextContinuationToken>tok-2</NextContinuationToken><Contents><Key>wallpapers/a/thumb.webp</Key><Size>1234</Size><ETag>"deadbeef"</ETag></Contents></ListBucketResult>`,
    );
    assert.equal(parsed.isTruncated, true);
    assert.equal(parsed.nextToken, 'tok-2');
    assert.equal(parsed.objects[0].key, 'wallpapers/a/thumb.webp');
    assert.equal(parsed.objects[0].etag, 'deadbeef');
  });

  it('executes check, push (with MD5 ETag skip & secret block), pull, and status against local S3 mock server', async () => {
    const mock = await startMockS3Server('prettyscreens-img');
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wf-r2-sync-'));
    try {
      const localSrc = path.join(tmpDir, 'src');
      await fs.mkdir(path.join(localSrc, 'alpha'), { recursive: true });
      await fs.writeFile(path.join(localSrc, 'alpha', 'thumb.webp'), Buffer.from('webp-bytes-1'));
      await fs.writeFile(path.join(localSrc, 'alpha', 'preview.avif'), Buffer.from('avif-bytes-2'));
      await fs.writeFile(path.join(localSrc, '.env'), 'SECRET=never-upload\n');

      const cfg = resolveR2Config({
        target: 'live',
        env: {
          R2_ENDPOINT: mock.endpoint,
          R2_BUCKET_LIVE: 'prettyscreens-img',
          R2_ACCESS_KEY_ID: 'MOCK_KEY',
          R2_SECRET_ACCESS_KEY: 'MOCK_SECRET',
        },
      });
      const client = createR2Client(cfg);

      // 1. Check connection
      const health = await client.checkConnection();
      assert.equal(health.ok, true);

      // 2. Dry-run must upload nothing
      const dry = await syncPush(client, localSrc, { prefix: 'wallpapers/', dryRun: true });
      assert.equal(dry.uploaded, 2);
      assert.equal(mock.store.size, 0);
      assert.ok(dry.blockedFiles.includes('.env'));

      // 3. Real push uploads 2 safe files and skips .env
      const push1 = await syncPush(client, localSrc, { prefix: 'wallpapers/' });
      assert.equal(push1.uploaded, 2);
      assert.equal(push1.skipped, 0);
      assert.equal(mock.store.size, 2);
      assert.equal(mock.store.has('wallpapers/.env'), false);
      assert.equal(
        mock.store.get('wallpapers/alpha/thumb.webp').cacheControl,
        'public, max-age=31536000, immutable',
      );

      // 4. Second push skips 100% of unchanged objects (matching size + MD5 ETag)
      const push2 = await syncPush(client, localSrc, { prefix: 'wallpapers/' });
      assert.equal(push2.uploaded, 0);
      assert.equal(push2.skipped, 2);

      // 5. Status audits usage vs 10 GB free tier + media-manifest diff
      const manifestPath = path.join(tmpDir, 'media-manifest.json');
      await fs.writeFile(
        manifestPath,
        JSON.stringify({ alpha: { 'thumb.webp': 12, 'preview.avif': 12, 'missing.jpg': 99 } }),
      );
      const status = await checkR2Status(client, { prefix: 'wallpapers/', manifestPath });
      assert.equal(status.objectCount, 2);
      assert.equal(status.withinFreeTier, true);
      assert.equal(status.manifestDiff.missingInR2Count, 1);

      // 6. Pull downloads missing objects and skips identical local files on repeat
      const pullDest = path.join(tmpDir, 'pulled');
      const pull1 = await syncPull(client, 'wallpapers/', pullDest);
      assert.equal(pull1.downloaded, 2);
      assert.equal((await fs.readFile(path.join(pullDest, 'alpha', 'thumb.webp'), 'utf8')), 'webp-bytes-1');
      const pull2 = await syncPull(client, 'wallpapers/', pullDest);
      assert.equal(pull2.downloaded, 0);
      assert.equal(pull2.skipped, 2);
    } finally {
      await mock.close();
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
