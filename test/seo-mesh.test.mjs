import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCollectionPageJsonLd,
  buildGuideMentions,
  buildWebApplicationJsonLd,
  getCategoryCrossLinks,
  getGuideCrossLinks,
  getHubCrossLinks,
  getToolCrossLinks,
  organizationId,
  toolEntityId,
  websiteId,
} from '../src/lib/seo-mesh.ts';

const SITE = new URL('https://prettyscreens.com');

test('getCategoryCrossLinks returns tools and guides for every active browse category', () => {
  const categories = ['dark', 'minimal', 'architecture', 'abstract', 'nature', 'space', 'cars', 'sports', 'motivation'];
  for (const cat of categories) {
    const bundle = getCategoryCrossLinks(cat);
    assert.ok(bundle.tools.length >= 2, `${cat} should have >=2 tool links`);
    assert.ok(bundle.guides.length >= 2, `${cat} should have >=2 guide links`);
    for (const link of [...bundle.tools, ...bundle.guides]) {
      assert.match(link.href, /^\/.+\/$/, `${cat} link ${link.href} must use canonical trailing slash`);
      assert.doesNotMatch(link.href, /\/resolution\/(5760x1080|7680x1440)\//, 'must not link to unbuilt 48:9 resolution routes');
    }
  }
});

const BROWSE_CAT_HREFS = new Set([
  '/dark/',
  '/minimal/',
  '/category/abstract/',
  '/category/architecture/',
  '/category/cars/',
  '/category/motivation/',
  '/category/nature/',
  '/category/space/',
  '/category/sports/',
]);

test('all >=100 guides on disk sync with guide-dates.json and emit >=2 tools, >=2 categories, and 0 self-links', () => {
  const guidesDir = path.join(process.cwd(), 'src/content/guides');
  const guideFiles = fs.readdirSync(guidesDir).filter((f) => f.endsWith('.md')).sort();
  assert.ok(guideFiles.length >= 100, `Expected at least 100 guides, found ${guideFiles.length}`);

  const guideDates = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src/data/guide-dates.json'), 'utf8'));
  assert.equal(
    Object.keys(guideDates).length,
    guideFiles.length,
    `guide-dates.json must contain all ${guideFiles.length} guide slugs`,
  );

  for (const f of guideFiles) {
    const slug = f.replace(/\.md$/, '');
    assert.ok(guideDates[slug], `guide-dates.json missing entry for ${slug}`);
    const raw = fs.readFileSync(path.join(guidesDir, f), 'utf8');
    const groupMatch = raw.match(/^group:\s*"?(Phone|Desktop|Tips)"?/m);
    assert.ok(groupMatch, `guide ${slug} missing valid group`);
    const bundle = getGuideCrossLinks(slug, groupMatch[1]);
    assert.ok(bundle.tools.length >= 2, `${slug} must link to >=2 tools`);
    const catCount = bundle.galleries.filter((g) => BROWSE_CAT_HREFS.has(g.href)).length;
    assert.ok(catCount >= 2, `${slug} must link to >=2 browse categories, got ${catCount}`);
    assert.ok(bundle.guides.length >= 2, `${slug} must link to >=2 sibling guides`);
    assert.ok(
      bundle.guides.every((g) => g.href !== `/guides/${slug}/`),
      `${slug} must not self-link in related guides`,
    );
    for (const l of [...bundle.tools, ...bundle.galleries, ...bundle.guides]) {
      assert.doesNotMatch(l.href, /^\/category\/(dark|minimal)\/$/, `non-canonical category href on ${slug}: ${l.href}`);
      assert.doesNotMatch(l.href, /\/resolution\/(5760x1080|7680x1440)\//, `unbuilt resolution href on ${slug}: ${l.href}`);
    }
  }
});

test('getGuideCrossLinks maps every Wave 2, Wave 3, Hardware & Wave 4 flagship guide to its primary tool cleanly', () => {
  const cases = [
    { slug: 'best-true-black-amoled-wallpapers-battery-life', group: 'Phone', expectTool: '/tools/amoled-black-checker/' },
    { slug: 'dual-vs-triple-monitor-wallpaper-setup-guide', group: 'Desktop', expectTool: '/tools/triple-monitor-splitter/' },
    { slug: 'mixed-horizontal-vertical-monitor-wallpaper-windows-11', group: 'Desktop', expectTool: '/tools/multi-monitor-cropper/' },
    { slug: 'mixed-resolution-bezel-wallpaper-setup-macos', group: 'Desktop', expectTool: '/tools/multi-monitor-cropper/' },
    { slug: 'minimalist-desk-setup-wallpaper-matching', group: 'Desktop', expectTool: '/tools/wallpaper-color-palette/' },
    { slug: 'ios-26-liquid-glass-spatial-lock-screen-wallpapers', group: 'Phone', expectTool: '/tools/lock-screen-preview/' },
    { slug: 'how-to-spot-true-4k-avoid-ai-slop-wallpapers', group: 'Tips', expectTool: '/tools/screen-resolution/' },
    { slug: 'calibrate-oled-wallpapers-true-black-zero-burn-in', group: 'Desktop', expectTool: '/tools/amoled-black-checker/' },
    { slug: '5120x1440-super-ultrawide-setup-scaling-guide', group: 'Desktop', expectTool: '/tools/dual-monitor-splitter/' },
    { slug: 'best-minimalist-wallpaper-color-palettes-eye-strain-focus', group: 'Tips', expectTool: '/tools/wallpaper-color-palette/' },
    { slug: 'iphone-android-lock-screen-depth-effect-framing-guide', group: 'Phone', expectTool: '/tools/depth-effect-crop-checker/' },
    { slug: 'webp-vs-avif-vs-png-4k-wallpapers', group: 'Tips', expectTool: '/tools/screen-resolution/' },
    { slug: 'best-wallpaper-resolution-27-inch-1440p-vs-4k-monitors', group: 'Desktop', expectTool: '/tools/monitor-resolution-finder/' },
    { slug: 'prevent-oled-monitor-burn-in-dark-wallpapers', group: 'Desktop', expectTool: '/tools/monitor-resolution-finder/' },
    { slug: 'matching-dual-monitor-wallpapers-different-resolutions', group: 'Desktop', expectTool: '/tools/monitor-resolution-finder/' },
    { slug: 'iphone-16-17-pro-lock-screen-depth-effect-guide', group: 'Phone', expectTool: '/tools/depth-effect-crop-checker/' },
    { slug: '3440x1440-vs-3840x1600-ultrawide-wallpaper-comparison', group: 'Desktop', expectTool: '/tools/screen-resolution/' },
    { slug: 'best-minimalist-dark-wallpapers-coding-focus', group: 'Desktop', expectTool: '/tools/wallpaper-color-palette/' },
    { slug: 'match-dual-vertical-horizontal-monitor-wallpapers', group: 'Desktop', expectTool: '/tools/vertical-horizontal-wallpaper-splitter/' },
    { slug: 'true-black-oled-vs-dark-grey-battery-test-explained', group: 'Phone', expectTool: '/tools/amoled-black-checker/' },
    { slug: '4k-wallpaper-compression-avoiding-gradient-banding-hdr', group: 'Tips', expectTool: '/tools/screen-resolution/' },
  ];
  for (const c of cases) {
    const bundle = getGuideCrossLinks(c.slug, c.group);
    assert.ok(bundle.tools.some((t) => t.href === c.expectTool), `${c.slug} should include ${c.expectTool}`);
    assert.ok(bundle.galleries.length >= 3, `${c.slug} should include >=3 gallery links`);
    assert.ok(bundle.guides.length >= 2, `${c.slug} should include >=2 sibling guide links`);
    assert.ok(
      bundle.guides.every((g) => g.href !== `/guides/${c.slug}/`),
      `${c.slug} must not self-link in related guides`,
    );
  }
});

test('buildWebApplicationJsonLd emits linked @id, publisher, isPartOf, and isRelatedTo', () => {
  const related = getToolCrossLinks('/tools/amoled-black-checker/');
  const schema = buildWebApplicationJsonLd(SITE, {
    path: '/tools/amoled-black-checker/',
    name: 'AMOLED True Black % Checker',
    description: 'Check true #000000 black pixels locally.',
    applicationCategory: 'UtilitiesApplication',
    featureList: ['Exact #000000 true-black percentage readout'],
    relatedLinks: related,
  });

  assert.equal(schema['@type'], 'WebApplication');
  assert.equal(schema['@id'], toolEntityId(SITE, '/tools/amoled-black-checker/'));
  assert.equal(schema.isPartOf['@id'], websiteId(SITE));
  assert.equal(schema.publisher['@id'], organizationId(SITE));
  assert.equal(schema.inLanguage, 'en');
  assert.ok(Array.isArray(schema.isRelatedTo) && schema.isRelatedTo.length >= 4);
  assert.ok(schema.isRelatedTo.every((n) => n['@type'] === 'WebPage' && n.url.startsWith('https://prettyscreens.com/')));
});

test('buildCollectionPageJsonLd emits linked @id, publisher, isPartOf, and deduplicated relatedLink', () => {
  const hubLinks = getHubCrossLinks('/amoled/');
  const schema = buildCollectionPageJsonLd(SITE, {
    path: '/amoled/',
    name: 'True Black AMOLED & OLED Wallpapers',
    description: 'Curated OLED backgrounds.',
    numberOfItems: 42,
    items: [{ url: 'https://prettyscreens.com/wallpaper/sample/', name: 'Sample' }],
    relatedHrefs: [...hubLinks.map((l) => l.href), hubLinks[0].href],
  });

  assert.equal(schema['@type'], 'CollectionPage');
  assert.equal(schema['@id'], 'https://prettyscreens.com/amoled/#collection');
  assert.equal(schema.isPartOf['@id'], websiteId(SITE));
  assert.equal(schema.publisher['@id'], organizationId(SITE));
  assert.equal(schema.relatedLink.length, hubLinks.length, 'relatedLink should deduplicate URLs');
});

test('buildGuideMentions links Article nodes to WebApplication and CollectionPage @ids', () => {
  const bundle = getGuideCrossLinks('dual-vs-triple-monitor-wallpaper-setup-guide', 'Desktop');
  const mentions = buildGuideMentions(SITE, bundle);
  const apps = mentions.filter((m) => m['@type'] === 'WebApplication');
  const cols = mentions.filter((m) => m['@type'] === 'CollectionPage');
  assert.equal(apps.length, bundle.tools.length);
  assert.equal(cols.length, bundle.galleries.length);
  assert.ok(apps.every((a) => String(a['@id']).endsWith('#app')));
  assert.ok(cols.every((c) => String(c['@id']).endsWith('#collection')));
});

test('seo-mesh never emits non-canonical /category/dark/ or /category/minimal/ URLs or hub self-links', () => {
  const hubs = ['/amoled/', '/dark/', '/minimal/', '/ultrawide/', '/4k/', '/iphone/'];
  for (const h of hubs) {
    const links = getHubCrossLinks(h);
    assert.ok(links.every((l) => l.href !== h), `${h} must not self-link`);
    for (const l of links) {
      assert.doesNotMatch(l.href, /^\/category\/(dark|minimal)\/$/, `non-canonical category href: ${l.href}`);
    }
  }
  const tools = [
    '/tools/print-dpi-checker/',
    '/tools/monitor-resolution-finder/',
    '/tools/desk-rgb-theme-matcher/',
    '/tools/multi-monitor-cropper/',
    '/tools/amoled-black-checker/',
    '/tools/lock-screen-preview/',
    '/tools/depth-effect-crop-checker/',
    '/tools/wallpaper-color-palette/',
    '/tools/desktop-icon-organizer/',
    '/tools/screen-resolution/',
  ];
  for (const t of tools) {
    const links = getToolCrossLinks(t);
    assert.ok(links.length >= 6, `${t} should have >=6 cross-links`);
    for (const l of links) {
      assert.doesNotMatch(l.href, /^\/category\/(dark|minimal)\/$/, `non-canonical category href on ${t}: ${l.href}`);
    }
  }
  assert.ok(
    getToolCrossLinks('/tools/lock-screen-preview/').some((l) => l.href === '/guides/lock-vs-home-screen/'),
    '/tools/lock-screen-preview/ should cross-link to /guides/lock-vs-home-screen/',
  );
  assert.ok(
    getHubCrossLinks('/iphone/').some((l) => l.href === '/guides/lock-vs-home-screen/'),
    '/iphone/ should cross-link to /guides/lock-vs-home-screen/',
  );
});

test('5,000 bestseller blueprints JSON passes structural uniqueness, anti-slop & format invariants', () => {
  const bpPath = path.join(process.cwd(), 'scripts/wallpaper-factory/bestseller_blueprints.json');
  const data = JSON.parse(fs.readFileSync(bpPath, 'utf8'));
  assert.equal(data.schema_version, '6.0.0');
  assert.equal(data.summary.total_blueprints, 5000);
  assert.equal(data.blueprints.length, 5000);
  assert.equal(data.setup_packs.length, 250);
  assert.equal(data.summary.flagship_5_format_packs, 50);
  assert.equal(data.summary.commercial_3_4_format_packs, 200);
  assert.deepEqual(data.summary.by_format, {
    phone_9x16: 1500,
    desktop_16x9: 1250,
    ultrawide_21x9: 900,
    dual_32x9: 900,
    triple_48x9: 450,
  });

  const PHOTO_CLAIM = /\bphotographed\b|\bthis photo(?:graph)?\b|\breal photo(?:graph)?\b|\bshot on\b|\bcaptured (?:on|with) (?:a |an )?(?:camera|film|drone|dslr)\b/i;
  const slugs = new Set();
  const titles = new Set();
  const descs = new Set();
  const prompts = new Set();
  for (const bp of data.blueprints) {
    assert.ok(!slugs.has(bp.slug), `duplicate slug: ${bp.slug}`);
    assert.ok(!titles.has(bp.title.toLowerCase()), `duplicate title: ${bp.title}`);
    assert.ok(!descs.has(bp.description.toLowerCase()), `duplicate description: ${bp.slug}`);
    assert.ok(!prompts.has(bp.prompt), `duplicate prompt: ${bp.slug}`);
    assert.ok(bp.title.length >= 30 && bp.title.length <= 60, `title length out of bounds: ${bp.slug}`);
    assert.ok(!/\bwallpapers?\b/i.test(bp.title), `title contains "wallpaper": ${bp.slug}`);
    assert.ok(bp.description.length >= 120 && bp.description.length <= 160, `description length out of bounds: ${bp.slug}`);
    assert.doesNotMatch(`${bp.title} ${bp.description}`, PHOTO_CLAIM, `PHOTO_CLAIM violation: ${bp.slug}`);
    assert.ok(bp.tags.length >= 5 && bp.tags.length <= 8, `tags length out of bounds: ${bp.slug}`);
    if (bp.is_amoled) {
      assert.ok(bp.amoled_black_target_pct >= 55, `AMOLED black target < 55%: ${bp.slug}`);
    }
    slugs.add(bp.slug);
    titles.add(bp.title.toLowerCase());
    descs.add(bp.description.toLowerCase());
    prompts.add(bp.prompt);
  }
});
