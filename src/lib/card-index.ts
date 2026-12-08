// Grids put only part of a long list in their HTML, but filters and sorting must search all of it.
// /cards-all/ holds every listed card once (in this order); a grid marks which of them belong to it
// with a small bit mask, and grid.ts fetches the cards only when a visitor uses a filter or sort.
import { curateOrder, getWallpapers } from './utils';

export async function cardIndex() {
  return curateOrder(await getWallpapers());
}

export async function cardScope(ids: Set<string>) {
  const index = await cardIndex();
  const bits = new Uint8Array(Math.ceil(index.length / 8));
  let hash = 0;
  index.forEach((w, i) => {
    if (ids.has(w.id)) bits[i >> 3] |= 1 << (i & 7);
    for (const ch of w.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  });
  // The version keeps a cached fragment from an older build from being read with a newer mask.
  return { src: `/cards-all/?v=${hash.toString(36)}`, mask: btoa(String.fromCharCode(...bits)) };
}
