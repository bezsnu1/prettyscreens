import test from 'node:test';
import assert from 'node:assert/strict';
import { openSplitter } from './helpers/splitter-page.mjs';

// A13: in "Arrange Screens" the dragged monitor must depend only on where the pointer is.
const positions = async (p) => new URL(await p.copyLink()).searchParams.get('pos');

/** Grabs the right monitor, runs the moves (px from the grab point) and returns the positions. */
const drag = async (moves) => {
  const p = await openSplitter({ page: 'dual-1440p' });
  p.click('data-stage-mode', 'arrange');
  const box = p.canvasBox();
  const x = box.width * 0.75;
  const y = box.height * 0.45;
  p.pointer('pointerdown', x, y);
  for (const [dx, dy] of moves) p.pointer('pointermove', x + dx, y + dy);
  p.pointer('pointerup', x, y);
  return positions(p);
};

test('a monitor held almost still does not run away from the pointer', async () => {
  const jitter = Array.from({ length: 40 }, (_, i) => [60, 140 + (i % 2) * 0.5]);
  assert.equal(await drag([[60, 140], ...jitter, [60, 140]]), await drag([[60, 140]]));
});

test('many small moves end where one big move ends', async () => {
  const steps = Array.from({ length: 60 }, (_, i) => [(i + 1) * 2, (i + 1) * 3]);
  assert.equal(await drag(steps), await drag([[120, 180]]));
});

test('bringing the pointer back brings the monitor back', async () => {
  assert.equal(await drag([[60, 140], [150, 200], [0, 0]]), '0,0;2560,0');
});
