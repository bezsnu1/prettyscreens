export const MIN_INDEXABLE_TAG_COUNT = 3;

export interface TagLikeWallpaper {
  data: {
    tags: string[];
    category: string;
  };
}

export const tagSlug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

export const isMotivationTagItem = (w: TagLikeWallpaper) =>
  w.data.category === 'motivation' || w.data.tags.includes('motivation');

/**
 * Resolve the wallpaper pool rendered on `/tag/<slug>/`.
 * Quote wallpapers stay isolated in Motivation unless a tag is mostly quotes.
 */
export function getTagPool<T extends TagLikeWallpaper>(wallpapers: T[], slug: string): T[] {
  const tagged = wallpapers.filter((w) => w.data.tags.some((x) => tagSlug(x) === slug));
  const nonQuote = tagged.filter((w) => !isMotivationTagItem(w));
  return nonQuote.length >= Math.max(1, tagged.length / 2) ? nonQuote : tagged;
}

/**
 * Slugs of tag pages that are indexable (not `noindex`, i.e. pool length >= minCount).
 * Use this whenever rendering internal `<a href="/tag/...">` links to protect crawl budget.
 */
export function getIndexableTagSlugs<T extends TagLikeWallpaper>(
  wallpapers: T[],
  minCount = MIN_INDEXABLE_TAG_COUNT,
): Set<string> {
  const counts = new Map<string, { total: number; nonQuote: number }>();
  for (const w of wallpapers) {
    const mot = isMotivationTagItem(w);
    const seenOnItem = new Set<string>();
    for (const raw of w.data.tags) {
      const s = tagSlug(raw);
      if (!s || seenOnItem.has(s)) continue;
      seenOnItem.add(s);
      const entry = counts.get(s) ?? { total: 0, nonQuote: 0 };
      entry.total += 1;
      if (!mot) entry.nonQuote += 1;
      counts.set(s, entry);
    }
  }
  const indexable = new Set<string>();
  for (const [slug, { total, nonQuote }] of counts) {
    const poolSize = nonQuote >= Math.max(1, total / 2) ? nonQuote : total;
    if (poolSize >= minCount) indexable.add(slug);
  }
  return indexable;
}
