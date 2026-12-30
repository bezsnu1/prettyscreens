import { curateOrderPure, extractThemeClusters, familyOf, type CuratableWallpaper } from './curate.ts';
import { isExcludedFromHome, isMotivationItem } from './wallpaper-predicates.mjs';
import type { ScreenProfile } from './tools-math';

/**
 * Cards per screen type rendered into the homepage HTML, which is also what a visitor sees before
 * "Load more" (the rest load from /home-more/). Phones show two tall columns, so fewer cards fill more.
 */
export const HOME_PAGE_SIZES: Record<ScreenProfile, number> = { desktop: 24, phone: 16, ultrawide: 16, dual: 16, triple: 12 };
/** Leading phone/desktop cards that load right away on the matching screen (preloaded in index.astro, eager via Grid.astro). */
export const HOME_LEAD_CARDS = 2;
/** Cards per bucket available on the homepage in total (the rest load from /home-more/). */
export const HOME_MAX_PER_DEVICE = 48;
/** Static fragment with the remaining homepage cards, fetched on demand by grid.ts. */
export const HOME_MORE_URL = '/home-more/';

export interface HomeGalleryWallpaper extends CuratableWallpaper {
  data: CuratableWallpaper['data'] & {
    excludeFromHome?: boolean;
  };
}

export interface RankedCard<T> {
  wp: T;
  rank: number;
}

export interface HomeGalleryOptions<T extends HomeGalleryWallpaper> {
  isCodeArt?: (slug: string) => boolean;
  isRetireQueued?: (slug: string) => boolean;
  curate?: (items: T[]) => T[];
}

export function screenBucketOf(wp: Pick<HomeGalleryWallpaper, 'data'>): ScreenProfile {
  if (wp.data.orientation === 'portrait') return 'phone';
  const ratio = wp.data.width / Math.max(1, wp.data.height);
  if (ratio >= 4.4) return 'triple';
  if (ratio >= 2.85) return 'dual';
  if (ratio >= 2.0) return 'ultrawide';
  return 'desktop';
}

// Variants of one image (…-4k / …-phone / …-21-9 / …-dual-32x9 / …-triple-48x9) appear only once per bucket.
const baseKey = (id: string) =>
  id.replace(/-(4k|phone|mobile|desktop|21-9|ultrawide|tablet|uhd|dual-32x9|triple-48x9|48x9|48-9)$/, '');
const dedupe = <T extends HomeGalleryWallpaper>(list: T[]) => {
  const seen = new Set<string>();
  return list.filter((w) => !seen.has(baseKey(w.id)) && Boolean(seen.add(baseKey(w.id))));
};

// Known soft/excluded candidates never lead the homepage showcase.
const TOP_EXCLUDED = new Set(['golden-hour-saharan-desert-dunes']);

const hasAnyTag = (w: HomeGalleryWallpaper, words: string[]) => {
  const hay = `${w.id} ${w.data.title ?? ''} ${w.data.tags.join(' ')}`.toLowerCase().replace(/-/g, ' ');
  return words.some((word) => new RegExp(`\\b${word}\\b`).test(hay));
};

const isMacroFlowerOrSalt = (w: HomeGalleryWallpaper) =>
  hasAnyTag(w, ['petal', 'petals', 'orchid', 'iris', 'peony', 'camellia', 'bougainvillea', 'salt', 'saline', 'flower', 'blossom']);

/**
 * Deterministic top-8 desktop showcase curation: ensures the first two desktop rows display
 * 8 distinct visual themes (automotive, architecture, space/AMOLED, landscape/nature, minimal editorial,
 * abstract/glass texture, vivid botanical macro, moody sports/horology) with zero back-to-back category
 * or color repeats, strictly 100%-sharp >=3840px 16:9/16:10 photos (never 21:9/32:9 strips),
 * zero /motivation/ quotes, and zero excludeFromHome niche wallpapers.
 */
export function diversifyTopDesktopPure<T extends HomeGalleryWallpaper>(
  desktopCurated: T[],
  opts: Pick<HomeGalleryOptions<T>, 'isCodeArt' | 'isRetireQueued'> = {},
): T[] {
  const isCode = opts.isCodeArt ?? (() => false);
  const isQueued = opts.isRetireQueued ?? (() => false);
  const eligible = desktopCurated.filter(
    (w) =>
      w.data.orientation === 'landscape' &&
      w.data.width / Math.max(1, w.data.height) < 2.0 &&
      w.data.width >= 3840 &&
      !isMotivationItem(w) &&
      !isExcludedFromHome(w) &&
      !isCode(w.id) &&
      !isQueued(w.id) &&
      !TOP_EXCLUDED.has(w.id),
  );
  // Prefer newest sharp photographs inside each showcase slot so fresh 4K releases surface cleanly.
  const newestEligible = [...eligible].sort((a, b) => b.data.added.getTime() - a.data.added.getTime());

  const slotRules: ((w: T) => boolean)[] = [
    // 1. Cinematic Automotive
    (w) => w.data.category === 'cars' || hasAnyTag(w, ['cars', 'automotive', 'coupe', 'roadster', 'fastback', 'tourer']),
    // 2. Architecture / Spatial 4K
    (w) => w.data.category === 'architecture' && !hasAnyTag(w, ['cars', 'automotive', 'roadster']),
    // 3. Deep Space / AMOLED
    (w) => w.data.category === 'space',
    // 4. Calm Wild Landscape / Moss Garden (no flower macro / salt pond)
    (w) => w.data.category === 'nature' && !isMacroFlowerOrSalt(w),
    // 5. Minimalist Warm Editorial / Ceramic Still Life
    (w) => w.data.category === 'minimal' && hasAnyTag(w, ['aesthetic', 'ceramic', 'linen', 'still life', 'matcha', 'plaster']),
    // 6. Abstract / Glass / Tactile Texture
    (w) => w.data.category === 'abstract',
    // 7. Vivid Botanical Macro (capped at max 1 in top 8)
    (w) => isMacroFlowerOrSalt(w),
    // 8. Moody Sports / Vintage Editorial / Horology
    (w) => w.data.category === 'sports' || (w.data.category === 'dark' && hasAnyTag(w, ['watch', 'ruin', 'basalt', 'horology', 'oled'])),
  ];

  const picked: T[] = [];
  const usedIds = new Set<string>();
  const usedSeries = new Set<string>();
  const usedFamilies = new Set<string>();

  const tryPick = (pred: (w: T) => boolean) => {
    const prev = picked[picked.length - 1];
    const prevCat = prev?.data.category;
    const prevFam = prev ? familyOf(prev) : null;
    const candidates = newestEligible.filter(
      (w) => !usedIds.has(w.id) && !usedSeries.has(baseKey(w.id)) && pred(w),
    );
    const chosen =
      candidates.find((w) => w.data.category !== prevCat && !usedFamilies.has(familyOf(w))) ??
      candidates.find((w) => w.data.category !== prevCat && familyOf(w) !== prevFam) ??
      candidates.find((w) => w.data.category !== prevCat) ??
      candidates[0];
    if (chosen) {
      picked.push(chosen);
      usedIds.add(chosen.id);
      usedSeries.add(baseKey(chosen.id));
      usedFamilies.add(familyOf(chosen));
    }
  };

  for (const rule of slotRules) tryPick(rule);
  if (picked.length < slotRules.length) tryPick(() => true);

  const rest = desktopCurated.filter((w) => !usedIds.has(w.id));
  return [...picked, ...rest];
}

/**
 * Deterministic top-8 showcase curation for Phone, Ultrawide 21:9, and Dual 32:9 buckets:
 * guarantees diverse first rows across themes, categories, and color palettes for new visitors & SSR.
 */
export function diversifyTopBucketPure<T extends HomeGalleryWallpaper>(
  bucketCurated: T[],
  opts: Pick<HomeGalleryOptions<T>, 'isCodeArt' | 'isRetireQueued'> = {},
): T[] {
  const isCode = opts.isCodeArt ?? (() => false);
  const isQueued = opts.isRetireQueued ?? (() => false);
  const eligible = bucketCurated.filter(
    (w) =>
      !isMotivationItem(w) &&
      !isExcludedFromHome(w) &&
      !isCode(w.id) &&
      !isQueued(w.id) &&
      !TOP_EXCLUDED.has(w.id),
  );
  if (eligible.length <= 2) return bucketCurated;

  const newestEligible = [...eligible].sort((a, b) => b.data.added.getTime() - a.data.added.getTime());
  const themesOf = (w: T) => extractThemeClusters(w);

  const slotRules: ((w: T) => boolean)[] = [
    // 1. Wild Landscape / Mountains / Fjord / Forest
    (w) => w.data.category === 'nature' && !isMacroFlowerOrSalt(w),
    // 2. Automotive / Classic & Modern Cars
    (w) => w.data.category === 'cars' || hasAnyTag(w, ['cars', 'automotive', 'coupe', 'roadster', 'fastback', 'tourer', 'supercar', 'gt']),
    // 3. Deep Space / Cosmos / Aurora
    (w) => w.data.category === 'space' || themesOf(w).has('space'),
    // 4. Architecture / Cozy Interior / Cityscape
    (w) => (w.data.category === 'architecture' || themesOf(w).has('architecture') || themesOf(w).has('city')) && !themesOf(w).has('cars'),
    // 5. Minimal / Tactile Material / Editorial Still Life
    (w) => w.data.category === 'minimal' || w.data.category === 'abstract' || themesOf(w).has('material'),
    // 6. Dark / AMOLED / Gaming / Horology
    (w) => w.data.category === 'dark' || w.data.category === 'gaming' || themesOf(w).has('horology'),
    // 7. Ocean / Coastal / Botanical / Wildlife
    (w) => themesOf(w).has('ocean') || themesOf(w).has('forest') || themesOf(w).has('animals') || isMacroFlowerOrSalt(w),
    // 8. Sports / Illustration / Winter
    (w) => w.data.category === 'sports' || w.data.category === 'illustration' || w.data.category === 'winter',
  ];

  const picked: T[] = [];
  const usedIds = new Set<string>();
  const usedSeries = new Set<string>();
  const usedThemes = new Set<string>();
  const usedFamilies = new Set<string>();

  const hasOverlap = (a: Set<string>, b: Set<string>) => {
    for (const item of a) if (b.has(item)) return true;
    return false;
  };

  const tryPick = (pred: (w: T) => boolean) => {
    const prev = picked[picked.length - 1];
    const prevCat = prev?.data.category;
    const prevFam = prev ? familyOf(prev) : null;
    const prevThemes = prev ? themesOf(prev) : new Set<string>();
    const candidates = newestEligible.filter(
      (w) => !usedIds.has(w.id) && !usedSeries.has(baseKey(w.id)) && pred(w),
    );
    const chosen =
      candidates.find(
        (w) =>
          w.data.category !== prevCat &&
          !usedFamilies.has(familyOf(w)) &&
          !hasOverlap(themesOf(w), prevThemes),
      ) ??
      candidates.find(
        (w) =>
          w.data.category !== prevCat &&
          familyOf(w) !== prevFam &&
          !hasOverlap(themesOf(w), usedThemes),
      ) ??
      candidates.find(
        (w) =>
          w.data.category !== prevCat &&
          familyOf(w) !== prevFam &&
          !hasOverlap(themesOf(w), prevThemes),
      ) ??
      candidates.find((w) => w.data.category !== prevCat && !hasOverlap(themesOf(w), prevThemes)) ??
      candidates.find((w) => w.data.category !== prevCat) ??
      candidates[0];
    if (chosen) {
      picked.push(chosen);
      usedIds.add(chosen.id);
      usedSeries.add(baseKey(chosen.id));
      usedFamilies.add(familyOf(chosen));
      for (const th of themesOf(chosen)) usedThemes.add(th);
    }
  };

  for (const rule of slotRules) tryPick(rule);
  if (picked.length < slotRules.length) tryPick(() => true);

  const rest = bucketCurated.filter((w) => !usedIds.has(w.id));
  return [...picked, ...rest];
}

/**
 * Pure homepage gallery split across 5 physical screen buckets (desktop 16:9, phone, ultrawide 21:9, dual 32:9, triple 48:9).
 * Automatically excludes /motivation/ quotes and wallpapers marked `excludeFromHome: true`.
 */
export function homeGalleryPure<T extends HomeGalleryWallpaper>(
  all: T[],
  opts: HomeGalleryOptions<T> = {},
) {
  const curate = opts.curate ?? ((items: T[]) => curateOrderPure(items));
  const eligible = all.filter((w) => !isMotivationItem(w) && !isExcludedFromHome(w));

  const desktop = diversifyTopDesktopPure(
    curate(dedupe(eligible.filter((w) => screenBucketOf(w) === 'desktop'))),
    opts,
  );
  const phone = diversifyTopBucketPure(
    curate(dedupe(eligible.filter((w) => screenBucketOf(w) === 'phone'))),
    opts,
  );
  const ultrawide = diversifyTopBucketPure(
    curate(dedupe(eligible.filter((w) => screenBucketOf(w) === 'ultrawide'))),
    opts,
  );
  const dual = diversifyTopBucketPure(
    curate(dedupe(eligible.filter((w) => screenBucketOf(w) === 'dual'))),
    opts,
  );

  const triple = diversifyTopBucketPure(
    curate(dedupe(eligible.filter((w) => screenBucketOf(w) === 'triple'))),
    opts,
  );

  // Interleave all five screen buckets while preserving each bucket's exact curated order.
  const merged: T[] = [];
  const maxLen = Math.max(desktop.length, phone.length, ultrawide.length, dual.length, triple.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < desktop.length) merged.push(desktop[i]);
    if (i < phone.length) merged.push(phone[i]);
    if (i < ultrawide.length) merged.push(ultrawide[i]);
    if (i < dual.length) merged.push(dual[i]);
    if (i < triple.length) merged.push(triple[i]);
  }

  const perBucket = new Map<ScreenProfile, number>();
  const ssr: RankedCard<T>[] = [];
  const more: RankedCard<T>[] = [];
  merged.forEach((wp, rank) => {
    const bucket = screenBucketOf(wp);
    const n = perBucket.get(bucket) ?? 0;
    perBucket.set(bucket, n + 1);
    if (n < HOME_PAGE_SIZES[bucket]) ssr.push({ wp, rank });
    else if (n < HOME_MAX_PER_DEVICE) more.push({ wp, rank });
  });
  return { ssr, more };
}
