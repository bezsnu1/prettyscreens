import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

// Hash the bytes that grid.ts actually receives. Each fragment has its own lifetime.
export function fragmentVersion(html) {
  return createHash('sha256').update(html).digest('hex').slice(0, 16);
}

// Astro has finished rendering every route. Stamp grids before
// stamp-sw-version.mjs reads the homepage to derive the navigation cache name.
export function versionGalleryFragments({ dir, assets }) {
  const [all, more] = ['cards-all', 'home-more'].map((name) => {
    const html = readFileSync(new URL(name + '/index.html', dir));
    return fragmentVersion(html);
  });
  const pages = {};
  for (const files of assets.values()) {
    for (const file of files) {
      if (!file.pathname.endsWith('.html')) continue;
      const html = readFileSync(file, 'utf8');
      if (!html.includes('data-grid-wrapper=')) continue;
      const stamped = html
        .replaceAll('data-all-src="/cards-all/"', `data-all-src="/cards-all/?v=${all}"`)
        .replaceAll('data-more-src="/home-more/"', `data-more-src="/home-more/?v=${more}"`);
      if (stamped === html) continue;
      // The parent document owns both the fragment URL and its mask. Keep them together.
      const route = file.pathname.slice(dir.pathname.length - 1, -'index.html'.length);
      const version = fragmentVersion(stamped);
      pages[route] = version;
      writeFileSync(file, stamped.replace('<html ', '<html data-gallery-rev="' + version + '" '));
    }
  }

  const indexPages = ['index.html', 'search/index.html', 'saved/index.html'];
  let searchIndex = '';
  for (const rel of indexPages) {
    const match = readFileSync(new URL(rel, dir), 'utf8').match(/data-search-index="([^"]+)"/);
    if (!match) throw new Error('Missing data-search-index in ' + rel);
    if (!searchIndex) searchIndex = match[1];
    else if (searchIndex !== match[1]) throw new Error('Mismatched data-search-index in ' + rel);
  }

  const worker = new URL('sw.js', dir);
  const marker = 'const GALLERY_PAGES = {};';
  const indexMarker = "const SEARCH_INDEX = '';";
  const sw = readFileSync(worker, 'utf8');
  if (!sw.includes(marker)) throw new Error('Missing gallery marker in service worker');
  if (!sw.includes(indexMarker)) throw new Error('Missing search index marker in service worker');
  const versions = JSON.stringify(pages, Object.keys(pages).sort());
  const updated = sw
    .replace(marker, () => 'const GALLERY_PAGES = ' + versions + ';')
    .replace(indexMarker, () => 'const SEARCH_INDEX = ' + JSON.stringify(searchIndex) + ';');
  writeFileSync(worker, updated);
}
