import fs from 'node:fs';
import path from 'node:path';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;

/**
 * Load deterministic, verifiable lastmod timestamps for XML sitemaps:
 * - `/guides/<slug>/` -> static `modified` (or `published`) date from `src/data/guide-dates.json`
 * - `/wallpaper/<slug>/` -> `added` timestamp from `src/content/wallpapers/<slug>.json`
 *
 * Pages without a verifiable static modification date are omitted so sitemaps never emit fake
 * build-time timestamps.
 *
 * @param {string} [rootDir]
 * @returns {Map<string, string>}
 */
export function loadSitemapLastmodMap(rootDir = process.cwd()) {
  const map = new Map();

  const guideDatesPath = path.join(rootDir, 'src', 'data', 'guide-dates.json');
  if (fs.existsSync(guideDatesPath)) {
    const guideDates = JSON.parse(fs.readFileSync(guideDatesPath, 'utf8'));
    for (const [slug, entry] of Object.entries(guideDates)) {
      const raw = entry?.modified || entry?.published;
      if (typeof raw === 'string' && ISO_DATE_RE.test(raw)) {
        map.set(`/guides/${slug}/`, raw);
      }
    }
  }

  const wpDir = path.join(rootDir, 'src', 'content', 'wallpapers');
  if (fs.existsSync(wpDir)) {
    for (const file of fs.readdirSync(wpDir)) {
      if (!file.endsWith('.json')) continue;
      const slug = file.slice(0, -5);
      try {
        const data = JSON.parse(fs.readFileSync(path.join(wpDir, file), 'utf8'));
        if (typeof data?.added === 'string' && ISO_DATE_RE.test(data.added)) {
          map.set(`/wallpaper/${slug}/`, data.added);
        }
      } catch {
        // Content validation handles malformed JSON separately.
      }
    }
  }

  return map;
}

/**
 * Attach a deterministic `lastmod` field to a sitemap item when its pathname has a verifiable date.
 *
 * @template {{ url: string, lastmod?: string }} T
 * @param {T} item
 * @param {ReadonlyMap<string, string>} lastmodByPath
 * @returns {T}
 */
export function attachSitemapLastmod(item, lastmodByPath) {
  let pathname = '';
  try {
    pathname = new URL(item.url).pathname;
  } catch {
    return item;
  }
  const lastmod = lastmodByPath.get(pathname);
  return lastmod ? { ...item, lastmod } : item;
}
