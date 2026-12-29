#!/usr/bin/env node
// Stamps a deterministic build hash into dist/sw.js SHELL_CACHE after `astro build`
// so every deployment rotates its navigation shell cache automatically without dirtying public/sw.js.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

const DIST = path.join(ROOT, 'dist');
const SW_PATH = path.join(DIST, 'sw.js');

if (!fs.existsSync(SW_PATH)) {
  console.error('✗ dist/sw.js not found — run astro build first.');
  process.exit(1);
}

const hash = crypto.createHash('sha256');
const astroDir = path.join(DIST, '_astro');
if (fs.existsSync(astroDir)) {
  for (const name of fs.readdirSync(astroDir).sort()) {
    hash.update(name);
    hash.update('\n');
  }
}
for (const rel of ['index.html', 'offline/index.html', 'manifest.webmanifest']) {
  const full = path.join(DIST, rel);
  if (fs.existsSync(full)) {
    hash.update(rel);
    hash.update(fs.readFileSync(full));
  }
}
const tag = hash.digest('hex').slice(0, 10);
const nextCacheName = `ps-shell-${tag}`;

const src = fs.readFileSync(SW_PATH, 'utf8');
const updated = src.replace(/const SHELL_CACHE = '[^']+';/, `const SHELL_CACHE = '${nextCacheName}';`);
if (updated === src) {
  console.error('✗ Could not find SHELL_CACHE declaration in dist/sw.js');
  process.exit(1);
}
fs.writeFileSync(SW_PATH, updated, 'utf8');
console.log(`✓ Stamped dist/sw.js SHELL_CACHE = '${nextCacheName}'`);
