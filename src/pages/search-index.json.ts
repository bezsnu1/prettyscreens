import type { APIRoute } from 'astro';
import { curateOrder, familyOf, getResolutionTier, getWallpapers, img, isCodeArt } from '../lib/utils';

export const GET: APIRoute = async () => {
  // Default order = the curated one used on Home/Desktop/Phone (best, most varied first; no near-twins side by side).
  const all = curateOrder(await getWallpapers());
  const payload = all.map((wp) => {
    const d = wp.data;
    return {
      slug: wp.id,
      title: d.title,
      description: d.description.slice(0, 110),
      category: d.category,
      tags: d.tags,
      thumb: img(d.thumb),
      dl: d.downloads[0].file.split('/').pop(),
      width: d.width,
      height: d.height,
      orientation: d.orientation,
      color: d.color,
      family: familyOf(wp),
      tier: getResolutionTier(d.width, d.height),
      date: d.added.toISOString().slice(0, 10),
      ...(d.excludeFromHome ? { excludeFromHome: true } : {}),
      ...(isCodeArt(wp.id) ? { code: true } : {}),
    };
  });

  return new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
