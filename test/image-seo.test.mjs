import test from 'node:test';
import assert from 'node:assert/strict';
import { buildImageSeoTitle } from '../src/lib/image-seo.ts';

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
    'Celadon Ceramic Bowl on Hinoki Wood in Morning Light — 4K Desktop Wallpaper',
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
    'Corten Steel Water Pavilions at Dusk — 32:9 Dual Monitor Wallpaper',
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
    'Coastal Dawn Surfer on a Slate Wave — 21:9 Ultrawide Wallpaper',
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
    'Mars Rust Crescent Over a Dust Canyon — AMOLED Phone Wallpaper',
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
    'Rainy Window Pour-Over Coffee Carafe — Phone Lock Screen Wallpaper',
  );
});

test('buildImageSeoTitle avoids duplicate 4K/AMOLED/32:9 tokens and handles motivation', () => {
  assert.equal(
    buildImageSeoTitle({
      title: 'Magenta-Pink Orchid Petals With Raindrops Macro 4K',
      width: 3840,
      height: 2160,
      orientation: 'landscape',
      category: 'nature',
      tags: ['desktop', '4k', 'nature'],
    }),
    'Magenta-Pink Orchid Petals With Raindrops Macro 4K — Desktop Wallpaper',
  );

  assert.equal(
    buildImageSeoTitle({
      title: 'Deep Space Nebula AMOLED',
      width: 1440,
      height: 3120,
      orientation: 'portrait',
      category: 'space',
      tags: ['phone', 'amoled'],
    }),
    'Deep Space Nebula AMOLED — Phone Lock Screen Wallpaper',
  );

  assert.equal(
    buildImageSeoTitle({
      title: 'Kyoto Zen Garden 32:9 Panorama',
      width: 5120,
      height: 1440,
      orientation: 'landscape',
      category: 'minimal',
      tags: ['dual monitor'],
    }),
    'Kyoto Zen Garden 32:9 Panorama — Dual Monitor Wallpaper',
  );

  assert.equal(
    buildImageSeoTitle({
      title: 'Seneca On Beginning Now',
      width: 1440,
      height: 3120,
      orientation: 'portrait',
      category: 'motivation',
      tags: ['motivation', 'stoic', 'phone'],
    }),
    'Seneca On Beginning Now — Motivational Phone Wallpaper',
  );
});
