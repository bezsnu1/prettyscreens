import { curateOrder, type WallpaperEntry } from './utils';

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

/**
 * Homepage gallery split. Both the homepage and /home-more/ call this in the same build, so the
 * Featured ranks match and the fetched cards slot into the curated order.
 */
export function homeGallery<T extends WallpaperEntry>(all: T[]) {
  const desktop = dedupe(all.filter((w) => w.data.orientation === 'landscape'));
  const phone = dedupe(all.filter((w) => w.data.orientation === 'portrait'));
  const curated = curateOrder([...desktop, ...phone]);
  const perDevice = new Map<string, number>();
  const ssr: RankedCard<T>[] = [];
  const more: RankedCard<T>[] = [];
  curated.forEach((wp, rank) => {
    const n = perDevice.get(wp.data.orientation) ?? 0;
    perDevice.set(wp.data.orientation, n + 1);
    if (n < HOME_SSR_PER_DEVICE) ssr.push({ wp, rank });
    else if (n < HOME_MAX_PER_DEVICE) more.push({ wp, rank });
  });
  return { ssr, more };
}
