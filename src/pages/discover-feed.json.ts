import { getCollection } from 'astro:content';
import { img, getColorFamily, getResolutionTier, titleCase } from '../lib/utils';
import { liveCollections } from '../lib/collections';

export async function GET() {
  const all = (await getCollection('wallpapers')).sort(
    (a, b) => b.data.added.valueOf() - a.data.added.valueOf(),
  );

  const live = liveCollections(all);
  const feedItems = all.map((w) => {
    const downloads = w.data.downloads.map((d) => ({
      label: d.label,
      width: d.width,
      height: d.height,
      file: img(d.file),
    }));
    const crisp =
      downloads.find((d) => d.width === 1290 || d.width === 1440 || d.width === 2560) ||
      downloads[0];
    // preview.avif is min(1600, width) wide (scripts/lib.mjs); its long side decides whether it is
    // sharp enough to replace a JPG download in the feed.
    const pw = Math.min(1600, w.data.width);
    const previewLong = Math.max(pw, Math.round((pw * w.data.height) / w.data.width));
    return {
      id: w.id,
      previewAvif: img(w.data.preview.replace(/\.webp$/, '.avif')),
      previewLong,
      title: w.data.title,
      category: w.data.category,
      categoryLabel: titleCase(w.data.category),
      tags: w.data.tags,
      collections: live.filter((c) => c.match(w)).map((c) => c.slug),
      color: w.data.color,
      palette: (w.data.palette || [w.data.color]).slice(0, 4),
      colorFamily: getColorFamily(w.data.color),
      orientation: w.data.orientation,
      width: w.data.width,
      height: w.data.height,
      tier: getResolutionTier(w.data.width, w.data.height) || 'HD',
      added: w.data.added.toISOString().slice(0, 10),
      preview: crisp ? crisp.file : img(w.data.preview),
      thumb: img(w.data.thumb),
      url: `/wallpaper/${w.id}/`,
      downloads,
    };
  });

  return new Response(JSON.stringify(feedItems), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
