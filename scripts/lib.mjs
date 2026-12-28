// Shared helpers for wallpaper scripts.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { colorFamily } from './color-family.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CONTENT_DIR = path.join(ROOT, 'src/content/wallpapers');
export const PUBLIC_DIR = path.join(ROOT, 'public/wallpapers');
export const INBOX_DIR = path.join(ROOT, 'inbox');
export const IMAGE_EXT = /\.(jpe?g|png|webp|avif|tiff?)$/i;

const SIZES = {
  landscape: [
    { label: '4K', width: 3840, height: 2160 },
    { label: '2K QHD', width: 2560, height: 1440 },
    { label: 'Full HD', width: 1920, height: 1080 },
  ],
  ultrawide: [
    { label: 'Ultrawide', width: 3440, height: 1440 },
    { label: 'Ultrawide 1080p', width: 2560, height: 1080 },
    { label: '2K QHD', width: 2560, height: 1440 },
    { label: 'Full HD', width: 1920, height: 1080 },
  ],
  dual: [
    { label: 'Dual 1440p', width: 5120, height: 1440 },
    { label: 'Dual 1080p', width: 3840, height: 1080 },
    { label: 'Ultrawide', width: 3440, height: 1440 },
    { label: 'Ultrawide 1080p', width: 2560, height: 1080 },
    { label: '2K QHD', width: 2560, height: 1440 },
    { label: 'Full HD', width: 1920, height: 1080 },
  ],
  triple: [
    { label: 'Triple 4K', width: 11520, height: 2160 },
    { label: 'Triple 1440p', width: 7680, height: 1440 },
    { label: 'Triple 1080p', width: 5760, height: 1080 },
    { label: 'Dual 1440p', width: 5120, height: 1440 },
    { label: 'Dual 1080p', width: 3840, height: 1080 },
    { label: 'Ultrawide', width: 3440, height: 1440 },
    { label: '2K QHD', width: 2560, height: 1440 },
    { label: 'Full HD', width: 1920, height: 1080 },
  ],
  portrait: [
    { label: 'Phone QHD', width: 1440, height: 2560 },
    { label: 'iPhone', width: 1290, height: 2796 },
    { label: 'Phone FHD', width: 1080, height: 1920 },
  ],
  square: [{ label: '2048', width: 2048, height: 2048 }],
};

/**
 * Selects native + downscaled download presets for a source image.
 * Native 48:9 (7680x1440, 5760x1080), 32:9 (5120x1440, 3840x1080), and 21:9 (3840x1600, 3440x1440)
 * sources receive matching triple / super-ultrawide / ultrawide presets instead of falling back to 16:9-only crops.
 */
export function selectDownloadPresets(width, height) {
  const ratio = width / Math.max(1, height);
  const orientation = ratio > 1.15 ? 'landscape' : ratio < 0.87 ? 'portrait' : 'square';
  const bucket =
    orientation === 'landscape'
      ? ratio >= 4.5
        ? 'triple'
        : ratio >= 3.0
          ? 'dual'
          : ratio >= 2.0
            ? 'ultrawide'
            : 'landscape'
      : orientation;
  const fitting = SIZES[bucket].filter((s) => s.width <= width && s.height <= height);
  const biggest = fitting[0];
  const exactMatch = fitting.some((s) => s.width === width && s.height === height);
  const isTallPortrait = orientation === 'portrait' && (height >= 2700 || height / Math.max(1, width) > 1.8);
  const includeOriginal =
    !exactMatch && (!biggest || width > biggest.width * 1.1 || height > biggest.height * 1.1 || isTallPortrait);
  return { orientation, bucket, includeOriginal, fitting };
}

export const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 80);

export async function exists(p) {
  try { await fs.access(p); return true; } catch { return false; }
}

export async function uniqueSlug(base) {
  let slug = slugify(base) || 'wallpaper';
  let i = 2;
  const original = slug;
  while (await exists(path.join(CONTENT_DIR, `${slug}.json`))) slug = `${original}-${i++}`;
  return slug;
}

export async function existingCategories() {
  const files = (await fs.readdir(CONTENT_DIR)).filter((f) => f.endsWith('.json'));
  const cats = new Set();
  for (const f of files) cats.add(JSON.parse(await fs.readFile(path.join(CONTENT_DIR, f), 'utf8')).category);
  return [...cats].filter(Boolean).sort();
}

const toHex = ({ r, g, b }) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

export async function extractPalette(input, dominantHex) {
  const { data } = await sharp(input)
    .rotate()
    .resize(16, 16, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const buckets = new Map();
  for (let i = 0; i < data.length; i += 3) {
    const r = Math.round(data[i] / 24) * 24;
    const g = Math.round(data[i + 1] / 24) * 24;
    const b = Math.round(data[i + 2] / 24) * 24;
    const hex = toHex({
      r: Math.min(255, r),
      g: Math.min(255, g),
      b: Math.min(255, b),
    });
    buckets.set(hex, (buckets.get(hex) || 0) + 1);
  }

  const hexToRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const dist = (a, b) => {
    const [r1, g1, b1] = hexToRgb(a);
    const [r2, g2, b2] = hexToRgb(b);
    return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
  };

  const out = [dominantHex];
  const ranked = [...buckets.entries()].sort((a, b) => b[1] - a[1]).map(([h]) => h);
  for (const hex of ranked) {
    if (out.length >= 5) break;
    if (out.every((existing) => dist(existing, hex) >= 36)) out.push(hex);
  }
  for (const hex of ranked) {
    if (out.length >= 5) break;
    if (!out.includes(hex)) out.push(hex);
  }
  return out.slice(0, 5);
}

// Listing thumbnails have a weight cap: very detailed photos are encoded harder, step by step.
const THUMBS = [
  { file: 'thumb.webp', maxBytes: 90 * 1024, qualities: [72, 64, 56, 50], encode: (s, quality) => s.webp({ quality }) },
  { file: 'thumb.avif', maxBytes: 70 * 1024, qualities: [52, 46, 40], encode: (s, quality) => s.avif({ quality, effort: 3 }) },
];

// Previews (wallpaper page, feed, quick preview) get the same treatment, with room to stay crisp.
export const PREVIEWS = [
  { file: 'preview.webp', maxBytes: 400 * 1024, qualities: [80, 73, 66, 60], encode: (s, quality) => s.webp({ quality }) },
  { file: 'preview.avif', maxBytes: 280 * 1024, qualities: [54, 48, 43], encode: (s, quality) => s.avif({ quality, effort: 3 }) },
];

export async function writeCapped(input, outDir, targets, resize) {
  for (const t of targets) {
    let buf;
    for (const quality of t.qualities) {
      buf = await t.encode(sharp(input).rotate().resize(resize), quality).toBuffer();
      if (buf.length <= t.maxBytes) break;
    }
    await fs.writeFile(path.join(outDir, t.file), buf);
  }
}

export const writeThumbs = (input, outDir) => writeCapped(input, outDir, THUMBS, { width: 600 });

/**
 * Creates all image sizes in public/wallpapers/<slug>/ and writes/updates
 * src/content/wallpapers/<slug>.json. Text fields (title, description, ...) are
 * taken from `meta`, or kept from an existing JSON, or set to "TODO".
 */
export async function processImage(input, slug, meta = {}) {
  const src = sharp(input, { limitInputPixels: 300_000_000 }).rotate();
  const { width, height } = await src.metadata().then(async (m) => {
    // .rotate() applies EXIF orientation; swap dims if needed
    const swap = m.orientation && m.orientation >= 5;
    return swap ? { width: m.height, height: m.width } : { width: m.width, height: m.height };
  });
  if (!width || !height) throw new Error(`Cannot read image size: ${input}`);
  if (Math.min(width, height) < 1000) console.warn(`⚠ ${input} is small (${width}x${height}) – quality may be poor.`);

  const ratio = width / height;
  const orientation = ratio > 1.15 ? 'landscape' : ratio < 0.87 ? 'portrait' : 'square';
  const outDir = path.join(PUBLIC_DIR, slug);
  await fs.mkdir(outDir, { recursive: true });
  const base = `/wallpapers/${slug}`;

  const { dominant } = await sharp(input).rotate().resize(64).stats();
  const dominantHex = toHex(dominant);
  const palette = await extractPalette(input, dominantHex);

  await writeThumbs(input, outDir);
  await writeCapped(input, outDir, PREVIEWS, { width: Math.min(1600, width) });
  // Sharper main image for large retina screens on the wallpaper page (see scripts/detail-variants.mjs).
  if (orientation === 'landscape' && width >= 2400) {
    await sharp(input).rotate().resize({ width: 2400 }).avif({ quality: 50, effort: 5 }).toFile(path.join(outDir, 'detail-2400.avif'));
  }
  // Smaller main images for phone wallpapers on their page (same as scripts/hero-variants.mjs --avif-only).
  if (orientation === 'portrait') {
    for (const w of [900, 1200]) {
      if (w >= Math.min(1600, width) || (w === 1200 && width < 1300)) continue;
      await sharp(input).rotate().resize({ width: w }).avif({ quality: 44, effort: 6 }).toFile(path.join(outDir, `hero-${w}.avif`));
    }
  }

  const downloads = [];
  const { includeOriginal, fitting } = selectDownloadPresets(width, height);
  if (includeOriginal) {
    const file = `${slug}-original.jpg`;
    await sharp(input).rotate().jpeg({ quality: 92, mozjpeg: true }).toFile(path.join(outDir, file));
    downloads.push({ label: 'Original', width, height, file: `${base}/${file}` });
  }
  for (const s of fitting) {
    const file = `${slug}-${s.width}x${s.height}.jpg`;
    const isExact = s.width === width && s.height === height;
    const pipeline = isExact
      ? sharp(input).rotate().jpeg({ quality: 92, mozjpeg: true })
      : sharp(input)
          .rotate()
          .resize({ width: s.width, height: s.height, fit: 'cover', position: sharp.strategy.attention })
          .jpeg({ quality: 90, mozjpeg: true });
    await pipeline.toFile(path.join(outDir, file));
    downloads.push({ label: s.label, width: s.width, height: s.height, file: `${base}/${file}` });
  }

  const jsonPath = path.join(CONTENT_DIR, `${slug}.json`);
  const prev = (await exists(jsonPath)) ? JSON.parse(await fs.readFile(jsonPath, 'utf8')) : {};
  const story = meta.story ?? prev.story;
  const excludeFromHome = meta.excludeFromHome ?? prev.excludeFromHome;
  const data = {
    title: meta.title ?? prev.title ?? 'TODO',
    description: meta.description ?? prev.description ?? 'TODO',
    ...(story ? { story } : {}),
    ...(excludeFromHome ? { excludeFromHome: true } : {}),
    category: meta.category ?? prev.category ?? 'TODO',
    tags: meta.tags ?? prev.tags ?? ['TODO'],
    color: dominantHex,
    family: await colorFamily(input),
    palette,
    orientation,
    width,
    height,
    thumb: `${base}/thumb.webp`,
    preview: `${base}/preview.webp`,
    downloads,
    added: prev.added ?? new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
  };
  await fs.writeFile(jsonPath, JSON.stringify(data, null, 2) + '\n');
  // Pinterest pin image (1000×1500) for the "Pin" link on the wallpaper page
  try {
    const { makePin } = await import('./pin-images.mjs');
    await makePin(slug, { force: true });
  } catch (e) {
    console.warn(`⚠ pin image for ${slug} failed: ${e.message}`);
  }
  return { slug, jsonPath, data };
}
