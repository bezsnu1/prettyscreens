// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import { versionGalleryFragments } from './scripts/gallery-fragments.mjs';
import { SITE } from './src/site.config.mjs';
import { attachSitemapLastmod, loadSitemapLastmodMap } from './src/lib/sitemap-dates.mjs';
import { satteriTableScopePlugin } from './src/lib/table-scope-plugin.mjs';

// Retired wallpapers keep their (noindex) page but stay out of the sitemap. See src/lib/utils.ts.
const retired = new Set(JSON.parse(fs.readFileSync(path.resolve('src/data/retired.json'), 'utf8')));
const retiredUrls = new Set([...retired].map((s) => `${SITE.url.replace(/\/$/, '')}/wallpaper/${s}/`));
const sitemapLastmodByPath = loadSitemapLastmodMap(process.cwd());

const EXCLUDED_SITEMAP_PATHS = new Set([
  '/saved/',
  '/search/',
  '/offline/',
  '/home-more/',
  '/cards-all/',
  '/category/dark/',
  '/category/minimal/',
]);

/**
 * Only full theme pages are for search engines; other tag pages carry noindex.
 * The sitemap is written after the pages, so the built page itself is the answer.
 * @param {string} pathname
 */
const isIndexedTagPage = (pathname) => {
  const file = path.resolve('dist', pathname.slice(1), 'index.html');
  return fs.existsSync(file) && !/<meta name="robots" content="[^"]*noindex/.test(fs.readFileSync(file, 'utf8'));
};

export default defineConfig({
  site: SITE.url,
  trailingSlash: 'always',
  compressHTML: true,
  markdown: {
    processor: satteri({
      hastPlugins: [satteriTableScopePlugin],
    }),
  },
  // Safari up to 17 needs -webkit- prefixes (backdrop-filter). The CSS minifier adds them for these
  // targets; do not hand-write them, a hand-written one made the minifier drop the standard property.
  vite: { build: { cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4'] } },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'tap',
  },
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },
  integrations: [
    { name: 'gallery-fragments', hooks: { 'astro:build:done': versionGalleryFragments } },
    sitemap({
      // Keep up to 5,000 URLs per shard so the entire catalog sits in sitemap-0.xml (read daily by GSC)
      // while still sharding cleanly once the site grows past 5,000 URLs.
      entryLimit: 5000,
      // Exclude utility pages (/saved/, /search/), noindex tag archives (/tag/*, theme pages stay),
      // 301-redirected duplicate categories (/category/dark/, /category/minimal/),
      // retired wallpapers, and internal fragments (/home-more/, /cards-all/).
      filter: (page) => {
        if (retiredUrls.has(page)) return false;
        const pathname = new URL(page).pathname;
        if (EXCLUDED_SITEMAP_PATHS.has(pathname)) return false;
        if (pathname.startsWith('/tag/')) return isIndexedTagPage(pathname);
        if (!SITE.premiumEnabled && /\/premium\//.test(pathname)) return false;
        return true;
      },
      serialize: (item) => attachSitemapLastmod(item, sitemapLastmodByPath),
    }),
  ],
});
