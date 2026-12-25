import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const page = path => readFileSync('dist' + path + 'index.html', 'utf8');

test('Preview settings never bind a production D1 database', () => {
  const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  assert.deepEqual(config.previews.d1_databases, []);
  assert.ok(config.d1_databases.some(db => db.binding === 'STATS_DB'));
});

test('Collection counts agree with the available screen filters on every collection', t => {
  if (!existsSync('dist/index.html')) return t.skip('Build first');
  const cards = [...page('/collections/').matchAll(/<a\b[^>]+data-counts="([^"]+)"[^>]+href="([^"]+)"[^>]*>/g)];
  assert.ok(cards.length > 0);
  for (const [, json, href] of cards) {
    const {all, ...buckets} = JSON.parse(json.replaceAll('&quot;', '"').replaceAll('&#34;', '"'));
    assert.equal(Object.values(buckets).reduce((a,b) => a+b, 0), all, href);
    const select = page(href).match(/<select[^>]*data-collection-screen[^>]*>([\s\S]*?)<\/select>/)?.[1];
    assert.ok(select, href);
    const options = [...select.matchAll(/<option value="(\w+)"[^>]*>[^<]+?\((\d+)\)<\/option>/g)];
    assert.deepEqual(Object.fromEntries(options.map(([, k, n]) => [k, Number(n)])), buckets, href);
  }
});

test('Only compatible tools receive image links, both splitters require landscape', t => {
  if (!existsSync('dist/index.html')) return t.skip('Build first');
  const nav = page('/create/').match(/<nav[^>]*data-tool-menu[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(nav);
  const links = [...nav.matchAll(/<a [^>]+>/g)].map(([tag]) => tag);
  assert.equal(links.filter(tag => tag.includes('data-photo-param="bg"')).length, 7);
  assert.equal(links.filter(tag => tag.includes('data-photo-param="slug"')).length, 2);
  assert.equal(links.filter(tag => tag.includes('data-wide-only')).length, 2);
  assert.ok(links.every(tag => !tag.includes('?')));
});
