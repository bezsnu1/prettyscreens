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
  index.forEach((w, i) => {
    if (ids.has(w.id)) bits[i >> 3] |= 1 << (i & 7);
  });
  // The build hook versions this URL using the final HTML in the same card order.
  return { src: '/cards-all/', mask: btoa(String.fromCharCode(...bits)) };
}
