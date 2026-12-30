import type { APIRoute } from 'astro';
import { curateOrder, familyOf, getResolutionTier, getWallpapers, img, isCodeArt } from '../lib/utils';
import { SEASONS, matchesSeason } from '../lib/seasons';
import { pickPrimaryImageDownload } from '../lib/image-seo';
import { getAmoledScore } from '../lib/amoled-score';
import { moodField } from '../lib/moods.mjs';

export const GET: APIRoute = async () => {
  // Default order = the curated one used on Home/Desktop/Phone (best, most varied first; no near-twins side by side).
  const all = curateOrder(await getWallpapers());
  const payload = all.map((wp) => {
    const d = wp.data;
    const primary = pickPrimaryImageDownload(d) ?? d.downloads[0];
    const seasons = SEASONS.filter((s) => matchesSeason(s, wp)).map((s) => s.slug);
    const oled = getAmoledScore(wp.id);
    const moods = moodField({ slug: wp.id, ...d });
    const pal = [...new Set((d.palette ?? []).slice(0, 4).map((c) => c.replace('#', '').toLowerCase()).filter((c) => /^[0-9a-f]{6}$/.test(c)))];
    return {
      slug: wp.id,
      title: d.title,
      description: d.description.slice(0, 110),
      category: d.category,
      tags: d.tags,
      thumb: img(d.thumb),
      dl: primary.file.split('/').pop(),
      // A downloadable crop can differ from the catalog master. Keep gallery dimensions intact.
      ...(primary.width !== d.width || primary.height !== d.height ? { dlSize: [primary.width, primary.height] } : {}),
      width: d.width,
      height: d.height,
      orientation: d.orientation,
      color: d.color,
      ...(pal.length ? { palette: pal } : {}),
      ...(oled && oled.tb >= 45 ? { oled: oled.tb } : {}),
      family: familyOf(wp),
      tier: getResolutionTier(d.width, d.height),
      date: d.added.toISOString().slice(0, 10),
      ...(seasons.length ? { seasons } : {}),
      ...(moods ? { moods } : {}),
      ...(d.excludeFromHome ? { excludeFromHome: true } : {}),
      ...(isCodeArt(wp.id) ? { code: true } : {}),
    };
  });

  return new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
