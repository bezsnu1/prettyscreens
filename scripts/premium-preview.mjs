// Make a watermarked, size-limited preview of a premium original.
// Usage: npm run premium:preview -- <path-to-original> <slug> [path-to-phone-original]
// A phone original adds phone.webp (watermarked, 1000 px tall) for the product page.
// Writes public/premium/<slug>/preview.webp (max 1600 px) and thumb.webp (600 px wide),
// then prints a JSON skeleton for src/content/premium/<slug>.json.
// The original itself is NEVER copied into the repo.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT } from './lib.mjs';
import { SITE } from '../src/site.config.mjs';

const [src, slugArg, phoneSrc] = process.argv.slice(2);
if (!src || !slugArg) {
  console.error('Usage: npm run premium:preview -- <path-to-original> <slug> [path-to-phone-original]');
  process.exit(1);
}
const slug = slugArg.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/(^-|-$)/g, '');
const outDir = path.join(ROOT, 'public', 'premium', slug);
for (const file of [src, phoneSrc].filter(Boolean)) {
  const rel = path.relative(path.resolve(ROOT), path.resolve(file));
  if (!rel || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
    console.error('Refusing: keep premium originals OUTSIDE the repo (e.g. C:\Users\opalu\OpenBot\Shared\tapety-premium\).');
    process.exit(1);
  }
}

const meta = await sharp(src).metadata();
const { width, height } = meta;
const orientation = width > height * 1.05 ? 'landscape' : height > width * 1.05 ? 'portrait' : 'square';
const scale = Math.min(1, 1600 / Math.max(width, height));
const pw = Math.round(width * scale);
const ph = Math.round(height * scale);

// Diagonal repeating watermark, visible but not ugly.
function watermark(w, h) {
  const label = `${SITE.name} · Premium preview`;
  const step = 260;
  let marks = '';
  for (let y = -h; y < h * 2; y += step) {
    for (let x = -w; x < w * 2; x += step * 2.2) {
      marks += `<text x="${x}" y="${y}" transform="rotate(-28 ${x} ${y})">${label}</text>`;
    }
  }
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <style>text{font:600 22px sans-serif;fill:#fff;fill-opacity:.22;stroke:#000;stroke-opacity:.12;stroke-width:1}</style>
    ${marks}
  </svg>`,
  );
}

await fs.mkdir(outDir, { recursive: true });
const base = sharp(src).resize(pw, ph).composite([{ input: watermark(pw, ph) }]);
await base.clone().webp({ quality: 72 }).toFile(path.join(outDir, 'preview.webp'));
await sharp(path.join(outDir, 'preview.webp')).resize(600).webp({ quality: 70 }).toFile(path.join(outDir, 'thumb.webp'));
let phonePreview;
if (phoneSrc) {
  const m = await sharp(phoneSrc).metadata();
  const h = Math.min(1000, m.height);
  const w = Math.round((m.width * h) / m.height);
  await sharp(phoneSrc).resize(w, h).composite([{ input: watermark(w, h) }]).webp({ quality: 72 }).toFile(path.join(outDir, 'phone.webp'));
  phonePreview = { src: `/premium/${slug}/phone.webp`, width: w, height: h };
}
const { dominant } = await sharp(src).stats();
const hex = '#' + [dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, '0')).join('');

console.log(
  JSON.stringify(
    {
      title: 'TODO title (max 70 chars)',
      description: 'TODO 1–2 sentences: what it shows and why it is special.',
      price: '$4',
      buyUrl: 'https://YOURSTORE.lemonsqueezy.com/buy/TODO',
      preview: `/premium/${slug}/preview.webp`,
      thumb: `/premium/${slug}/thumb.webp`,
      phonePreview,
      width,
      height,
      orientation,
      color: hex,
      files: [`${width}×${height} original (${(meta.format || 'image').toUpperCase()})`],
      tags: [],
      added: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    },
    null,
    2,
  ),
);
console.error(`\nPreview written to public/premium/${slug}/ — save the JSON above as src/content/premium/${slug}.json`);
