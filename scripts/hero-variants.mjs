// Creates phone-sized hero variants (hero-900 / hero-1200 .avif + .webp) next to preview.webp,
// so the homepage hero does not send a 1600px image to phones.
// Usage: node scripts/hero-variants.mjs [--avif-only] <slug> [<slug> ...]
// --avif-only: skip the .webp copies (wallpaper detail pages only use the AVIF source).
import path from 'node:path';
import sharp from 'sharp';
import { PUBLIC_DIR, exists } from './lib.mjs';

const avifOnly = process.argv.includes('--avif-only');
const slugs = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!slugs.length) {
  console.error('Usage: node scripts/hero-variants.mjs <slug> [<slug> ...]');
  process.exit(1);
}

for (const slug of slugs) {
  const dir = path.join(PUBLIC_DIR, slug);
  const src = path.join(dir, 'preview.webp');
  if (!(await exists(src))) {
    console.warn(`skip ${slug}: no preview.webp`);
    continue;
  }
  const { width = 0 } = await sharp(src).metadata();
  // 900w for 2x phones and Lighthouse; 1200w for 3x phones (iPhone 390 css px × 3 = 1170),
  // which would otherwise jump straight to the full preview.
  for (const w of [900, 1200]) {
    if (w === 1200 && width < 1300) continue;
    const base = sharp(src).resize({ width: w, withoutEnlargement: true });
    // q44/effort 6: ~35% smaller than q56 with no visible difference at phone size (LCP image).
    await base.clone().avif({ quality: 44, effort: 6 }).toFile(path.join(dir, `hero-${w}.avif`));
    if (!avifOnly) await base.clone().webp({ quality: 80 }).toFile(path.join(dir, `hero-${w}.webp`));
  }
  console.log(`✓ ${slug}`);
}
