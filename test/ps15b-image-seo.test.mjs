import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  OG_IMAGE_MAX_BYTES,
  buildImageSeoTitle,
  buildWallpaperPageTitle,
  pickPrimaryImageDownload,
  resolveWallpaperSocialImage,
} from '../src/lib/image-seo.ts';
import { mediaFileSize } from '../src/lib/media-manifest.ts';
import { SITE } from '../src/site.config.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const SITE_ORIGIN = SITE.url.replace(/\/$/, '');
const IMAGE_BASE = (SITE.imageBase || '').replace(/\/$/, '');

const PILOT_V2_SLUGS = [
  'frozen-sea-coast-wooden-jetty-winter-sunset-4k',
  'iceberg-mirror-sea-midnight-sun-4k',
  'red-fox-walking-snowy-birch-forest-sunrise-phone',
  'snow-leopard-resting-rocky-ledge-snowfall-phone',
  'desert-concrete-pavilion-horizon-dual-32x9',
  'brutalist-concrete-gallery-twin-beams-dual-32x9',
];

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)));
}

function toMediaAbsUrl(rel) {
  if (/^https?:\/\//i.test(rel)) return rel;
  if (IMAGE_BASE && rel.startsWith('/wallpapers/')) return `${IMAGE_BASE}${rel}`;
  return `${SITE_ORIGIN}${rel}`;
}

function loadActiveCatalog() {
  const dir = path.join(ROOT, 'src', 'content', 'wallpapers');
  const retired = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'retired.json'), 'utf8')));
  const items = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const slug = file.replace(/\.json$/, '');
    const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    items.push({ slug, retired: retired.has(slug), data });
  }
  return items;
}

test('resolveWallpaperSocialImage enforces 4.5 MB cap with safe preview.webp fallback', () => {
  assert.equal(OG_IMAGE_MAX_BYTES, 4_500_000);

  const ok = resolveWallpaperSocialImage({
    fullUrl: 'https://img.prettyscreens.com/wallpapers/test/test-3840x2160.jpg',
    fullWidth: 3840,
    fullHeight: 2160,
    fullType: 'image/jpeg',
    fullBytes: 4_500_000,
    previewUrl: 'https://img.prettyscreens.com/wallpapers/test/preview.webp',
    previewWidth: 1600,
    previewHeight: 900,
  });
  assert.equal(ok.usedFallback, false);
  assert.equal(ok.url, 'https://img.prettyscreens.com/wallpapers/test/test-3840x2160.jpg');
  assert.equal(ok.width, 3840);
  assert.equal(ok.height, 2160);
  assert.equal(ok.type, 'image/jpeg');

  const over = resolveWallpaperSocialImage({
    fullUrl: 'https://img.prettyscreens.com/wallpapers/test/huge-7680x2160.jpg',
    fullWidth: 7680,
    fullHeight: 2160,
    fullType: 'image/jpeg',
    fullBytes: 4_500_001,
    previewUrl: 'https://img.prettyscreens.com/wallpapers/test/preview.webp',
    previewWidth: 1600,
    previewHeight: 450,
  });
  assert.equal(over.usedFallback, true);
  assert.equal(over.url, 'https://img.prettyscreens.com/wallpapers/test/preview.webp');
  assert.equal(over.width, 1600);
  assert.equal(over.height, 450);
  assert.equal(over.type, 'image/webp');
});

test('PS-15B dist/: <picture> avif->webp->fullUrl, @graph WebPage+ImageObject, OG meta, 245 portrait dims, and lightbox alt=""', (t) => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    t.skip('dist/ not built yet');
    return;
  }

  const catalog = loadActiveCatalog();
  const active = catalog.filter((x) => !x.retired);
  assert.ok(active.length >= 790, `Expected >= 790 active wallpapers, got ${active.length}`);

  let mismatchChecked = 0;
  let portraitMismatchChecked = 0;

  for (const item of active) {
    const { slug, data } = item;
    const htmlPath = path.join(DIST, 'wallpaper', slug, 'index.html');
    assert.ok(fs.existsSync(htmlPath), `Missing built page: ${htmlPath}`);
    const html = fs.readFileSync(htmlPath, 'utf8');

    const primaryDl = pickPrimaryImageDownload(data) ?? data.downloads[0];
    const fullAbsUrl = toMediaAbsUrl(primaryDl.file);
    const previewAbsUrl = toMediaAbsUrl(data.preview);
    const pageAbsUrl = `${SITE_ORIGIN}/wallpaper/${slug}/`;
    const primaryBytes = mediaFileSize(primaryDl.file);
    const previewW = Math.min(1600, data.width);
    const previewH = Math.round((previewW * data.height) / data.width);

    // P0-1: <picture> order: source[type=image/avif] -> source[type=image/webp] -> img#wp-main-img[src=fullUrl] without srcset
    const picMatch = html.match(/<picture>([\s\S]*?<img[^>]*\bid="wp-main-img"[^>]*>)[\s\S]*?<\/picture>/i);
    assert.ok(picMatch, `Missing main <picture> on ${slug}`);
    const picInner = picMatch[1];
    const avifIdx = picInner.search(/<source[^>]*type="image\/avif"[^>]*>/i);
    const webpMatch = picInner.match(/<source[^>]*type="image\/webp"[^>]*>/i);
    const imgMatch = picInner.match(/<img[^>]*\bid="wp-main-img"[^>]*>/i);
    assert.ok(avifIdx >= 0, `Missing AVIF source on ${slug}`);
    assert.ok(webpMatch, `Missing WebP source on ${slug}`);
    const webpIdx = picInner.indexOf(webpMatch[0]);
    const imgIdx = picInner.indexOf(imgMatch[0]);
    assert.ok(avifIdx < webpIdx && webpIdx < imgIdx, `Wrong <picture> source order on ${slug}`);
    assert.ok(webpMatch[0].includes(`srcset="${previewAbsUrl}"`), `WebP source must point to preview.webp on ${slug}`);

    const imgTag = imgMatch[0];
    assert.ok(imgTag.includes(`src="${fullAbsUrl}"`), `#wp-main-img src must be canonical fullUrl on ${slug}`);
    assert.doesNotMatch(imgTag, /\bsrcset=/i, `#wp-main-img must not emit srcset on ${slug}`);
    assert.ok(imgTag.includes(`width="${primaryDl.width}"`), `#wp-main-img width mismatch on ${slug}`);
    assert.ok(imgTag.includes(`height="${primaryDl.height}"`), `#wp-main-img height mismatch on ${slug}`);
    assert.match(html, /<link\s+rel="preload"\s+as="image"[^>]*type="image\/avif"[^>]*fetchpriority="high"/i, `Missing AVIF preload on ${slug}`);

    // P0-2: @graph with WebPage.primaryImageOfPage, ImageObject.url === contentUrl, mainEntityOfPage, contentSize, BreadcrumbList
    const ldScripts = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) =>
      JSON.parse(m[1]),
    );
    const graphDoc = ldScripts.find((doc) => Array.isArray(doc?.['@graph']));
    assert.ok(graphDoc, `Missing @graph JSON-LD on ${slug}`);
    const graph = graphDoc['@graph'];
    const webPage = graph.find((n) => n['@type'] === 'WebPage');
    const imageObj = graph.find((n) => n['@type'] === 'ImageObject');
    const breadcrumb = graph.find((n) => n['@type'] === 'BreadcrumbList');
    assert.ok(webPage && imageObj && breadcrumb, `Incomplete @graph nodes on ${slug}`);
    assert.equal(webPage.url, pageAbsUrl);
    assert.equal(webPage.primaryImageOfPage?.['@id'], imageObj['@id']);
    assert.equal(imageObj.url, fullAbsUrl);
    assert.equal(imageObj.contentUrl, fullAbsUrl);
    assert.equal(imageObj.mainEntityOfPage, pageAbsUrl);
    assert.equal(imageObj.width, primaryDl.width);
    assert.equal(imageObj.height, primaryDl.height);
    if (primaryBytes > 0) {
      assert.equal(typeof imageObj.contentSize, 'string', `Missing contentSize on ${slug}`);
      assert.ok(imageObj.contentSize.length > 0, `Empty contentSize on ${slug}`);
    }

    // P0-2: OG & Twitter meta unified on fullAbsUrl (with 4.5 MB cap fallback)
    const ext = primaryDl.file.split('.').pop()?.toLowerCase();
    const expectedFullType =
      ext === 'webp' ? 'image/webp' : ext === 'png' ? 'image/png' : ext === 'avif' ? 'image/avif' : 'image/jpeg';
    const expectedSocial = resolveWallpaperSocialImage({
      fullUrl: fullAbsUrl,
      fullWidth: primaryDl.width,
      fullHeight: primaryDl.height,
      fullType: expectedFullType,
      fullBytes: primaryBytes,
      previewUrl: previewAbsUrl,
      previewWidth: previewW,
      previewHeight: previewH,
    });
    assert.ok(html.includes(`<meta property="og:image" content="${expectedSocial.url}">`), `og:image mismatch on ${slug}`);
    assert.ok(html.includes(`<meta property="og:image:width" content="${expectedSocial.width}">`), `og:image:width mismatch on ${slug}`);
    assert.ok(html.includes(`<meta property="og:image:height" content="${expectedSocial.height}">`), `og:image:height mismatch on ${slug}`);
    assert.ok(html.includes(`<meta property="og:image:type" content="${expectedSocial.type}">`), `og:image:type mismatch on ${slug}`);
    assert.ok(html.includes(`<meta name="twitter:image" content="${expectedSocial.url}">`), `twitter:image mismatch on ${slug}`);

    // P1-1: consistent primaryDl dimensions across <img>, <figcaption>, and ImageObject
    const figMatch = html.match(/<figcaption\s+class="sr-only">([\s\S]*?)<\/figcaption>/i);
    assert.ok(figMatch, `Missing <figcaption> on ${slug}`);
    const figText = decodeEntities(figMatch[1]);
    assert.ok(
      figText.includes(`${primaryDl.width}×${primaryDl.height}`),
      `<figcaption> must match primaryDl ${primaryDl.width}×${primaryDl.height} on ${slug}, got: ${figText}`,
    );
    if (data.width !== primaryDl.width || data.height !== primaryDl.height) {
      mismatchChecked++;
      if (data.orientation === 'portrait') portraitMismatchChecked++;
    }

    // P1-2: #wp-lightbox image has alt="" (no duplicate alt with #wp-main-img)
    const lbMatch = html.match(/<div\s+class="lightbox"\s+id="wp-lightbox"[\s\S]*?<\/div>\s*<\/div>/i);
    assert.ok(lbMatch, `Missing #wp-lightbox on ${slug}`);
    const lbImg = lbMatch[0].match(/<img\b[^>]*>/i);
    assert.ok(lbImg, `Missing <img> in #wp-lightbox on ${slug}`);
    assert.ok(lbImg[0].includes('alt=""'), `#wp-lightbox <img> must have alt="" on ${slug}, got: ${lbImg[0]}`);
  }

  assert.equal(mismatchChecked, 245, `Expected 245 active dimension-mismatch wallpapers checked, got ${mismatchChecked}`);
  assert.ok(portraitMismatchChecked >= 218, `Expected >= 218 active portrait mismatches checked, got ${portraitMismatchChecked}`);
});

test('PS-15B preserves 6/6 PS-SEO-01 v2 pilot pages (title, description, h1, story, alt, downloads) and /motivation/ isolation', (t) => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    t.skip('dist/ not built yet');
    return;
  }

  const catalogBySlug = new Map(loadActiveCatalog().map((x) => [x.slug, x]));

  for (const slug of PILOT_V2_SLUGS) {
    const entry = catalogBySlug.get(slug);
    assert.ok(entry && !entry.retired, `Missing active pilot entry ${slug}`);
    const d = entry.data;
    const html = fs.readFileSync(path.join(DIST, 'wallpaper', slug, 'index.html'), 'utf8');

    // <title> matches unchanged buildWallpaperPageTitle
    const expectedRawTitle = buildWallpaperPageTitle(d);
    const expectedFullTitle =
      expectedRawTitle.length + SITE.name.length + 3 <= 60 ? `${expectedRawTitle} | ${SITE.name}` : expectedRawTitle;
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    assert.equal(decodeEntities(titleMatch?.[1] ?? ''), expectedFullTitle, `<title> changed on pilot ${slug}`);

    // <meta name="description">
    const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
    assert.equal(decodeEntities(descMatch?.[1] ?? ''), d.description, `description changed on pilot ${slug}`);

    // <h1>
    const h1Match = html.match(/<h1>([\s\S]*?)<\/h1>/i);
    assert.equal(decodeEntities(h1Match?.[1] ?? ''), d.title, `<h1> changed on pilot ${slug}`);

    // story
    const storyMatch = html.match(/<section\s+class="wp-story"[\s\S]*?<h2[^>]*>About this wallpaper<\/h2>\s*<p>([\s\S]*?)<\/p>/i);
    assert.equal(decodeEntities(storyMatch?.[1] ?? ''), d.story, `story changed on pilot ${slug}`);

    // alt on #wp-main-img & og:image:alt
    const expectedAlt = buildImageSeoTitle(d);
    const mainImgAlt = html.match(/<img[^>]*\bid="wp-main-img"[^>]*\balt="([^"]*)"/i)?.[1] ?? '';
    const ogAlt = html.match(/<meta\s+property="og:image:alt"\s+content="([^"]*)"/i)?.[1] ?? '';
    assert.equal(decodeEntities(mainImgAlt), expectedAlt, `#wp-main-img alt changed on pilot ${slug}`);
    assert.equal(decodeEntities(ogAlt), expectedAlt, `og:image:alt changed on pilot ${slug}`);

    // all download links preserved
    for (const dl of d.downloads) {
      const absDl = toMediaAbsUrl(dl.file);
      assert.ok(html.includes(absDl), `Missing download URL ${absDl} on pilot ${slug}`);
    }
  }

  // /motivation/ isolation check on general galleries & motivation page
  const motSlugs = loadActiveCatalog()
    .filter((x) => !x.retired && (x.data.category === 'motivation' || x.data.tags.includes('motivation')))
    .map((x) => x.slug);
  assert.ok(motSlugs.length >= 30, `Expected >= 30 active motivation wallpapers, got ${motSlugs.length}`);
  for (const generalRel of ['phone/index.html', 'desktop/index.html', 'discover/index.html']) {
    const generalHtml = fs.readFileSync(path.join(DIST, generalRel), 'utf8');
    for (const mSlug of motSlugs) {
      assert.equal(generalHtml.includes(`/wallpaper/${mSlug}/`), false, `Motivation leak ${mSlug} in ${generalRel}`);
    }
  }
});
