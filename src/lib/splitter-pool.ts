export type SplitterPickerCategory =
  | 'all'
  | '32-9'
  | '21-9'
  | '4k'
  | 'dark'
  | 'cars'
  | 'nature'
  | 'architecture'
  | 'space';

export type SplitterFormatBadge = '32:9' | '21:9' | '4K' | 'HD';

export interface SplitterPoolCandidate {
  slug: string;
  title: string;
  category: string;
  tags?: readonly string[];
  orientation: string;
  width: number;
  height: number;
}

export const SPLITTER_PICKER_CATEGORIES: ReadonlyArray<{ id: SplitterPickerCategory; label: string }> = [
  { id: 'all', label: 'All Wide' },
  { id: '32-9', label: '32:9 Dual' },
  { id: '21-9', label: '21:9 Ultrawide' },
  { id: '4k', label: '4K Desktop' },
  { id: 'dark', label: 'Dark / OLED' },
  { id: 'cars', label: 'Cars & Luxury' },
  { id: 'nature', label: 'Nature' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'space', label: 'Space' },
];

const CARS_LUXURY_RE =
  /\b(car|cars|automotive|coupe|gt|roadster|fastback|supercar|hypercar|suv|jet|yacht|superyacht|penthouse|st-moritz|quiet-luxury|chalet|helicopter)\b/i;

export function getSplitterFormatBadge(width: number, height: number): SplitterFormatBadge {
  const ratio = width / Math.max(1, height);
  if (ratio >= 2.8) return '32:9';
  if (ratio >= 2.0) return '21:9';
  return width >= 3000 ? '4K' : 'HD';
}

export function isEligibleSplitterWallpaper(item: SplitterPoolCandidate): boolean {
  if (item.orientation !== 'landscape') return false;
  if (item.category === 'motivation') return false;
  if (item.tags?.some((t) => t.toLowerCase() === 'motivation')) return false;
  return true;
}

export function matchesSplitterCategory(item: SplitterPoolCandidate, category: SplitterPickerCategory): boolean {
  if (!isEligibleSplitterWallpaper(item)) return false;
  const ratio = item.width / Math.max(1, item.height);
  if (category === 'all') return true;
  if (category === '32-9') return ratio >= 2.8;
  if (category === '21-9') return ratio >= 2.0 && ratio < 2.8;
  if (category === '4k') return ratio < 2.0 && item.width >= 3840;

  const tags = (item.tags || []).map((t) => t.toLowerCase());
  const hay = `${item.slug} ${item.title} ${tags.join(' ')}`.toLowerCase();

  if (category === 'dark') {
    return item.category === 'dark' || tags.includes('amoled') || tags.includes('oled') || /\b(amoled|oled)\b/.test(hay);
  }
  if (category === 'cars') {
    return item.category === 'cars' || CARS_LUXURY_RE.test(hay);
  }
  return item.category === category;
}

export function matchesSplitterQuery(item: SplitterPoolCandidate, query: string): boolean {
  const clean = query.trim().toLowerCase();
  if (!clean) return true;
  const tokens = clean.split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const hay = `${item.slug} ${item.title} ${item.category} ${(item.tags || []).join(' ')}`.toLowerCase();
  return tokens.every((tok) => hay.includes(tok));
}

function tierForSort(item: SplitterPoolCandidate, preferTall: boolean): number {
  const ratio = item.width / Math.max(1, item.height);
  const is32x9 = ratio >= 2.8;
  const is21x9 = ratio >= 2.0 && ratio < 2.8;
  const is4k = ratio < 2.0 && item.width >= 3840;

  if (preferTall) {
    if (is4k) return 0;
    if (is21x9) return 1;
    if (is32x9) return 2;
    return 3;
  }
  if (is32x9) return 0;
  if (is21x9) return 1;
  if (is4k) return 2;
  return 3;
}

export function filterSplitterPool<T extends SplitterPoolCandidate>(
  items: readonly T[],
  options: {
    category?: SplitterPickerCategory;
    query?: string;
    preferTall?: boolean;
  } = {},
): T[] {
  const category = options.category ?? 'all';
  const query = options.query ?? '';
  const preferTall = Boolean(options.preferTall);

  const filtered = items.filter((item) => matchesSplitterCategory(item, category) && matchesSplitterQuery(item, query));
  // Stable sort preserving curated/input order within each aspect-ratio tier.
  return filtered
    .map((item, idx) => ({ item, idx, tier: tierForSort(item, category === 'all' ? preferTall : false) }))
    .sort((a, b) => a.tier - b.tier || a.idx - b.idx)
    .map((entry) => entry.item);
}

export function shuffleList<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Draws the next random slug from a non-repeating shuffle deck.
 * Never repeats until the full pool is exhausted, and avoids returning `currentSlug` when pool.length > 1.
 */
export function drawFromShuffleDeck(
  poolSlugs: readonly string[],
  currentSlug: string,
  queue: readonly string[],
  rng: () => number = Math.random,
): { slug: string | null; queue: string[] } {
  if (!poolSlugs.length) return { slug: null, queue: [] };
  if (poolSlugs.length === 1) return { slug: poolSlugs[0], queue: [] };

  const poolSet = new Set(poolSlugs);
  let nextQueue = queue.filter((s) => poolSet.has(s) && s !== currentSlug);

  if (!nextQueue.length) {
    nextQueue = shuffleList(
      poolSlugs.filter((s) => s !== currentSlug),
      rng,
    );
  }

  const [picked, ...rest] = nextQueue;
  return { slug: picked ?? poolSlugs[0], queue: rest };
}

export function stepInPool(poolSlugs: readonly string[], currentSlug: string, delta: -1 | 1): string | null {
  if (!poolSlugs.length) return null;
  const idx = poolSlugs.indexOf(currentSlug);
  if (idx < 0) return delta > 0 ? poolSlugs[0] : poolSlugs[poolSlugs.length - 1];
  const nextIdx = (idx + delta + poolSlugs.length) % poolSlugs.length;
  return poolSlugs[nextIdx];
}
