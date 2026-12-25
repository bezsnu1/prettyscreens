import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const page = path => readFileSync('dist' + path + 'index.html', 'utf8');

test('Home keeps the first screen focused on search and screen format', t => {
  if (!existsSync('dist/index.html')) return t.skip('Build first');
  const home = page('/');
  const gallery = home.indexOf('data-grid-container');
  const filters = home.indexOf('data-filter-drawer hidden');
  assert.ok(gallery > 0 && filters > 0 && filters < gallery);
  assert.equal((home.match(/data-live-ratio=/g) || []).length, 5);
  assert.ok(home.indexOf('id="home-format"') < filters);
  assert.ok(home.indexOf('data-live-color=') > filters);
  assert.ok(home.indexOf('data-filter-category=') > filters);
  assert.ok(home.indexOf('data-sort-btn=') > filters);
  assert.ok(home.indexOf('class="hero-links"') > gallery);
  assert.ok(home.indexOf('tqd-home') > gallery);
  assert.ok(home.includes('data-filter-close'));
});

test('All 14 tools offer short, optional instructions and collapsed navigation', t => {
  if (!existsSync('dist/index.html')) return t.skip('Build first');
  const routes = [...new Set([...page('/').matchAll(/<a\b[^>]*>/g)]
    .map(([tag]) => tag).filter(tag => tag.includes('tqd-pill'))
    .map(tag => tag.match(/href="([^"?]+)[^"]*"/)?.[1]))];
  assert.equal(routes.length, 14);
  for (const route of routes) {
    const html = page(route);
    const groups = [...html.matchAll(/<details name="tool-navigation"[^>]*>[\s\S]*?<\/details>/g)];
    assert.equal(groups.length, 2, route);
    assert.ok(groups.every(([group]) => !/^<details[^>]*\bopen\b/.test(group)), route);
    assert.equal((groups[1][0].match(/<li\b/g) || []).length, 3, route);
  }
});
