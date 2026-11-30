#!/usr/bin/env node
// Usage: node scripts/process-image.mjs <image> <slug>
// Generates all sizes + JSON with TODO text fields (fill them in afterwards).
import { processImage, uniqueSlug, exists, CONTENT_DIR } from './lib.mjs';
import path from 'node:path';

const [input, slugArg] = process.argv.slice(2);
if (!input || !slugArg) {
  console.error('Usage: node scripts/process-image.mjs <image> <slug>');
  process.exit(1);
}
// Re-processing an existing slug keeps its texts; a new slug must be unique.
const slug = (await exists(path.join(CONTENT_DIR, `${slugArg}.json`))) ? slugArg : await uniqueSlug(slugArg);
const { jsonPath, data } = await processImage(input, slug);
console.log(JSON.stringify({ slug, json: path.relative(process.cwd(), jsonPath), ...data }, null, 2));
