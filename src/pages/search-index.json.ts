import type { APIRoute } from 'astro';
import { getResolutionTier, getWallpapers, img } from '../lib/utils';

export const GET: APIRoute = async () => {
  const all = await getWallpapers();
  const payload = all.map((wp) => {
    const d = wp.data;
    return {
      slug: wp.id,
      title: d.title,
      description: d.description.slice(0, 110),
      category: d.category,
      tags: d.tags,
      thumb: img(d.thumb),
      width: d.width,
      height: d.height,
      orientation: d.orientation,
      color: d.color,
      tier: getResolutionTier(d.width, d.height),
    };
  });

  return new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
