import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { browsedSizeOption, resolveBrowsedSize } from '../src/lib/browsed-size.ts';
import { EXACT_SIZE_PAGES, analyzeScreenMetrics } from '../src/lib/tools-math.ts';

const src = fs.readFileSync('src/lib/resolutions.ts', 'utf8');
const pages = src.split(/\n {2}\{\r?\n {4}slug: /).slice(1);
const ORIGIN = 'https://prettyscreens.com';

test('the browsed size is kept from a resolution page and between wallpaper pages only', () => {
  assert.deepEqual(resolveBrowsedSize(`${ORIGIN}/resolution/2560x1600/`, ORIGIN, null), { w: 2560, h: 1600 });
  assert.deepEqual(resolveBrowsedSize(`${ORIGIN}/wallpaper/some-picture/`, ORIGIN, '1206x2622'), { w: 1206, h: 2622 });
  assert.equal(resolveBrowsedSize(`${ORIGIN}/`, ORIGIN, '1206x2622'), null);
  assert.equal(resolveBrowsedSize(`${ORIGIN}/resolution/`, ORIGIN, '1206x2622'), null);
  assert.equal(resolveBrowsedSize('https://example.com/resolution/2560x1600/', ORIGIN, null), null);
  assert.equal(resolveBrowsedSize('', ORIGIN, '1206x2622'), null);
  assert.equal(resolveBrowsedSize(`${ORIGIN}/wallpaper/some-picture/`, ORIGIN, '1x1"><script>'), null);
});

test('a ready file wins, a cut is offered only when it is not enlarged or turned', () => {
  const wide = [
    { value: 'dl:0', w: 3840, h: 2160 },
    { value: 'dl:1', w: 2560, h: 1440 },
  ];
  assert.equal(browsedSizeOption(wide, { w: 2560, h: 1440 }), 'dl:1');
  assert.equal(browsedSizeOption(wide, { w: 2880, h: 1800 }), 'crop:2880x1800');
  assert.equal(browsedSizeOption(wide, { w: 5120, h: 1440 }), null);
  assert.equal(browsedSizeOption(wide, { w: 1206, h: 2622 }), null);
  assert.equal(browsedSizeOption([{ value: 'dl:0', w: 1290, h: 2796 }], { w: 1206, h: 2622 }), 'crop:1206x2622');
  assert.equal(browsedSizeOption([], { w: 1206, h: 2622 }), null);
});

test('every size page has its own copy of the right length', () => {
  assert.ok(pages.length >= 24);
  const seen = { seoTitle: new Set(), seoDescription: new Set(), intro: new Set() };
  for (const page of pages) {
    const slug = /^'(\d+)x(\d+)'/.exec(page);
    assert.match(page, new RegExp(`width: ${slug[1]},\\s+height: ${slug[2]},`), slug[0]);
    const read = (key) => new RegExp(`${key}:\\s+'((?:[^'\\\\]|\\\\.)*)'`).exec(page)?.[1];
    for (const key of Object.keys(seen)) {
      const value = read(key);
      assert.ok(value && !seen[key].has(value), `${slug[0]} ${key}`);
      seen[key].add(value);
    }
    assert.ok(read('seoTitle').length >= 30 && read('seoTitle').length <= 60, `${slug[0]} title ${read('seoTitle').length}`);
    assert.ok(read('seoDescription').length >= 120 && read('seoDescription').length <= 160, `${slug[0]} description ${read('seoDescription').length}`);
  }
});

test('the screen finder sends exact sizes to their own page', () => {
  for (const size of EXACT_SIZE_PAGES) assert.ok(src.includes(`slug: '${size}'`), size);
  const galaxy = analyzeScreenMetrics({ screenWidth: 360, screenHeight: 780, viewportWidth: 360, viewportHeight: 660, dpr: 3 });
  assert.equal(galaxy.ctaHref, '/resolution/1080x2340/');
  assert.doesNotMatch(galaxy.advice, /Super Retina/);
  const iphone = analyzeScreenMetrics({ screenWidth: 402, screenHeight: 874, viewportWidth: 402, viewportHeight: 740, dpr: 3 });
  assert.equal(iphone.ctaHref, '/resolution/1206x2622/');
  const laptop = analyzeScreenMetrics({ screenWidth: 1707, screenHeight: 1067, viewportWidth: 1707, viewportHeight: 940, dpr: 1.5 });
  assert.equal(laptop.ctaHref, '/resolution/2560x1600/');
});

test('the screen finder never promises a 16:9 picture without cropping to a taller screen', () => {
  const at = (w, h, dpr = 1) => analyzeScreenMetrics({ screenWidth: w, screenHeight: h, viewportWidth: w, viewportHeight: h - 100, dpr });
  const wanted = [
    [at(1440, 900), '1440x900', '/resolution/1920x1200/'],
    [at(1680, 1050), '1680x1050', '/resolution/1920x1200/'],
    [at(1280, 800, 1.5), '1920x1200', '/resolution/1920x1200/'],
    [at(1470, 956, 2), '2940x1912', '/devices/macbook-pro/'],
    [at(1504, 1003, 1.5), '2256x1505', '/resolution/2560x1600/'],
    [at(1024, 768), '1024x768', '/resolution/3840x2160/'],
    [at(1600, 900), '1600x900', '/resolution/1920x1080/'],
    [at(1366, 768), '1366x768', '/resolution/1366x768/'],
    [at(2560, 1440, 2), '5120x2880', '/resolution/3840x2160/'],
    [at(3440, 1440), '3440x1440', '/resolution/3440x1440/'],
    [at(5120, 1440), '5120x1440', '/devices/odyssey-g9/'],
    [at(412, 915, 2.625), '1080x2400', '/resolution/1080x2400/'],
  ];
  for (const [info, size, href] of wanted) {
    assert.equal(`${info.idealW}x${info.idealH}`, size);
    assert.equal(info.ctaHref, href, size);
    assert.doesNotMatch(info.advice, /zero cropping|1:1/, size);
  }
});

test('the screen finder names phones, tablets and laptops that sit close to a more common size', () => {
  const size = (w, h, dpr) => {
    const info = analyzeScreenMetrics({ screenWidth: w, screenHeight: h, viewportWidth: w, viewportHeight: h - 90, dpr });
    return `${info.idealW}x${info.idealH}`;
  };
  // CSS size and pixel ratio as browsers report them, so the product is often a few pixels off.
  const added = [
    [412, 923, 2.625, '1080x2424'],
    [412, 924, 2.625, '1080x2424'],
    [384, 824, 3.75, '1440x3088'],
    [412, 882, 3.5, '1440x3088'],
    [384, 824, 2.8125, '1080x2316'],
    [1032, 1376, 2, '2064x2752'],
    [427, 952, 3, '1280x2856'],
    [448, 997, 3, '1344x2992'],
    [1366, 768, 1, '1366x768'],
    [911, 512, 1.5, '1366x768'],
  ];
  for (const [w, h, dpr, wanted] of added) assert.equal(size(w, h, dpr), wanted, `${w}x${h} @${dpr}`);

  // Neighbours keep the size they had before those screens were added.
  const kept = [
    [412, 915, 2.625, '1080x2400'],
    [360, 800, 3, '1080x2400'],
    [360, 804, 3, '1080x2400'],
    [360, 780, 3, '1080x2340'],
    [412, 892, 2.625, '1080x2340'],
    [360, 812, 3, '1080x2436'],
    [384, 832, 3.75, '1440x3120'],
    [412, 915, 3.5, '1440x3200'],
    [1024, 1366, 2, '2048x2732'],
    [428, 926, 3, '1284x2778'],
    [430, 932, 3, '1290x2796'],
    [440, 956, 3, '1320x2868'],
    [1360, 768, 1, '1360x768'],
    [1280, 720, 1, '1280x720'],
  ];
  for (const [w, h, dpr, wanted] of kept) assert.equal(size(w, h, dpr), wanted, `${w}x${h} @${dpr}`);
});

test('the screen finder sends Pixel and Galaxy Ultra screens to their own page, not to iPhone pictures', () => {
  const at = (w, h, dpr) => analyzeScreenMetrics({ screenWidth: w, screenHeight: h, viewportWidth: w, viewportHeight: h - 90, dpr });
  const pixel = ['/devices/google-pixel/', 'Browse Google Pixel Wallpapers'];
  const galaxy = ['/devices/samsung-galaxy-ultra/', 'Browse Galaxy Ultra Wallpapers'];
  const iphone = ['/devices/iphone-pro-max/', 'Browse iPhone Pro Max Wallpapers'];
  const wanted = [
    [412, 923, 2.625, '1080x2424', pixel],
    [427, 952, 3, '1280x2856', pixel],
    [448, 997, 3, '1344x2992', pixel],
    [384, 824, 3.75, '1440x3088', galaxy],
    [412, 882, 3.5, '1440x3088', galaxy],
    [384, 824, 2.8125, '1080x2316', galaxy],
    // The same phone with a smaller text and display size setting.
    [480, 1029, 2.25, '1080x2316', galaxy],
    // iPhones without a size page of their own keep the iPhone gallery.
    [440, 956, 3, '1320x2868', iphone],
    [428, 926, 3, '1284x2778', iphone],
    [420, 912, 3, '1260x2736', iphone],
    [414, 896, 3, '1242x2688', iphone],
    [375, 812, 3, '1125x2436', iphone],
  ];
  for (const [w, h, dpr, size, [href, label]] of wanted) {
    const info = at(w, h, dpr);
    assert.equal(`${info.idealW}x${info.idealH}`, size);
    assert.equal(info.ctaHref, href, size);
    assert.equal(info.ctaLabel, label, size);
    assert.ok(info.advice.includes(size.replace('x', '×')), size);
    if (href !== iphone[0]) assert.doesNotMatch(info.advice, /iPhone|1320×2868/, size);
    assert.ok(fs.existsSync(`dist${href}index.html`), `${href} is built`);
  }
});

test('a plain 1366x768 laptop gets no browser zoom warning', () => {
  const at = (w, h, dpr = 1) => analyzeScreenMetrics({ screenWidth: w, screenHeight: h, viewportWidth: w, viewportHeight: h - 100, dpr });
  assert.equal(at(1366, 768).zoomHint.suspected, false);
  assert.equal(at(1360, 768).zoomHint.suspected, true);
  assert.match(at(1093, 614, 1.25).zoomHint.note, /125% zoom\/scaling \(1366×768\)/);
});
