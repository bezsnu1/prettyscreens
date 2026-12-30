import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fragmentVersion } from '../scripts/gallery-fragments.mjs';

const read = (file) => readFileSync(join('dist', file), 'utf8');
const fragments = { all: 'cards-all', more: 'home-more' };

test('fragment versions are stable and reflect template, file, dimensions and rank changes at fixed IDs', () => {
  for (const name of Object.values(fragments)) {
    const html = read(name + '/index.html');
    const key = fragmentVersion(html);
    assert.equal(fragmentVersion(Buffer.from(html)), key);
    for (const changed of [
      html.replace('class="card"', 'class="card featured"'),
      html.replace(/data-qp-dl="[^"]+"/, 'data-qp-dl="other.jpg"'),
      html.replace(/data-qp-dim="[^"]+"/, 'data-qp-dim="1x2"'),
      html.replace(/data-rank="[^"]+"/, 'data-rank="-1"'),
    ]) {
      assert.notEqual(fragmentVersion(changed), key, name);
    }
  }
});

test('each built grid requests the digest of its own fragment and keeps the positional mask', () => {
  const sources = {};
  const pages = {};
  for (const [kind, name] of Object.entries(fragments)) {
    const bytes = readFileSync('dist/' + name + '/index.html');
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
    sources[kind] = '/' + name + '/?v=' + hash;
  }
  const count = [...read('cards-all/index.html').matchAll(/<article\b/g)].length;
  for (const file of readdirSync('dist', { recursive: true })) {
    if (!file.endsWith('.html')) continue;
    const html = read(file);
    if (/data-(?:all|more)-src=/.test(html)) {
      const page = '/' + file.replaceAll('\\', '/').replace(/index\.html$/, '');
      const bare = html.replace(/ data-gallery-rev="[0-9a-f]{16}"/, '');
      pages[page] = fragmentVersion(bare);
      assert.ok(html.slice(0, 128).includes('data-gallery-rev="' + pages[page] + '"'), file);
    }
    for (const [, kind, url] of html.matchAll(/data-(all|more)-src="([^"]+)"/g)) {
      assert.equal(url, sources[kind], file);
    }
    if (!html.includes('data-all-mask=')) continue;
    for (const [grid, mask] of html.matchAll(/<div\b[^>]* data-all-mask="([^"]+)"[^>]*>/g)) {
      assert.ok(grid.includes('data-all-src="' + sources.all + '"'), file);
      const bits = Buffer.from(mask, 'base64');
      assert.equal(bits.length, Math.ceil(count / 8), file);
      let selected = 0;
      for (let i = 0; i < count; i++) selected += (bits[i >> 3] >> (i & 7)) & 1;
      assert.equal(selected, Number(grid.match(/data-total="(\d+)"/)?.[1]), file);
    }
  }
  const manifest = read('sw.js').match(/const GALLERY_PAGES = (\{[^\n]+\});/);
  assert.deepEqual(JSON.parse(manifest[1]), pages);
  const swIndex = read('sw.js').match(/const SEARCH_INDEX = ("[^"]+");/);
  assert.ok(swIndex, 'dist/sw.js must embed SEARCH_INDEX');
  const expectedIndex = JSON.parse(swIndex[1]);
  assert.match(expectedIndex, /^\/search-index\.json\?v=[0-9a-f]{10}$/);
  for (const rel of ['index.html', 'phone/index.html', 'search/index.html', 'saved/index.html']) {
    const html = read(rel);
    assert.ok(html.slice(0, 256).includes('data-search-index="' + expectedIndex + '"'), rel);
  }
  const searchHtml = read('search/index.html');
  assert.ok(searchHtml.includes('data-index-url="' + expectedIndex + '"'));
  assert.ok(searchHtml.includes('href="' + expectedIndex + '"'));
  assert.ok(read('saved/index.html').includes('href="' + expectedIndex + '"'));
  assert.ok(read('phone/index.html').includes('data-all-src="' + sources.all + '"'));
  assert.ok(read('index.html').includes('data-more-src="' + sources.more + '"'));
});

test('the lazy home cards carry the same download names and dimensions as Search', () => {
  const bySlug = new Map(JSON.parse(read('search-index.json')).map(w => [w.slug, w]));
  const cards = read('home-more/index.html').match(/<article\b[^>]*>[\s\S]*?<\/article>/g);
  assert.ok(cards?.length);
  for (const card of cards) {
    const slug = card.match(/data-quick-save="([^"]+)"/)?.[1];
    const w = bySlug.get(slug);
    assert.ok(w, slug);
    assert.equal(card.match(/data-qp-dl="([^"]+)"/)?.[1], w.dl, slug);
    assert.equal(card.match(/data-qp-dim="([^"]+)"/)?.[1], (w.dlSize ?? [w.width, w.height]).join('\u00d7'), slug);
  }
});
