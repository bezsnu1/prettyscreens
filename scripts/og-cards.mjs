// Share cards (1200×630) for the main pages: a real wallpaper from the gallery, a soft shade and
// a quiet headline in the site's own fonts. Run: node scripts/og-cards.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SITE } from '../src/site.config.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERIF = path.join(ROOT, 'scripts/fonts/instrument-serif-latin.ttf');
const SANS = path.join(ROOT, 'scripts/fonts/inter-latin-var.ttf');
const W = 1200;
const H = 630;

const CARDS = [
  { file: 'og-default.png', photos: ['dolomites-alpine-spire-twilight-mist-4k'], title: 'Wallpapers worth looking at.', sub: 'Free for desktop and phone. No watermarks, no sign-up.' },
  { file: 'og-4k.png', photos: ['turquoise-alpine-lake-golden-larches-reflection-4k'], title: 'True 4K wallpapers', sub: 'Sharp desktop backgrounds, free to download.' },
  { file: 'og-amoled.png', photos: ['total-solar-eclipse-corona-mountain-silhouette-4k'], title: 'Black wallpapers for OLED', sub: 'Deep dark backgrounds for phones and monitors.' },
  { file: 'og-create.png', photos: ['patagonia-granite-spires-alpenglow-lake'], title: 'Make your own wallpaper', sub: 'Pick a picture, add words, download. All in your browser.' },
  {
    file: 'og-discover.png',
    photos: [
      'blue-glacier-ice-cave-sapphire-walls-phone',
      'lavender-rows-glowing-sunset-low-angle-phone',
      'red-fjord-cabins-snowy-peaks-aurora-blue-hour-phone',
      'dolomites-peak-cloud-sea-golden-larches-trail-phone',
    ],
    title: 'Swipe through wallpapers',
    sub: 'One full screen at a time. Save the ones you like.',
  },
];

/** The largest downloadable file of a wallpaper (local public/wallpapers or remote R2 fallback). */
async function largest(slug) {
  const dir = path.join(ROOT, 'public/wallpapers', slug);
  try {
    const sizes = (await fs.readdir(dir))
      .map((f) => ({ f, m: f.match(/-(\d+)x(\d+)\.jpg$/) }))
      .filter((x) => x.m)
      .sort((a, b) => b.m[1] * b.m[2] - a.m[1] * a.m[2]);
    if (sizes.length > 0) return path.join(dir, sizes[0].f);
  } catch {
    /* local folder absent in R2-first mode */
  }

  const imageBase = (process.env.PUBLIC_IMAGE_BASE || SITE.imageBase || '').replace(/\/+$/, '');
  if (!imageBase) throw new Error(`Missing local public/wallpapers/${slug} and SITE.imageBase is empty`);

  const manifest = JSON.parse(await fs.readFile(path.join(ROOT, 'src/data/media-manifest.json'), 'utf8'));
  const files = Object.keys(manifest[slug] || {});
  const sizes = files
    .map((f) => ({ f, m: f.match(/-(\d+)x(\d+)\.jpg$/) }))
    .filter((x) => x.m)
    .sort((a, b) => b.m[1] * b.m[2] - a.m[1] * a.m[2]);
  const chosen = sizes[0]?.f || (files.includes('preview.webp') ? 'preview.webp' : files[0]);
  if (!chosen) throw new Error(`No media files found in media-manifest.json for slug "${slug}"`);

  const url = `${imageBase}/wallpapers/${encodeURIComponent(slug)}/${encodeURIComponent(chosen)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url} (HTTP ${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

const text = (value, fontfile, font) =>
  sharp({ text: { text: `<span foreground="#f4f3ee">${value.replace(/&/g, '&amp;')}</span>`, font, fontfile, rgba: true, dpi: 72 } })
    .png()
    .toBuffer({ resolveWithObject: true });

const shade = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0.3" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.82"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/></svg>`,
);

for (const card of CARDS) {
  const col = Math.ceil(W / card.photos.length);
  const layers = await Promise.all(
    card.photos.map(async (slug, i) => ({
      input: await sharp(await largest(slug)).resize(Math.min(col, W - i * col), H, { fit: 'cover' }).toBuffer(),
      left: i * col,
      top: 0,
    })),
  );
  const name = await text(SITE.name, SANS, 'Inter Medium 26');
  const sub = await text(card.sub, SANS, 'Inter 28');
  let title = await text(card.title, SERIF, 'Instrument Serif 100');
  if (title.info.width > W - 128) title = { data: await sharp(title.data).resize({ width: W - 128 }).toBuffer(), info: title.info };
  const titleH = (await sharp(title.data).metadata()).height;
  const subTop = H - 56 - sub.info.height;
  await sharp({ create: { width: W, height: H, channels: 3, background: '#0e0e0c' } })
    .composite([
      ...layers,
      { input: shade, left: 0, top: 0 },
      { input: sub.data, left: 64, top: subTop },
      { input: title.data, left: 64, top: subTop - 24 - titleH },
      { input: name.data, left: 64, top: subTop - 24 - titleH - 20 - name.info.height },
    ])
    .png({ palette: true, quality: 90, effort: 8 })
    .toFile(path.join(ROOT, 'public', card.file));
  const { size } = await fs.stat(path.join(ROOT, 'public', card.file));
  console.log(`${card.file} ${(size / 1024).toFixed(0)} KB`);
}
