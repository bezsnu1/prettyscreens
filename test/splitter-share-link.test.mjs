import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSplitterState, serializeSplitterState } from '../src/lib/tools-math.ts';
import { openSplitter } from './helpers/splitter-page.mjs';

// A12: the person who opens a copied setup link must see the sender's settings.
const cases = {
  'preset with bezel 0 and PPI off': (p) => {
    p.click('data-split-preset', 'dual-1440p-1080p');
    p.type('split-bezel', 0);
    p.setPpi(false);
  },
  'own sizes, side by side, bezel 0 and PPI off': (p) => {
    p.type('split-m0-w', 3440);
    p.type('split-bezel', 0);
    p.setPpi(false);
    p.click('data-split-layout', 'dual');
  },
  'a monitor without a diagonal': (p) => p.type('split-m1-in', ''),
  'preset whose offset was cleared by Reset': (p) => p.el('split-reset-btn').click(),
  'preset left as it is': (p) => p.click('data-split-preset', 'mac-14-4k'),
  'three own screens': (p) => {
    p.click('data-split-layout', 'triple');
    p.type('split-m2-off', 80);
  },
};

for (const page of ['dual-1440p', 'mac-14-4k', 'stacked-dual-1440p', 'triple-1440p']) {
  for (const [name, change] of Object.entries(cases)) {
    test(`setup link keeps the settings on the ${page} page: ${name}`, async () => {
      const sender = await openSplitter({ page });
      change(sender);
      const receiver = await openSplitter({ page, link: await sender.copyLink() });
      assert.deepEqual(receiver.settings(), sender.settings());
    });
  }
}

test('setup link says bezel 0, PPI off and side by side in so many words', () => {
  const qs = serializeSplitterState({
    preset: 'dual-1440p-1080p', arrangement: 'horizontal', bezelGap: 0, usePhysicalScale: false,
  });
  const parsed = parseSplitterState(`?${qs}`);
  assert.equal(parsed.preset, 'dual-1440p-1080p');
  assert.equal(parsed.bezelGap, 0);
  assert.equal(parsed.usePhysicalScale, false);
  assert.equal(parsed.arrangement, 'horizontal');
});

test('links copied before the fix still open the same way', async () => {
  const short = await openSplitter({ link: '?preset=dual-1440p-1080p' });
  assert.deepEqual(short.settings(), {
    layout: 'dual', bezel: 44, ppi: true, monitors: ['2560x1440x27x0', '1920x1080x24x0'],
  });
  const custom = await openSplitter({ link: '?m=2560x1440x27,1080x1920x24x80&arr=stacked&bezel=64&ppi=1' });
  assert.deepEqual(custom.settings(), {
    layout: 'stacked', bezel: 64, ppi: true, monitors: ['2560x1440x27x0', '1080x1920x24x80'],
  });
});
