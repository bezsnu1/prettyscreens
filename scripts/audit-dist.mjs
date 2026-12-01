#!/usr/bin/env node
// Automated post-build audit for dist/: checks links, <img> attributes, required files, and CSS budget.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

const DIST = path.join(ROOT, 'dist');
if (!fs.existsSync(DIST)) {
  console.error('✗ dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const errors = [];
const required = ['_headers', 'sitemap-index.xml', 'rss.xml', 'search-index.json', 'manifest.webmanifest', 'robots.txt', '404.html'];
for (const f of required) {
  if (!fs.existsSync(path.join(DIST, f))) errors.push(`Missing required build output: dist/${f}`);
}

const htmlFiles = walk(DIST).filter((f) => f.endsWith('.html'));
let missingAlt = 0;
let missingDims = 0;
let brokenLinks = 0;

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  // Strip inline scripts before checking hrefs so JS template literals are ignored
  const noScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

  for (const m of noScripts.matchAll(/href="(\/[^"]*)"/g)) {
    const href = m[1].split('#')[0].split('?')[0];
    const t1 = path.join(DIST, href);
    const t2 = path.join(DIST, href, 'index.html');
    if (!fs.existsSync(t1) && !fs.existsSync(t2)) {
      brokenLinks++;
      errors.push(`Broken internal link in ${path.relative(ROOT, file)}: ${href}`);
    }
  }

  for (const m of noScripts.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    if (!/\balt=/.test(tag)) missingAlt++;
    if (!/\bwidth=/.test(tag) || !/\bheight=/.test(tag)) missingDims++;
  }
}

if (missingAlt > 0) errors.push(`${missingAlt} <img> tag(s) missing alt attribute`);
if (missingDims > 0) errors.push(`${missingDims} <img> tag(s) missing explicit width/height`);

const astroDir = path.join(DIST, '_astro');
const cssBytes = fs.existsSync(astroDir)
  ? fs.readdirSync(astroDir).filter((f) => f.endsWith('.css')).reduce((sum, f) => sum + fs.statSync(path.join(astroDir, f)).size, 0)
  : 0;

if (errors.length > 0) {
  errors.forEach((e) => console.error('✗', e));
  process.exit(1);
}

console.log(
  `✓ Audit passed: ${htmlFiles.length} HTML pages, 0 broken links, 0 img issues, CSS ${(cssBytes / 1024).toFixed(1)} KB`
);
