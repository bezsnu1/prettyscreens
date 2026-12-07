// The colour a person would name for a picture (used by the colour pages and filter).
// `color` (sharp's dominant bin) is near-black for most darker photos, so it cannot do this.
// Run directly to fill in `family` for wallpapers that lack it: node scripts/color-family.mjs [--all]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const hueFamily = (h) =>
  h < 18 || h >= 345 ? 'red' : h < 55 ? 'orange' : h < 165 ? 'green' : h < 245 ? 'blue' : h < 295 ? 'purple' : 'pink';

/** `rgb`: raw 3-channel pixel data. */
export function familyFromPixels(rgb) {
  const hues = {};
  const neutral = { black: 0, gray: 0, white: 0 };
  let chromatic = 0;
  const total = rgb.length / 3;
  for (let i = 0; i < rgb.length; i += 3) {
    const r = rgb[i] / 255;
    const g = rgb[i + 1] / 255;
    const b = rgb[i + 2] / 255;
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    const s = max ? d / max : 0;
    if (max >= 0.2 && s >= 0.25) {
      let h = max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h = (h * 60 + 360) % 360;
      const fam = hueFamily(h);
      hues[fam] = (hues[fam] || 0) + s * max;
      chromatic++;
    } else {
      neutral[max < 0.25 ? 'black' : max > 0.68 ? 'white' : 'gray']++;
    }
  }
  const top = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1])[0]?.[0];
  // A small accent on a dark or pale picture does not name it.
  return chromatic / total >= 0.2 ? top(hues) : top(neutral);
}

export async function colorFamily(input) {
  const data = await sharp(input).rotate().resize(64, 64, { fit: 'inside' }).removeAlpha().toColourspace('srgb').raw().toBuffer();
  return familyFromPixels(data);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dir = path.join(root, 'src/content/wallpapers');
  const all = process.argv.includes('--all');
  let changed = 0;
  for (const f of (await fs.readdir(dir)).filter((f) => f.endsWith('.json'))) {
    const file = path.join(dir, f);
    const text = await fs.readFile(file, 'utf8');
    const data = JSON.parse(text);
    if (data.family && !all) continue;
    const family = await colorFamily(path.join(root, 'public', data.thumb));
    if (family === data.family) continue;
    const out = {};
    for (const [k, v] of Object.entries(data)) {
      if (k === 'family') continue;
      out[k] = v;
      if (k === 'color') out.family = family;
    }
    await fs.writeFile(file, JSON.stringify(out, null, 2) + (text.endsWith('\n') ? '\n' : ''));
    changed++;
  }
  console.log(`family written for ${changed} wallpapers`);
}
