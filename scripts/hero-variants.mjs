// Creates phone-sized hero variants (hero-900.avif / hero-900.webp) next to preview.webp,
// so the homepage hero does not send a 1600px image to phones.
// Usage: node scripts/hero-variants.mjs <slug> [<slug> ...]
import path from 'node:path';
import sharp from 'sharp';
import { PUBLIC_DIR, exists } from './lib.mjs';

const slugs = process.argv.slice(2);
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
  const base = sharp(src).resize({ width: 900, withoutEnlargement: true });
  // q44/effort 6: ~35% smaller than q56 with no visible difference at phone size (LCP image).
  await base.clone().avif({ quality: 44, effort: 6 }).toFile(path.join(dir, 'hero-900.avif'));
  await base.clone().webp({ quality: 80 }).toFile(path.join(dir, 'hero-900.webp'));
  console.log(`✓ ${slug}`);
}
