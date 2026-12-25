#!/usr/bin/env node
// Computes real pixel True Black % (#000000 or relative luminance < 3%) and estimated
// OLED Battery Saver Score for AMOLED & dark wallpapers into src/data/amoled-scores.json.
// Never modifies src/content/wallpapers/*.json generated fields.
//
// Usage:
//   node scripts/compute-amoled-scores.mjs
//   node scripts/compute-amoled-scores.mjs --all
//   node scripts/compute-amoled-scores.mjs --slug <slug>
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { CONTENT_DIR, PUBLIC_DIR, ROOT, exists } from './lib.mjs';
import { SITE } from '../src/site.config.mjs';
import { isAmoledWallpaper, lumaOf } from '../src/lib/wallpaper-predicates.mjs';

const OUT_PATH = path.join(ROOT, 'src', 'data', 'amoled-scores.json');
const RETIRED_PATH = path.join(ROOT, 'src', 'data', 'retired.json');
const LUMA_LIMIT = 0.03 * 255; // < 3% relative luminance

function analyzeRgb(data) {
  const totalPixels = Math.floor(data.length / 3);
  if (totalPixels <= 0) return { tb: 0, pb: 0, save: 0 };
  let pure = 0;
  let trueBlack = 0;
  for (let i = 0; i + 2 < data.length; i += 3) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (r === 0 && g === 0 && b === 0) {
      pure++;
      trueBlack++;
    } else if (0.2126 * r + 0.7152 * g + 0.0722 * b < LUMA_LIMIT) {
      trueBlack++;
    }
  }
  const tb = Math.round((trueBlack / totalPixels) * 100);
  const pb = Math.round((pure / totalPixels) * 100);
  const save = Math.max(0, Math.min(60, Math.round(tb * 0.6)));
  return { tb, pb, save };
}

async function loadImageBuffer(slug, json) {
  const localCandidates = [
    path.join(PUBLIC_DIR, slug, 'preview.webp'),
    path.join(PUBLIC_DIR, slug, 'thumb.webp'),
  ];
  for (const candidate of localCandidates) {
    if (await exists(candidate)) {
      return fs.readFile(candidate);
    }
  }

  const base = (process.env.PUBLIC_IMAGE_BASE || SITE.imageBase || '').replace(/\/$/, '');
  if (!base) return null;
  const rel = (json.thumb || `/wallpapers/${slug}/thumb.webp`).replace(/^\/+/, '');
  const url = `${base}/${rel}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function measureWallpaper(slug, json) {
  const buf = await loadImageBuffer(slug, json);
  if (!buf) return null;
  const { data } = await sharp(buf, { limitInputPixels: 150_000_000 })
    .resize(320, 320, { fit: 'inside', withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return analyzeRgb(data);
}

async function main() {
  const args = process.argv.slice(2);
  const scanAll = args.includes('--all');
  const slugIdx = args.indexOf('--slug');
  const singleSlug = slugIdx >= 0 ? args[slugIdx + 1] : null;

  const retired = new Set(JSON.parse(await fs.readFile(RETIRED_PATH, 'utf8')));
  const existing = (await exists(OUT_PATH))
    ? JSON.parse(await fs.readFile(OUT_PATH, 'utf8'))
    : {};

  const files = (await fs.readdir(CONTENT_DIR)).filter((f) => f.endsWith('.json')).sort();
  const candidates = [];
  for (const f of files) {
    const slug = f.replace(/\.json$/, '');
    if (singleSlug && slug !== singleSlug) continue;
    if (!singleSlug && retired.has(slug)) continue;
    const json = JSON.parse(await fs.readFile(path.join(CONTENT_DIR, f), 'utf8'));
    if (!singleSlug && json.category === 'motivation') continue;
    const isDarkCandidate =
      scanAll ||
      Boolean(singleSlug) ||
      isAmoledWallpaper({ id: slug, data: json }) ||
      json.category === 'dark' ||
      lumaOf(json.color) < 42;
    if (isDarkCandidate) candidates.push({ slug, json });
  }

  console.log(`Scanning ${candidates.length} AMOLED/dark wallpaper(s) for True Black (<3% luma)...`);
  const results = singleSlug ? { ...existing } : {};
  let measured = 0;
  let qualified = 0;
  let failed = 0;

  const CONCURRENCY = 12;
  let cursor = 0;
  async function worker() {
    while (cursor < candidates.length) {
      const idx = cursor++;
      const { slug, json } = candidates[idx];
      try {
        const metrics = await measureWallpaper(slug, json);
        if (!metrics) {
          failed++;
          continue;
        }
        measured++;
        if (metrics.tb >= 20) {
          results[slug] = metrics;
          qualified++;
        } else if (singleSlug) {
          delete results[slug];
        }
      } catch (err) {
        failed++;
        console.warn(`skip ${slug}: ${err.message}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  const sorted = Object.fromEntries(
    Object.entries(results).sort(([a], [b]) => a.localeCompare(b)),
  );
  await fs.writeFile(OUT_PATH, `${JSON.stringify(sorted, null, 2)}\n`, 'utf8');

  const ultra = Object.values(sorted).filter((x) => x.tb >= 70).length;
  const trueAmoled = Object.values(sorted).filter((x) => x.tb >= 45).length;
  console.log(
    `✓ Measured ${measured}/${candidates.length} (${failed} unavailable) → ${qualified} saved (>=20% True Black): ${ultra} Ultra Saver (>=70%), ${trueAmoled} True AMOLED (>=45%)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
