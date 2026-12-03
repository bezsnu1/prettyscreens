#!/usr/bin/env node
// Finds wallpapers that look too similar (perceptual hash + colour layout).
// Usage:
//   npm run similar                 – list the closest pairs in the whole catalog
//   npm run similar -- <image|slug> – compare one new image (or slug) with the catalog;
//                                     exits with code 1 if it is too close to an existing wallpaper
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const CONTENT = path.join(ROOT, 'src/content/wallpapers');
const LIMIT = Number(process.env.SIMILAR_LIMIT || 0.05); // below = "too similar"

async function signature(file) {
  // structure: 64-bit difference hash on a 9×8 greyscale image
  const g = await sharp(file).resize(9, 8, { fit: 'fill' }).greyscale().raw().toBuffer();
  const bits = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits.push(g[y * 9 + x] > g[y * 9 + x + 1] ? 1 : 0);
  // colour layout: 4×4 average colours
  const c = await sharp(file).removeAlpha().resize(4, 4, { fit: 'fill' }).raw().toBuffer();
  return { bits, colors: [...c] };
}

function distance(a, b) {
  let ham = 0;
  for (let i = 0; i < 64; i++) ham += a.bits[i] !== b.bits[i];
  let col = 0;
  for (let i = 0; i < a.colors.length; i++) col += Math.abs(a.colors[i] - b.colors[i]);
  const structure = ham / 64; // 0..1
  const colour = col / (a.colors.length * 255); // 0..1
  return +(0.5 * structure + 0.5 * colour).toFixed(3);
}

async function catalog() {
  const out = [];
  for (const f of (await fs.readdir(CONTENT)).filter((f) => f.endsWith('.json'))) {
    const slug = f.slice(0, -5);
    const data = JSON.parse(await fs.readFile(path.join(CONTENT, f), 'utf8'));
    const thumb = path.join(ROOT, 'public', data.thumb || `/wallpapers/${slug}/thumb.webp`);
    try { out.push({ slug, orientation: data.orientation, sig: await signature(thumb) }); } catch { /* missing thumb */ }
  }
  return out;
}

const arg = process.argv[2];
const items = await catalog();

if (!arg) {
  const pairs = [];
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++)
      if (items[i].orientation === items[j].orientation)
        pairs.push([distance(items[i].sig, items[j].sig), items[i].slug, items[j].slug]);
  pairs.sort((a, b) => a[0] - b[0]);
  console.log(`Closest pairs (score < ${LIMIT} = too similar; 21-9 vs 4k crops of one image are fine):`);
  for (const [d, a, b] of pairs.slice(0, Number(process.env.SIMILAR_TOP || 25))) console.log(`${d < LIMIT ? '✗' : ' '} ${d.toFixed(3)}  ${a}  ↔  ${b}`);
  process.exit(0);
}

const isFile = await fs.stat(arg).then((s) => s.isFile()).catch(() => false);
const candidate = isFile
  ? { slug: path.basename(arg), sig: await signature(arg) }
  : items.find((i) => i.slug === arg);
if (!candidate) { console.error(`Not found: ${arg}`); process.exit(2); }

const ranked = items
  .filter((i) => i.slug !== candidate.slug)
  .map((i) => ({ slug: i.slug, d: distance(candidate.sig, i.sig) }))
  .sort((a, b) => a.d - b.d)
  .slice(0, 5);
console.log(`Most similar to ${candidate.slug}:`);
for (const r of ranked) console.log(`${r.d < LIMIT ? '✗' : ' '} ${r.d.toFixed(3)}  ${r.slug}`);
if (ranked[0] && ranked[0].d < LIMIT) {
  console.error(`✗ Too similar to "${ranked[0].slug}" (${ranked[0].d} < ${LIMIT}). Change the idea, composition or palette.`);
  process.exit(1);
}
console.log('✓ Different enough from the whole catalog.');
