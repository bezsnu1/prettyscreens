#!/usr/bin/env node
// Validates wallpaper JSON files. Runs automatically before every build.
import fs from 'node:fs/promises';
import path from 'node:path';
import { CONTENT_DIR, ROOT, exists } from './lib.mjs';

const errors = [];
const warnings = [];
const titles = new Map();
const files = (await fs.readdir(CONTENT_DIR)).filter((f) => f.endsWith('.json'));
const usesR2 = Boolean(process.env.PUBLIC_IMAGE_BASE);

for (const f of files) {
  const d = JSON.parse(await fs.readFile(path.join(CONTENT_DIR, f), 'utf8'));
  const e = (m) => errors.push(`${f}: ${m}`);
  if (JSON.stringify(d).includes('TODO')) e('contains TODO – fill in title/description/category/tags');
  if (!/^[a-z0-9-]+$/.test(f.replace('.json', ''))) e('file name must be a lowercase slug');
  if (d.title?.length > 60) warnings.push(`${f}: title longer than 60 chars`);
  if (d.description && (d.description.length < 100 || d.description.length > 170)) warnings.push(`${f}: description should be 100-170 chars (is ${d.description.length})`);
  if (!Array.isArray(d.tags) || d.tags.length < 3) e('needs at least 3 tags');
  if (d.category && d.category !== d.category.toLowerCase()) e('category must be lowercase');
  if (titles.has(d.title)) e(`duplicate title with ${titles.get(d.title)}`);
  titles.set(d.title, f);
  if (!usesR2) {
    for (const p of [d.thumb, d.preview, ...(d.downloads ?? []).map((x) => x.file)]) {
      if (p && !(await exists(path.join(ROOT, 'public', p)))) e(`missing file public${p}`);
    }
  }
}
warnings.forEach((w) => console.warn('⚠', w));
if (errors.length) {
  errors.forEach((x) => console.error('✗', x));
  process.exit(1);
}
console.log(`✓ ${files.length} wallpapers OK`);
