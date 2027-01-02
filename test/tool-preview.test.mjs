import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileSize, previewShowsWholeFile, previewUrl, sampleSizes } from '../src/lib/tool-preview.ts';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('the preview address sits next to the thumbnail', () => {
  assert.equal(previewUrl('https://img.example/wallpapers/a/thumb.webp'), 'https://img.example/wallpapers/a/preview.webp');
});

test('sizes come from the download when it differs from the picture', () => {
  assert.deepEqual(fileSize({ width: 3840, height: 2160 }), { width: 3840, height: 2160 });
  assert.deepEqual(fileSize({ width: 1440, height: 3120, dlSize: [1440, 2560] }), { width: 1440, height: 2560 });
  const downloads = [{ width: 1080, height: 1920 }, { width: 1440, height: 2560 }];
  assert.deepEqual(sampleSizes({ width: 1440, height: 3120, downloads }), { width: 1440, height: 3120, dlSize: [1440, 2560] });
  assert.deepEqual(sampleSizes({ width: 1440, height: 2560, downloads }), { width: 1440, height: 2560 });
});

test('a preview never stands in for a download that is a crop of it', () => {
  assert.equal(previewShowsWholeFile({ width: 3840, height: 2160 }), true);
  assert.equal(previewShowsWholeFile({ width: 1440, height: 3120, dlSize: [1290, 2796] }), true, 'same shape, smaller file');
  assert.equal(previewShowsWholeFile({ width: 1440, height: 3120, dlSize: [1440, 2560] }), false, 'top and bottom cut off');
  assert.equal(previewShowsWholeFile({ width: 3870, height: 2160, dlSize: [3840, 2160] }), false, 'sides cut off');
});

test('every active wallpaper has the preview the tools open with', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src/data/media-manifest.json'), 'utf8'));
  for (const slug of Object.keys(manifest)) assert.ok(manifest[slug]['preview.webp'], `${slug} has no preview.webp`);
});

test('tools open with the preview, and the ones that export the photo fetch the full file first', () => {
  const read = (name) => fs.readFileSync(path.join(root, 'src/scripts', name), 'utf8');
  for (const name of ['desk-rgb-matcher.ts', 'color-palette.ts', 'print-dpi-checker.ts', 'custom-cropper.ts', 'wallpaper-resizer.ts']) {
    assert.match(read(name), /previewUrl\((item|s)\.thumb\)/, name);
  }
  // Every cropper export: one screen, the ZIP and the wide image.
  assert.equal(read('custom-cropper.ts').match(/const sourceImg = await loadFullImage\(true\);/g)?.length, 3);
  assert.match(read('wallpaper-resizer.ts'), /if \(!src\.blob && src\.url && isTrustedCatalogImageUrl\(src\.url\)\) \{[\s\S]*?fetchCatalogImageAsBlob\(src\.url/);
});
