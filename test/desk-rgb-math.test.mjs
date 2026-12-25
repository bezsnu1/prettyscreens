import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { rgbToHex, rgbToHsl } from '../src/lib/color-palette-math.ts';
import {
  analyzeRgbaForDeskTheme,
  buildDeskThemeBundle,
  evaluateAmbientLighting,
  hexToRgb,
  hslToRgb,
  matchMacOsSystemAccent,
  pickAccessibleInk,
  rankMatchingPhoneWallpapers,
  rgbToPhilipsHueXy,
  tuneOsAccentRgb,
  wcagContrastRatio,
} from '../src/lib/desk-rgb-math.ts';

function makeSolidRegionRgba(regions) {
  const totalPixels = regions.reduce((sum, r) => sum + r.pixels, 0);
  const data = new Uint8ClampedArray(totalPixels * 4);
  let offset = 0;
  for (const reg of regions) {
    const [r, g, b] = reg.rgb;
    for (let i = 0; i < reg.pixels; i++) {
      data[offset++] = r;
      data[offset++] = g;
      data[offset++] = b;
      data[offset++] = 255;
    }
  }
  return data;
}

test('hexToRgb and hslToRgb <-> rgbToHsl round-trips preserve colors accurately', () => {
  assert.deepEqual(hexToRgb('#1A2B3C'), [26, 43, 60]);
  assert.deepEqual(hexToRgb('ff8800'), [255, 136, 0]);
  assert.equal(hexToRgb('#XYZ123'), null);
  assert.equal(hexToRgb(''), null);

  const samples = [
    [0, 0, 0],
    [255, 255, 255],
    [255, 0, 0],
    [0, 200, 120],
    [45, 125, 235],
    [196, 84, 212],
    [240, 180, 50],
  ];
  for (const [r, g, b] of samples) {
    const hsl = rgbToHsl(r, g, b);
    const back = hslToRgb(hsl.h, hsl.s, hsl.l);
    assert.ok(Math.abs(back[0] - r) <= 4, `R drift for ${r},${g},${b}: got ${back[0]}`);
    assert.ok(Math.abs(back[1] - g) <= 4, `G drift for ${r},${g},${b}: got ${back[1]}`);
    assert.ok(Math.abs(back[2] - b) <= 4, `B drift for ${r},${g},${b}: got ${back[2]}`);
  }
});

test('wcagContrastRatio and pickAccessibleInk compute exact WCAG 2.1 ratios and grades', () => {
  const maxContrast = wcagContrastRatio([0, 0, 0], [255, 255, 255]);
  assert.equal(maxContrast.ratio, 21);
  assert.equal(maxContrast.grade, 'AAA');
  assert.equal(maxContrast.passesAA, true);
  assert.equal(maxContrast.passesAAA, true);

  const minContrast = wcagContrastRatio([120, 120, 120], [120, 120, 120]);
  assert.equal(minContrast.ratio, 1);
  assert.equal(minContrast.grade, 'Fail');
  assert.equal(minContrast.passesAA, false);

  const midBlueOnWhite = wcagContrastRatio([0, 95, 204], [255, 255, 255]);
  assert.ok(midBlueOnWhite.ratio >= 4.5, `Expected AA contrast, got ${midBlueOnWhite.ratio}`);
  assert.equal(midBlueOnWhite.passesAA, true);

  const darkBgInk = pickAccessibleInk([14, 18, 28]);
  assert.equal(darkBgInk.ink, '#FFFFFF');
  assert.equal(darkBgInk.contrast.passesAAA, true);

  const brightBgInk = pickAccessibleInk([245, 224, 96]);
  assert.equal(brightBgInk.ink, '#0A0A0C');
  assert.equal(brightBgInk.contrast.passesAAA, true);
});

test('tuneOsAccentRgb upgrades dim or pale accents to pass WCAG AA (4.5:1) on target OS surface', () => {
  const darkSurface = [15, 17, 23];
  const lightSurface = [255, 255, 255];

  const dimBlue = [20, 32, 80];
  const tunedDark = tuneOsAccentRgb(dimBlue, true);
  assert.ok(
    wcagContrastRatio(tunedDark, darkSurface).ratio >= 4.5,
    `Dark-mode accent should clear 4.5:1, got ${wcagContrastRatio(tunedDark, darkSurface).ratio}`,
  );

  const paleCyan = [175, 235, 245];
  const tunedLight = tuneOsAccentRgb(paleCyan, false);
  assert.ok(
    wcagContrastRatio(tunedLight, lightSurface).ratio >= 4.5,
    `Light-mode accent should clear 4.5:1, got ${wcagContrastRatio(tunedLight, lightSurface).ratio}`,
  );
});

test('rgbToPhilipsHueXy returns bounded CIE 1931 xy chromaticity and D65 fallback on pure black', () => {
  assert.deepEqual(rgbToPhilipsHueXy(0, 0, 0), [0.3127, 0.329]);

  const red = rgbToPhilipsHueXy(255, 0, 0);
  const green = rgbToPhilipsHueXy(0, 255, 0);
  const blue = rgbToPhilipsHueXy(0, 0, 255);

  for (const [x, y] of [red, green, blue]) {
    assert.ok(x >= 0 && x <= 1, `x out of range: ${x}`);
    assert.ok(y >= 0 && y <= 1, `y out of range: ${y}`);
  }
  assert.ok(red[0] > 0.6, `Red x expected > 0.6, got ${red[0]}`);
  assert.ok(green[1] > 0.6, `Green y expected > 0.6, got ${green[1]}`);
  assert.ok(blue[1] < 0.15, `Blue y expected < 0.15, got ${blue[1]}`);
});

test('matchMacOsSystemAccent covers all native macOS accent buckets plus Graphite', () => {
  assert.equal(matchMacOsSystemAccent([230, 45, 40]).name, 'Red');
  assert.equal(matchMacOsSystemAccent([245, 145, 30]).name, 'Orange');
  assert.equal(matchMacOsSystemAccent([245, 215, 45]).name, 'Yellow');
  assert.equal(matchMacOsSystemAccent([45, 195, 95]).name, 'Green');
  assert.equal(matchMacOsSystemAccent([30, 120, 245]).name, 'Blue');
  assert.equal(matchMacOsSystemAccent([165, 75, 225]).name, 'Purple');
  assert.equal(matchMacOsSystemAccent([245, 55, 130]).name, 'Pink');
  assert.equal(matchMacOsSystemAccent([90, 92, 95]).name, 'Graphite');
  assert.equal(matchMacOsSystemAccent([8, 9, 10]).name, 'Graphite');
});

test('analyzeRgbaForDeskTheme extracts 5 swatches and generates valid OS, LED, CSS, and VS Code outputs', () => {
  const rgba = makeSolidRegionRgba([
    { rgb: [8, 12, 20], pixels: 1800 }, // OLED obsidian shadow
    { rgb: [24, 52, 96], pixels: 1400 }, // Deep cobalt wall wash
    { rgb: [54, 118, 168], pixels: 900 }, // Steel blue midtone
    { rgb: [28, 210, 225], pixels: 700 }, // Vivid cyan accent
    { rgb: [228, 240, 248], pixels: 400 }, // Crisp highlight
  ]);

  const bundle = analyzeRgbaForDeskTheme(rgba, { mood: 'balanced', title: 'Midnight Glacier 4K' });
  assert.equal(bundle.swatches.length, 5);
  for (const s of bundle.swatches) {
    assert.match(s.hex, /^#[0-9A-F]{6}$/);
    assert.equal(s.hex, rgbToHex(s.r, s.g, s.b));
  }

  // Dark wallpaper recommends Dark OS mode and WCAG AA+ Windows 11 accent
  assert.equal(bundle.osTheme.recommendedOsMode, 'dark');
  assert.match(bundle.osTheme.windows11AccentHex, /^#[0-9A-F]{6}$/);
  assert.ok(bundle.osTheme.windowsContrastOnDark.passesAA);
  assert.ok(bundle.osTheme.inkContrast.passesAA);
  assert.equal(bundle.osTheme.macOsClosestAccent.name, 'Blue');

  // LED ecosystem codes
  assert.match(bundle.led.goveeCode, /Govee RGB: \(\d+, \d+, \d+\) \| HEX: #[0-9A-F]{6}/);
  assert.equal(bundle.led.philipsHue.xy.length, 2);
  assert.match(bundle.led.philipsHue.summary, /Philips Hue CIE xy:/);
  assert.match(bundle.led.razerChroma.summary, /Razer Chroma \/ OpenRGB/);

  // WLED JSON API payload must parse cleanly with 3 RGB triples
  const wled = JSON.parse(bundle.led.wledJson);
  assert.equal(wled.on, true);
  assert.ok(wled.bri > 0 && wled.bri <= 255);
  assert.equal(wled.seg[0].col.length, 3);

  // CSS & VS Code theme snippets
  assert.ok(bundle.cssSnippet.includes(':root {'));
  assert.ok(bundle.cssSnippet.includes('--desk-accent:'));
  assert.ok(bundle.cssSnippet.includes('--desk-led-ambient:'));

  const vsParsed = JSON.parse(bundle.vsCodeSnippet);
  assert.ok(vsParsed['workbench.colorCustomizations']);
  assert.equal(vsParsed['workbench.colorCustomizations']['statusBar.background'], bundle.osTheme.windows11AccentHex);
  assert.equal(vsParsed['workbench.colorCustomizations']['statusBar.foreground'], bundle.osTheme.inkOnAccent);
});

test('analyzeRgbaForDeskTheme recommends light OS mode for airy bright wallpapers', () => {
  const brightRgba = makeSolidRegionRgba([
    { rgb: [242, 238, 230], pixels: 2400 },
    { rgb: [224, 214, 198], pixels: 1200 },
    { rgb: [188, 174, 152], pixels: 600 },
    { rgb: [110, 145, 118], pixels: 400 },
    { rgb: [252, 250, 246], pixels: 400 },
  ]);

  const bundle = analyzeRgbaForDeskTheme(brightRgba, { mood: 'balanced', title: 'Warm Travertine Dawn' });
  assert.equal(bundle.osTheme.recommendedOsMode, 'light');
  assert.ok(bundle.osTheme.windowsContrastOnLight.passesAA);
});

test('buildDeskThemeBundle adjusts LED brightness and warmth across balanced, vibrant, and warm-cinema moods', () => {
  const rgba = makeSolidRegionRgba([
    { rgb: [10, 16, 28], pixels: 1600 },
    { rgb: [32, 74, 168], pixels: 1600 },
    { rgb: [40, 140, 235], pixels: 1200 },
  ]);
  const base = analyzeRgbaForDeskTheme(rgba, { mood: 'balanced' });
  const vibrant = buildDeskThemeBundle(base.swatches, { mood: 'vibrant' });
  const cinema = buildDeskThemeBundle(base.swatches, { mood: 'warm-cinema' });

  assert.ok(cinema.led.recommendedBrightnessPct < base.led.recommendedBrightnessPct);
  assert.ok(base.led.recommendedBrightnessPct < vibrant.led.recommendedBrightnessPct);
  // Warm cinema trims harsh blue glare compared to vibrant gaming mode
  assert.ok(
    cinema.led.ambientBias.rgb[2] < vibrant.led.ambientBias.rgb[2],
    `Expected warm-cinema blue (${cinema.led.ambientBias.rgb[2]}) < vibrant blue (${vibrant.led.ambientBias.rgb[2]})`,
  );
});

test('rankMatchingPhoneWallpapers prioritizes color-and-mood coherent portrait candidates and excludes active slug', () => {
  const rgba = makeSolidRegionRgba([
    { rgb: [6, 10, 18], pixels: 1800 },
    { rgb: [20, 48, 86], pixels: 1500 },
    { rgb: [35, 195, 220], pixels: 900 },
    { rgb: [18, 92, 130], pixels: 600 },
    { rgb: [210, 235, 245], pixels: 300 },
  ]);
  const bundle = analyzeRgbaForDeskTheme(rgba);

  const candidates = [
    {
      slug: 'pastel-pink-clouds-phone',
      title: 'Pastel Pink Clouds',
      thumb: '/thumb-pink.webp',
      color: '#F5C6D6',
      palette: ['#F5C6D6', '#FBE4EC', '#E39AB5'],
      tags: ['pastel', 'pink', 'light'],
    },
    {
      slug: 'deep-cyan-oled-wave-phone',
      title: 'Deep Cyan OLED Wave',
      thumb: '/thumb-cyan.webp',
      color: '#0A1422',
      palette: ['#060B12', '#153458', '#22C1DA', '#D4ECF5'],
      tags: ['amoled', 'dark', 'cyan'],
    },
    {
      slug: 'active-same-slug',
      title: 'Should Be Excluded',
      thumb: '/thumb-same.webp',
      color: '#060A12',
      palette: ['#060A12', '#143056', '#23C3DC'],
      tags: ['amoled', 'dark'],
    },
    {
      slug: 'forest-emerald-phone',
      title: 'Emerald Mist Forest',
      thumb: '/thumb-green.webp',
      color: '#0D1E18',
      palette: ['#091410', '#1E4A38', '#3EA37A'],
      tags: ['amoled', 'dark', 'forest'],
    },
  ];

  const ranked = rankMatchingPhoneWallpapers(bundle.swatches, candidates, {
    excludeSlug: 'active-same-slug',
    limit: 2,
  });

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].slug, 'deep-cyan-oled-wave-phone');
  assert.ok(!ranked.some((r) => r.slug === 'active-same-slug'));
  assert.ok(ranked[0].matchPct >= 70 && ranked[0].matchPct <= 99);
  assert.ok(ranked[0].matchPct >= ranked[1].matchPct);
  assert.ok(ranked[0].reason.length > 0);
});

test('Desk RGB Theme Matcher is integrated with navigation and Multi-Monitor Studio', () => {
  const root = process.cwd();
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

  assert.ok(read('src/lib/tool-list.ts').includes('/tools/desk-rgb-theme-matcher/'));
  assert.ok(read('src/components/ToolsSwitcher.astro').includes('/tools/desk-rgb-theme-matcher/'));
  assert.ok(read('src/pages/tools/multi-monitor-cropper.astro').includes('/tools/desk-rgb-theme-matcher/'));
  assert.ok(read('src/pages/tools/desk-rgb-theme-matcher.astro').includes('/tools/multi-monitor-cropper/'));
});

test('evaluateAmbientLighting models dark bias LED, dim studio, and bright daylight office glare accurately', () => {
  const darkSwatches = analyzeRgbaForDeskTheme(
    makeSolidRegionRgba([
      { rgb: [6, 8, 12], pixels: 900 },
      { rgb: [22, 42, 74], pixels: 320 },
      { rgb: [45, 198, 224], pixels: 180 },
    ]),
  ).swatches;

  const brightSwatches = analyzeRgbaForDeskTheme(
    makeSolidRegionRgba([
      { rgb: [242, 240, 232], pixels: 950 },
      { rgb: [216, 226, 236], pixels: 350 },
      { rgb: [64, 132, 186], pixels: 150 },
    ]),
  ).swatches;

  // Dark wallpaper in dark room with bias LED ON vs OFF
  const darkBiasOn = evaluateAmbientLighting(darkSwatches, 'dark-bias', { biasLedOn: true, mood: 'balanced' });
  const darkBiasOff = evaluateAmbientLighting(darkSwatches, 'dark-bias', { biasLedOn: false, mood: 'balanced' });
  assert.equal(darkBiasOn.comfortGrade, 'optimal');
  assert.ok(darkBiasOn.ledGlowAlpha >= 0.5);
  assert.equal(darkBiasOn.screenGlareAlpha, 0);
  assert.equal(darkBiasOff.comfortGrade, 'caution');
  assert.equal(darkBiasOff.ledGlowAlpha, 0);
  assert.equal(darkBiasOff.recommendedBiasLedPct, 0);

  // Dark vs bright wallpaper in bright daylight office
  const darkInOffice = evaluateAmbientLighting(darkSwatches, 'bright-office', { biasLedOn: true });
  const brightInOffice = evaluateAmbientLighting(brightSwatches, 'bright-office', { biasLedOn: true });
  assert.equal(darkInOffice.comfortGrade, 'caution');
  assert.equal(brightInOffice.comfortGrade, 'optimal');
  assert.ok(darkInOffice.screenGlareAlpha > brightInOffice.screenGlareAlpha, 'Dark screens reflect more visible daytime glare');
  assert.ok(darkInOffice.ledGlowAlpha < darkBiasOn.ledGlowAlpha, 'Daylight washes out rear LED bias glow');
  assert.ok(darkInOffice.recommendedMonitorBrightnessPct > darkBiasOn.recommendedMonitorBrightnessPct);

  // Bright wallpaper in dark room warns about high glare
  const brightInDark = evaluateAmbientLighting(brightSwatches, 'dark-bias', { biasLedOn: true });
  assert.equal(brightInDark.comfortGrade, 'caution');

  // Dim evening studio sits cleanly between dark and daylight
  const dimEvening = evaluateAmbientLighting(darkSwatches, 'dim-studio', { biasLedOn: true, mood: 'warm-cinema' });
  assert.equal(dimEvening.comfortGrade, 'optimal');
  assert.ok(dimEvening.ledGlowAlpha > darkInOffice.ledGlowAlpha && dimEvening.ledGlowAlpha < darkBiasOn.ledGlowAlpha);
});

test('Ambient Room Lighting Simulator UI controls and Light Mode WCAG overrides exist in Desk RGB page', () => {
  const root = process.cwd();
  const astro = fs.readFileSync(path.join(root, 'src/pages/tools/desk-rgb-theme-matcher.astro'), 'utf8');
  const script = fs.readFileSync(path.join(root, 'src/scripts/desk-rgb-matcher.ts'), 'utf8');

  assert.ok(astro.includes('data-dr-room="dark-bias"'));
  assert.ok(astro.includes('data-dr-room="dim-studio"'));
  assert.ok(astro.includes('data-dr-room="bright-office"'));
  assert.ok(astro.includes('id="dr-bias-toggle"'));
  assert.ok(astro.includes("html[data-theme='light']) .dr-comfort-badge"));
  assert.ok(script.includes('evaluateAmbientLighting'));
  assert.ok(script.includes('createRafScheduler'));
});

