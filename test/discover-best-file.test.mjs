import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { bestFileForScreen } from '../src/lib/wallpaper-preview.ts';

const files = (...sizes) => sizes.map((s) => { const [width, height] = s.split('x').map(Number); return { width, height }; });
const pick = (list, w, h) => { const f = bestFileForScreen(list, w, h); return f && `${f.width}x${f.height}`; };

test('a 1440p monitor does not get a 1080 pixel tall file when a taller one exists', () => {
  const wide = files('5120x2160', '3440x1440', '2560x1440', '2560x1080', '1920x1080');
  assert.equal(pick(wide, 2560, 1440), '2560x1440');
  assert.equal(pick(wide, 2560, 1080), '2560x1080');
  assert.equal(pick(wide, 1366, 768), '1920x1080');
});

test('a 4K monitor gets the least enlarged file when nothing covers it', () => {
  const dual = files('5120x1440', '3840x1080', '2560x1440', '1920x1080');
  assert.equal(pick(dual, 3840, 2160), '2560x1440', 'same sharpness as 5120x1440 and the right shape');
  assert.equal(pick(dual, 5120, 1440), '5120x1440');
});

test('a file of the right shape wins over a smaller one that loses half of the picture', () => {
  assert.equal(pick(files('5120x1440', '3840x2160'), 2560, 1440), '3840x2160');
});

test('phones get a file that covers them, and a pixel of rounding does not matter', () => {
  const phone = files('1440x3120', '1440x2560', '1290x2796');
  assert.equal(pick(phone, 1440, 3120), '1440x3120');
  assert.equal(pick(phone, 1290, 2797), '1290x2796');
  assert.equal(pick(phone, 1080, 2340), '1290x2796');
});

test('no files gives no answer', () => {
  assert.equal(bestFileForScreen([], 1920, 1080), undefined);
});

test('the Discover button bar keeps its width on a phone held sideways', () => {
  const css = fs.readFileSync(new URL('../src/styles/discover.css', import.meta.url), 'utf8');
  const low = css.slice(css.indexOf('@media (max-height: 500px)'));
  const rail = low.match(/\.feed-rail \{([^}]*)\}/)[1];
  assert.match(rail, /width: auto/);
  assert.match(rail, /container-type: normal/, 'inline-size containment with width:auto collapses the bar');
});

test('on a low and narrow screen the feed ends above the site tab bar', () => {
  const css = fs.readFileSync(new URL('../src/styles/discover.css', import.meta.url), 'utf8');
  const low = css.slice(css.indexOf('@media (max-height: 500px)'), css.indexOf('@media (prefers-reduced-motion'));
  assert.match(low.slice(low.indexOf('@media (max-width: 820px)')), /\.feed-shell \{\s*bottom: calc\(56px/);
});
