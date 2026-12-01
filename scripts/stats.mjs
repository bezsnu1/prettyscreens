#!/usr/bin/env node
// Catalog statistics report: npm run stats
import fs from 'node:fs/promises';
import path from 'node:path';
import { CONTENT_DIR } from './lib.mjs';

const files = (await fs.readdir(CONTENT_DIR)).filter((f) => f.endsWith('.json')).sort();
const items = await Promise.all(
  files.map(async (f) => JSON.parse(await fs.readFile(path.join(CONTENT_DIR, f), 'utf8'))),
);

const byOrient = { landscape: 0, portrait: 0, square: 0 };
const byCat = new Map();
const byTag = new Map();
let count4k = 0;
let countAmoled = 0;
let withStory = 0;
let withPalette = 0;

for (const w of items) {
  byOrient[w.orientation] = (byOrient[w.orientation] || 0) + 1;
  byCat.set(w.category, (byCat.get(w.category) || 0) + 1);
  if (Math.max(w.width, w.height) >= 3840) count4k++;
  if ((w.tags || []).some((t) => t === 'amoled' || t === 'oled')) countAmoled++;
  if (w.story) withStory++;
  if (Array.isArray(w.palette) && w.palette.length >= 3) withPalette++;
  for (const t of w.tags || []) byTag.set(t, (byTag.get(t) || 0) + 1);
}

const thinTags = [...byTag.entries()].filter(([, c]) => c < 3).map(([t, c]) => `${t}(${c})`);

console.log(`=== Wallpaper Haven Catalog Stats ===`);
console.log(`Total wallpapers : ${items.length}`);
console.log(`Orientation      : Desktop ${byOrient.landscape} | Phone ${byOrient.portrait} | Square ${byOrient.square}`);
console.log(`Quality / Style  : True 4K ${count4k} | AMOLED/OLED ${countAmoled}`);
console.log(`Metadata         : Story ${withStory}/${items.length} | Palette ${withPalette}/${items.length}`);
console.log(`Categories (${byCat.size})  : ${[...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}(${v})`).join(', ')}`);
console.log(`Unique tags      : ${byTag.size} (${thinTags.length} thin <3${thinTags.length ? `: ${thinTags.join(', ')}` : ''})`);

// Coverage gaps report
const gaps = [];
for (const [cat, count] of byCat.entries()) {
  if (count < 8) gaps.push(`category "${cat}" has only ${count} wallpapers (target >= 8)`);
}
if (byOrient.portrait < Math.round(items.length * 0.3)) {
  gaps.push(`portrait/phone share is ${Math.round((byOrient.portrait / items.length) * 100)}% (target >= 30%)`);
}
const ultrawideCount = items.filter((w) => w.width / w.height >= 2.0).length;
if (ultrawideCount < 5) gaps.push(`ultrawide 21:9 has only ${ultrawideCount} wallpapers (target >= 5)`);
console.log(`Coverage gaps    : ${gaps.length ? gaps.join(' | ') : 'Balanced catalog!'}`);
