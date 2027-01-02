import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { isTallEnoughForPhoneCrop, screenPixels, uprightPhoneScreen } from '../src/lib/wallpaper-preview.ts';

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('screenPixels gives the real size of the densest phones', () => {
  assert.deepEqual(screenPixels(384, 832, 3.75), { w: 1440, h: 3120 }, 'Galaxy S24, S25 and S26 Ultra at QHD+');
  assert.deepEqual(screenPixels(384, 832, 3.5), { w: 1344, h: 2912 });
  assert.deepEqual(screenPixels(440, 956, 3), { w: 1320, h: 2868 }, 'iPhone Pro Max');
  assert.deepEqual(screenPixels(1920, 1080, 1), { w: 1920, h: 1080 });
});

test('screenPixels copes with a missing ratio, extreme zoom and a tiny screen', () => {
  assert.deepEqual(screenPixels(1920, 1080, undefined), { w: 1920, h: 1080 });
  assert.deepEqual(screenPixels(1920, 1080, 10), { w: 7680, h: 4320 });
  assert.deepEqual(screenPixels(100, 100, 1), { w: 320, h: 320 });
});

test('a 4K picture still gets an upright crop on a Galaxy Ultra', () => {
  assert.equal(isTallEnoughForPhoneCrop(2160, 832, 3.75), true);
  assert.equal(isTallEnoughForPhoneCrop(2160, 956, 3), true);
  assert.equal(isTallEnoughForPhoneCrop(1080, 832, 3.75), false, 'a 1080p picture is too small');
});

test('the wallpaper page, Discover and the makers count pixels up to a ratio of 4', () => {
  for (const file of ['src/scripts/wallpaper-page.ts', 'src/scripts/discover.ts']) assert.match(read(file), /screenPixels\(/, file);
  for (const file of ['src/scripts/wallpaper-page.ts', 'src/scripts/discover.ts', 'src/components/Maker.astro', 'src/components/CalendarMakerApp.astro', 'src/pages/motivation/year-progress.astro']) {
    assert.doesNotMatch(read(file), /devicePixelRatio \|\| 1, 3\)/, file);
  }
});

test('a phone held sideways is still measured upright', () => {
  assert.deepEqual(uprightPhoneScreen(832, 384, true), [384, 832]);
  assert.deepEqual(uprightPhoneScreen(384, 832, true), [384, 832]);
  assert.deepEqual(uprightPhoneScreen(1180, 820, true), [1180, 820], 'tablet');
  assert.deepEqual(uprightPhoneScreen(1440, 480, false), [1440, 480], 'computer');
});

test('the maker sets the shape of its preview before the preview is in the page', () => {
  const maker = read('src/components/Maker.astro');
  const set = maker.indexOf("setProperty('--mk-ratio'");
  assert.ok(set > 0 && set < maker.indexOf('id="mk-canvas"'));
  assert.match(maker, /id="mk-canvas"[^>]*style="aspect-ratio: var\(--mk-ratio\)"/);

  // Run the real inline script as a Galaxy Ultra and as a desktop.
  const code = maker.slice(maker.indexOf('<script is:inline>') + 18, set).concat(maker.slice(set, maker.indexOf('</script>', set)));
  const run = (w, h, dpr) => {
    const props = {};
    const app = { style: { setProperty: (k, v) => { props[k] = v; } } };
    const window = { devicePixelRatio: dpr, innerWidth: w, innerHeight: h };
    new Function('document', 'window', 'screen', 'innerWidth', 'innerHeight', 'matchMedia', code)(
      { currentScript: { parentElement: app } }, window, { width: w, height: h }, w, h, () => ({ matches: w <= 820 }),
    );
    return props['--mk-ratio'];
  };
  assert.equal(run(384, 832, 3.75), '1440 / 3120');
  assert.equal(run(1920, 1080, 1), '1920 / 1080');
});
