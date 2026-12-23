#!/usr/bin/env node
// Catalog statistics report: npm run stats
import fs from 'node:fs/promises';
import path from 'node:path';
import { CONTENT_DIR, ROOT } from './lib.mjs';
import { isAmoledWallpaper, isMotivationItem, isTrue4kWallpaper } from '../src/lib/wallpaper-predicates.mjs';

const retired = new Set(JSON.parse(await fs.readFile(path.join(ROOT, 'src', 'data', 'retired.json'), 'utf8')));
const files = (await fs.readdir(CONTENT_DIR)).filter((f) => f.endsWith('.json')).sort();
const allItems = await Promise.all(
  files.map(async (f) => ({
    id: f.slice(0, -5),
    data: JSON.parse(await fs.readFile(path.join(CONTENT_DIR, f), 'utf8')),
  })),
);

const active = allItems.filter((w) => !retired.has(w.id));
const browse = active.filter((w) => !isMotivationItem(w));
const motivationCount = active.length - browse.length;

const byOrient = { landscape: 0, portrait: 0, square: 0 };
const byCat = new Map();
const byTag = new Map();
let count4k = 0;
let countAmoled = 0;
let withStory = 0;
let withPalette = 0;

for (const entry of browse) {
  const w = entry.data;
  byOrient[w.orientation] = (byOrient[w.orientation] || 0) + 1;
  byCat.set(w.category, (byCat.get(w.category) || 0) + 1);
  if (isTrue4kWallpaper(entry)) count4k++;
  if (isAmoledWallpaper(entry)) countAmoled++;
  if (w.story) withStory++;
  if (Array.isArray(w.palette) && w.palette.length >= 3) withPalette++;
  for (const t of w.tags || []) byTag.set(t, (byTag.get(t) || 0) + 1);
}

const thinTags = [...byTag.entries()].filter(([, c]) => c < 3).map(([t, c]) => `${t}(${c})`);

console.log(`=== PrettyScreens Catalog Stats ===`);
console.log(`Active browse    : ${browse.length} (+ ${motivationCount} motivation, ${allItems.length - active.length} retired)`);
console.log(`Orientation      : Desktop ${byOrient.landscape} | Phone ${byOrient.portrait} | Square ${byOrient.square}`);
console.log(`Quality / Style  : True 4K ${count4k} | AMOLED/OLED ${countAmoled}`);
console.log(`Metadata         : Story ${withStory}/${browse.length} | Palette ${withPalette}/${browse.length}`);
console.log(`Categories (${byCat.size})  : ${[...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}(${v})`).join(', ')}`);
console.log(`Unique tags      : ${byTag.size} (${thinTags.length} thin <3${thinTags.length ? `: ${thinTags.slice(0, 15).join(', ')}${thinTags.length > 15 ? '…' : ''}` : ''})`);

// Coverage gaps report
const gaps = [];
for (const [cat, count] of byCat.entries()) {
  if (count < 8) gaps.push(`category "${cat}" has only ${count} wallpapers (target >= 8)`);
}
if (byOrient.portrait < Math.round(browse.length * 0.3)) {
  gaps.push(`portrait/phone share is ${Math.round((byOrient.portrait / Math.max(1, browse.length)) * 100)}% (target >= 30%)`);
}
const ultrawideCount = browse.filter((e) => e.data.width / Math.max(1, e.data.height) >= 2.0).length;
if (ultrawideCount < 5) gaps.push(`ultrawide 21:9 has only ${ultrawideCount} wallpapers (target >= 5)`);
console.log(`Coverage gaps    : ${gaps.length ? gaps.join(' | ') : 'Balanced catalog!'}`);
