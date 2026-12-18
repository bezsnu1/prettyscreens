#!/usr/bin/env node
// Finds wallpapers that look too similar (perceptual hash + colour layout).
// Usage:
//   npm run similar                 – list the closest pairs in the whole catalog
//   npm run similar -- <image|slug> – compare one new image (or slug) with the catalog;
//                                     exits with code 1 if it is too close to an existing wallpaper
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { ROOT, CONTENT_DIR } from './lib.mjs';

export const DEFAULT_SIMILAR_LIMIT = 0.05; // below = "too similar"
const DEFAULT_PUBLIC_ROOT = path.join(ROOT, 'public');

export function getSimilarLimit(override) {
  if (override !== undefined && override !== null) return Number(override);
  const envVal = process.env.SIMILAR_LIMIT;
  return envVal ? Number(envVal) : DEFAULT_SIMILAR_LIMIT;
}

/**
 * Computes a 64-bit dHash structure signature + 4x4 RGB colour layout for an image path or Buffer.
 * @param {string|Buffer} input
 */
export async function computeSignature(input) {
  const base = sharp(input, { limitInputPixels: 300_000_000 }).rotate();
  // structure: 64-bit difference hash on a 9×8 greyscale image; colour layout: 4×4 RGB
  const [g, c] = await Promise.all([
    base.clone().resize(9, 8, { fit: 'fill' }).greyscale().raw().toBuffer(),
    base.clone().removeAlpha().resize(4, 4, { fit: 'fill' }).toColourspace('srgb').raw().toBuffer(),
  ]);
  const bits = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits.push(g[y * 9 + x] > g[y * 9 + x + 1] ? 1 : 0);
  return { bits, colors: [...c] };
}

/**
 * Computes combined perceptual distance (0 = identical, 1 = completely different).
 */
export function signatureDistance(a, b) {
  let ham = 0;
  for (let i = 0; i < 64; i++) ham += a.bits[i] !== b.bits[i];
  let col = 0;
  for (let i = 0; i < a.colors.length; i++) col += Math.abs(a.colors[i] - b.colors[i]);
  const structure = ham / 64; // 0..1
  const colour = col / (a.colors.length * 255); // 0..1
  return +(0.5 * structure + 0.5 * colour).toFixed(3);
}

/**
 * Loads perceptual signatures for all wallpapers in the catalog (bounded concurrency).
 * @param {{ contentDir?: string, publicRoot?: string, concurrency?: number }} [opts]
 */
export async function loadCatalogSignatures(opts = {}) {
  const contentDir = opts.contentDir || CONTENT_DIR;
  const publicRoot = opts.publicRoot || DEFAULT_PUBLIC_ROOT;
  const concurrency = Math.max(1, opts.concurrency || 16);
  let files;
  try {
    files = (await fs.readdir(contentDir)).filter((f) => f.endsWith('.json'));
  } catch {
    return [];
  }

  const out = [];
  let cursor = 0;
  const worker = async () => {
    while (cursor < files.length) {
      const f = files[cursor++];
      const slug = f.slice(0, -5);
      try {
        const data = JSON.parse(await fs.readFile(path.join(contentDir, f), 'utf8'));
        const thumbRel = (data.thumb || `/wallpapers/${slug}/thumb.webp`).replace(/^\/+/, '');
        const thumb = path.join(publicRoot, thumbRel);
        const sig = await computeSignature(thumb);
        out.push({ slug, orientation: data.orientation, sig });
      } catch {
        /* missing thumb or unreadable JSON */
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, files.length) }, worker));
  return out;
}

/**
 * Checks whether a candidate image (path, Buffer, or existing slug) is too close to any catalog wallpaper.
 * @param {string|Buffer} input
 * @param {{
 *   limit?: number,
 *   excludeSlug?: string|null,
 *   catalog?: Awaited<ReturnType<typeof loadCatalogSignatures>>|null,
 *   contentDir?: string,
 *   publicRoot?: string,
 *   top?: number,
 * }} [opts]
 */
export async function checkSimilarity(input, opts = {}) {
  const limit = getSimilarLimit(opts.limit);
  const top = opts.top ?? 5;
  const items = opts.catalog ?? (await loadCatalogSignatures({ contentDir: opts.contentDir, publicRoot: opts.publicRoot }));

  let candidateSig;
  let candidateSlug = opts.excludeSlug || null;
  if (Buffer.isBuffer(input)) {
    candidateSig = await computeSignature(input);
  } else {
    const isFile = await fs.stat(input).then((s) => s.isFile()).catch(() => false);
    if (isFile) {
      candidateSig = await computeSignature(input);
    } else {
      const existing = items.find((i) => i.slug === input);
      if (!existing) throw new Error(`Not found: ${input}`);
      candidateSig = existing.sig;
      candidateSlug = existing.slug;
    }
  }

  const ranked = items
    .filter((i) => i.slug !== candidateSlug)
    .map((i) => ({ slug: i.slug, distance: signatureDistance(candidateSig, i.sig) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, top);

  const closest = ranked[0] || null;
  const tooSimilar = Boolean(closest && closest.distance < limit);

  return {
    status: tooSimilar ? 'FAIL' : 'PASS',
    limit,
    tooSimilar,
    closest,
    matches: ranked,
    signature: candidateSig,
    reason: tooSimilar
      ? `too similar to existing "${closest.slug}" (distance ${closest.distance.toFixed(3)} < ${limit})`
      : null,
  };
}

async function runCli(argv) {
  const arg = argv[0];
  const limit = getSimilarLimit();
  const items = await loadCatalogSignatures();

  if (!arg) {
    const pairs = [];
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++)
        if (items[i].orientation === items[j].orientation)
          pairs.push([signatureDistance(items[i].sig, items[j].sig), items[i].slug, items[j].slug]);
    pairs.sort((a, b) => a[0] - b[0]);
    console.log(`Closest pairs (score < ${limit} = too similar; 21-9 vs 4k crops of one image are fine):`);
    for (const [d, a, b] of pairs.slice(0, Number(process.env.SIMILAR_TOP || 25)))
      console.log(`${d < limit ? '✗' : ' '} ${d.toFixed(3)}  ${a}  ↔  ${b}`);
    return 0;
  }

  let res;
  try {
    res = await checkSimilarity(arg, { catalog: items, limit });
  } catch (err) {
    console.error(err.message);
    return 2;
  }

  const label = typeof arg === 'string' ? path.basename(arg) : '<buffer>';
  console.log(`Most similar to ${label}:`);
  for (const r of res.matches) console.log(`${r.distance < limit ? '✗' : ' '} ${r.distance.toFixed(3)}  ${r.slug}`);
  if (res.tooSimilar) {
    console.error(`✗ ${res.reason}. Change the idea, composition or palette.`);
    return 1;
  }
  console.log('✓ Different enough from the whole catalog.');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
