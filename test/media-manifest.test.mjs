import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { SITE } from '../src/site.config.mjs';
import { buildMediaManifest, sortManifest } from '../scripts/build-media-manifest.mjs';
import { mediaFileExists, mediaFileSize, parseWallpaperMediaPath } from '../src/lib/media-manifest.ts';

describe('R2 media-manifest & SITE.imageBase', () => {
  it('configures SITE.imageBase to Cloudflare R2 custom domain and resolves img() URLs', () => {
    assert.equal(SITE.imageBase, 'https://img.prettyscreens.com');
    const img = (p) => `${SITE.imageBase}${p}`;
    assert.equal(
      img('/wallpapers/dolomites-alpine-spire-twilight-mist-4k/thumb.webp'),
      'https://img.prettyscreens.com/wallpapers/dolomites-alpine-spire-twilight-mist-4k/thumb.webp',
    );
  });

  it('parses wallpaper media paths from relative and absolute URLs', () => {
    assert.deepEqual(parseWallpaperMediaPath('/wallpapers/my-slug/thumb.webp'), {
      slug: 'my-slug',
      file: 'thumb.webp',
    });
    assert.deepEqual(parseWallpaperMediaPath('wallpapers/my-slug/pin.jpg'), {
      slug: 'my-slug',
      file: 'pin.jpg',
    });
    assert.deepEqual(
      parseWallpaperMediaPath('https://img.prettyscreens.com/wallpapers/my-slug/preview.avif'),
      { slug: 'my-slug', file: 'preview.avif' },
    );
    assert.equal(parseWallpaperMediaPath('/og-default.png'), null);
  });

  it('checks existence and byte size against manifest without local public/wallpapers/', () => {
    const mockManifest = {
      'alpha-scene-4k': {
        'thumb.webp': 24512,
        'pin.jpg': 180321,
      },
    };
    assert.equal(mediaFileExists('/wallpapers/alpha-scene-4k/thumb.webp', mockManifest), true);
    assert.equal(mediaFileSize('/wallpapers/alpha-scene-4k/thumb.webp', mockManifest), 24512);
    assert.equal(mediaFileSize('/wallpapers/alpha-scene-4k/pin.jpg', mockManifest), 180321);
    assert.equal(mediaFileExists('/wallpapers/alpha-scene-4k/missing.webp', mockManifest), false);
    assert.equal(mediaFileSize('/wallpapers/alpha-scene-4k/missing.webp', mockManifest), 0);
  });

  it('sortManifest produces deterministic ASCII-sorted keys', () => {
    const out = sortManifest({
      'z-slug': { 'b.webp': 20, 'a.avif': 10 },
      'a-slug': { 'thumb.webp': 5 },
    });
    assert.deepEqual(Object.keys(out), ['a-slug', 'z-slug']);
    assert.deepEqual(Object.keys(out['z-slug']), ['a.avif', 'b.webp']);
  });

  it('buildMediaManifest --merge preserves existing R2 entries while adding new slugs', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'ps-manifest-'));
    try {
      const manifestPath = path.join(tmp, 'media-manifest.json');
      const publicDir = path.join(tmp, 'wallpapers');
      await fs.writeFile(
        manifestPath,
        JSON.stringify({ 'old-r2-slug': { 'thumb.webp': 12345 } }, null, 2),
        'utf8',
      );
      await fs.mkdir(path.join(publicDir, 'new-pack-slug'), { recursive: true });
      await fs.writeFile(path.join(publicDir, 'new-pack-slug', 'thumb.webp'), Buffer.alloc(4321));
      await fs.writeFile(path.join(publicDir, 'new-pack-slug', 'notes.txt'), 'ignored');

      const stats = await buildMediaManifest({ merge: true, publicDir, manifestPath });
      assert.equal(stats.slugCount, 2);
      assert.equal(stats.fileCount, 2);

      const merged = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
      assert.equal(merged['old-r2-slug']['thumb.webp'], 12345);
      assert.equal(merged['new-pack-slug']['thumb.webp'], 4321);
      assert.equal(merged['new-pack-slug']['notes.txt'], undefined);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});
