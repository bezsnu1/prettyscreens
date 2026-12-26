#!/usr/bin/env node
// Usage: node scripts/process-image.mjs <image> <slug> [--force] [--amoled]
// Runs the local QA + perceptual similarity gate before generating image sizes and JSON.
// Fails with exit code 1 on QA FAIL or duplicate/too-similar image unless --force is passed.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { processImage, slugify, uniqueSlug, exists, CONTENT_DIR } from './lib.mjs';
import { assertWallpaperQuality, formatReport } from './qa-wallpaper.mjs';

export function validateSlugArg(slugArg) {
  if (typeof slugArg !== 'string' || !slugArg.trim()) {
    throw new Error('Invalid slug: expected a non-empty lowercase slug');
  }
  if (/[\\/]|\.\./.test(slugArg)) {
    throw new Error(`Invalid slug "${slugArg}": path separators and ".." are not allowed`);
  }
  const normalized = slugify(slugArg);
  if (!normalized) {
    throw new Error(`Invalid slug "${slugArg}": must contain alphanumeric characters`);
  }
  return normalized;
}

export function parseArgs(argv) {
  const positional = [];
  let force = false;
  let amoled = false;

  for (const arg of argv) {
    if (arg === '--force') force = true;
    else if (arg === '--amoled') amoled = true;
    else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
    else positional.push(arg);
  }
  return { input: positional[0], slugArg: positional[1], force, amoled };
}

export async function runProcessImage(argv) {
  let parsed;
  try {
    parsed = parseArgs(argv);
  } catch (err) {
    console.error(err.message);
    console.error('Usage: node scripts/process-image.mjs <image> <slug> [--force] [--amoled]');
    return 1;
  }

  const { input, slugArg, force, amoled } = parsed;
  if (!input || !slugArg) {
    console.error('Usage: node scripts/process-image.mjs <image> <slug> [--force] [--amoled]');
    return 1;
  }

  let safeSlug;
  try {
    safeSlug = validateSlugArg(slugArg);
  } catch (err) {
    console.error(`✗ ${err.message}`);
    return 1;
  }

  // Re-processing an existing slug keeps its texts and excludes itself from similarity matching.
  const isExisting = await exists(path.join(CONTENT_DIR, `${safeSlug}.json`));
  const slug = isExisting ? safeSlug : await uniqueSlug(safeSlug);

  let report;
  try {
    report = await assertWallpaperQuality(input, {
      name: path.basename(input),
      amoled,
      checkSimilar: true,
      excludeSlug: isExisting ? slug : null,
      force,
    });
  } catch (err) {
    console.error(`✗ ${err.message}`);
    if (err.report) console.error(formatReport([err.report]));
    console.error('Refused to add image to repository. Fix the source image or pass --force only for manual emergency override.');
    return 1;
  }

  if (report.status === 'FAIL' && force) {
    console.warn(`⚠ --force specified: bypassing quality gate FAIL for ${path.basename(input)}: ${report.reasons.join('; ')}`);
  } else if (report.status === 'WARN') {
    console.warn('Manual review required for ' + path.basename(input) + ': ' + report.reasons.join('; '));
    if (!force) return 1;
  }

  const { jsonPath, data } = await processImage(input, slug);
  console.log(JSON.stringify({ slug, json: path.relative(process.cwd(), jsonPath), ...data }, null, 2));
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runProcessImage(process.argv.slice(2));
}
