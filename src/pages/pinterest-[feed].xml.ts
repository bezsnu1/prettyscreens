// Thematic RSS 2.0 feeds for Pinterest's "auto-publish from RSS": vertical 1000x1500 pin.jpg
// enclosures split by topic/board, capped at 100 newest active wallpapers per feed.
import { mediaFileExists, mediaFileSize } from '../lib/media-manifest';
import type { APIRoute, GetStaticPaths } from 'astro';
import type { CollectionEntry } from 'astro:content';
import { SITE } from '../site.config.mjs';
import { getWallpapers, img } from '../lib/utils';
import { getMatchingSets } from '../lib/pairs';
import { COLLECTIONS, liveCollections, matchesCollection } from '../lib/collections';
import { SEASONS, matchesSeason } from '../lib/seasons';
import {
  PINTEREST_FEED_LIMIT,
  PINTEREST_FEEDS,
  filterPinterestFeedWallpapers,
  renderPinterestFeedXml,
  resolvePinterestChannelPath,
  type PinterestFeedDefinition,
} from '../lib/pinterest-feeds';

export const getStaticPaths: GetStaticPaths = () =>
  PINTEREST_FEEDS.map((feed) => ({
    params: { feed: feed.slug },
    props: { feed },
  }));

const carsCollection = COLLECTIONS.find((c) => c.slug === 'cinematic-night-cars-4k');
const quietLuxuryCollection = COLLECTIONS.find((c) => c.slug === 'quiet-luxury-st-moritz');
const winterSeason = SEASONS.find((s) => s.slug === 'winter');

export const GET: APIRoute = async ({ site, props }) => {
  const { feed } = props as { feed: PinterestFeedDefinition };
  const baseUrl = site ? site.href.replace(/\/$/, '') : SITE.url.replace(/\/$/, '');

  const [wallpapers, matchingSets] = await Promise.all([getWallpapers(), getMatchingSets()]);
  const matchingSlugs = new Set<string>(matchingSets.flatMap((pair) => [pair.desktop.id, pair.phone.id]));

  const filtered = filterPinterestFeedWallpapers(feed, wallpapers, {
    matchingSlugs,
    matchesCars: carsCollection
      ? (wp) => matchesCollection(carsCollection, wp as CollectionEntry<'wallpapers'>)
      : undefined,
    matchesWinter: winterSeason
      ? (wp) => matchesSeason(winterSeason, wp as CollectionEntry<'wallpapers'>)
      : undefined,
    matchesQuietLuxury: quietLuxuryCollection
      ? (wp) => matchesCollection(quietLuxuryCollection, wp as CollectionEntry<'wallpapers'>)
      : undefined,
  });

  const items = filtered
    .map((wp) => ({ wp, pinRel: `/wallpapers/${wp.id}/pin.jpg` }))
    .filter(({ pinRel }) => mediaFileExists(pinRel))
    .slice(0, PINTEREST_FEED_LIMIT)
    .map(({ wp, pinRel }) => ({ wp, pinSizeBytes: mediaFileSize(pinRel) }));

  const liveCollectionSlugs = new Set(liveCollections(wallpapers).map((c) => c.slug));
  const resolvedFeed: PinterestFeedDefinition = {
    ...feed,
    channelPath: resolvePinterestChannelPath(feed, liveCollectionSlugs),
  };

  const xml = renderPinterestFeedXml({
    siteName: SITE.name,
    baseUrl,
    feed: resolvedFeed,
    items,
    resolvePinUrl: (wp) => new URL(img(`/wallpapers/${wp.id}/pin.jpg`), `${baseUrl}/`).href,
  });

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
