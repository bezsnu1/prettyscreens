// AI-upscale low-resolution wallpapers (long side < 2560 px) with Real-ESRGAN, then rebuild
// all sizes, previews and JSON via processImage (titles, descriptions, tags and dates are kept).
// Usage: node scripts/upscale-lowres.mjs <path-to-realesrgan-ncnn-vulkan.exe> [slug ...] [--trim-edge <px>]
// Needs a Vulkan GPU. Old download files that are no longer referenced are removed.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { CONTENT_DIR, ROOT, processImage } from './lib.mjs';

export const DEFAULT_TRIM_EDGE_PX = 6;
export const MIN_TRIM_SIDE_PX = 512;

/**
 * Parses CLI arguments for upscale-lowres.mjs.
 * Supports `--trim-edge <px>` or `--trim-edge=<px>` (default 6; 0 disables pre-upscale trim).
 * @param {string[]} argv
 */
export function parseUpscaleArgs(argv) {
  let trimEdge = DEFAULT_TRIM_EDGE_PX;
  const positional = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--trim-edge' || arg.startsWith('--trim-edge=')) {
      const raw = arg === '--trim-edge' ? argv[++i] : arg.slice('--trim-edge='.length);
      const parsed = Number(raw);
      if (raw === undefined || raw === '' || !Number.isInteger(parsed) || parsed < 0) {
        throw new Error(`Invalid --trim-edge value "${raw ?? ''}" (expected integer >= 0).`);
      }
      trimEdge = parsed;
      continue;
    }
    if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    }
    positional.push(arg);
  }

  const [exe, ...only] = positional;
  return { exe, only, trimEdge };
}

/**
 * Trims `trimEdge` pixels from all 4 edges before Real-ESRGAN upscaling to eliminate
 * 1px source edge artifacts before x4 amplification. Skips images with min(w, h) < 512.
 * @param {string} srcPath
 * @param {string} outPath
 * @param {number} [trimEdge]
 */
export async function trimSourceEdges(srcPath, outPath, trimEdge = DEFAULT_TRIM_EDGE_PX) {
  const { width, height } = await sharp(srcPath).rotate().metadata();
  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    throw new Error(`Cannot read dimensions of ${srcPath}`);
  }
  if (trimEdge <= 0 || Math.min(width, height) < MIN_TRIM_SIDE_PX || width <= trimEdge * 2 || height <= trimEdge * 2) {
    return { trimmed: false, inputPath: srcPath, width, height, trimEdge: 0 };
  }
  const nextWidth = width - trimEdge * 2;
  const nextHeight = height - trimEdge * 2;
  await sharp(srcPath)
    .rotate()
    .extract({ left: trimEdge, top: trimEdge, width: nextWidth, height: nextHeight })
    .png()
    .toFile(outPath);
  return { trimmed: true, inputPath: outPath, width: nextWidth, height: nextHeight, trimEdge };
}

async function runCli(argv) {
  let opts;
  try {
    opts = parseUpscaleArgs(argv);
  } catch (err) {
    console.error(err.message);
    return 1;
  }

  const { exe, only, trimEdge } = opts;
  if (!exe) {
    console.error('Usage: node scripts/upscale-lowres.mjs <realesrgan-ncnn-vulkan.exe> [slug ...] [--trim-edge 6]');
    return 1;
  }
  const models = path.join(path.dirname(exe), 'models');
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'upscale-'));

  try {
    const files = (await fs.readdir(CONTENT_DIR)).filter((f) => f.endsWith('.json'));
    let done = 0;
    for (const f of files) {
      const slug = f.slice(0, -5);
      if (only.length && !only.includes(slug)) continue;
      const jsonPath = path.join(CONTENT_DIR, f);
      const data = JSON.parse(await fs.readFile(jsonPath, 'utf8'));
      if (Math.max(data.width, data.height) >= 2560) continue;

      const best = [...data.downloads].sort((a, b) => b.width * b.height - a.width * a.height)[0];
      const src = path.join(ROOT, 'public', best.file);
      const srcTrim = path.join(tmp, `${slug}-src-trim.png`);
      const up = path.join(tmp, `${slug}-x4.png`);
      const sized = path.join(tmp, `${slug}.png`);

      const prepped = await trimSourceEdges(src, srcTrim, trimEdge);
      execFileSync(exe, ['-i', prepped.inputPath, '-o', up, '-n', 'realesrgan-x4plus', '-m', models], { stdio: 'ignore' });
      if (prepped.trimmed) await fs.rm(srcTrim, { force: true });

      // Target: just large enough for the biggest standard size of this orientation.
      const { width: w, height: h } = await sharp(up).metadata();
      const target = data.orientation === 'portrait' ? [1440, 2796] : data.orientation === 'square' ? [2048, 2048] : [3840, 2160];
      const scale = Math.max(target[0] / w, target[1] / h);
      await sharp(up).resize(Math.round(w * scale), Math.round(h * scale), { kernel: 'lanczos3' }).png().toFile(sized);

      const oldFiles = data.downloads.map((d) => d.file);
      const { data: next } = await processImage(sized, slug);
      const keep = new Set(next.downloads.map((d) => d.file));
      for (const file of oldFiles) if (!keep.has(file)) await fs.rm(path.join(ROOT, 'public', file), { force: true });
      await fs.rm(up, { force: true });
      await fs.rm(sized, { force: true });
      console.log(`✓ ${slug}: ${data.width}x${data.height} → ${next.width}x${next.height}`);
      done++;
    }
    console.log(`Upscaled ${done} wallpaper(s).`);
    return 0;
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
