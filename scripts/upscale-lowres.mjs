// AI-upscale low-resolution wallpapers (long side < 2560 px) with Real-ESRGAN, then rebuild
// all sizes, previews and JSON via processImage (titles, descriptions, tags and dates are kept).
// Usage: node scripts/upscale-lowres.mjs <path-to-realesrgan-ncnn-vulkan.exe> [slug ...]
// Needs a Vulkan GPU. Old download files that are no longer referenced are removed.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { CONTENT_DIR, ROOT, processImage } from './lib.mjs';

const [exe, ...only] = process.argv.slice(2);
if (!exe) { console.error('Usage: node scripts/upscale-lowres.mjs <realesrgan-ncnn-vulkan.exe> [slug ...]'); process.exit(1); }
const models = path.join(path.dirname(exe), 'models');
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'upscale-'));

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
  const up = path.join(tmp, `${slug}-x4.png`);
  const sized = path.join(tmp, `${slug}.png`);
  execFileSync(exe, ['-i', src, '-o', up, '-n', 'realesrgan-x4plus', '-m', models], { stdio: 'ignore' });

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
await fs.rm(tmp, { recursive: true, force: true });
console.log(`Upscaled ${done} wallpaper(s).`);
