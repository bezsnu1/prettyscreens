export type GuideGroupKey = 'Phone' | 'Desktop' | 'Tips';

export interface GuideGroupDef {
  name: string;
  key: GuideGroupKey;
  blurb: string;
}

export const GUIDE_GROUPS: readonly GuideGroupDef[] = [
  {
    name: 'Phone & tablet',
    key: 'Phone',
    blurb: 'iPhone, Android, Samsung and iPad setup, lock vs home screen and OLED tips.',
  },
  {
    name: 'Desktop & laptop',
    key: 'Desktop',
    blurb: 'Windows, macOS, Linux, Chromebook, Steam Deck, multi-monitor and ultrawide setups.',
  },
  {
    name: 'Tips & fixes',
    key: 'Tips',
    blurb: 'Resolution reference, blurry wallpaper fixes, slideshows, video calls and TVs.',
  },
];

export interface GuidePickQuery {
  pool?: 'picks' | 'browse';
  curated?: boolean;
  orientation?: 'landscape' | 'portrait';
  minWidth?: number;
  minHeight?: number;
  minRatio?: number;
  maxRatio?: number;
  minPortraitRatio?: number;
  categories?: string[];
  tags?: string[];
  /** When both categories and tags are set: true = match either category OR tag; false/omitted = match both. */
  categoriesOrTags?: boolean;
  offset?: number;
  limit?: number;
}

export interface GuideWallpaperLike {
  id: string;
  data: {
    category: string;
    tags: string[];
    orientation: 'landscape' | 'portrait' | 'square';
    width: number;
    height: number;
  };
}

export const isMotivationGuideWallpaper = (w: GuideWallpaperLike): boolean =>
  w.data.category === 'motivation' || (w.data.tags ?? []).includes('motivation') || w.id.includes('-quote-');

/**
 * Filter a wallpaper pool for a guide recommendation grid.
 * Always enforces strict /motivation/ isolation regardless of the input pool.
 */
export function filterGuidePickQuery<T extends GuideWallpaperLike>(pool: readonly T[], query: GuidePickQuery): T[] {
  return pool.filter((w) => {
    if (isMotivationGuideWallpaper(w)) return false;
    if (query.orientation && w.data.orientation !== query.orientation) return false;
    if (query.minWidth !== undefined && w.data.width < query.minWidth) return false;
    if (query.minHeight !== undefined && w.data.height < query.minHeight) return false;

    const ratio = w.data.width / w.data.height;
    if (query.minRatio !== undefined && ratio < query.minRatio) return false;
    if (query.maxRatio !== undefined && ratio > query.maxRatio) return false;

    const portraitRatio = w.data.height / w.data.width;
    if (query.minPortraitRatio !== undefined && portraitRatio < query.minPortraitRatio) return false;

    const hasCats = Boolean(query.categories && query.categories.length > 0);
    const hasTags = Boolean(query.tags && query.tags.length > 0);
    if (hasCats || hasTags) {
      const catMatch = hasCats ? query.categories!.includes(w.data.category) : false;
      const wpTags = w.data.tags ?? [];
      const tagMatch = hasTags ? query.tags!.some((t) => wpTags.includes(t)) : false;

      if (hasCats && hasTags) {
        if (query.categoriesOrTags) {
          if (!catMatch && !tagMatch) return false;
        } else if (!catMatch || !tagMatch) {
          return false;
        }
      } else if (hasCats && !catMatch) {
        return false;
      } else if (hasTags && !tagMatch) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Resolve one or more declarative pick queries into a deduplicated wallpaper list.
 */
export function resolveGuidePicks<T extends GuideWallpaperLike>(
  queries: readonly GuidePickQuery[],
  browsePool: readonly T[],
  pickPool: readonly T[],
  curateFn?: (items: T[]) => T[],
  totalLimit?: number,
): T[] {
  const out: T[] = [];
  const seen = new Set<string>();

  for (const q of queries) {
    const basePool = q.pool === 'picks' ? pickPool : browsePool;
    let matched = filterGuidePickQuery(basePool, q);
    if (q.curated && curateFn) matched = curateFn(matched);
    const start = q.offset ?? 0;
    const count = q.limit ?? 6;
    for (const item of matched.slice(start, start + count)) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        out.push(item);
      }
    }
  }

  return totalLimit !== undefined ? out.slice(0, totalLimit) : out;
}

export function sortGuides<T extends { id: string; data: { order: number } }>(guides: readonly T[]): T[] {
  return [...guides].sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id));
}
