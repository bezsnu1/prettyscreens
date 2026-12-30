import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

function assertStreamOrder(html, parts) {
  let prev = -1;
  for (const part of parts) {
    const pos = html.indexOf(part);
    assert.ok(pos > prev, 'Missing or out of sequence in streamed HTML: ' + part);
    assert.equal(html.lastIndexOf(part), pos, 'Duplicate in streamed HTML: ' + part);
    prev = pos;
  }
}

test('wallpaper preview and full primary panel stream before both toolbars', () => {
  const page = read('src/pages/wallpaper/[slug].astro');
  assertStreamOrder(page, [
    '<DevicePreview', 'class="wp-sidebar-primary"', '<h1>', '<DownloadPanel', 'class="wp-match"',
    '<Palette ', '<PreviewQuickBar', '<SimilarStrip', 'class="wp-sidebar-details"',
  ]);
});

test('compiled wallpapers cannot paint either toolbar before the download panel arrives', (t) => {
  if (!existsSync(new URL('../dist/', import.meta.url))) {
    return t.skip('Build the site to check the HTML sent to the browser');
  }
  for (const slug of ['dolomites-alpine-spire-twilight-mist-4k', 'alpine-winter-cabin-twilight-snow-phone']) {
    const html = read('dist/wallpaper/' + slug + '/index.html');
    assertStreamOrder(html, [
      'id="wp-main-img"', 'class="wp-sidebar-primary"', '<h1>', 'id="wp-downloads"', 'class="wp-actions"',
      ...(slug.endsWith('-phone') ? ['class="wp-match"'] : []),
      'class="wp-stage-bar"', 'class="wp-stage-bar pqb"', 'class="wp-quick-strip"', 'class="wp-sidebar-details"',
    ]);
  }
});
