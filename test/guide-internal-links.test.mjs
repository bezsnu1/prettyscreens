import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');

const TARGET_GUIDES = [
  '/guides/xbox-custom-background/',
  '/guides/chromebook/',
  '/guides/carplay-android-auto-wallpaper/',
  '/guides/browser-new-tab-wallpaper/',
  '/guides/powerpoint-google-slides-background/',
  '/guides/windows-taskbar-start-menu-wallpaper/',
  '/guides/remote-desktop-virtual-machine-wallpaper/',
  '/guides/photo-video-editing-wallpaper/',
  '/guides/4k-tv-ambient-wallpaper-setup-guide/',
  '/guides/old-tablet-photo-frame/',
];

const MIN_LINKING_PAGES = 5;

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

function fileToRoute(file) {
  const rel = path.relative(DIST, file).split(path.sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
}

function extractMainContentLinks(html) {
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (!mainMatch) return [];
  const cleaned = mainMatch[1]
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, '')
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, '')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, '');

  const hrefs = [];
  for (const m of cleaned.matchAll(/<a\b[^>]*\bhref=(?:"([^"]+)"|'([^']+)')/gi)) {
    const raw = (m[1] ?? m[2] ?? '').trim();
    if (!raw || !raw.startsWith('/')) continue;
    const cleanPath = raw.split('#')[0].split('?')[0];
    hrefs.push(cleanPath);
  }
  return hrefs;
}

test('all 10 PS-09 target guides exist with trailing slash and have >= 5 distinct linking pages inside <main>', (t) => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    t.skip('dist/ not built yet');
    return;
  }

  const redirectsRaw = fs.readFileSync(path.join(ROOT, 'public/_redirects'), 'utf8');
  const redirectSources = new Set(
    redirectsRaw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => line.split(/\s+/)[0]),
  );

  const targetSet = new Set(TARGET_GUIDES);
  const linkingPages = new Map(TARGET_GUIDES.map((href) => [href, new Set()]));

  for (const href of TARGET_GUIDES) {
    assert.match(href, /^\/guides\/[a-z0-9-]+\/$/, `Target guide URL must end with trailing slash: ${href}`);
    assert.ok(!redirectSources.has(href), `Target guide must not be redirected in public/_redirects: ${href}`);
    const targetFile = path.join(DIST, href.slice(1), 'index.html');
    assert.ok(fs.existsSync(targetFile), `Target guide missing built 200 page: ${targetFile}`);
  }

  for (const file of walkHtml(DIST)) {
    const route = fileToRoute(file);
    if (route === '/guides/') continue;
    const html = fs.readFileSync(file, 'utf8');
    const hrefs = extractMainContentLinks(html);
    for (const href of hrefs) {
      if (targetSet.has(href) && route !== href) {
        linkingPages.get(href).add(route);
      }
    }
  }

  for (const href of TARGET_GUIDES) {
    const sources = [...linkingPages.get(href)].sort();
    assert.ok(
      sources.length >= MIN_LINKING_PAGES,
      `${href} expected >= ${MIN_LINKING_PAGES} distinct linking pages inside <main> (excluding /guides/, nav, breadcrumbs, footer), got ${sources.length}: ${sources.join(', ')}`,
    );
  }
});
