import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCardImageAlt,
  buildImageFigcaption,
  buildImageSeoTitle,
  buildWallpaperPageTitle,
  pickPrimaryImageDownload,
} from '../src/lib/image-seo.ts';

test('buildImageSeoTitle adds natural format/device suffixes for Google Images', () => {
  assert.equal(
    buildImageSeoTitle({
      title: 'Celadon Ceramic Bowl on Hinoki Wood in Morning Light',
      width: 3840,
      height: 2160,
      orientation: 'landscape',
      category: 'minimal',
      tags: ['desktop', '4k', 'minimal'],
    }),
    'Celadon Ceramic Bowl on Hinoki Wood in Morning Light — 4K UHD Desktop Wallpaper (3840×2160)',
  );

  assert.equal(
    buildImageSeoTitle({
      title: 'Corten Steel Water Pavilions at Dusk',
      width: 5120,
      height: 1440,
      orientation: 'landscape',
      category: 'architecture',
      tags: ['dual monitor', '32:9', 'architecture'],
    }),
    'Corten Steel Water Pavilions at Dusk — 32:9 Dual-Monitor Wallpaper (5120×1440)',
  );

  assert.equal(
    buildImageSeoTitle({
      title: 'Coastal Dawn Surfer on a Slate Wave',
      width: 3840,
      height: 1600,
      orientation: 'landscape',
      category: 'sports',
      tags: ['ultrawide', '21:9', 'sports'],
    }),
    'Coastal Dawn Surfer on a Slate Wave — 21:9 Ultrawide Desktop Wallpaper (3840×1600)',
  );

  assert.equal(
    buildImageSeoTitle({
      title: 'Mars Rust Crescent Over a Dust Canyon',
      width: 1440,
      height: 3120,
      orientation: 'portrait',
      category: 'space',
      tags: ['phone', 'amoled', 'space'],
    }),
    'Mars Rust Crescent Over a Dust Canyon — Dark AMOLED iPhone & Android Wallpaper',
  );

  assert.equal(
    buildImageSeoTitle({
      title: 'Rainy Window Pour-Over Coffee Carafe',
      width: 1440,
      height: 3120,
      orientation: 'portrait',
      category: 'minimal',
      tags: ['phone', 'cozy', 'minimal'],
    }),
    'Rainy Window Pour-Over Coffee Carafe — iPhone & Android Phone Lock Screen Wallpaper',
  );
});

test('buildImageSeoTitle, buildCardImageAlt, buildWallpaperPageTitle, and pickPrimaryImageDownload handle all formats cleanly', () => {
  assert.equal(
    buildImageSeoTitle({
      title: 'Seneca On Beginning Now',
      width: 1440,
      height: 3120,
      orientation: 'portrait',
      category: 'motivation',
      tags: ['motivation', 'stoic', 'phone'],
    }),
    'Seneca On Beginning Now — Motivational Phone Lock Screen Wallpaper',
  );

  assert.equal(
    buildCardImageAlt({
      title: 'Green Jade Bowl on Moss and Wet Basalt',
      width: 3840,
      height: 2160,
      orientation: 'landscape',
      category: 'minimal',
      tags: ['desktop', '4k', 'green'],
    }),
    'Green Jade Bowl on Moss and Wet Basalt — 4K Desktop Wallpaper',
  );

  const longTitle = buildWallpaperPageTitle({
    title: 'Aerial Cracked Sea Ice Over Turquoise Ocean Channels',
    width: 3840,
    height: 2160,
    orientation: 'landscape',
    category: 'nature',
    tags: ['desktop', '4k'],
  });
  assert.ok(longTitle.length <= 60, `Expected <= 60, got ${longTitle.length}: ${longTitle}`);
  assert.match(longTitle, /4K Wallpaper$/);

  const phoneTitle = buildWallpaperPageTitle({
    title: 'Christmas Red Cardinal on a Snowy Holly Branch',
    width: 1440,
    height: 3120,
    orientation: 'portrait',
    category: 'nature',
    tags: ['phone', 'christmas'],
  });
  assert.ok(phoneTitle.length <= 60, `Expected <= 60, got ${phoneTitle.length}: ${phoneTitle}`);
  assert.match(phoneTitle, /Phone Wallpaper$/);

  const dualTitle = buildWallpaperPageTitle({
    title: 'Super Long Panoramic Alpine Mountain Lake Reflection Panorama',
    width: 5120,
    height: 1440,
    orientation: 'landscape',
    category: 'nature',
    tags: ['32-9'],
  });
  assert.ok(dualTitle.length <= 60, `Expected <= 60, got ${dualTitle.length}: ${dualTitle}`);
  assert.match(dualTitle, /32:9 Wallpaper$/);

  const picked = pickPrimaryImageDownload({
    title: 'Test Portrait',
    width: 1561,
    height: 2796,
    orientation: 'portrait',
    category: 'nature',
    tags: ['phone'],
    downloads: [
      { label: 'Phone QHD', width: 1440, height: 2560, file: '/a-1440x2560.jpg' },
      { label: 'Original', width: 1440, height: 3120, file: '/a-original.jpg' },
      { label: 'iPhone', width: 1290, height: 2796, file: '/a-1290x2796.jpg' },
    ],
  });
  assert.equal(picked?.width, 1440);
  assert.equal(picked?.height, 3120);

  const cap = buildImageFigcaption({
    title: 'Charred Oak Alcove in a Dark Plaster Wall',
    width: 5120,
    height: 1440,
    orientation: 'landscape',
    category: 'architecture',
    tags: ['32-9'],
  });
  assert.match(cap, /5120×1440 \(32:9\) dual-monitor wallpaper/);
});

test('motivation RSS description escapes XML once (no double &amp;apos; entities)', () => {
  const escapeXml = (str) =>
    str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  const buildDesc = (image, title, desc) =>
    escapeXml(`<p><img src="${image}" alt="${title.replace(/"/g, '')}" width="600" /></p><p>${desc}</p>`);
  const out = buildDesc('https://prettyscreens.com/w/p.webp', `Seneca's "Calm"`, `Seneca's reminder & focus`);
  assert.equal(out.includes('&amp;apos;'), false, 'must never double-escape apostrophes');
  assert.equal(out.includes('&amp;amp;'), false, 'must never double-escape ampersands');
  assert.match(out, /Seneca&apos;s reminder &amp; focus/);
});

test('48:9 triple-monitor panoramas are never labelled as 32:9 dual-monitor', () => {
  const triple = {
    title: 'Horseshoe Bend Canyon at Sunset Glow',
    width: 5760,
    height: 1080,
    orientation: 'landscape',
    category: 'nature',
    tags: ['triple-monitor', '48-9'],
  };
  assert.equal(
    buildImageSeoTitle(triple),
    'Horseshoe Bend Canyon at Sunset Glow — 48:9 Triple-Monitor Wallpaper (5760×1080)',
  );
  assert.equal(buildCardImageAlt(triple), 'Horseshoe Bend Canyon at Sunset Glow — 48:9 Triple-Monitor Wallpaper');
  assert.match(buildImageFigcaption(triple), /5760×1080 \(48:9\) triple-monitor wallpaper/);

  const pageTitle = buildWallpaperPageTitle(triple);
  assert.ok(pageTitle.length <= 60, `Expected <= 60, got ${pageTitle.length}: ${pageTitle}`);
  assert.match(pageTitle, /48:9 Triple Wallpaper$/);
});

test('pickPrimaryImageDownload prefers tall 19.5:9 portrait files over cropped 9:16 1440x2560 (FIX-04)', () => {
  const baseDownloads = [
    { label: 'Phone QHD', width: 1440, height: 2560, file: '/w-1440x2560.jpg' },
    { label: 'iPhone', width: 1290, height: 2796, file: '/w-1290x2796.jpg' },
    { label: 'Phone FHD', width: 1080, height: 1920, file: '/w-1080x1920.jpg' },
  ];

  for (const [width, height] of [
    [1561, 2796],
    [1573, 2796],
    [1440, 3120],
  ]) {
    const picked = pickPrimaryImageDownload({
      title: `Tall Portrait ${width}x${height}`,
      width,
      height,
      orientation: 'portrait',
      category: 'nature',
      tags: ['phone'],
      downloads: baseDownloads,
    });
    assert.equal(picked?.width, 1290, `${width}x${height} should pick 1290x2796 over 1440x2560`);
    assert.equal(picked?.height, 2796);
  }

  // Native 9:16 1440x2560 keeps 1440x2560
  const native16x9 = pickPrimaryImageDownload({
    title: 'Native 9:16 Portrait',
    width: 1440,
    height: 2560,
    orientation: 'portrait',
    category: 'nature',
    tags: ['phone'],
    downloads: [
      { label: 'Phone QHD', width: 1440, height: 2560, file: '/w-1440x2560.jpg' },
      { label: 'Phone FHD', width: 1080, height: 1920, file: '/w-1080x1920.jpg' },
    ],
  });
  assert.equal(native16x9?.width, 1440);
  assert.equal(native16x9?.height, 2560);
});
