import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MIN_THEME_WALLPAPERS, TAG_REDIRECTS, THEME_PAGES, getLinkableTagSlugs, getLiveThemes, tagHref } from '../src/lib/theme-pages.ts';
import { TOP_TAG_OVERRIDES } from '../src/lib/seo-hubs.ts';

const DIR = path.resolve('src/content/wallpapers');
const active = fs
  .readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ id: f.slice(0, -5), data: JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) }))
  .filter((w) => !w.data.retired && !w.data.draft);
const slugs = new Set(THEME_PAGES.map((t) => t.slug));

test('theme pages have their own slug, heading, intro and useful links', () => {
  assert.ok(THEME_PAGES.length >= 20);
  for (const key of ['slug', 'h1', 'intro', 'tipsHeading']) {
    const values = THEME_PAGES.map((t) => t[key]);
    assert.equal(new Set(values).size, values.length, `duplicate ${key}`);
  }
  for (const t of THEME_PAGES) {
    assert.ok(t.tips.length >= 3 && t.faqs.length >= 2, `${t.slug}: tips and answers`);
    assert.ok(t.related.length >= 2, `${t.slug}: related themes`);
    for (const r of t.related) assert.ok(slugs.has(r) && r !== t.slug, `${t.slug}: related ${r}`);
    for (const l of t.links) assert.match(l.href, /^\/[a-z0-9/#-]*$/, `${t.slug}: ${l.href}`);
    assert.doesNotMatch(JSON.stringify(t), /\bphotograph(s|ed|er)?\b|\breal photos?\b/i, `${t.slug}: pictures are digital artwork`);
  }
});

test('every live theme has enough wallpapers, no quotes, and a description of the right length', () => {
  const live = getLiveThemes(active);
  assert.ok(live.length >= 20);
  const descriptions = new Set();
  for (const { theme, items } of live) {
    assert.ok(items.length >= MIN_THEME_WALLPAPERS, theme.slug);
    assert.ok(!items.some((w) => w.data.category === 'motivation' || /quote/.test(w.id)), `${theme.slug}: quotes stay in /motivation/`);
    const n4k = items.filter((w) => w.data.downloads.some((d) => d.width === 3840 && d.height === 2160)).length;
    const copy = theme.description ?? TOP_TAG_OVERRIDES[theme.slug]?.description;
    const text = typeof copy === 'function' ? copy(items.length, n4k) : copy;
    assert.ok(text, `${theme.slug}: description`);
    assert.ok(text.length >= 110 && text.length <= 160, `${theme.slug}: ${text.length} characters`);
    assert.ok(!descriptions.has(text), `${theme.slug}: repeated description`);
    descriptions.add(text);
  }
});

test('repeated tags lead to one page: _redirects matches TAG_REDIRECTS', () => {
  const rules = fs
    .readFileSync(path.resolve('public/_redirects'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.startsWith('/tag/') && !l.includes('*'))
    .map((l) => l.trim().split(/\s+/));
  const from = new Map(rules.map(([a, b, code]) => [a, `${b} ${code}`]));
  assert.equal(from.size, rules.length, 'a tag is redirected twice');
  for (const [tag, target] of Object.entries(TAG_REDIRECTS)) {
    assert.ok(!slugs.has(tag), `${tag} is a theme page`);
    for (const url of [`/tag/${tag}`, `/tag/${tag}/`]) assert.equal(from.get(url), `${target} 301`, url);
    assert.equal(tagHref(tag), target);
    const themeTarget = /^\/tag\/([^/]+)\/$/.exec(target);
    if (themeTarget) assert.ok(slugs.has(themeTarget[1]), `${tag} -> ${target}`);
  }
  for (const s of slugs) assert.ok(!from.has(`/tag/${s}/`), `${s} must stay a page`);
});

test('getLinkableTagSlugs allows only indexed themes and redirected hubs; active catalog has zero #larp tags (FIX-05)', () => {
  const retired = new Set(JSON.parse(fs.readFileSync(path.resolve('src/data/retired.json'), 'utf8')));
  const liveActive = active.filter((w) => !retired.has(w.id));
  const larpHits = liveActive.filter((w) => w.data.tags.some((t) => String(t).toLowerCase() === 'larp'));
  assert.deepEqual(larpHits.map((w) => w.id), [], 'active catalog must not contain internal #larp tag');

  const linkable = getLinkableTagSlugs(liveActive);
  const liveThemes = new Set(getLiveThemes(liveActive).map(({ theme }) => theme.slug));
  assert.equal(linkable.has('cozy'), true);
  assert.equal(linkable.has('sports'), true);
  assert.equal(linkable.has('gaming'), true);
  assert.equal(linkable.has('film-grain'), true);
  assert.equal(linkable.has('aesthetic'), false);
  assert.equal(linkable.has('black-sand'), false);

  for (const slug of linkable) {
    const href = tagHref(slug);
    const m = /^\/tag\/([^/]+)\/$/.exec(href);
    if (m) assert.ok(liveThemes.has(m[1]), `linkable tag "${slug}" resolves to non-indexed tag page ${href}`);
  }
});
