// Matching sets: the same scene composed once for desktop and once for phone.
// Pairs are curated by eye in src/data/pairs.json as [desktop slug, phone slug].
import pairs from '../data/pairs.json';
import { getWallpapers } from './utils';

type Wallpaper = Awaited<ReturnType<typeof getWallpapers>>[number];
export interface MatchingSet {
  desktop: Wallpaper;
  phone: Wallpaper;
}

/** Sets where both halves are still listed, in the order of the data file (newest first). */
export async function getMatchingSets(): Promise<MatchingSet[]> {
  const bySlug = new Map((await getWallpapers()).map((w) => [w.id, w]));
  return (pairs as string[][]).flatMap(([d, p]) => {
    const desktop = bySlug.get(d);
    const phone = bySlug.get(p);
    return desktop && phone ? [{ desktop, phone }] : [];
  });
}
