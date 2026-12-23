#!/usr/bin/env node
// Generates deterministic src/data/media-manifest.json from public/wallpapers/.
// Usage:
//   node scripts/build-media-manifest.mjs          (full rebuild from public/wallpapers/)
//   node scripts/build-media-manifest.mjs --merge  (merge new public/wallpapers/ entries into existing manifest)
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './lib.mjs';

export const MANIFEST_PATH = path.join(ROOT, 'src', 'data', 'media-manifest.json');
export const WALLPAPERS_PUBLIC_DIR = path.join(ROOT, 'public', 'wallpapers');
export const MEDIA_EXT_RE = /\.(webp|avif|jpe?g|png)$/i;

const asciiSort = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function sortManifest(raw) {
  const sorted = {};
  for (const slug of Object.keys(raw).sort(asciiSort)) {
    const files = raw[slug];
    if (!files || typeof files !== 'object') continue;
    const sortedFiles = {};
    for (const file of Object.keys(files).sort(asciiSort)) {
      const size = Number(files[file]);
      if (Number.isFinite(size) && size >= 0) sortedFiles[file] = size;
    }
    if (Object.keys(sortedFiles).length > 0) sorted[slug] = sortedFiles;
  }
  return sorted;
}

export async function scanWallpapersDir(dir = WALLPAPERS_PUBLIC_DIR) {
  const result = {};
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return result;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    const slugDir = path.join(dir, slug);
    const files = await fs.readdir(slugDir, { withFileTypes: true });
    const fileMap = {};
    for (const f of files) {
      if (!f.isFile() || !MEDIA_EXT_RE.test(f.name)) continue;
      const st = await fs.stat(path.join(slugDir, f.name));
      fileMap[f.name] = st.size;
    }
    if (Object.keys(fileMap).length > 0) result[slug] = fileMap;
  }
  return result;
}

export async function buildMediaManifest({
  merge = false,
  publicDir = WALLPAPERS_PUBLIC_DIR,
  manifestPath = MANIFEST_PATH,
} = {}) {
  let base = {};
  if (merge) {
    try {
      base = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
    } catch {
      base = {};
    }
  }

  const scanned = await scanWallpapersDir(publicDir);
  const merged = { ...base };
  for (const [slug, files] of Object.entries(scanned)) {
    merged[slug] = { ...(merged[slug] || {}), ...files };
  }

  const sorted = sortManifest(merged);
  await fs.mkdir(path.dirname(manifestPath), { recursive: true });
  await fs.writeFile(manifestPath, `${JSON.stringify(sorted, null, 2)}\n`, 'utf8');

  const slugCount = Object.keys(sorted).length;
  const fileCount = Object.values(sorted).reduce((acc, m) => acc + Object.keys(m).length, 0);
  const scannedFiles = Object.values(scanned).reduce((acc, m) => acc + Object.keys(m).length, 0);
  return { slugCount, fileCount, scannedFiles };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const merge = process.argv.includes('--merge');
  const { slugCount, fileCount, scannedFiles } = await buildMediaManifest({ merge });
  console.log(
    `✓ media-manifest.json (${merge ? 'merged' : 'built'}): ${slugCount} slugs, ${fileCount} files (${scannedFiles} scanned from public/wallpapers/)`,
  );
}
