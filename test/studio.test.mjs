import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { plan, chars, validateStudioText } from '../src/lib/studio.mjs';
import { paint, home } from '../src/lib/studio-paint.mjs';
import { buildZipParts } from '../src/lib/tools-math.ts';
const layouts = ['goals', 'word', 'three', 'quarters', 'steps', 'card', 'pair', 'loud', 'whisper'];
function data(tp) {
  return {
    tp,
    heading: 'This year I will',
    main: 'Run a half marathon',
    word: 'ŁÓDŹ',
    items: ['Read books', 'Zażółć gęślą jaźń', 'Save', 'Learn', 'Sleep']
      .slice(0, { steps: 3, three: 3, quarters: 4 }[tp] || 5)
      .map((text, id) => ({ text, id, done: true })),
    text: 'Start small. Start now.',
    author: 'ŁÓDŹ',
  };
}
for (const tp of layouts)
  test('Studio bounds, contrast and text: ' + tp, () => {
    for (const [w, h] of [
      [390, 844],
      [768, 432],
      [1024, 288],
    ]) {
      if (tp === 'pair' && w > h) continue;
      const c = createCanvas(w, h).getContext('2d');
      for (let n = 0; n < 4; n++) {
        let pixels = c.createImageData(w, h);
        for (let i = 0; i < pixels.data.length; i += 4) {
          const v = n === 0 ? 255 : n === 1 ? 0 : n === 2 ? ((i / 4 + Math.floor(i / 4 / w)) % 2) * 255 : i % 255;
          pixels.data[i] = v;
          pixels.data[i + 1] = n === 3 ? 255 - v : v;
          pixels.data[i + 2] = v;
          pixels.data[i + 3] = 255;
        }
        c.putImageData(pixels, 0, 0);
        const r = paint(c, { ...data(tp), side: n % 2 ? 'right' : 'left' });
        assert.ok(r.ratio >= 4.5);
        assert.ok(r.rows.length);
        for (const row of r.rows) {
          assert.ok(row.y0 >= h * (h > w ? 0.32 : 0.12) && row.y0 + row.h <= h * (h > w ? 0.86 : 0.84) + 0.01);
          if (tp === 'loud' && w < h) assert.ok(row.x >= 0.08 * w && row.r <= 0.92 * w);
          if (w >= 3 * h) assert.ok(row.r <= 0.47 * w || row.x >= 0.53 * w);
          for (const line of row.lines) assert.ok(line.w <= row.r - row.x);
        }
      }
    }
  });
test('NFC and extreme lengths never mutate original slots', () => {
  assert.equal(chars('Zażółć gęślą jaźń').join(''), 'Zażółć gęślą jaźń');
  const c = createCanvas(1290, 2796).getContext('2d'),
    s = data('goals');
  s.items.forEach((a) => (a.text = 'W'.repeat(80)));
  const r = plan(c, s);
  assert.ok(r.cut.length && r.rows.length === 7);
  assert.ok(s.items.every((a) => a.text.length === 80));
  assert.ok(r.rows.some((r) => r.lines.at(-1).a.endsWith('…')));
});
test('Lock PNG and clean Home PNG are separate ZIP members', async () => {
  globalThis.document = { createElement: () => createCanvas(1, 1) };
  try {
    let entries = [];
    for (const mode of ['lock', 'home']) {
      let c = createCanvas(390, 844).getContext('2d');
      c.fillStyle = 'white';
      c.fillRect(0, 0, 390, 844);
      if (mode === 'lock') paint(c, data('pair'));
      else home(c);
      let bytes = c.canvas.toBuffer('image/png'),
        im = await loadImage(bytes);
      assert.deepEqual([im.width, im.height], [390, 844]);
      if (mode === 'home') assert.ok(Math.abs(c.getImageData(190, 440, 1, 1).data[0] - 148) <= 1);
      entries.push({ name: mode + '-390x844.png', data: bytes });
    }
    const zip = Buffer.concat(buildZipParts(entries));
    for (const e of entries) assert.ok(zip.includes(e.name) && zip.includes(e.data));
  } finally {
    delete globalThis.document;
  }
});
test('Only dedicated routes import studio modules and storage', () => {
  const read = (p) => readFileSync('src/' + p, 'utf8');
  for (const p of [
    'pages/create.astro',
    'components/Maker.astro',
    'scripts/maker.ts',
    'scripts/maker-renderer.ts',
    'lib/maker-state.ts',
  ])
    assert.doesNotMatch(
      read(p),
      /studio-maker|studio\.css|ps_motivation_designs_v1|Quiet reminder|Lock and Home/i,
    );
  assert.match(read('scripts/maker.ts'), /foreign\?'':location\.hash/);
  for (const p of ['pages/motivation/2027-goals.astro', 'scripts/studio-maker.mjs'])
    assert.doesNotMatch(read(p), /paper note/i);
});
test('Maker limits and one-character designs fit or explicitly report shortening', () => {
  const c = createCanvas(1290, 2796).getContext('2d');
  for (const tp of ['loud', 'whisper', 'pair']) {
    for (const n of [1, 40, 80, 160]) {
      const s = { tp, text: 'W'.repeat(n), author: 'M'.repeat(Math.min(n, 40)) };
      const { rows, cut } = plan(c, s);
      assert.equal(rows.length, 2);
      assert.ok(rows[0].y0 + rows[0].h <= rows[1].y0);
      for (const row of rows) {
        assert.ok(row.lines.every((line) => line.w <= row.r - row.x));
        if (row.lines.at(-1).a.endsWith('…')) assert.ok(cut.includes(row.role));
      }
    }
  }
});

test('Goals card covers only the final third of the selected dual monitor', () => {
  const photo = createCanvas(512, 144);
  const source = photo.getContext('2d');
  source.fillStyle = '#0080ff';
  source.fillRect(0, 0, 512, 144);
  const ctx = createCanvas(5120, 1440).getContext('2d');
  for (const [side, start, end] of [['left', 1706, 2560], ['right', 4266, 5120]]) {
    ctx.fillStyle = '#f8e4e3';
    ctx.fillRect(0, 0, 5120, 1440);
    paint(ctx, { ...data('card'), side }, photo);
    for (const y of [0, 720, 1439]) {
      const row = ctx.getImageData(0, y, 5120, 1).data;
      for (let x = 0; x < 5120; x++) {
        const i = x * 4;
        const blue = row[i] === 0 && row[i + 1] === 128 && row[i + 2] === 255;
        assert.equal(blue, x < start || x >= end, side + ' ' + x + ',' + y);
      }
    }
  }
});

test('P2-B: shortening text or confirming a cut clears only the Studio warning', () => {
  const status = { textContent: '' };
  const validate = (text, confirm = false) => validateStudioText(status, chars(text).length <= 160, confirm);
  assert.equal(validate('a'.repeat(161)), false);
  assert.equal(status.textContent, 'Shorten your text.');
  assert.equal(validate('Zażółć gęślą jaźń'), true);
  assert.equal(status.textContent, '');
  assert.equal(validate('abc', true), false);
  assert.equal(status.textContent, 'Confirm shortened text first.');
  assert.equal(validate('abc'), true);
  assert.equal(status.textContent, '');
  status.textContent = 'Preview could not load.';
  validate('abc');
  assert.equal(status.textContent, 'Preview could not load.');
});
