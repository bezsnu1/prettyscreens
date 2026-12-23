// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE } from './src/site.config.mjs';

/** @param {string} s */
const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// Exclude thin tag pages (<3 wallpapers) from sitemap to protect crawl budget & SEO
// Retired wallpapers keep their (noindex) page but stay out of the sitemap. See src/lib/utils.ts.
const retired = new Set(JSON.parse(fs.readFileSync(path.resolve('src/data/retired.json'), 'utf8')));
const retiredUrls = new Set([...retired].map((s) => `${SITE.url.replace(/\/$/, '')}/wallpaper/${s}/`));
const thinTagUrls = new Set();
try {
  const dir = path.resolve('src/content/wallpapers');
  const counts = new Map();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    if (retired.has(f.replace(/\.json$/, ''))) continue;
    const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const mot = data.category === 'motivation' || (data.tags || []).includes('motivation');
    const seen = new Set();
    for (const t of data.tags || []) {
      const slug = slugify(t);
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      const entry = counts.get(slug) || { total: 0, nonQuote: 0 };
      entry.total += 1;
      if (!mot) entry.nonQuote += 1;
      counts.set(slug, entry);
    }
  }
  const base = SITE.url.replace(/\/$/, '');
  for (const [slug, { total, nonQuote }] of counts.entries()) {
    const poolSize = nonQuote >= Math.max(1, total / 2) ? nonQuote : total;
    if (poolSize < 3) thinTagUrls.add(`${base}/tag/${slug}/`);
  }
} catch {}

export default defineConfig({
  site: SITE.url,
  trailingSlash: 'always',
  compressHTML: true,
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
    sitemap({
      // /home-more/ is a card fragment the homepage fetches, not a page.
      // /premium/ stays out of the sitemap until premium is enabled and has content (it is noindex until then).
      filter: (page) =>
        !thinTagUrls.has(page) &&
        !retiredUrls.has(page) &&
        !page.endsWith('/home-more/') &&
        !page.endsWith('/cards-all/') &&
        !page.endsWith('/offline/') &&
        (SITE.premiumEnabled || !/\/premium\//.test(new URL(page).pathname)),
    }),
  ],
});
