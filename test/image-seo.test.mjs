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
  assert.ok(longTitle.length <= 74);
  assert.match(longTitle, /Wallpaper/);
  assert.match(longTitle, /4K/);

  const phoneTitle = buildWallpaperPageTitle({
    title: 'Christmas Red Cardinal on a Snowy Holly Branch',
    width: 1440,
    height: 3120,
    orientation: 'portrait',
    category: 'nature',
    tags: ['phone', 'christmas'],
  });
  assert.ok(phoneTitle.length <= 74);
  assert.match(phoneTitle, /Phone Wallpaper/);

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
