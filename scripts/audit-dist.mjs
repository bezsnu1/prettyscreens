#!/usr/bin/env node
// Comprehensive post-build audit for dist/: links, A11y, JSON-LD, security, CSS/JS/HTML/image weight budgets.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT } from './lib.mjs';
import { SITE } from '../src/site.config.mjs';

const DIST = path.join(ROOT, 'dist');
const SITE_ORIGIN = SITE.url.replace(/\/$/, '');
if (!fs.existsSync(DIST)) {
  console.error('✗ dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

function decodeHtmlEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)));
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const errors = [];
const warnings = [];
const required = [
  '_headers',
  'sitemap-index.xml',
  'rss.xml',
  'search-index.json',
  'manifest.webmanifest',
  'robots.txt',
  'sw.js',
  '404.html',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
];
for (const f of required) {
  if (!fs.existsSync(path.join(DIST, f))) errors.push(`Missing required build output: dist/${f}`);
}

const allDistFiles = walk(DIST);
if (allDistFiles.length >= 18000) {
  errors.push(`dist/ file count (${allDistFiles.length}) reached the 18,000 safety limit (Cloudflare Workers cap is 20,000)`);
}
const htmlFiles = allDistFiles.filter((f) => f.endsWith('.html'));
let missingAlt = 0;
let missingDims = 0;
let brokenLinks = 0;
let emptyHrefs = 0;
let unsafeExternal = 0;
let badH1Pages = 0;
let invalidJsonLd = 0;
let insecureHttpLinks = 0;
let leakedSecrets = 0;
let iconBtnsMissingLabel = 0;
let titleOutOfRange = 0;
let descOutOfRange = 0;
let titleOver60 = 0;
let descOver160 = 0;
let descMissing = 0;
let heaviestHtml = { file: '', size: 0 };
let cardsAllKB = 0;
let homeMoreKB = 0;

const SECRET_RE = /\b(sk-[A-Za-z0-9]{24,}|AIza[0-9A-Za-z\-_]{35}|ghp_[A-Za-z0-9]{36})\b/;

let missingCanonical = 0;
let badCanonical = 0;
let missingOgLocale = 0;
let missingTwitterMeta = 0;
let missingImageAltMeta = 0;
let badGuideArticle = 0;
let badImageObject = 0;
let missingOrgSameAs = 0;
let missingBreadcrumbLd = 0;
let ariaLabelOnGeneric = 0;
let headingSkipPages = 0;
let tabMissingControls = 0;
let tablesMissingThScope = 0;
let multiFetchPriorityHigh = 0;
let preloadCrossoriginMismatch = 0;
let queryLinksNoNofollow = 0;
const seenTitles = new Map();
const seenDescs = new Map();
const seenIndexedTitles = new Map();
const seenIndexedDescs = new Map();
let dupTitles = 0;
let dupDescs = 0;
let dupIndexedTitles = 0;
let dupIndexedDescs = 0;
const noindexRoutes = new Set();
const internalLinkChecks = [];

for (const file of htmlFiles) {
  const rel = path.relative(ROOT, file);
  const size = fs.statSync(file).size;
  const html = fs.readFileSync(file, 'utf8');
  // Fragment endpoints (/cards-all/, /home-more/) are fetched on demand, not full pages;
  // check their compressed (Brotli) transfer size instead of raw HTML weight.
  const dirName = path.basename(path.dirname(file));
  if (dirName === 'cards-all') cardsAllKB = zlib.brotliCompressSync(html).length / 1024;
  else if (dirName === 'home-more') homeMoreKB = zlib.brotliCompressSync(html).length / 1024;
  else if (size > heaviestHtml.size) heaviestHtml = { file: rel, size };

  // Check JSON-LD validity (Item 88)
  const parsedJsonLd = [];
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      parsedJsonLd.push(JSON.parse(m[1]));
    } catch {
      invalidJsonLd++;
      errors.push(`Invalid JSON-LD in ${rel}`);
    }
  }
  const jsonLdNodes = parsedJsonLd.flatMap((s) => (s && Array.isArray(s['@graph']) ? s['@graph'] : [s]));

  // Strip inline scripts before checking HTML markup
  const noScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

  // Single <h1> check (Item 82)
  const h1Count = (noScripts.match(/<h1\b/gi) || []).length;
  // Card fragments fetched by scripts (e.g. /home-more/) are not pages: no h1 or canonical needed.
  const isFragment = /<html\b[^>]*\bdata-page-fragment\b/i.test(html);
  if (h1Count !== 1 && !isFragment) badH1Pages++;

  const isErrorPage = path.basename(file) === '404.html';
  const relPosix = rel.replace(/\\/g, '/');
  const route = isErrorPage ? '/404.html' : '/' + relPosix.replace(/^dist\//, '').replace(/index\.html$/, '');
  const expectedCanonical = `${SITE_ORIGIN}${route}`;
  const isNoindex = /<meta\s+name="robots"\s+content="[^"]*noindex/i.test(noScripts);
  if (!isFragment && !isErrorPage && isNoindex) noindexRoutes.add(route);

  // Canonical link check (presence + exact route match; 404.html intentionally omits canonical)
  const canonicalMatch = noScripts.match(/<link\s+rel="canonical"\s+href="(https:\/\/[^"]+)"/i);
  if (isErrorPage && canonicalMatch) {
    badCanonical++;
    errors.push(`Error page ${rel} must not emit <link rel="canonical">`);
  } else if (!isFragment && !isErrorPage && !canonicalMatch) {
    missingCanonical++;
  } else if (!isFragment && !isErrorPage && canonicalMatch && canonicalMatch[1] !== expectedCanonical) {
    badCanonical++;
    errors.push(`Canonical mismatch in ${rel}: got ${canonicalMatch[1]}, expected ${expectedCanonical}`);
  }

  // OpenGraph locale & Twitter Card checks
  if (!isFragment && !isErrorPage) {
    if (
      !/<meta\s+property="og:locale"\s+content="en_US"/i.test(noScripts) ||
      !/<meta\s+property="og:locale:alternate"\s+content="en_GB"/i.test(noScripts)
    ) {
      missingOgLocale++;
    }
    const hasOgImage = /<meta\s+property="og:image"\s+content="https:\/\/[^"]+"/i.test(noScripts);
    const hasTwitterTitle = /<meta\s+name="twitter:title"\s+content="[^"]+"/i.test(noScripts);
    const hasTwitterDesc = /<meta\s+name="twitter:description"\s+content="[^"]+"/i.test(noScripts);
    const hasTwitterImg = !hasOgImage || /<meta\s+name="twitter:image"\s+content="https:\/\/[^"]+"/i.test(noScripts);
    const hasOgImgAlt = !hasOgImage || /<meta\s+property="og:image:alt"\s+content="[^"]+"/i.test(noScripts);
    const hasTwitterImgAlt = !hasOgImage || /<meta\s+name="twitter:image:alt"\s+content="[^"]+"/i.test(noScripts);
    if (!hasTwitterTitle || !hasTwitterDesc || !hasTwitterImg) {
      missingTwitterMeta++;
    }
    if (!hasOgImgAlt || !hasTwitterImgAlt) {
      missingImageAltMeta++;
    }
    if (!isNoindex && route !== '/' && !jsonLdNodes.some((s) => s && s['@type'] === 'BreadcrumbList')) {
      missingBreadcrumbLd++;
      errors.push(`Indexed page missing BreadcrumbList JSON-LD: ${rel}`);
    }
  }

  // Organization sameAs check on Home & About
  if (relPosix === 'dist/index.html' || relPosix === 'dist/about/index.html') {
    const org = jsonLdNodes.find((s) => s && s['@type'] === 'Organization');
    if (!org || !Array.isArray(org.sameAs) || org.sameAs.length === 0) {
      missingOrgSameAs++;
      errors.push(`Organization JSON-LD missing sameAs in ${rel}`);
    }
  }

  // Guide Article JSON-LD completeness check (all guide detail pages)
  if (/^dist\/guides\/[^/]+\/index\.html$/.test(relPosix)) {
    const article = jsonLdNodes.find((s) => s && s['@type'] === 'Article');
    const validPub = typeof article?.datePublished === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(article.datePublished);
    const validMod = typeof article?.dateModified === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(article.dateModified);
    const pubMetaMatch = noScripts.match(/<meta\s+property="article:published_time"\s+content="([^"]+)"/i);
    const modMetaMatch = noScripts.match(/<meta\s+property="article:modified_time"\s+content="([^"]+)"/i);
    const ok =
      Boolean(article) &&
      article.inLanguage === 'en' &&
      Boolean(article.image) &&
      Boolean(article.author?.name) &&
      Boolean(article.publisher?.name) &&
      validPub &&
      validMod &&
      pubMetaMatch?.[1] === article.datePublished &&
      modMetaMatch?.[1] === article.dateModified &&
      /<meta\s+property="og:type"\s+content="article"/i.test(noScripts);
    if (!ok) {
      badGuideArticle++;
      errors.push(`Incomplete Article JSON-LD, og:type, or article:*_time meta in ${rel}`);
    }
  }

  // Wallpaper ImageObject JSON-LD completeness check (all wallpaper detail pages)
  if (/^dist\/wallpaper\/[^/]+\/index\.html$/.test(relPosix)) {
    const webPage = jsonLdNodes.find((s) => s && s['@type'] === 'WebPage');
    const imgObj = jsonLdNodes.find((s) => s && s['@type'] === 'ImageObject');
    const ok =
      Boolean(webPage) &&
      webPage.url === expectedCanonical &&
      Boolean(imgObj) &&
      webPage.primaryImageOfPage?.['@id'] === imgObj['@id'] &&
      typeof imgObj.name === 'string' && imgObj.name.trim().length > 0 &&
      typeof imgObj.description === 'string' && imgObj.description.trim().length > 0 &&
      typeof imgObj.contentUrl === 'string' && imgObj.contentUrl.startsWith('https://') &&
      imgObj.url === imgObj.contentUrl &&
      imgObj.mainEntityOfPage === expectedCanonical &&
      typeof imgObj.thumbnailUrl === 'string' && imgObj.thumbnailUrl.startsWith('https://') &&
      typeof imgObj.encodingFormat === 'string' && imgObj.encodingFormat.startsWith('image/') &&
      typeof imgObj.width === 'number' && imgObj.width > 0 &&
      typeof imgObj.height === 'number' && imgObj.height > 0 &&
      typeof imgObj.datePublished === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(imgObj.datePublished) &&
      typeof imgObj.license === 'string' && imgObj.license.startsWith('https://') &&
      typeof imgObj.acquireLicensePage === 'string' && imgObj.acquireLicensePage.startsWith('https://') &&
      typeof imgObj.creditText === 'string' && imgObj.creditText.trim().length > 0 &&
      Boolean(imgObj.creator?.name);
    if (!ok) {
      badImageObject++;
      errors.push(`Incomplete ImageObject JSON-LD in ${rel}`);
    }
  }

  // Title & meta description length + uniqueness checks (skip fragment endpoints like /home-more/ and /cards-all/)
  if (!isFragment && !isErrorPage) {
    const titleMatch = noScripts.match(/<title>([^<]*)<\/title>/i);
    if (titleMatch) {
      const tText = decodeHtmlEntities(titleMatch[1].trim());
      const tLen = tText.length;
      if (tLen > 60) {
        titleOver60++;
        errors.push(`<title> exceeds 60 chars (${tLen}) in ${rel}: "${tText}"`);
      } else if (!isNoindex && tLen < 25) {
        titleOutOfRange++;
      }
      if (seenTitles.has(tText)) dupTitles++;
      else seenTitles.set(tText, rel);
      if (!isNoindex) {
        if (seenIndexedTitles.has(tText)) {
          dupIndexedTitles++;
          errors.push(`Duplicate indexed <title> in ${rel} (same as ${seenIndexedTitles.get(tText)}): "${tText}"`);
        } else {
          seenIndexedTitles.set(tText, rel);
        }
      }
    }
    const descMatch = noScripts.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
    if (!descMatch || !descMatch[1].trim()) {
      descMissing++;
      errors.push(`Missing meta description in ${rel}`);
    } else {
      const dText = decodeHtmlEntities(descMatch[1].trim());
      const dLen = dText.length;
      if (dLen > 160) {
        descOver160++;
        errors.push(`Meta description exceeds 160 chars (${dLen}) in ${rel}`);
      } else if (!isNoindex && dLen < 100) {
        descOutOfRange++;
      }
      if (seenDescs.has(dText)) dupDescs++;
      else seenDescs.set(dText, rel);
      if (!isNoindex) {
        if (seenIndexedDescs.has(dText)) {
          dupIndexedDescs++;
          errors.push(`Duplicate indexed meta description in ${rel} (same as ${seenIndexedDescs.get(dText)})`);
        } else {
          seenIndexedDescs.set(dText, rel);
        }
      }
    }
  }

  // Internal link & empty href check (Items 82)
  for (const m of noScripts.matchAll(/<a\b([^>]*href="([^"]*)"[^>]*)>/gi)) {
    const anchorAttrs = m[1];
    const rawHref = m[2].trim();
    if (!rawHref) {
      emptyHrefs++;
      errors.push(`Empty <a href=""> in ${rel}`);
      continue;
    }
    if (rawHref.startsWith('http://')) {
      insecureHttpLinks++;
      errors.push(`Insecure http:// link in ${rel}: ${rawHref}`);
      continue;
    }
    if (rawHref.startsWith('/')) {
      const href = rawHref.split('#')[0].split('?')[0];
      internalLinkChecks.push([rel, href]);
      const t1 = path.join(DIST, href);
      const t2 = path.join(DIST, href, 'index.html');
      if (!fs.existsSync(t1) && !fs.existsSync(t2)) {
        brokenLinks++;
        errors.push(`Broken internal link in ${rel}: ${href}`);
      }
      if (!isFragment && !isNoindex && !isErrorPage && rawHref.includes('?') && !/\brel="[^"]*\bnofollow\b/i.test(anchorAttrs)) {
        queryLinksNoNofollow++;
        if (queryLinksNoNofollow <= 10) {
          errors.push(`Parameterized internal link missing rel="nofollow" in ${rel}: ${rawHref}`);
        }
      }
    }
  }

  // Functional A11y & LCP hygiene checks (skip fragments)
  if (!isFragment) {
    const cleanMarkup = noScripts
      .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, '')
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '');

    for (const m of cleanMarkup.matchAll(/<(p|span|div)\b([^>]*)\baria-label="([^"]+)"([^>]*)>/gi)) {
      const attrs = `${m[2]} ${m[4]}`;
      if (!/\brole="/i.test(attrs)) {
        ariaLabelOnGeneric++;
        if (ariaLabelOnGeneric <= 10) {
          errors.push(`Prohibited aria-label on <${m[1].toLowerCase()}> without role in ${rel}: "${m[3]}"`);
        }
      }
    }

    const headings = [...cleanMarkup.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
    for (let i = 1; i < headings.length; i++) {
      if (headings[i] > headings[i - 1] + 1) {
        headingSkipPages++;
        errors.push(`Heading level skip h${headings[i - 1]} -> h${headings[i]} in ${rel}`);
        break;
      }
    }

    for (const m of cleanMarkup.matchAll(/<button\b([^>]*\brole="tab"[^>]*)>/gi)) {
      if (!/\baria-controls="/i.test(m[1])) {
        tabMissingControls++;
        if (tabMissingControls <= 10) errors.push(`Tab button missing aria-controls in ${rel}`);
      }
    }

    for (const tableMatch of cleanMarkup.matchAll(/<table\b[\s\S]*?<\/table>/gi)) {
      const thTags = [...tableMatch[0].matchAll(/<th\b([^>]*)>/gi)];
      if (thTags.some((th) => !/\bscope="(?:col|row|colgroup|rowgroup)"/i.test(th[1]))) {
        tablesMissingThScope++;
        if (tablesMissingThScope <= 10) {
          errors.push(`Table header <th> missing valid scope attribute in ${rel}`);
        }
      }
    }

    const highPriorityImgs = [...cleanMarkup.matchAll(/<img\b[^>]*\bfetchpriority="high"[^>]*>/gi)];
    if (highPriorityImgs.length > 1) {
      multiFetchPriorityHigh++;
      errors.push(`Multiple fetchpriority="high" images (${highPriorityImgs.length}) in ${rel}`);
    }
    const imgPreloads = [...cleanMarkup.matchAll(/<link\b[^>]*\brel="preload"[^>]*\bas="image"[^>]*>/gi)];
    const pictures = imgPreloads.length ? (cleanMarkup.match(/<picture\b[\s\S]*?<\/picture>/gi) ?? []) : [];
    for (const pm of imgPreloads) {
      if (highPriorityImgs.length === 0) break;
      const preloadCo = /\bcrossorigin\b/i.test(pm[0]);
      // Compare with the <picture> that uses this exact srcset; other preloads belong to the high-priority image.
      const srcset = pm[0].match(/\bimagesrcset="([^"]+)"/i)?.[1];
      const ownImg = srcset && pictures.find((p) => p.includes(`srcset="${srcset}"`))?.match(/<img\b[^>]*>/i);
      const targets = ownImg ? [ownImg] : highPriorityImgs;
      const anyMatchingCo = targets.some((im) => /\bcrossorigin\b/i.test(im[0]) === preloadCo);
      if (!anyMatchingCo) {
        preloadCrossoriginMismatch++;
        errors.push(`Image preload crossorigin mismatch with its <img> in ${rel}`);
      }
    }
  }

  // External target="_blank" rel check
  for (const m of noScripts.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)) {
    const tag = m[0];
    const relAttr = tag.match(/\brel="([^"]*)"/i)?.[1] ?? '';
    if (!/\bnoopener\b/i.test(relAttr) || !/\bnoreferrer\b/i.test(relAttr)) {
      unsafeExternal++;
      errors.push(`External target="_blank" missing rel="noopener noreferrer" in ${rel}`);
    }
  }

  // <img> alt & width/height check (Item 82)
  for (const m of noScripts.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    if (!/\balt=/.test(tag)) missingAlt++;
    if (!/\bwidth=/.test(tag) || !/\bheight=/.test(tag)) missingDims++;
  }

  // Icon-only buttons without visible text must have aria-label or title (Item 90)
  for (const m of noScripts.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
    const attrs = m[1];
    const innerText = m[2].replace(/<[^>]+>/g, '').trim();
    if (!innerText && !/\baria-label=/i.test(attrs) && !/\btitle=/i.test(attrs)) {
      iconBtnsMissingLabel++;
    }
  }

  // Secret leak scan (Item 88)
  if (SECRET_RE.test(html)) {
    leakedSecrets++;
    errors.push(`Potential leaked secret key in ${rel}`);
  }

  // AdSense readiness: never emit empty <ins class="adsbygoogle" data-ad-slot=""> frames
  if (/<ins\b[^>]*class="[^"]*\badsbygoogle\b[^"]*"[^>]*data-ad-slot=""/i.test(html)) {
    errors.push(`Empty AdSense data-ad-slot="" rendered in ${rel}`);
  }
  const distRel = rel.replace(/^dist\//, '');
  if ((distRel === '404.html' || distRel === 'saved/index.html' || distRel === 'search/index.html') && html.includes('adsbygoogle.js')) {
    errors.push(`AdSense script must not load on utility/error page ${rel}`);
  }
}

// AdSense readiness checks on robots.txt, ads.txt, and privacy page
const robotsPath = path.join(DIST, 'robots.txt');
if (!fs.existsSync(robotsPath)) {
  errors.push('dist/robots.txt is missing');
} else {
  const robotsTxt = fs.readFileSync(robotsPath, 'utf8');
  if (!robotsTxt.includes('User-agent: Mediapartners-Google')) {
    errors.push('dist/robots.txt missing Mediapartners-Google allow block');
  }
  if (!robotsTxt.includes('User-agent: Google-Display-Ads-Bot')) {
    errors.push('dist/robots.txt missing Google-Display-Ads-Bot allow block');
  }
}
const adsTxtPath = path.join(DIST, 'ads.txt');
if (!fs.existsSync(adsTxtPath) || !fs.readFileSync(adsTxtPath, 'utf8').trim()) {
  errors.push('dist/ads.txt is missing or empty');
}
const privacyPath = path.join(DIST, 'privacy', 'index.html');
if (fs.existsSync(privacyPath)) {
  const privacyHtml = fs.readFileSync(privacyPath, 'utf8');
  if (!privacyHtml.includes('Cloudflare Web Analytics') || !privacyHtml.includes('CCPA')) {
    errors.push('dist/privacy/index.html missing Cloudflare Web Analytics or CCPA disclosure');
  }
}

// Orphan folder check in public/wallpapers/
const publicWpDir = path.join(ROOT, 'public', 'wallpapers');
const contentWpDir = path.join(ROOT, 'src', 'content', 'wallpapers');
if (fs.existsSync(publicWpDir) && fs.existsSync(contentWpDir)) {
  const validSlugs = new Set(fs.readdirSync(contentWpDir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')));
  for (const dirName of fs.readdirSync(publicWpDir)) {
    const full = path.join(publicWpDir, dirName);
    if (fs.statSync(full).isDirectory() && !validSlugs.has(dirName)) {
      warnings.push(`Orphan wallpaper folder in public/wallpapers/${dirName} (no matching JSON)`);
    }
  }
}

// A redirect must end on a page that exists and is not redirected itself.
const redirectRules = fs
  .readFileSync(path.join(DIST, '_redirects'), 'utf8')
  .split(/\r?\n/)
  .filter((line) => line.startsWith('/') && !line.includes('*'))
  .map((line) => line.trim().split(/\s+/));
const redirectSources = new Set(redirectRules.map(([from]) => from));
for (const [from, to] of redirectRules) {
  if (!to?.startsWith('/')) continue;
  if (redirectSources.has(to)) errors.push(`Redirect chain in _redirects: ${from} -> ${to}`);
  if (!fs.existsSync(path.join(DIST, to)) || (to.endsWith('/') && !fs.existsSync(path.join(DIST, to, 'index.html')))) {
    errors.push(`Redirect to a missing page in _redirects: ${from} -> ${to}`);
  }
}

// Internal links should point straight to canonical destinations, never through a 301 redirect.
let redirectedInternalLinks = 0;
for (const [rel, href] of internalLinkChecks) {
  if (redirectSources.has(href)) {
    redirectedInternalLinks++;
    if (redirectedInternalLinks <= 10) errors.push(`Internal link hits _redirects rule in ${rel}: ${href}`);
  }
}
if (redirectedInternalLinks > 10) {
  errors.push(`${redirectedInternalLinks} total internal link(s) hit _redirects rules`);
}

// Sitemap must never list noindex or redirected URLs, and guide/wallpaper lastmod dates must stay valid.
let sitemapLeaks = 0;
let sitemapBadLastmod = 0;
const guideDatesForSitemap = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'guide-dates.json'), 'utf8'));
for (const sm of fs.readdirSync(DIST).filter((f) => /^sitemap-\d+\.xml$/.test(f))) {
  const xml = fs.readFileSync(path.join(DIST, sm), 'utf8');
  for (const m of xml.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)) {
    const loc = m[1];
    const lastmod = m[2] ?? '';
    const route = loc.startsWith(SITE_ORIGIN) ? loc.slice(SITE_ORIGIN.length) : loc;
    if (noindexRoutes.has(route) || redirectSources.has(route)) {
      sitemapLeaks++;
      if (sitemapLeaks <= 10) errors.push(`Sitemap ${sm} leaks noindex/redirected URL: ${route}`);
    }
    if (lastmod && !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)?$/.test(lastmod)) {
      sitemapBadLastmod++;
      if (sitemapBadLastmod <= 10) errors.push(`Sitemap ${sm} has invalid <lastmod> for ${route}: ${lastmod}`);
    }
    const guideMatch = route.match(/^\/guides\/([^/]+)\/$/);
    if (guideMatch) {
      const expected = guideDatesForSitemap[guideMatch[1]]?.modified;
      if (expected && !lastmod.startsWith(expected)) {
        sitemapBadLastmod++;
        if (sitemapBadLastmod <= 10) {
          errors.push(`Sitemap ${sm} missing/mismatched <lastmod> for ${route}: got "${lastmod}", expected prefix "${expected}"`);
        }
      }
    }
  }
}

// XML RSS / Pinterest feeds must never emit 404 or redirected page links.
for (const xmlFile of allDistFiles.filter((f) => f.endsWith('.xml') && !/sitemap/i.test(path.basename(f)))) {
  const xmlRel = path.relative(ROOT, xmlFile);
  const xml = fs.readFileSync(xmlFile, 'utf8');
  for (const m of xml.matchAll(/<link>([^<]+)<\/link>/g)) {
    const loc = m[1].trim();
    if (!loc.startsWith(SITE_ORIGIN)) continue;
    const targetPath = loc.slice(SITE_ORIGIN.length).split('?')[0].split('#')[0] || '/';
    if (targetPath.startsWith('/wallpapers/')) continue;
    if (redirectSources.has(targetPath)) {
      errors.push(`Feed ${xmlRel} links to redirected URL: ${targetPath}`);
    } else if (!fs.existsSync(path.join(DIST, targetPath)) && !fs.existsSync(path.join(DIST, targetPath, 'index.html'))) {
      errors.push(`Feed ${xmlRel} links to missing 404 URL: ${targetPath}`);
    }
  }
}

if (missingAlt > 0) errors.push(`${missingAlt} <img> tag(s) missing alt attribute`);
if (missingDims > 0) errors.push(`${missingDims} <img> tag(s) missing explicit width/height`);
if (missingCanonical > 0) errors.push(`${missingCanonical} HTML page(s) missing <link rel="canonical">`);
if (badCanonical > 0) errors.push(`${badCanonical} HTML page(s) have mismatched canonical URL`);
if (missingOgLocale > 0) errors.push(`${missingOgLocale} HTML page(s) missing og:locale / og:locale:alternate`);
if (missingTwitterMeta > 0) errors.push(`${missingTwitterMeta} HTML page(s) missing twitter:title/description/image`);
if (missingImageAltMeta > 0) errors.push(`${missingImageAltMeta} HTML page(s) missing og:image:alt / twitter:image:alt`);
if (missingBreadcrumbLd > 0) errors.push(`${missingBreadcrumbLd} indexed page(s) missing BreadcrumbList JSON-LD`);
if (ariaLabelOnGeneric > 10) errors.push(`${ariaLabelOnGeneric} total element(s) with prohibited aria-label on <p>/<span>/<div> without role`);
if (headingSkipPages > 0) errors.push(`${headingSkipPages} page(s) skip heading levels`);
if (tabMissingControls > 10) errors.push(`${tabMissingControls} total role="tab" button(s) missing aria-controls`);
if (tablesMissingThScope > 10) errors.push(`${tablesMissingThScope} total table(s) have <th> missing valid scope attribute`);
if (multiFetchPriorityHigh > 0) errors.push(`${multiFetchPriorityHigh} page(s) set fetchpriority="high" on multiple images`);
if (preloadCrossoriginMismatch > 0) errors.push(`${preloadCrossoriginMismatch} page(s) have image preload crossorigin mismatch`);
if (queryLinksNoNofollow > 10) errors.push(`${queryLinksNoNofollow} total parameterized internal link(s) missing rel="nofollow"`);
if (badGuideArticle > 0) errors.push(`${badGuideArticle} guide page(s) have incomplete Article JSON-LD`);
if (badImageObject > 0) errors.push(`${badImageObject} wallpaper page(s) have incomplete ImageObject JSON-LD`);
if (missingOrgSameAs > 0) errors.push(`${missingOrgSameAs} page(s) missing Organization sameAs`);
if (titleOver60 > 0) errors.push(`${titleOver60} page(s) have <title> over 60 chars`);
if (descMissing > 0) errors.push(`${descMissing} page(s) missing <meta name="description">`);
if (descOver160 > 0) errors.push(`${descOver160} page(s) have meta description over 160 chars`);
if (dupIndexedTitles > 0) errors.push(`${dupIndexedTitles} duplicate indexed <title> tag(s)`);
if (dupIndexedDescs > 0) errors.push(`${dupIndexedDescs} duplicate indexed meta description(s)`);
if (dupTitles > 0 && dupIndexedTitles === 0) warnings.push(`${dupTitles} duplicate <title> tag(s) across pages`);
if (dupDescs > 0 && dupIndexedDescs === 0) warnings.push(`${dupDescs} duplicate <meta name="description"> across pages`);
if (badH1Pages > 0) warnings.push(`${badH1Pages} page(s) do not have exactly one <h1>`);
if (iconBtnsMissingLabel > 0) warnings.push(`${iconBtnsMissingLabel} icon-only button(s) missing aria-label/title`);
if (titleOutOfRange > 0) warnings.push(`${titleOutOfRange} indexed page(s) have <title> shorter than 25 chars`);
if (descOutOfRange > 0) warnings.push(`${descOutOfRange} indexed page(s) have meta description shorter than 100 chars`);
if (cardsAllKB > 150) errors.push(`/cards-all/ is ${cardsAllKB.toFixed(1)} KB compressed, over its 150 KB budget`);
if (homeMoreKB > 80) errors.push(`/home-more/ is ${homeMoreKB.toFixed(1)} KB compressed, over its 80 KB budget`);
if (heaviestHtml.size > 320 * 1024) errors.push(`Heaviest HTML (${heaviestHtml.file}: ${(heaviestHtml.size / 1024).toFixed(1)} KB) exceeds 320 KB hard budget`);

// CSS & JS budgets (Items 77, 100)
const astroDir = path.join(DIST, '_astro');
const astroFiles = fs.existsSync(astroDir) ? fs.readdirSync(astroDir) : [];
const cssFiles = astroFiles.filter((f) => f.endsWith('.css'));
const jsFiles = astroFiles.filter((f) => f.endsWith('.js'));

const baseCssFile = cssFiles.find((f) => f.startsWith('Base.'));
const studioCssFile = cssFiles.find((f) => f.startsWith('Maker.') || f.startsWith('create.'));
const discoverCssFile = cssFiles.find((f) => f.startsWith('discover.'));
const wpCssFile = cssFiles.find((f) => f.startsWith('_slug_'));

const baseCssBytes = baseCssFile ? fs.statSync(path.join(astroDir, baseCssFile)).size : 0;
const studioCssBytes = studioCssFile ? fs.statSync(path.join(astroDir, studioCssFile)).size : 0;
const discoverCssBytes = discoverCssFile ? fs.statSync(path.join(astroDir, discoverCssFile)).size : 0;
const wpCssBytes = wpCssFile ? fs.statSync(path.join(astroDir, wpCssFile)).size : 0;
const totalCssBytes = cssFiles.reduce((sum, f) => sum + fs.statSync(path.join(astroDir, f)).size, 0);

const heaviestJs = jsFiles.reduce(
  (best, f) => {
    const s = fs.statSync(path.join(astroDir, f)).size;
    return s > best.size ? { file: f, size: s } : best;
  },
  { file: '', size: 0 },
);

if (baseCssBytes > 38 * 1024) errors.push(`Global Base CSS (${(baseCssBytes / 1024).toFixed(1)} KB) exceeds 38.0 KB budget`);
if (studioCssBytes > 32 * 1024) errors.push(`Studio CSS (${(studioCssBytes / 1024).toFixed(1)} KB) exceeds 32.0 KB temporary hard budget`);
else if (studioCssBytes > 25 * 1024) warnings.push(`Studio CSS (${(studioCssBytes / 1024).toFixed(1)} KB) exceeds 25.0 KB target budget`);
if (discoverCssBytes > 25 * 1024) errors.push(`Discover CSS (${(discoverCssBytes / 1024).toFixed(1)} KB) exceeds 25.0 KB budget`);
if (wpCssBytes > 25 * 1024) errors.push(`Wallpaper CSS (${(wpCssBytes / 1024).toFixed(1)} KB) exceeds 25.0 KB budget`);

const searchIdxPath = path.join(DIST, 'search-index.json');
const searchIdxKB = fs.existsSync(searchIdxPath) ? (fs.statSync(searchIdxPath).size / 1024).toFixed(1) : '0.0';

// Image weights & total dist size (Item 100)
const wpDir = path.join(DIST, 'wallpapers');
let thumbCount = 0;
let thumbSum = 0;
let avifSum = 0;
let maxThumb = 0;
let maxThumbSlug = '';
let prevCount = 0;
let prevSum = 0;
let maxPrev = 0;
const localWpSlugs = fs.existsSync(wpDir) ? fs.readdirSync(wpDir) : [];
if (localWpSlugs.length > 0) {
  for (const slug of localWpSlugs) {
    const t = path.join(wpDir, slug, 'thumb.webp');
    const a = path.join(wpDir, slug, 'thumb.avif');
    const p = path.join(wpDir, slug, 'preview.webp');
    if (fs.existsSync(t)) {
      const s = fs.statSync(t).size;
      thumbCount++;
      thumbSum += s;
      if (s > maxThumb) { maxThumb = s; maxThumbSlug = slug; }
    }
    if (fs.existsSync(a)) avifSum += fs.statSync(a).size;
    if (fs.existsSync(p)) {
      const s = fs.statSync(p).size;
      prevCount++;
      prevSum += s;
      if (s > maxPrev) maxPrev = s;
    }
  }
} else {
  const manifestPath = path.join(ROOT, 'src', 'data', 'media-manifest.json');
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    for (const [slug, files] of Object.entries(manifest)) {
      if (!files || typeof files !== 'object') continue;
      if (typeof files['thumb.webp'] === 'number') {
        const s = files['thumb.webp'];
        thumbCount++;
        thumbSum += s;
        if (s > maxThumb) { maxThumb = s; maxThumbSlug = slug; }
      }
      if (typeof files['thumb.avif'] === 'number') avifSum += files['thumb.avif'];
      if (typeof files['preview.webp'] === 'number') {
        const s = files['preview.webp'];
        prevCount++;
        prevSum += s;
        if (s > maxPrev) maxPrev = s;
      }
    }
  }
}
if (maxThumb > 120 * 1024) {
  warnings.push(`Largest thumb.webp (${maxThumbSlug}: ${(maxThumb / 1024).toFixed(1)} KB) exceeds 120 KB`);
}

// Internal link-graph audit: 0 indexable orphans & every guide links to >=2 tools, >=2 categories, and has >=2 inlinks
const BROWSE_CAT_ROUTES = new Set([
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
const routeGraph = new Map();
for (const file of htmlFiles) {
  let route = '/' + path.relative(DIST, file).replace(/\\/g, '/');
  if (route === '/index.html') route = '/';
  else if (route.endsWith('/index.html')) route = route.slice(0, -10);
  const html = fs.readFileSync(file, 'utf8');
  const isFragment = /<html\b[^>]*\bdata-page-fragment\b/i.test(html);
  const noindex = /<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(html);
  routeGraph.set(route, { file, isFragment, noindex, inlinks: new Set(), toolLinks: new Set(), catLinks: new Set() });
}
for (const [route, info] of routeGraph) {
  const html = fs.readFileSync(info.file, 'utf8');
  const noScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const mainHtml = noScripts.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? noScripts;
  for (const m of noScripts.matchAll(/<a\b[^>]*href="(\/[^"#?]*)"/gi)) {
    const target = m[1];
    if (target !== route && routeGraph.has(target)) routeGraph.get(target).inlinks.add(route);
  }
  for (const m of mainHtml.matchAll(/<a\b[^>]*href="(\/[^"#?]*)"/gi)) {
    const target = m[1];
    if ((target.startsWith('/tools/') && target !== '/tools/') || target === '/create/') info.toolLinks.add(target);
    if (BROWSE_CAT_ROUTES.has(target)) info.catLinks.add(target);
  }
}

let indexableOrphans = 0;
let guideDetailCount = 0;
let guidesLowTools = 0;
let guidesLowCats = 0;
let guidesLowInlinks = 0;
for (const [route, info] of routeGraph) {
  if (route === '/' || route === '/404.html' || info.isFragment) continue;
  if (!info.noindex && info.inlinks.size === 0) {
    indexableOrphans++;
    errors.push(`Indexable orphan page (0 incoming internal links): ${route}`);
  }
  if (/^\/guides\/[^/]+\/$/.test(route)) {
    guideDetailCount++;
    if (info.toolLinks.size < 2) {
      guidesLowTools++;
      errors.push(`Guide ${route} links to only ${info.toolLinks.size} tool(s) inside <main> (minimum 2 required)`);
    }
    if (info.catLinks.size < 2) {
      guidesLowCats++;
      errors.push(`Guide ${route} links to only ${info.catLinks.size} browse category page(s) inside <main> (minimum 2 required)`);
    }
    if (info.inlinks.size < 2) {
      guidesLowInlinks++;
      errors.push(`Guide ${route} has only ${info.inlinks.size} incoming internal link (needs >=2: index + contextual link)`);
    }
  }
}

const totalDistBytes = allDistFiles.reduce((sum, f) => sum + fs.statSync(f).size, 0);

warnings.forEach((w) => console.warn('⚠', w));
if (errors.length > 0) {
  errors.forEach((e) => console.error('✗', e));
  process.exit(1);
}

const avgThumbKB = thumbCount ? (thumbSum / thumbCount / 1024).toFixed(1) : '0.0';
const maxThumbKB = (maxThumb / 1024).toFixed(1);
const avgPrevKB = prevCount ? (prevSum / prevCount / 1024).toFixed(1) : '0.0';
const maxPrevKB = (maxPrev / 1024).toFixed(1);
const avifSavePct = thumbSum > 0 && avifSum > 0 ? (((thumbSum - avifSum) / thumbSum) * 100).toFixed(1) : '0.0';

console.log(
  `✓ Audit passed: ${htmlFiles.length} HTML pages, 0 broken links, 0 indexable orphans, ${guideDetailCount}/${guideDetailCount} guides (>=2 tools, >=2 categories, >=2 inlinks), 0 img issues, 0 unsafe external links, 0 JSON-LD/security issues`
);
console.log(
  `  Budgets: Global CSS ${(baseCssBytes / 1024).toFixed(1)} KB | Wallpaper CSS ${(wpCssBytes / 1024).toFixed(1)} KB | Studio CSS ${(studioCssBytes / 1024).toFixed(1)} KB | Discover CSS ${(discoverCssBytes / 1024).toFixed(1)} KB | Total CSS ${(totalCssBytes / 1024).toFixed(1)} KB | search-index ${searchIdxKB} KB`
);
console.log(
  `  Weights: dist/ ${(totalDistBytes / (1024 * 1024)).toFixed(1)} MB (${allDistFiles.length} files) | heaviest HTML ${(heaviestHtml.size / 1024).toFixed(1)} KB (${heaviestHtml.file}) | heaviest JS ${(heaviestJs.size / 1024).toFixed(1)} KB | thumb avg ${avgThumbKB} KB (AVIF -${avifSavePct}%) / max ${maxThumbKB} KB | preview avg ${avgPrevKB} KB / max ${maxPrevKB} KB`
);
