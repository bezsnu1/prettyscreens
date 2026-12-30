import { isExcludedFromHome, isMangaInkWallpaper, isMotivationItem } from './wallpaper-predicates.mjs';

const general = item => !isMotivationItem(item) && !isExcludedFromHome(item) && !isMangaInkWallpaper(item);
const scene = item => item.slug.replace(/-(?:phone|mobile|desktop|4k|21-9|dual-32x9|triple-48x9)$/, '');
const generic = /^(4k|hd|phone|mobile|desktop|ultrawide|dual-monitor|triple-monitor|steam-deck|\d+-\d+|wallpapers?)$/;
const tags = item => (item.tags || []).filter(t => !generic.test(t));
const format = item => item.orientation === 'portrait' ? 'phone' :
  [4.4, 2.85, 2, 0].find(x => item.width / Math.max(1,item.height) >= x);

/** Rank locally, using only the visible subset of the visitor's saved folder as inspiration.
 * @param {import('../scripts/shared').SearchIndexItem[]} all
 * @param {import('../scripts/shared').SearchIndexItem[]} seeds
 * @param {import('../scripts/shared').SearchIndexItem[]} excluded
 */
export function savedPicks(all, seeds, excluded) {
  const sources = seeds.filter(general).slice(0, 12).map(item => ({item, words: new Set(tags(item)), screen: format(item)}));
  if (!sources.length) return [];
  const seen = new Set(excluded.map(scene));
  const ranked = [];
  for (const candidate of all) {
    if (!general(candidate) || seen.has(scene(candidate))) continue;
    const words = tags(candidate);
    const screen = format(candidate);
    let score = 0;
    for (const src of sources) {
      if (screen !== src.screen) continue;
      const common = words.filter(t => src.words.has(t)).length;
      const category = candidate.category === src.item.category;
      const color = candidate.family && candidate.family === src.item.family;
      if (!common && !(category && color)) continue;
      score = Math.max(score, common * 3 + (category ? 2 : 0) + (color ? 1 : 0));
    }
    if (score) ranked.push({candidate,score});
  }
  return ranked.sort((a,b) => b.score - a.score).flatMap(({candidate}) => {
    const key = scene(candidate);
    if (seen.has(key)) return [];
    seen.add(key);
    return [candidate];
  }).slice(0,24);
}
