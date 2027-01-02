import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { DISPLAY_PRESETS, resolveMatchingGalleryHub } from '../src/lib/monitor-ppi-math.ts';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

// The finder sets its "Browse …" link in the browser, so the dist/ link audit never sees these addresses.
test('Monitor Resolution Finder only links to pages that exist in dist/', (t) => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    t.skip('dist/ not built yet — run npm run build to verify finder links');
    return;
  }

  // href -> first screen size that produced it
  const seen = new Map();
  const visit = (width, height) => {
    const { href } = resolveMatchingGalleryHub(width, height);
    if (!seen.has(href)) seen.set(href, `${width}×${height}`);
  };
  // Every size the finder accepts (320–15360 × 320–8640) in 20 px steps, plus the built-in presets.
  for (let width = 320; width <= 15360; width += 20) {
    for (let height = 320; height <= 8640; height += 20) visit(width, height);
  }
  for (const preset of DISPLAY_PRESETS) visit(preset.width, preset.height);

  // If a new branch is added that the sweep never reaches, fail instead of leaving it unchecked.
  const source = fs.readFileSync(path.join(ROOT, 'src/lib/monitor-ppi-math.ts'), 'utf8');
  const literals = [...source.matchAll(/href: '([^']+)'/g)].map((m) => m[1]);
  assert.ok(literals.length > 0, 'Expected literal gallery hrefs in monitor-ppi-math.ts');
  assert.deepEqual(literals.filter((href) => !seen.has(href)), [], 'Sweep does not reach these links');

  const dead = [...seen]
    .filter(([href]) => !fs.existsSync(path.join(DIST, href, 'index.html')))
    .map(([href, size]) => `${href} (e.g. ${size})`);
  assert.deepEqual(dead, [], 'Finder links to pages that were not built');
});
