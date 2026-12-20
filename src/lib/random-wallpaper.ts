export interface RandomCandidate {
  slug: string;
  category: string;
  tags?: string[];
  orientation?: string;
  excludeFromHome?: boolean;
}

export type RandomOrientation = 'portrait' | 'landscape' | 'any';

export interface PickRandomOptions {
  orientation?: RandomOrientation;
  seenSlugs?: string[];
  currentSlug?: string;
  rng?: () => number;
}

export interface PickRandomResult<T extends RandomCandidate> {
  pick: T | null;
  nextSeen: string[];
  reset: boolean;
}

/** Strict /motivation/ and excludeFromHome isolation: quote and homepage-excluded niche wallpapers never enter general Random. */
export function isGeneralWallpaper(item: RandomCandidate): boolean {
  if (!item || !item.slug) return false;
  if (item.excludeFromHome) return false;
  if ((item.category || '').toLowerCase() === 'motivation') return false;
  if (Array.isArray(item.tags) && item.tags.some((t) => String(t).toLowerCase() === 'motivation')) {
    return false;
  }
  return true;
}

/**
 * Picks a random active general wallpaper matching the requested orientation,
 * avoiding repeats already seen in the current session.
 */
export function pickRandomWallpaper<T extends RandomCandidate>(
  items: T[],
  options: PickRandomOptions = {},
): PickRandomResult<T> {
  const { orientation = 'any', seenSlugs = [], currentSlug = '', rng = Math.random } = options;
  const general = items.filter(isGeneralWallpaper);
  if (general.length === 0) {
    return { pick: null, nextSeen: [], reset: false };
  }

  const oriented =
    orientation === 'portrait' || orientation === 'landscape'
      ? general.filter((item) => item.orientation === orientation)
      : general;
  const pool = oriented.length > 0 ? oriented : general;

  const seenSet = new Set(seenSlugs);
  const unseen = pool.filter((item) => !seenSet.has(item.slug) && item.slug !== currentSlug);

  if (unseen.length > 0) {
    const idx = Math.min(unseen.length - 1, Math.floor(Math.max(0, rng()) * unseen.length));
    const pick = unseen[idx];
    const nextSeen = seenSet.has(pick.slug) ? [...seenSlugs] : [...seenSlugs, pick.slug];
    return { pick, nextSeen, reset: false };
  }

  // All wallpapers in this orientation pool were seen this session: reset only this pool's history.
  const poolSlugs = new Set(pool.map((item) => item.slug));
  const preservedSeen = seenSlugs.filter((slug) => !poolSlugs.has(slug));
  const fresh = pool.length > 1 ? pool.filter((item) => item.slug !== currentSlug) : pool;
  const idx = Math.min(fresh.length - 1, Math.floor(Math.max(0, rng()) * fresh.length));
  const pick = fresh[idx];
  return { pick, nextSeen: [...preservedSeen, pick.slug], reset: true };
}
