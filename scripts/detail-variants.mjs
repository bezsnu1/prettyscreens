// Creates detail-2400.avif next to preview.webp for landscape wallpapers, so the wallpaper page
// can serve a sharper main image to large retina screens (the preview is only 1600px wide).
// Source: the largest download (full quality), never the preview. Existing files are kept.
// Usage: node scripts/detail-variants.mjs            (all wallpapers)
//        node scripts/detail-variants.mjs <slug> ... (only these)
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { PUBLIC_DIR, exists } from './lib.mjs';

const DETAIL_W = 2400;
const CONTENT_DIR = path.resolve('src/content/wallpapers');

const only = new Set(process.argv.slice(2));
const files = (await fs.readdir(CONTENT_DIR)).filter((f) => f.endsWith('.json'));
let made = 0;
for (const file of files) {
  const slug = file.replace(/\.json$/, '');
  if (only.size && !only.has(slug)) continue;
  const data = JSON.parse(await fs.readFile(path.join(CONTENT_DIR, file), 'utf8'));
  if (data.orientation !== 'landscape' || data.width < DETAIL_W) continue;
  const dir = path.join(PUBLIC_DIR, '..', path.dirname(data.preview).replace(/^\/+/, ''));
  const out = path.join(dir, `detail-${DETAIL_W}.avif`);
  if (await exists(out)) continue;
  const biggest = [...(data.downloads || [])].sort((a, b) => b.width - a.width)[0];
  if (!biggest || biggest.width < DETAIL_W) continue;
  const src = path.join(PUBLIC_DIR, '..', biggest.file.replace(/^\/+/, ''));
  if (!(await exists(src))) {
    console.warn(`skip ${slug}: missing ${biggest.file}`);
    continue;
  }
  // q50/effort 5: about 2x the preview's bytes for 2.25x the pixels; LCP only on large retina screens.
  await sharp(src).resize({ width: DETAIL_W, withoutEnlargement: true }).avif({ quality: 50, effort: 5 }).toFile(out);
  made++;
  console.log(`ok ${slug}`);
}
console.log(`done: ${made} new detail-${DETAIL_W}.avif`);
