import { prepareSearchIndex } from '../lib/search-match.mjs';
import { escHtml, fetchSearchIndex, safeHex, type SearchIndexItem } from './shared';

export { closeMatches, closestNote, closestSearches, matchAutocomplete, relatedLink, relaxFilters, runSearchQuery, screenOf } from '../lib/search-match.mjs';
export type SearchBundle = ReturnType<typeof prepareSearchIndex>;

let bundlePromise: Promise<SearchBundle> | null = null;

/**
 * The search engine with its index. The search page imports this file directly; the homepage box and
 * quick search (Ctrl+K) load it on first use, so other pages do not pay for it.
 */
export function loadSearchBundle(): Promise<SearchBundle> {
  if (!bundlePromise) {
    bundlePromise = fetchSearchIndex().then((data) => prepareSearchIndex(data));
    bundlePromise.catch(() => (bundlePromise = null));
  }
  return bundlePromise;
}

export const searchHref = (query: string): string => `/search/?q=${encodeURIComponent(query.trim())}`;

export const countLabel = (n: number): string => `${n} ${n === 1 ? 'wallpaper' : 'wallpapers'}`;

/** Small picture for suggestion lists. */
export const thumbHtml = (item: SearchIndexItem, className: string): string =>
  `<img class="${className}" src="${escHtml(item.thumb)}" alt="" loading="lazy" decoding="async" style="background:${safeHex(item.color)}" />`;
