import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { SITE } from '../src/site.config.mjs';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('SITE.adSlots defines all named placements as strings', () => {
  assert.ok(SITE.adSlots && typeof SITE.adSlots === 'object');
  for (const key of ['topBanner', 'inFeed', 'belowDownload', 'sidebar', 'inFeedLayoutKey']) {
    assert.equal(typeof SITE.adSlots[key], 'string', `SITE.adSlots.${key} should be a string`);
  }
});

test('src/pages/ads.txt.ts formats valid publisher IDs and falls back to IAB comment', () => {
  const src = read('src/pages/ads.txt.ts');
  assert.match(src, /trimmed\.match\(\/\^\(\?:ca-\)\?pub-\(\\d\+\)\$\/i\)/);
  assert.match(src, /google\.com, pub-\$\{match\[1\]\}, DIRECT, f08c47fec0942fa0/);
  assert.match(src, /# Authorized digital sellers will be published here once Google AdSense is enabled\./);

  assert.equal(typeof SITE.adsenseClient, 'string', 'SITE.adsenseClient should be a string');
  const trimmed = SITE.adsenseClient.trim();
  if (trimmed) {
    const match = trimmed.match(/^(?:ca-)?pub-(\d+)$/i);
    assert.ok(match, `SITE.adsenseClient must match ads.txt.ts publisher pattern, got "${SITE.adsenseClient}"`);
    assert.match(trimmed, /^ca-pub-\d{16}$/, `SITE.adsenseClient should use full ca-pub-<16 digits> format, got "${SITE.adsenseClient}"`);
    assert.equal(
      `google.com, pub-${match[1]}, DIRECT, f08c47fec0942fa0`,
      `google.com, pub-${trimmed.slice(7)}, DIRECT, f08c47fec0942fa0`,
    );
  }
});

test('src/pages/robots.txt.ts explicitly allows Mediapartners-Google and Google-Display-Ads-Bot', () => {
  const src = read('src/pages/robots.txt.ts');
  assert.match(src, /Mediapartners-Google/);
  assert.match(src, /Google-Display-Ads-Bot/);
});

test('public/_headers configures /ads.txt caching and AdSense/CMP CSP domains', () => {
  const headers = read('public/_headers');
  assert.match(headers, /\/ads\.txt\r?\n\s+! Cache-Control\r?\n\s+Cache-Control: public, max-age=3600, stale-while-revalidate=86400/);
  for (const domain of [
    'https://*.googlesyndication.com',
    'https://*.doubleclick.net',
    'https://*.adtrafficquality.google',
    'https://fundingchoicesmessages.google.com',
    'https://www.googletagservices.com',
    'https://adservice.google.com',
    'https://partner.googleadservices.com',
    'https://*.gstatic.com',
  ]) {
    assert.ok(headers.includes(domain), `public/_headers CSP missing ${domain}`);
  }
  assert.ok(headers.includes('Cross-Origin-Opener-Policy: same-origin-allow-popups'));
  assert.ok(headers.includes("object-src 'none'"));
  assert.ok(headers.includes("frame-ancestors 'none'"));
});

test('Base.astro, Ad.astro, and utility pages suppress ads on noindex/utility/empty-slot states', () => {
  const base = read('src/layouts/Base.astro');
  assert.match(base, /noAds\?:\s*boolean/);
  assert.match(base, /ADSENSE_CLIENT\s*&&\s*<meta\s+name="google-adsense-account"\s+content=\{ADSENSE_CLIENT\}\s*\/>/);
  assert.match(base, /ADSENSE_CLIENT\s*&&\s*!noindex\s*&&\s*!noAds/);

  const ad = read('src/components/Ad.astro');
  assert.match(ad, /Boolean\(ADSENSE_CLIENT\s*&&\s*resolvedSlot\)/);

  assert.match(read('src/pages/saved.astro'), /\bnoAds\b/);
  assert.match(read('src/pages/search.astro'), /\bnoAds\b/);
  assert.match(read('src/pages/404.astro'), /allowAds=\{false\}/);
  assert.match(read('src/pages/wallpaper/[slug].astro'), /!retired\s*&&\s*<Ad\s+placement="sidebar"/);
  assert.match(read('src/pages/tag/[tag].astro'), /items\.length\s*>=\s*3\s*&&\s*<Ad\s+placement="top-banner"/);
  assert.match(read('src/pages/category/[category].astro'), /!thin\s*&&\s*<Ad\s+placement="top-banner"/);
});

test('Legal pages include Cloudflare Web Analytics, CCPA, COPPA, local tools privacy, and DMCA details', () => {
  const privacy = read('src/pages/privacy.astro');
  for (const needle of [
    'Cloudflare Web Analytics',
    'Local Browser Tools Privacy',
    'CCPA/CPRA',
    'COPPA',
    'Non-Personalized Ads',
  ]) {
    assert.ok(privacy.includes(needle), `privacy.astro missing "${needle}"`);
  }

  const terms = read('src/pages/terms.astro');
  assert.ok(terms.includes('Browser Tools &amp; User-Provided Images'));
  assert.ok(terms.includes('DMCA Takedown Notice'));
  assert.ok(terms.includes('48 hours'));

  const contact = read('src/pages/contact.astro');
  assert.ok(contact.includes('1–2 business days'));
  assert.ok(contact.includes('Copyright / DMCA'));
});

test('Shared ToolsSwitcher defines all 15 tool links and is used across all tool pages', () => {
  const switcher = read('src/components/ToolsSwitcher.astro');
  const hrefs = [...switcher.matchAll(/href:\s*'([^']+)'/g)].map((m) => m[1]);
  assert.equal(hrefs.length, 15, `ToolsSwitcher should define 15 links, got ${hrefs.length}`);
  for (const required of [
    '/create/',
    '/tools/multi-monitor-cropper/',
    '/tools/desk-rgb-theme-matcher/',
    '/tools/monitor-resolution-finder/',
    '/tools/print-dpi-checker/',
    '/tools/dual-monitor-splitter/',
    '/tools/triple-monitor-splitter/',
    '/tools/lock-screen-preview/',
    '/tools/wallpaper-resizer/',
    '/tools/wallpaper-color-palette/',
    '/calendar/',
    '/tools/vision-board-2027/',
    '/tools/amoled-black-checker/',
    '/tools/desktop-icon-organizer/',
    '/tools/depth-effect-crop-checker/',
  ]) {
    assert.ok(hrefs.includes(required), `ToolsSwitcher missing ${required}`);
  }

  for (const rel of [
    'src/pages/create.astro',
    'src/pages/tools/multi-monitor-cropper.astro',
    'src/pages/tools/desk-rgb-theme-matcher.astro',
    'src/pages/tools/monitor-resolution-finder.astro',
    'src/pages/tools/print-dpi-checker.astro',
    'src/components/SplitterToolPage.astro',
    'src/pages/tools/lock-screen-preview.astro',
    'src/pages/tools/wallpaper-resizer.astro',
    'src/pages/tools/wallpaper-color-palette.astro',
    'src/pages/calendar/index.astro',
    'src/pages/calendar/[month].astro',
    'src/pages/tools/vision-board-2027.astro',
    'src/pages/tools/amoled-black-checker.astro',
    'src/pages/tools/desktop-icon-organizer.astro',
    'src/pages/tools/depth-effect-crop-checker.astro',
  ]) {
    const src = read(rel);
    assert.ok(src.includes('<ToolsSwitcher '), `${rel} should render shared <ToolsSwitcher />`);
  }
});
