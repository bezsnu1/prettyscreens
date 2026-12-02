// Pinterest pin images: public/wallpapers/<slug>/pin.jpg, 1000×1500 (2:3), image + a quiet
// site-name strip. Used as the media= image of the "Save to Pinterest" link.
// Usage: node scripts/pin-images.mjs            (only missing pins)
//        node scripts/pin-images.mjs --force    (regenerate all)
//        node scripts/pin-images.mjs <slug> ... (just these)
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { CONTENT_DIR, PUBLIC_DIR, exists } from './lib.mjs';
import { SITE } from '../src/site.config.mjs';

const W = 1000;
const H = 1500;
const STRIP = 96;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function makePin(slug, { force = false } = {}) {
  const dir = path.join(PUBLIC_DIR, slug);
  const out = path.join(dir, 'pin.jpg');
  if (!force && (await exists(out))) return false;
  const json = JSON.parse(await fs.readFile(path.join(CONTENT_DIR, `${slug}.json`), 'utf8'));
  // Largest file gives the sharpest crop; fall back to the preview
  const biggest = [...(json.downloads || [])].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const src = biggest ? path.join(PUBLIC_DIR, '..', biggest.file.replace(/^\/+/, '')) : path.join(dir, 'preview.webp');
  const photo = await sharp(src, { limitInputPixels: 300_000_000 })
    .resize(W, H - STRIP, { fit: 'cover', position: sharp.strategy.attention })
    .toBuffer();
  const strip = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${STRIP}">
      <rect width="100%" height="100%" fill="#0b0b0c"/>
      <text x="48" y="${STRIP / 2 + 11}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="30" font-weight="600" fill="#f2f1ec">${esc(SITE.name)}</text>
      <text x="${W - 48}" y="${STRIP / 2 + 10}" text-anchor="end" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="24" fill="#a9a8a2">Free ${json.width >= 3840 || json.height >= 3840 ? '4K ' : ''}wallpaper</text>
    </svg>`,
  );
  const canvas = await sharp({ create: { width: W, height: H, channels: 3, background: '#0b0b0c' } })
    .composite([
      { input: photo, top: 0, left: 0 },
      { input: strip, top: H - STRIP, left: 0 },
    ])
    .png()
    .toBuffer();
  // Keep pins ≤ 200 KB: step quality down for very detailed images
  let jpg;
  for (const quality of [80, 72, 64, 56]) {
    jpg = await sharp(canvas).jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:2:0' }).toBuffer();
    if (jpg.length <= 200 * 1024) break;
  }
  await fs.writeFile(out, jpg);
  return true;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const slugs = args.filter((a) => !a.startsWith('--'));
  const all = slugs.length
    ? slugs
    : (await fs.readdir(CONTENT_DIR)).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
  let made = 0;
  for (const slug of all) {
    try {
      if (await makePin(slug, { force })) made++;
    } catch (e) {
      console.warn(`skip ${slug}: ${e.message}`);
    }
  }
  console.log(`✓ ${made} pin image(s) written, ${all.length - made} skipped or up to date`);
}
