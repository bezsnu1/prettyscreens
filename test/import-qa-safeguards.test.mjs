import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import sharp from 'sharp';
import {
  checkSimilarity,
  computeSignature,
  loadCatalogSignatures,
} from '../scripts/similar-check.mjs';
import {
  classifyDimensions,
  inspectWallpaperFile,
} from '../scripts/qa-wallpaper.mjs';
import { processInboxBatch } from '../scripts/auto-inbox.mjs';
import { runProcessImage, validateSlugArg } from '../scripts/process-image.mjs';
import {
  analyzeFactoryBorders,
  checkManifestDeduplication,
  classifyFactoryDimensions,
  loadManifest,
  validateMetadataEntry,
} from '../scripts/wallpaper-factory/qa_check.mjs';
import {
  buildPrettyScreensDraft,
  loadQueuedState,
  prepareDripBatch,
  productionHold,
  selectDripCandidates,
  validatePrettyScreensDraft,
} from '../scripts/wallpaper-factory/prepare_drip_batch.mjs';

const execFileAsync = promisify(execFile);

/**
 * Generates a deterministic textured PNG buffer with controllable base colour and pattern.
 */
async function makePatternPng(width, height, { seed = 1, tint = [50, 120, 160], stripes = false } = {}) {
  const buf = Buffer.alloc(width * height * 3);
  let state = (seed * 2654435761) >>> 0;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      const inLeftCalm = width > height && x < width * 0.28;
      if (inLeftCalm) {
        const shade = Math.round((x / Math.max(1, width)) * 18);
        buf[idx] = Math.max(0, Math.min(255, tint[0] - 10 + shade));
        buf[idx + 1] = Math.max(0, Math.min(255, tint[1] - 10 + shade));
        buf[idx + 2] = Math.max(0, Math.min(255, tint[2] - 10 + shade));
        continue;
      }
      const wave = stripes
        ? (Math.floor(x / 16) % 2 === 0 ? 55 : -55)
        : Math.round(Math.sin((x + seed * 19) * 0.07) * 38 + Math.cos((y + seed * 13) * 0.05) * 30);
      const grain = Math.round((rand() - 0.5) * 36) + (((x ^ y) & 1) ? 20 : -20);
      buf[idx] = Math.max(0, Math.min(255, tint[0] + wave + grain));
      buf[idx + 1] = Math.max(0, Math.min(255, tint[1] + wave + grain));
      buf[idx + 2] = Math.max(0, Math.min(255, tint[2] + wave + grain));
    }
  }
  return sharp(buf, { raw: { width, height, channels: 3 } }).png({ compressionLevel: 1 }).toBuffer();
}

describe('Local duplicate control safeguards (temporary fixtures only)', () => {
  it('does not collide signature cache keys when different folders share basename, size, and mtime', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-cache-key-'));
    try {
      const contentDir = path.join(tmpDir, 'content');
      const publicRoot = path.join(tmpDir, 'public');
      const cacheDir = path.join(tmpDir, 'cache');
      await fs.mkdir(path.join(publicRoot, 'wallpapers', 'scene-a'), { recursive: true });
      await fs.mkdir(path.join(publicRoot, 'wallpapers', 'scene-b'), { recursive: true });
      await fs.mkdir(contentDir, { recursive: true });
      await fs.mkdir(cacheDir, { recursive: true });

      // Two visually opposite lossless PNGs forced to exact same file size by padding a tEXt/trailing comment?
      // Simpler: sharp reads raw TIFF (uncompressed) with identical byte size!
      const rawA = Buffer.alloc(160 * 90 * 3);
      const rawB = Buffer.alloc(160 * 90 * 3);
      for (let y = 0; y < 90; y++) {
        for (let x = 0; x < 160; x++) {
          const i = (y * 160 + x) * 3;
          // Scene A: bright warm gradient on left, dark blue on right
          rawA[i] = x < 80 ? 235 : 15;
          rawA[i + 1] = x < 80 ? 150 : 35;
          rawA[i + 2] = x < 80 ? 40 : 120;
          // Scene B: dark emerald top, bright magenta bottom
          rawB[i] = y < 45 ? 10 : 230;
          rawB[i + 1] = y < 45 ? 110 : 45;
          rawB[i + 2] = y < 45 ? 50 : 190;
        }
      }
      const tiffA = await sharp(rawA, { raw: { width: 160, height: 90, channels: 3 } })
        .tiff({ compression: 'none' })
        .toBuffer();
      const tiffB = await sharp(rawB, { raw: { width: 160, height: 90, channels: 3 } })
        .tiff({ compression: 'none' })
        .toBuffer();
      assert.equal(tiffA.length, tiffB.length, 'uncompressed TIFF fixtures must have identical byte size');

      const thumbA = path.join(publicRoot, 'wallpapers', 'scene-a', 'thumb.tiff');
      const thumbB = path.join(publicRoot, 'wallpapers', 'scene-b', 'thumb.tiff');
      await fs.writeFile(thumbA, tiffA);
      await fs.writeFile(thumbB, tiffB);
      const fixedTime = new Date('2026-12-26T12:00:00.000Z');
      await fs.utimes(thumbA, fixedTime, fixedTime);
      await fs.utimes(thumbB, fixedTime, fixedTime);

      await fs.writeFile(
        path.join(contentDir, 'scene-a.json'),
        JSON.stringify({ orientation: 'landscape', thumb: '/wallpapers/scene-a/thumb.tiff' }),
      );
      await fs.writeFile(
        path.join(contentDir, 'scene-b.json'),
        JSON.stringify({ orientation: 'landscape', thumb: '/wallpapers/scene-b/thumb.tiff' }),
      );

      const cachePath = path.join(cacheDir, 'sig-cache.json');
      // Run with concurrency 1 so scene-a populates cache before scene-b reads it
      const loaded = await loadCatalogSignatures({
        contentDir,
        publicRoot,
        cachePath,
        includeLocalFolders: false,
        concurrency: 1,
      });
      assert.equal(loaded.length, 2);

      const sigA = loaded.find((x) => x.slug === 'scene-a')?.sig;
      const sigB = loaded.find((x) => x.slug === 'scene-b')?.sig;
      assert.ok(sigA && sigB);
      assert.notDeepEqual(sigA.colors, sigB.colors, 'distinct thumb files in different folders must not share a cache key');

      // Matching scene-b against loaded catalog must find scene-b at distance 0 (not collide with scene-a)
      const res = await checkSimilarity(tiffB, { catalog: loaded });
      assert.equal(res.status, 'FAIL');
      assert.equal(res.closest?.slug, 'scene-b');
      assert.equal(res.closest?.distance, 0);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('forwards extraDirs and retiredPath through checkSimilarity and inspectWallpaperFile', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-sim-opts-'));
    try {
      const contentDir = path.join(tmpDir, 'content');
      const publicRoot = path.join(tmpDir, 'public');
      const rejectedDir = path.join(tmpDir, 'odrzucone');
      await fs.mkdir(path.join(publicRoot, 'wallpapers', 'retired-clone'), { recursive: true });
      await fs.mkdir(contentDir, { recursive: true });
      await fs.mkdir(rejectedDir, { recursive: true });

      const candPath = path.join(tmpDir, 'candidate-4k.png');
      const candPng = await makePatternPng(3840, 2160, { seed: 31, tint: [45, 115, 130] });
      await fs.writeFile(candPath, candPng);

      // Put an identical thumbnail in retired-clone AND mark it retired
      await sharp(candPng).resize(600, 338).webp({ quality: 80 }).toFile(path.join(publicRoot, 'wallpapers', 'retired-clone', 'thumb.webp'));
      await fs.writeFile(
        path.join(contentDir, 'retired-clone.json'),
        JSON.stringify({ orientation: 'landscape', thumb: '/wallpapers/retired-clone/thumb.webp' }),
      );
      const retiredPath = path.join(tmpDir, 'retired.json');
      await fs.writeFile(retiredPath, JSON.stringify(['retired-clone']));

      // When retiredPath is forwarded and no extraDirs match, retired-clone must be ignored -> PASS
      const passRes = await checkSimilarity(candPath, {
        contentDir,
        publicRoot,
        retiredPath,
        includeLocalFolders: false,
      });
      assert.equal(passRes.status, 'PASS', `retired entry should be excluded when retiredPath is forwarded, got ${JSON.stringify(passRes)}`);

      // Put a copy in rejectedDir and pass extraDirs -> must FAIL as rejected duplicate via inspectWallpaperFile
      await sharp(candPng).resize(640, 360).png().toFile(path.join(rejectedDir, 'previously-rejected.png'));
      const qaRes = await inspectWallpaperFile(candPath, {
        checkSimilar: true,
        contentDir,
        publicRoot,
        retiredPath,
        extraDirs: [{ dir: rejectedDir, source: 'rejected' }],
      });
      assert.equal(qaRes.status, 'FAIL');
      assert.equal(qaRes.similarity?.closest?.slug, 'previously-rejected');
      assert.equal(qaRes.similarity?.closest?.source, 'rejected');
      assert.match(qaRes.similarity?.reason || '', /"previously-rejected" \[rejected\]/i);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('flags duplicate slug in checkManifestDeduplication even when bytes differ', () => {
    const manifest = [
      { slug: 'obsidian-canyon-4k', sha256: 'aaa111', concept_id: 'WF-0100', signature: null },
    ];
    const dupSlug = checkManifestDeduplication(
      { slug: 'obsidian-canyon-4k', sha256: 'bbb222', conceptId: null, signature: null },
      manifest,
    );
    assert.equal(dupSlug.status, 'FAIL');
    assert.equal(dupSlug.matchType, 'duplicate-slug');
  });

  it('supports checkCatalog / --check-catalog in prepareDripBatch to skip live catalog clones', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-drip-cat-'));
    try {
      const clonePng = await makePatternPng(3840, 2160, { seed: 41, tint: [55, 110, 145] });
      const uniquePng = await makePatternPng(3840, 2160, { seed: 97, tint: [155, 95, 55], stripes: true });
      const cloneSig = await computeSignature(clonePng);
      const uniqueSig = await computeSignature(uniquePng);

      const cloneFile = path.join(tmpDir, 'clone-candidate.png');
      const uniqueFile = path.join(tmpDir, 'unique-candidate.png');
      await fs.writeFile(cloneFile, clonePng);
      await fs.writeFile(uniqueFile, uniquePng);

      const manifestPath = path.join(tmpDir, 'manifest.jsonl');
      const records = [
        {
          slug: 'clone-candidate',
          file: 'clone-candidate.png',
          format: 'desktop_16_9',
          width: 3840,
          height: 2160,
          qa_status: 'PASS',
          sharpness_lap: 20,
          sharpness_hf: 0.56,
          sha256: crypto.createHash('sha256').update(clonePng).digest('hex'),
          signature: cloneSig,
        },
        {
          slug: 'unique-candidate',
          file: 'unique-candidate.png',
          format: 'desktop_16_9',
          width: 3840,
          height: 2160,
          qa_status: 'PASS',
          sharpness_lap: 20,
          sharpness_hf: 0.56,
          sha256: crypto.createHash('sha256').update(uniquePng).digest('hex'),
          signature: uniqueSig,
        },
      ];
      await fs.writeFile(manifestPath, records.map((r) => JSON.stringify(r)).join('\n') + '\n');

      const res = await prepareDripBatch({
        count: 4,
        manifestPath,
        sourceDir: tmpDir,
        contentDir: path.join(tmpDir, 'empty-content'),
        retiredPath: path.join(tmpDir, 'missing-retired.json'),
        checkCatalog: true,
        catalogSignatures: [{ slug: 'live-identical-scene', source: 'live', orientation: 'landscape', sig: cloneSig }],
        dryRun: true,
      });

      assert.deepEqual(res.items.map((i) => i.slug), ['unique-candidate']);
      assert.ok(
        res.skipped.some((s) => s.slug === 'clone-candidate' && /similar|catalog/i.test(s.reason)),
        `expected clone-candidate to be skipped against live catalog, got ${JSON.stringify(res.skipped)}`,
      );

      // CLI must accept --check-catalog without failing with "Unknown option"
      const cli = await execFileAsync(process.execPath, [
        'scripts/wallpaper-factory/prepare_drip_batch.mjs',
        '--manifest', manifestPath,
        '--source-dir', tmpDir,
        '--check-catalog',
        '--dry-run',
        '--json',
      ]);
      const parsed = JSON.parse(cli.stdout);
      assert.ok(parsed.summary.selected_count >= 1);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Bad metadata validation safeguards (temporary fixtures only)', () => {
  it('validateMetadataEntry rejects non-string/blank titles, non-string descriptions, duplicate/empty tags, empty palette, TODO, invalid category/slug/format', () => {
    const valid = {
      slug: 'calm-basalt-coast-4k',
      format: 'desktop_16_9',
      title: 'Calm Basalt Coastline at Twilight Mist',
      description: 'Calm basalt coastline digital artwork in muted slate and silver twilight tones crafted for crisp 4K desktop displays and minimal workspaces.',
      category: 'nature',
      tags: ['basalt', 'coast', 'twilight', 'minimal', 'desktop'],
      colors_hex: ['#1a222b', '#4f6272'],
    };
    assert.equal(validateMetadataEntry(valid).status, 'PASS');

    const badCases = [
      { ...valid, title: 12345 },
      { ...valid, title: '                              ' },
      { ...valid, title: 'TODO Calm Basalt Coastline at Twilight' },
      { ...valid, description: 12345 },
      { ...valid, description: 'TODO fill description before publishing this calm minimalist artwork to desktop users.' },
      { ...valid, tags: ['', '', '', '', ''] },
      { ...valid, tags: ['dark', 'dark', 'dark', 'dark', 'dark'] },
      { ...valid, tags: ['dark', 123, 'calm', 'minimal', '4k'] },
      { ...valid, category: 'ipad' },
      { ...valid, category: 'motivation' },
      { ...valid, category: 123 },
      { ...valid, colors_hex: [] },
      { ...valid, slug: '../escape-slug' },
      { ...valid, format: 'tablet_4_3' },
    ];

    for (const bad of badCases) {
      const res = validateMetadataEntry(bad);
      assert.equal(res.status, 'FAIL', `expected FAIL for bad metadata ${JSON.stringify(bad)}, got ${JSON.stringify(res)}`);
    }
  });

  it('check-content.mjs validates malformed JSON, bad dates/dimensions/orientation/palette/downloads/tags/retired on temporary data', async () => {
    const { validateContent } = await import('../scripts/check-content.mjs');
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-check-content-'));
    try {
      const contentDir = path.join(tmpDir, 'content');
      const publicRoot = path.join(tmpDir, 'public');
      const pairsPath = path.join(tmpDir, 'pairs.json');
      const retiredPath = path.join(tmpDir, 'retired.json');
      await fs.mkdir(path.join(publicRoot, 'wallpapers', 'good-scene'), { recursive: true });
      await fs.mkdir(contentDir, { recursive: true });
      await fs.writeFile(path.join(publicRoot, 'wallpapers', 'good-scene', 'thumb.webp'), 'ok');
      await fs.writeFile(path.join(publicRoot, 'wallpapers', 'good-scene', 'preview.webp'), 'ok');
      await fs.writeFile(path.join(publicRoot, 'wallpapers', 'good-scene', 'good-scene-3840x2160.jpg'), 'ok');

      const good = {
        title: 'Muted Cedar Ridge Morning Mist',
        description: 'Muted cedar ridge digital artwork layered in soft slate mist and quiet pine tones suited for clean 4K desktop monitors.',
        story: 'This digital artwork balances distant ridges with calm atmospheric fog for clutter-free icon strips.',
        category: 'nature',
        tags: ['cedar', 'ridge', 'mist', 'minimal', 'desktop'],
        color: '#223344',
        family: 'blue',
        palette: ['#223344', '#556677'],
        orientation: 'landscape',
        width: 3840,
        height: 2160,
        thumb: '/wallpapers/good-scene/thumb.webp',
        preview: '/wallpapers/good-scene/preview.webp',
        downloads: [{ label: '4K', width: 3840, height: 2160, file: '/wallpapers/good-scene/good-scene-3840x2160.jpg' }],
        added: '2026-12-20T12:00:00Z',
      };

      await fs.writeFile(path.join(contentDir, 'good-scene.json'), JSON.stringify(good));
      await fs.writeFile(pairsPath, JSON.stringify([]));
      await fs.writeFile(retiredPath, JSON.stringify([]));

      const clean = await validateContent({ contentDir, publicRoot, pairsPath, retiredPath, usesR2: false });
      assert.equal(clean.errors.length, 0, `expected 0 errors on valid fixture, got ${JSON.stringify(clean.errors)}`);

      // Now inject malformed JSON + multiple bad metadata entries
      await fs.writeFile(path.join(contentDir, 'corrupted-json.json'), '{ "title": "broken');
      await fs.writeFile(
        path.join(contentDir, 'bad-fields.json'),
        JSON.stringify({
          ...good,
          title: 'This Title Is Deliberately Far Too Long For Astro Content Collection Schema Max 70 Chars',
          description: 'A unique description for testing invalid fields like bad date, orientation, palette, downloads, and duplicate tags cleanly.',
          tags: ['dark', 'dark', 123, 'minimal', 'desktop'],
          family: 'ultraviolet',
          palette: ['#223344', 'not-hex'],
          orientation: 'portrait', // conflicts with 3840x2160
          width: 0,
          height: -10,
          thumb: '',
          downloads: [],
          added: 'not-a-real-date',
        }),
      );
      await fs.writeFile(retiredPath, JSON.stringify(['dup-retired', 'dup-retired', 'BAD SLUG']));

      const badRes = await validateContent({ contentDir, publicRoot, pairsPath, retiredPath, usesR2: false });
      const joined = badRes.errors.join('\n');
      assert.match(joined, /corrupted-json\.json: invalid JSON/i);
      assert.match(joined, /bad-fields\.json:.*title.*70/i);
      assert.match(joined, /bad-fields\.json:.*duplicate tag/i);
      assert.match(joined, /bad-fields\.json:.*invalid tag/i);
      assert.match(joined, /bad-fields\.json:.*invalid family/i);
      assert.match(joined, /bad-fields\.json:.*palette/i);
      assert.match(joined, /bad-fields\.json:.*width/i);
      assert.match(joined, /bad-fields\.json:.*added/i);
      assert.match(joined, /bad-fields\.json:.*downloads/i);
      assert.match(joined, /bad-fields\.json:.*thumb/i);
      assert.match(joined, /retired\.json:.*duplicate/i);
      assert.match(joined, /retired\.json:.*invalid slug/i);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('deduplicates descriptions and sanitizes/validates bad preMeta in prepare_drip_batch', () => {
    const sharedDesc =
      'Calm Nordic granite fjord digital artwork rendered in deep slate twilight tones for clean 4K desktop displays and minimal workspaces.';
    const liveIndex = {
      slugs: new Set(),
      retired: new Set(),
      titles: new Set(),
      descriptions: new Set([sharedDesc.toLowerCase()]),
      descWordSets: [],
    };
    const usedBatch = { slugs: new Set(), titles: new Set(), descriptions: new Set() };

    const metaByFile = new Map([
      [
        'nordic-granite-fjord.webp',
        {
          file: 'nordic-granite-fjord.webp',
          title: 'This photo of Nordic Granite Fjord TODO',
          description: sharedDesc,
          category: 'nature',
          colors_hex: ['not-hex', '#123456'],
          tags: ['fjord', 'TODO', 'granite', 'minimal', 'desktop'],
        },
      ],
    ]);

    const draft = buildPrettyScreensDraft(
      {
        slug: 'nordic-granite-fjord',
        file: 'nordic-granite-fjord.webp',
        sha256: 'sha-fjord',
        format: 'desktop_16_9',
        width: 3840,
        height: 2160,
        dominant_hex: '#1c2833',
        color_family: 'blue',
      },
      { taxonomyById: new Map(), taxonomyBySlug: new Map(), metaByFile, liveIndex, usedBatch },
    );

    assert.notEqual(
      draft.astro_json.description.toLowerCase(),
      sharedDesc.toLowerCase(),
      'draft description must not duplicate a live catalog description',
    );
    assert.equal(JSON.stringify(draft.astro_json).includes('TODO'), false, 'draft must not leak TODO');
    assert.ok(draft.astro_json.palette.every((h) => /^#[0-9a-fA-F]{6}$/.test(h)), 'palette must contain only valid hex colors');
    const check = validatePrettyScreensDraft(draft, { liveIndex });
    assert.equal(check.valid, true, `unexpected errors: ${check.errors.join('; ')}`);

    // Direct validation of bad draft catches TODO, invalid palette, mismatched resolution, duplicate description
    const badCheck = validatePrettyScreensDraft(
      {
        ...draft,
        astro_json: {
          ...draft.astro_json,
          description: sharedDesc,
          story: 'TODO mention 7680x1440 resolution that does not exist on this 16:9 image.',
          palette: ['bad-hex'],
          tags: ['dup', 'dup', 'a', 'b', 'c'],
        },
      },
      { liveIndex },
    );
    assert.equal(badCheck.valid, false);
    assert.ok(badCheck.errors.some((e) => /TODO/i.test(e)));
    assert.ok(badCheck.errors.some((e) => /palette/i.test(e)));
    assert.ok(badCheck.errors.some((e) => /duplicate description/i.test(e)));
    assert.ok(badCheck.errors.some((e) => /7680x1440/i.test(e)));
    assert.ok(badCheck.errors.some((e) => /duplicate tag/i.test(e)));
  });

  it('auto-inbox rejects malformed metadata from describeFn without writing or deleting the inbox file', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-inbox-meta-'));
    try {
      const file = 'sharp-valid-4k.png';
      const full = path.join(tmpDir, file);
      await fs.writeFile(full, await makePatternPng(3840, 2160, { seed: 55, tint: [38, 118, 92] }));

      let processed = false;
      const { added, failed } = await processInboxBatch([file], {
        inboxDir: tmpDir,
        similarityCatalog: [],
        existingCategoriesFn: async () => ['nature', 'minimal'],
        describeFn: async () => ({
          title: 'This photo of TODO Mountain Peak Wallpaper',
          description: 'Truncated description without ending punctuation',
          category: 'motivation',
          tags: ['ONLYONE'],
          slug: '../bad-slug',
        }),
        uniqueSlugFn: async (s) => s,
        processImageFn: async () => {
          processed = true;
        },
        logger: { log() {}, warn() {}, error() {} },
      });

      assert.equal(added.length, 0);
      assert.equal(failed.length, 1);
      assert.equal(processed, false, 'processImageFn must not be called when metadata is invalid');
      const remaining = await fs.readdir(tmpDir);
      assert.deepEqual(remaining, [file], 'source image must stay in inbox when metadata validation fails');
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Queue consistency and QA gate safeguards (temporary fixtures only)', () => {
  it('classifyDimensions and classifyFactoryDimensions reject zero/negative/NaN dimensions and unknown expectedFormat', () => {
    assert.equal(classifyDimensions(0, 0).format, 'INVALID-DIMS');
    assert.equal(classifyDimensions(-3840, 2160).format, 'INVALID-DIMS');
    assert.equal(classifyDimensions(Number.NaN, 2160).format, 'INVALID-DIMS');

    assert.equal(classifyFactoryDimensions(0, 0).format, 'INVALID-DIMS');
    assert.equal(classifyFactoryDimensions(-5120, 1440).format, 'INVALID-DIMS');

    // Unknown expectedFormat must FAIL instead of silently falling back to auto-detection
    const bogus = classifyFactoryDimensions(3840, 2160, { expectedFormat: 'tablet_4_3' });
    assert.equal(bogus.status, 'FAIL');
    assert.match(bogus.reason || '', /unknown.*format/i);
  });

  it('productionHold rejects missing slug, unknown format, NaN/negative/string scale_factor, and non-finite sharpness', () => {
    const valid = {
      slug: 'valid-dual-32x9',
      format: 'dual_32_9',
      width: 5120,
      height: 1440,
      sha256: 'abc12345',
      qa_status: 'PASS',
      sharpness_lap: 18,
      sharpness_hf: 0.54,
    };
    assert.equal(productionHold(valid), null);

    const invalidRecords = [
      null,
      { ...valid, slug: '' },
      { ...valid, slug: '   ' },
      { ...valid, format: 'bogus_format' },
      { ...valid, sha256: '   ' },
      { ...valid, scale_factor: Number.NaN },
      { ...valid, scale_factor: -1 },
      { ...valid, scale_factor: 0 },
      { ...valid, scale_factor: '3.5' },
      { ...valid, sharpness_lap: Number.POSITIVE_INFINITY },
      { ...valid, sharpness_hf: '0.6' },
    ];
    for (const rec of invalidRecords) {
      assert.ok(productionHold(rec), `expected productionHold to reject ${JSON.stringify(rec)}`);
    }
  });

  it('selectDripCandidates enforces latest append-only status per slug, deduplicates concept_id, and blocks live/retired/queued preMeta aliases', () => {
    const base = {
      format: 'desktop_16_9',
      width: 3840,
      height: 2160,
      qa_status: 'PASS',
      sharpness_lap: 19,
      sharpness_hf: 0.55,
      color_family: 'blue',
    };
    const records = [
      // Same slug: older PASS superseded by newer FAIL -> must NOT be selected
      { ...base, slug: 'revoked-scene', sha256: 'sha-rev-1', qa_status: 'PASS' },
      { ...base, slug: 'revoked-scene', sha256: 'sha-rev-1', qa_status: 'FAIL' },
      // Same slug: older PASS superseded by newer PASS -> only newest sha must be eligible
      { ...base, slug: 'updated-scene', sha256: 'sha-upd-old', qa_status: 'PASS' },
      { ...base, slug: 'updated-scene', sha256: 'sha-upd-new', qa_status: 'PASS' },
      // Two different slugs sharing the same concept_id -> only one selected
      { ...base, slug: 'concept-a', concept_id: 'WF-900', sha256: 'sha-c-a' },
      { ...base, slug: 'concept-b', concept_id: 'WF-900', sha256: 'sha-c-b' },
      // Manifest record missing slug altogether -> must be skipped safely without crashing sort
      { ...base, sha256: 'sha-noslug' },
      // Manifest slug looks fresh, but metadata.json maps it to an already-live slug
      { ...base, slug: 'raw-export-99', file: 'raw-export-99.png', sha256: 'sha-alias' },
    ];

    const metaByFile = new Map([
      ['raw-export-99.png', { file: 'raw-export-99.png', slug: 'already-live-slug', category: 'nature' }],
    ]);

    const { selected, skipped } = selectDripCandidates(records, {
      count: 10,
      metaByFile,
      liveIndex: {
        slugs: new Set(['already-live-slug']),
        retired: new Set(),
        titles: new Set(),
        descriptions: new Set(),
        descWordSets: [],
      },
      queuedState: { slugs: new Set(), sha256s: new Set(), conceptIds: new Set() },
    });

    const selectedSlugs = selected.map((x) => x.rec.slug);
    assert.equal(selectedSlugs.includes('revoked-scene'), false, 'slug revoked by newer FAIL record must not be selected');
    assert.equal(selectedSlugs.filter((s) => s === 'updated-scene').length, 1);
    assert.equal(selected.find((x) => x.rec.slug === 'updated-scene')?.rec.sha256, 'sha-upd-new');
    assert.equal(selected.filter((x) => x.rec.concept_id === 'WF-900').length, 1, 'duplicate concept_id in manifest must not be selected twice');
    assert.equal(selectedSlugs.includes('raw-export-99'), false, 'candidate whose preMeta.slug is already live must be skipped');
    assert.ok(skipped.some((s) => s.slug === 'raw-export-99' && /live|retired|queued/i.test(s.reason)));
    assert.ok(skipped.some((s) => s.slug === '(missing-slug)' && /missing slug/i.test(s.reason)));
  });

  it('prepareDripBatch accepts valid EXIF-rotated masters and reports line numbers on corrupted manifest/state files', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-exif-queue-'));
    try {
      // Create a 2560x1440 JPEG with EXIF Orientation=6 (rotated 90° CW -> displayed as 1440x2560 phone_9_16)
      const rawLandscape = await makePatternPng(2560, 1440, { seed: 63, tint: [40, 95, 135] });
      const exifRotatedJpg = await sharp(rawLandscape)
        .jpeg({ quality: 92 })
        .withMetadata({ orientation: 6 })
        .toBuffer();
      const filePath = path.join(tmpDir, 'exif-phone-master.jpg');
      await fs.writeFile(filePath, exifRotatedJpg);

      const sha = crypto.createHash('sha256').update(exifRotatedJpg).digest('hex');
      const manifestPath = path.join(tmpDir, 'manifest.jsonl');
      await fs.writeFile(
        manifestPath,
        JSON.stringify({
          slug: 'exif-phone-master',
          file: 'exif-phone-master.jpg',
          format: 'phone_9_16',
          width: 1440,
          height: 2560,
          qa_status: 'PASS',
          sharpness_lap: 20,
          sharpness_hf: 0.55,
          sha256: sha,
        }) + '\n',
      );

      const res = await prepareDripBatch({
        count: 2,
        manifestPath,
        sourceDir: tmpDir,
        contentDir: path.join(tmpDir, 'empty-content'),
        retiredPath: path.join(tmpDir, 'no-retired.json'),
        dryRun: true,
      });
      assert.deepEqual(
        res.items.map((i) => i.slug),
        ['exif-phone-master'],
        `valid EXIF-rotated master should pass sourceDir verification, skipped=${JSON.stringify(res.skipped)}`,
      );

      // Corrupted JSONL line in manifest and state file must mention filename and line number
      const badManifest = path.join(tmpDir, 'bad-manifest.jsonl');
      await fs.writeFile(badManifest, '{"ok":true}\n{broken json\n');
      await assert.rejects(() => loadManifest(badManifest), /bad-manifest\.jsonl.*line 2/i);

      const badState = path.join(tmpDir, 'bad-state.jsonl');
      await fs.writeFile(badState, '{"slug":"a"}\n{broken state\n');
      await assert.rejects(() => loadQueuedState(badState), /bad-state\.jsonl.*line 2/i);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('qa_check.mjs CLI handles corrupted image inside folder gracefully and analyzeFactoryBorders guards tiny buffers', async () => {
    // Tiny 4x4 buffer must not produce NaN or crash analyzeFactoryBorders
    const tiny = Buffer.alloc(4 * 4 * 3, 128);
    const tinyBorders = analyzeFactoryBorders(tiny, 4, 4);
    assert.equal(tinyBorders.status, 'PASS');

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-qa-corrupt-'));
    try {
      const goodPath = path.join(tmpDir, '01-valid-pilot-desktop.png');
      const corruptPath = path.join(tmpDir, '02-corrupt-image.png');
      await fs.writeFile(goodPath, await makePatternPng(1280, 720, { seed: 77, tint: [55, 120, 95] }));
      await fs.writeFile(corruptPath, Buffer.from('not-a-valid-png-file'));

      let code = 0;
      let stdout = '';
      try {
        const out = await execFileAsync(process.execPath, [
          'scripts/wallpaper-factory/qa_check.mjs',
          tmpDir,
          '--pilot',
          '--json',
        ]);
        stdout = out.stdout;
      } catch (err) {
        code = err.code;
        stdout = err.stdout || '';
      }

      assert.equal(code, 1, 'CLI must exit 1 when folder contains a corrupted image');
      const parsed = JSON.parse(stdout);
      assert.equal(parsed.results.length, 2, 'CLI must report both the valid and corrupted files instead of crashing');
      assert.equal(parsed.results.find((r) => r.name === '01-valid-pilot-desktop.png')?.status, 'PASS');
      assert.equal(parsed.results.find((r) => r.name === '02-corrupt-image.png')?.status, 'FAIL');
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('process-image.mjs rejects path traversal and invalid slugs before touching repo directories', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-proc-slug-'));
    try {
      const dummy = path.join(tmpDir, 'dummy.png');
      await fs.writeFile(dummy, 'irrelevant');
      for (const badSlug of ['../../../package', '../package', '..\\package', 'foo/bar', '   ', '!!!']) {
        assert.throws(() => validateSlugArg(badSlug), /invalid slug/i);
        const code = await runProcessImage([dummy, badSlug]);
        assert.equal(code, 1, `expected exit 1 for unsafe slug "${badSlug}"`);
      }
      assert.equal(validateSlugArg('Calm-Ridge-4K'), 'calm-ridge-4k');
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('upscale_and_package.mjs --record-manifest deduplicates identical inputs in the same run and never records FAIL', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-up-rec-'));
    try {
      const inDir = path.join(tmpDir, 'in');
      const outDir = path.join(tmpDir, 'out');
      const manifestPath = path.join(tmpDir, 'manifest.jsonl');
      await fs.mkdir(inDir, { recursive: true });

      // Crisp native 3840x2160 duplicated under two filenames (same output SHA-256)
      const crisp = await makePatternPng(3840, 2160, { seed: 83, tint: [42, 118, 86] });
      await fs.writeFile(path.join(inDir, '01-crisp-a.png'), crisp);
      await fs.writeFile(path.join(inDir, '02-crisp-b.png'), crisp);

      // Flat solid image that fails finalQA (soft/flat + muddy)
      const flat = await sharp({ create: { width: 1280, height: 720, channels: 3, background: { r: 120, g: 120, b: 120 } } })
        .png()
        .toBuffer();
      await fs.writeFile(path.join(inDir, '03-flat-fail.png'), flat);

      await execFileAsync(process.execPath, [
        'scripts/wallpaper-factory/upscale_and_package.mjs',
        inDir,
        '--out', outDir,
        '--engine', 'sharp',
        '--skip-avif',
        '--record-manifest', manifestPath,
      ]);

      const recorded = await loadManifest(manifestPath);
      assert.equal(recorded.length, 1, `expected only 1 unique non-FAIL record, got ${JSON.stringify(recorded.map((r) => ({ slug: r.slug, qa: r.qa_status })))}`);
      assert.equal(recorded[0].qa_status, 'PASS');
      assert.equal(recorded[0].slug, '01-crisp-a');
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
