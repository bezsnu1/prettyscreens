import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVE_4K_COLOR_HUBS,
  buildCatalogColorLinks,
  buildDeskLedPreset,
  contrastTextHex,
  extractDominantPalette,
  formatRgb,
  resolveColorPaletteBgFromIndex,
  rgbToHex,
  rgbToHsl,
} from '../src/lib/color-palette-math.ts';

function buildStripedRgba(bands) {
  const w = 100;
  const h = 100;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const band = bands[Math.min(bands.length - 1, Math.floor((y / h) * bands.length))];
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      out[i] = band[0];
      out[i + 1] = band[1];
      out[i + 2] = band[2];
      out[i + 3] = 255;
    }
  }
  return out;
}

test('HEX, RGB, HSL, and WCAG contrast helpers convert accurately', () => {
  assert.equal(rgbToHex(26, 58, 58), '#1A3A3A');
  assert.equal(formatRgb(26, 58, 58), '26, 58, 58');
  const hsl = rgbToHsl(26, 58, 58);
  assert.equal(hsl.h, 180);
  assert.equal(hsl.s, 38);
  assert.equal(hsl.l, 16);
  assert.equal(hsl.label, '180°, 38%, 16%');
  assert.equal(contrastTextHex(12, 16, 20), '#ffffff');
  assert.equal(contrastTextHex(240, 235, 225), '#0a0a0c');
});

test('extractDominantPalette returns 5 distinct sorted colors with deduplication and roles', () => {
  const rgba = buildStripedRgba([
    [12, 18, 26],    // deep shadow
    [24, 72, 68],    // muted emerald ambient
    [215, 118, 42],  // vivid amber accent
    [98, 124, 148],  // slate midtone
    [232, 224, 208], // warm highlight
  ]);

  const palette = extractDominantPalette(rgba, 5);
  assert.equal(palette.length, 5);

  // Sorted darkest -> brightest
  for (let i = 1; i < palette.length; i++) {
    assert.ok(palette[i - 1].luminance <= palette[i].luminance);
  }

  // Distinct RGB distance >= 28 between every pair
  for (let i = 0; i < palette.length; i++) {
    for (let j = i + 1; j < palette.length; j++) {
      const dist = Math.hypot(
        palette[i].r - palette[j].r,
        palette[i].g - palette[j].g,
        palette[i].b - palette[j].b,
      );
      assert.ok(dist >= 28, `expected distinct swatches, got ${palette[i].hex} vs ${palette[j].hex} (dist=${dist})`);
    }
  }

  // Share percentages sum to 100
  const totalShare = palette.reduce((s, x) => s + x.sharePct, 0);
  assert.equal(totalShare, 100);

  // Roles include Shadow, Ambient, and Primary Accent
  const roles = new Set(palette.map((s) => s.role));
  assert.ok(roles.has('Shadow / OLED Base'));
  assert.ok(roles.has('Ambient / Wall Wash'));
  assert.ok(roles.has('Primary Accent'));

  // Desk LED preset exposes ambient, accent, shadow, and CSS block
  const led = buildDeskLedPreset(palette);
  assert.ok(led);
  assert.match(led.cssBlock, /--desk-ambient-led:/);
  assert.match(led.cssBlock, /--desk-accent:/);
});

test('buildCatalogColorLinks links only active /4k/<color>/ hubs and never /4k/orange/ or /4k/gray/', () => {
  const rgba = buildStripedRgba([
    [210, 120, 40],  // orange (no /4k/orange/ hub)
    [130, 132, 135], // gray (no /4k/gray/ hub)
    [20, 80, 50],    // green (has /4k/green/)
  ]);
  const palette = extractDominantPalette(rgba, 3);
  const links = buildCatalogColorLinks(palette);
  assert.ok(links.length >= 2);
  for (const l of links) {
    if (l.kind === '4k') {
      assert.ok(ACTIVE_4K_COLOR_HUBS.has(l.family), `unexpected 4K hub link: ${l.href}`);
      assert.notEqual(l.href, '/4k/orange/');
      assert.notEqual(l.href, '/4k/gray/');
    } else {
      assert.match(l.href, /^\/color\/[a-z]+\/$/);
    }
  }
});

test('resolveColorPaletteBgFromIndex loads valid wallpapers and blocks /motivation/ quotes', () => {
  const index = [
    {
      slug: 'emerald-aurora-fjord-4k',
      title: 'Emerald Aurora Fjord',
      category: 'nature',
      tags: ['aurora', '4k'],
      thumb: '/wallpapers/emerald-aurora-fjord-4k/thumb.webp',
      dl: '3840x2160.jpg',
      color: '#10342e',
    },
    {
      slug: 'keep-going-quote-phone',
      title: 'Keep Going',
      category: 'motivation',
      tags: ['motivation'],
      thumb: '/wallpapers/keep-going-quote-phone/thumb.webp',
    },
  ];
  const ok = resolveColorPaletteBgFromIndex('emerald-aurora-fjord-4k', index);
  assert.ok(ok);
  assert.equal(ok.full, '/wallpapers/emerald-aurora-fjord-4k/3840x2160.jpg');
  assert.equal(resolveColorPaletteBgFromIndex('keep-going-quote-phone', index), null);
  assert.equal(resolveColorPaletteBgFromIndex('missing', index), null);
});
