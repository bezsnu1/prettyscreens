import { mediaFileExists } from '../lib/media-manifest';
import { img, familyOf, getResolutionTier, getBrowseWallpapers, titleCase, isRetireQueued, isCodeArt } from '../lib/utils';
import { liveCollections, matchesCollection } from '../lib/collections';
import { SEASONS, matchesSeason } from '../lib/seasons';

const heroWidths = (w: { data: { preview: string; orientation: string; width: number } }) =>
  w.data.orientation !== 'portrait'
    ? []
    : [900, 1200].filter(
        (hw) => hw < Math.min(1600, w.data.width) && mediaFileExists(w.data.preview.replace(/preview\.webp$/, `hero-${hw}.avif`)),
      );

export async function GET() {
  const all = await getBrowseWallpapers();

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
    // Months in which this picture is in season (see lib/seasons.ts); "For you" favours it then.
    const months = [...new Set(SEASONS.filter((s) => matchesSeason(s, w)).flatMap((s) => s.months))];
    return {
      id: w.id,
      ...(months.length ? { months } : {}),
      previewAvif: img(w.data.preview.replace(/\.webp$/, '.avif')),
      previewLong,
      ...(w.data.width >= 2400 && mediaFileExists(w.data.preview.replace(/preview\.webp$/, 'detail-2400.avif'))
        ? { hasDetail2400: true }
        : {}),
      // Widths of the smaller hero-<w>.avif files next to preview.avif (phone wallpapers).
      ...(heroWidths(w).length ? { heroes: heroWidths(w) } : {}),
      ...(isRetireQueued(w.id) ? { flat: true } : {}),
      ...(isCodeArt(w.id) ? { code: true } : {}),
      ...(w.data.excludeFromHome ? { excludeFromHome: true } : {}),
      title: w.data.title,
      category: w.data.category,
      categoryLabel: titleCase(w.data.category),
      tags: w.data.tags,
      collections: live.filter((c) => matchesCollection(c, w)).map((c) => c.slug),
      color: w.data.color,
      palette: (w.data.palette || [w.data.color]).slice(0, 4),
      colorFamily: familyOf(w),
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
