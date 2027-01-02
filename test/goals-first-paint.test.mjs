import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_GOALS, DEFAULT_HEADING, GOAL_LAYOUTS, GOAL_MAX, HEADING_MAX } from '../src/lib/goals.ts';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// Without Astro's style markers.
const html = fs.readFileSync(path.join(root, 'dist/motivation/2027-goals/index.html'), 'utf8').replace(/ data-astro-cid-\w+/g, '');
const app = html.slice(html.indexOf('data-goals-app'), html.indexOf('id="gl-about-h"'));

test('the goals form is complete in the page, so it does not move when the script starts', () => {
  assert.match(html, /class="gl studio"[^>]*data-goals-app/);
  assert.match(app, /studio-preview/);
  const layouts = [...app.matchAll(/type="radio" name="tp" value="(\w+)"( checked)?/g)];
  assert.deepEqual(layouts.map((m) => m[1]), Object.keys(GOAL_LAYOUTS));
  assert.deepEqual(layouts.filter((m) => m[2]).map((m) => m[1]), ['goals']);
  const rows = [...app.matchAll(/<small>(\d+) \/ (\d+)<\/small><textarea[^>]*name="(\w+)"[^>]*>([^<]*)<\/textarea><\/label><label( hidden)?/g)];
  assert.deepEqual(rows.map((m) => m[4]), [DEFAULT_HEADING, ...DEFAULT_GOALS]);
  for (const [, count, max, name, text, hidden] of rows) {
    assert.equal(Number(count), text.length, name);
    assert.equal(Number(max), name === 'heading' ? HEADING_MAX : GOAL_MAX, name);
    assert.equal(Boolean(hidden), name === 'heading' || !text, `${name}: Done shows only next to a goal with words`);
  }
});

test('the goals page opens with the small preview and exports with the full photo', () => {
  const backgrounds = JSON.parse(app.match(/data-backgrounds="([^"]*)"/)[1].replaceAll('&quot;', '"').replaceAll('&#34;', '"').replaceAll('&amp;', '&').replaceAll('&#38;', '&'));
  for (const b of backgrounds) {
    assert.match(b.preview, /\/preview\.webp$/);
    assert.match(b.src, /\.jpg$/);
    assert.ok(b.width >= 1440 && b.height >= 2160, b.slug);
  }
  const source = fs.readFileSync(path.join(root, 'src/pages/motivation/2027-goals.astro'), 'utf8');
  assert.match(source, /await draw\(w, h, octx, snap, true, rev\)/, 'the download asks for the exact photo');
});

test('"My screen" makes a file with every pixel of the phone, also on a Galaxy Ultra', () => {
  const script = app.match(/<script>([^]*?canvas\.autoSize[^]*?)<\/script>/)[1];
  const size = (width, height, devicePixelRatio) => {
    const elements = {};
    const document = { getElementById: (id) => (elements[id] ??= {}) };
    new Function('document', 'window', 'screen', 'location', script)(document, { devicePixelRatio }, { width, height }, { hash: '' });
    return [elements['gl-canvas'].width, elements['gl-canvas'].height];
  };
  assert.deepEqual(size(384, 832, 3.75), [1440, 3120]); // Galaxy Ultra, QHD+
  assert.deepEqual(size(384, 832, 2.8125), [1080, 2340]); // Galaxy Ultra, FHD+
  assert.deepEqual(size(430, 932, 3), [1290, 2796]);
  assert.deepEqual(size(1920, 1080, 4), [3840, 2160]); // browser zoom does not make a file over 4K
});
