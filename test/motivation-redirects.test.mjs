import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

// A redirect wins over a built page on Cloudflare, so a theme must have exactly one of the two:
// a page (enough listed wallpapers) or a redirect to /motivation/.
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('every motivation theme has either a page or a redirect, never both', () => {
  const source = read('src/lib/motivation.ts');
  const min = Number(source.match(/MOTIVATION_MIN_ITEMS = (\d+)/)[1]);
  const themes = [...source.matchAll(/slug: '([^']+)', name: '[^']+', tag: '([^']+)'/g)].map((m) => ({ slug: m[1], tag: m[2] }));
  assert.equal(themes.length, (source.match(/^\s*(?:\{ )?slug: '/gm) ?? []).length, 'theme pattern no longer matches motivation.ts');
  assert.ok(themes.length > 0);

  const retired = new Set(JSON.parse(read('src/data/retired.json')));
  const dir = 'src/content/wallpapers/';
  const tagSets = readdirSync(new URL(`../${dir}`, import.meta.url))
    .filter((file) => file.endsWith('.json') && !retired.has(file.slice(0, -5)))
    .map((file) => JSON.parse(read(dir + file)).tags)
    .filter((tags) => tags.includes('motivation'));
  const redirects = new Set(
    read('public/_redirects')
      .split(/\r?\n/)
      .filter((line) => line.startsWith('/'))
      .map((line) => line.split(/\s+/)[0]),
  );

  for (const { slug, tag } of themes) {
    const count = tagSets.filter((tags) => tags.includes(tag)).length;
    const hasPage = count >= min;
    for (const path of [`/motivation/${slug}`, `/motivation/${slug}/`]) {
      assert.equal(redirects.has(path), !hasPage, `${path}: ${count} wallpapers, page ${hasPage ? 'is' : 'is not'} built; fix public/_redirects`);
    }
  }
});
