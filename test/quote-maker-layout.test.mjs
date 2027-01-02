import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The quote maker used to get its layout and extra buttons from JavaScript, so the page
// jumped while loading (CLS 0.18 on desktop, 0.20 on phones). They must be in the HTML.
const page = fs.readFileSync('dist/motivation/create/index.html', 'utf8');
const script = fs.readFileSync('src/scripts/studio-maker.mjs', 'utf8');
const between = (from, to) => {
  const start = page.indexOf(from);
  assert.ok(start >= 0, `missing ${from}`);
  return page.slice(start, page.indexOf(to, start));
};

test('Quote maker HTML already has the final layout and buttons', () => {
  assert.match(page, /<div class="mk studio"/);

  const actions = between('<div class="mk-main-actions"', '<div class="mk-preview-row"');
  const order = ['id="studio-size"', 'id="mk-download"', 'Download PNG', 'id="mk-share"', 'id="studio-screen"', 'studio-preview'];
  const found = order.map((part) => actions.indexOf(part));
  assert.ok(found.every((at) => at >= 0), `missing button: ${order[found.indexOf(-1)]}`);
  assert.deepEqual(found, [...found].sort((a, b) => a - b), 'buttons must keep their order');

  const panel = between('id="mk-panel-text"', 'id="mk-text"');
  assert.deepEqual([...panel.matchAll(/type="radio" name="tp" value="(\w+)"/g)].map((m) => m[1]), ['loud', 'whisper', 'pair', 'free']);
  assert.match(panel, /value="free" checked/);
  assert.match(panel, />23 \/ 160 · Author 0 \/ 40</);
});

test('Quote maker script finds every control in the HTML instead of adding it', () => {
  for (const id of ['studio-layout', 'studio-controls', 'studio-size', 'studio-screen']) {
    assert.ok(page.includes(`id="${id}"`), `#${id} is missing in the page`);
    assert.ok(script.includes(`#${id}`), `#${id} is not used by the script`);
  }
  assert.doesNotMatch(script, /createElement\('(?!canvas')/);
});

test('The ordinary wallpaper maker keeps its own layout', () => {
  const maker = fs.readFileSync('dist/create/index.html', 'utf8');
  assert.match(maker, /<div class="mk"/);
  assert.match(maker, /Download wallpaper/);
  assert.doesNotMatch(maker, /studio-(layout|controls|size|screen|preview)/);
});

test('Lighthouse measures the quote maker on phones and desktop', () => {
  for (const file of ['lighthouserc.mobile.json', 'lighthouserc.desktop.json'])
    assert.ok(JSON.parse(fs.readFileSync(file, 'utf8')).ci.collect.url.includes('/motivation/create/'), file);
});
