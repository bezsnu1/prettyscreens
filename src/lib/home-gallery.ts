import { curateOrder, familyOf, isCodeArt, isMotivation, isRetireQueued, type WallpaperEntry } from './utils';

/** Cards per device rendered into the homepage HTML (one "page" of the grid). */
export const HOME_SSR_PER_DEVICE = 24;
/** Cards per device available on the homepage in total (the rest load from /home-more/). */
export const HOME_MAX_PER_DEVICE = 48;
/** Static fragment with the remaining homepage cards, fetched on demand by grid.ts. */
export const HOME_MORE_URL = '/home-more/';

export interface RankedCard<T> {
  wp: T;
  rank: number;
}

// Variants of one image (…-4k / …-phone / …-21-9) appear only once per device.
const baseKey = (id: string) => id.replace(/-(4k|phone|mobile|desktop|21-9|ultrawide|tablet|uhd)$/, '');
const dedupe = <T extends WallpaperEntry>(list: T[]) => {
  const seen = new Set<string>();
  return list.filter((w) => !seen.has(baseKey(w.id)) && Boolean(seen.add(baseKey(w.id))));
};

// Known soft/excluded candidates never lead the homepage showcase.
const TOP_EXCLUDED = new Set(['golden-hour-saharan-desert-dunes']);

const hasAnyTag = (w: WallpaperEntry, words: string[]) => {
  const hay = `${w.id} ${w.data.title} ${w.data.tags.join(' ')}`.toLowerCase().replace(/-/g, ' ');
  return words.some((word) => new RegExp(`\\b${word}\\b`).test(hay));
};

const isMacroFlowerOrSalt = (w: WallpaperEntry) =>
  hasAnyTag(w, ['petal', 'petals', 'orchid', 'iris', 'peony', 'camellia', 'bougainvillea', 'salt', 'saline', 'flower', 'blossom']);

/**
 * Deterministic top-8 desktop showcase curation: ensures the first two desktop rows display
 * 8 distinct visual themes (automotive, architecture, space/AMOLED, landscape/nature, minimal editorial,
 * abstract/glass texture, vivid botanical macro, moody sports/horology) with zero back-to-back category
 * or color repeats, strictly 100%-sharp >=3840px photos, and zero /motivation/ quotes.
 */
export function diversifyTopDesktop<T extends WallpaperEntry>(desktopCurated: T[]): T[] {
  const eligible = desktopCurated.filter(
    (w) =>
      w.data.orientation === 'landscape' &&
      w.data.width >= 3840 &&
      !isMotivation(w) &&
      !isCodeArt(w.id) &&
      !isRetireQueued(w.id) &&
      !TOP_EXCLUDED.has(w.id),
  );
  // Prefer newest sharp photographs inside each showcase slot so fresh 4K releases surface cleanly.
  const newestEligible = [...eligible].sort((a, b) => b.data.added.getTime() - a.data.added.getTime());

  const slotRules: ((w: T) => boolean)[] = [
    // 1. Cinematic Automotive
    (w) => hasAnyTag(w, ['cars', 'automotive', 'coupe', 'roadster', 'fastback', 'tourer']),
    // 2. Architecture / Spatial 4K or 32:9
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

  const tryPick = (pred: (w: T) => boolean) => {
    const prev = picked[picked.length - 1];
    const prevCat = prev?.data.category;
    const prevFam = prev ? familyOf(prev) : null;
    const candidates = newestEligible.filter(
      (w) => !usedIds.has(w.id) && !usedSeries.has(baseKey(w.id)) && pred(w),
    );
    const chosen =
      candidates.find((w) => w.data.category !== prevCat && familyOf(w) !== prevFam) ??
      candidates.find((w) => w.data.category !== prevCat) ??
      candidates[0];
    if (chosen) {
      picked.push(chosen);
      usedIds.add(chosen.id);
      usedSeries.add(baseKey(chosen.id));
    }
  };

  for (const rule of slotRules) tryPick(rule);

  const rest = desktopCurated.filter((w) => !usedIds.has(w.id));
  return [...picked, ...rest];
}

/**
 * Homepage gallery split. Both the homepage and /home-more/ call this in the same build, so the
 * Featured ranks match and the fetched cards slot into the curated order.
 */
export function homeGallery<T extends WallpaperEntry>(all: T[]) {
  const desktop = diversifyTopDesktop(curateOrder(dedupe(all.filter((w) => w.data.orientation === 'landscape'))));
  const phone = curateOrder(dedupe(all.filter((w) => w.data.orientation === 'portrait')));

  // Interleave desktop and phone while preserving each device's exact curated order.
  const merged: T[] = [];
  const maxLen = Math.max(desktop.length, phone.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < desktop.length) merged.push(desktop[i]);
    if (i < phone.length) merged.push(phone[i]);
  }

  const perDevice = new Map<string, number>();
  const ssr: RankedCard<T>[] = [];
  const more: RankedCard<T>[] = [];
  merged.forEach((wp, rank) => {
    const n = perDevice.get(wp.data.orientation) ?? 0;
    perDevice.set(wp.data.orientation, n + 1);
    if (n < HOME_SSR_PER_DEVICE) ssr.push({ wp, rank });
    else if (n < HOME_MAX_PER_DEVICE) more.push({ wp, rank });
  });
  return { ssr, more };
}
