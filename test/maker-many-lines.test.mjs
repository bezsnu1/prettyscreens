import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';

// The renderer uses extensionless imports that the site bundler resolves; Node needs the .ts added.
registerHooks({
  resolve(specifier, context, next) {
    return next(/^\.{1,2}\//.test(specifier) && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context);
  },
});
const font = (file, name) =>
  GlobalFonts.registerFromPath(fileURLToPath(new URL(`../public/fonts/${file}`, import.meta.url)), name);
font('instrument-serif-latin.woff2', 'Instrument Serif');
font('inter-latin-var.woff2', 'Inter Variable');
globalThis.document ??= { fonts: { load: async () => [] }, createElement: () => createCanvas(1, 1) };

const { renderMakerCanvas } = await import('../src/scripts/maker-renderer.ts');
const { createDefaultMakerState } = await import('../src/lib/maker-state.ts');

/** Renders a design on black and measures the pixels of the text itself. */
async function draw(W, H, state) {
  await new Promise((r) => setImmediate(r)); // Lets Node free the previous canvas; large ones add up quickly.
  const canvas = createCanvas(W, H);
  const { textBox } = await renderMakerCanvas({
    canvas, W, H, full: true, isPreviewCanvas: false, state: { ...createDefaultMakerState('black'), ...state },
    photo: null, bgColor: '#000000', grads: [], inkIsDark: false,
    activeSnap: { x: false, y: false }, isCurrent: () => true,
  });
  const px = canvas.getContext('2d').getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (px[(y * W + x) * 4] > 128) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, textBox };
}
const lines = (n) => Array.from({ length: n }, (_, i) => `Line ${i + 1}`).join('\n');
const SIZES = [[1920, 1080], [3840, 2160], [1290, 2796], [1080, 1920], [2048, 2048], [3840, 1080]];

for (const [W, H] of SIZES)
  test(`Maker keeps 8 or more typed lines readable and inside ${W}x${H}`, async () => {
    for (const font of ['serif', 'italic', 'sans', 'quiet', 'caps', 'mono', 'card'])
      for (const n of [8, 12, 20])
        for (const extra of [{}, { author: 'Seneca', fsize: 160, tback: 'pill' }]) {
          const r = await draw(W, H, { font, text: lines(n), ...extra });
          const where = `${font}, ${n} lines, ${JSON.stringify(extra)}: ${JSON.stringify(r)}`;
          assert.ok(r.x0 > 0 && r.y0 > 0 && r.x1 < W - 1 && r.y1 < H - 1, `cut off: ${where}`);
          const perLine = r.h / (n + (extra.author ? 1 : 0));
          assert.ok(perLine >= Math.min(W, H) * 0.03, `too small: ${where}`);
        }
  });

test('Maker wraps a long line among 8 typed lines and still fits the picture', async () => {
  const text = `${lines(7)}\nThis one line is much longer than all of the other lines in this design`;
  for (const [W, H] of SIZES) {
    const r = await draw(W, H, { text });
    assert.ok(r.h > H * 0.25, `too small: ${JSON.stringify(r)}`);
    assert.ok(r.x0 > 0 && r.y0 > 0 && r.x1 < W - 1 && r.y1 < H - 1, `cut off: ${JSON.stringify(r)}`);
  }
});

test('Maker leaves the text size unchanged at 7 typed lines', async () => {
  const { textBox } = await draw(1920, 1080, { text: lines(7) });
  // 7 lines at the full 91.8 px serif size (line height 1.08) plus the 32.4 px drag area on both sides.
  assert.ok(Math.abs(textBox.h - (7 * 91.8 * 1.08 + 2 * 32.4)) < 0.01, JSON.stringify(textBox));
});

const inside = (r, W, H) => r.x0 > 0 && r.y0 > 0 && r.x1 < W - 1 && r.y1 < H - 1;
const QUOTE =
  'The happiness of your life depends upon the quality of your thoughts, therefore guard them well and take care that you entertain no notions unsuitable to virtue';

for (const [W, H] of [...SIZES, [960, 960], [7680, 480], [480, 7680]])
  test(`Maker never cuts off large text with up to 7 lines on ${W}x${H}`, async () => {
    for (const font of ['serif', 'italic', 'sans', 'quiet', 'caps', 'mono', 'card'])
      for (const text of [QUOTE, lines(7), lines(4), 'ÅÉ over the top of this line\n'.repeat(7).trim()])
        for (const extra of [{ fsize: 148 }, { fsize: 160, twidth: 92, tback: 'pill' }]) {
          const r = await draw(W, H, { font, text, author: 'Seneca', ...extra });
          const where = `${font}, ${JSON.stringify(extra)}, ${text.slice(0, 20)}: ${JSON.stringify(r)}`;
          assert.ok(inside(r, W, H), `cut off: ${where}`);
          // The text background has to fit too. The drag area adds the same pad on every side.
          const pad = Math.max(18, Math.min(W, H) * 0.03);
          assert.ok(r.textBox.w - pad * 2 <= W && r.textBox.h - pad * 2 <= H, `background cut off: ${where}`);
          assert.ok(Math.max(r.w, r.h) > Math.min(W, H) * 0.3, `too small: ${where}`);
        }
  });

test('Maker keeps one very long word inside a tall picture', async () => {
  const r = await draw(1080, 1920, { text: 'W'.repeat(160), fsize: 160 });
  assert.ok(inside(r, 1080, 1920) && r.w > 1080 * 0.3, JSON.stringify(r));
});

test('Maker leaves large text unchanged when it already fits', async () => {
  const pad = 2 * 32.4;
  const big = await draw(1920, 1080, { text: lines(4), author: 'Seneca', fsize: 148 });
  assert.ok(Math.abs(big.textBox.h - (4.95 * 91.8 * 1.48 * 1.08 + pad)) < 0.01, JSON.stringify(big));
  // Taller than the usual margin allows, but still inside the picture.
  const tall = await draw(1920, 1080, { text: lines(7), fsize: 140 });
  assert.ok(Math.abs(tall.textBox.h - (7 * 91.8 * 1.4 * 1.08 + pad)) < 0.01, JSON.stringify(tall));
});
