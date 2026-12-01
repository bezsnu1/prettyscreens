#!/usr/bin/env node
// Generate a coordinated 3-5 wallpaper pack (Desktop 4K + Phone QHD) from a JSON config file.
// Usage: npm run new-pack -- path/to/pack.json
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { processImage, slugify } from './lib.mjs';

const configPath = process.argv[2];
if (!configPath) {
  console.log('Usage: npm run new-pack -- <pack-config.json>');
  console.log('Config schema: { "name": "Pack Name", "category": "minimal", "palette": ["#0b1326","#3a6ea5","#e8844c"], "variants": [{ "slug": "...", "title": "...", "description": "...", "story": "...", "tags": [...], "orientation": "landscape"|"portrait" }] }');
  process.exit(0);
}

const cfg = JSON.parse(await fs.readFile(configPath, 'utf8'));
const [c1 = '#0b1326', c2 = '#3a6ea5', c3 = '#e8844c'] = cfg.palette || [];
const variants = Array.isArray(cfg.variants) ? cfg.variants.slice(0, 5) : [];

if (variants.length === 0) {
  console.error('✗ Pack config needs a non-empty "variants" array.');
  process.exit(1);
}

for (let i = 0; i < variants.length; i++) {
  const v = variants[i];
  const isPhone = v.orientation === 'portrait';
  const w = isPhone ? 1440 : 3840;
  const h = isPhone ? 2560 : 2160;
  const cx = Math.round(w * (0.35 + ((i * 19) % 30) / 100));
  const cy = Math.round(h * (0.38 + ((i * 13) % 24) / 100));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#g)"/>
    <circle cx="${cx}" cy="${cy}" r="${Math.round(Math.min(w, h) * 0.34)}" fill="${c3}" opacity="0.45"/>
    <path d="M0 ${Math.round(h * 0.65)} Q ${Math.round(w * 0.5)} ${Math.round(h * 0.52)}, ${w} ${Math.round(h * 0.68)} L ${w} ${h} L 0 ${h} Z" fill="${c1}" opacity="0.55"/>
  </svg>`;
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  const slug = slugify(v.slug || v.title || `${cfg.name}-${i + 1}`);
  await processImage(buf, slug, {
    title: v.title,
    description: v.description,
    story: v.story,
    category: v.category || cfg.category || 'abstract',
    tags: v.tags || ['abstract', 'gradient', 'modern', 'minimal', isPhone ? 'phone' : 'desktop'],
  });
  console.log(`✓ Generated ${slug} (${w}×${h})`);
}
