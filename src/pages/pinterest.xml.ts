// RSS 2.0 feed for Pinterest's "auto-publish from RSS": the vertical 1000x1500 pin image of the
// newest wallpapers. Kept apart from /rss.xml, whose small thumbnails suit feed readers.
import { mediaFileExists, mediaFileSize } from '../lib/media-manifest';
import type { APIRoute } from 'astro';
import { SITE } from '../site.config.mjs';
import { getWallpapers, img } from '../lib/utils';
import { buildPinterestPinMeta, escapeXml, filterMainPinterestWallpapers } from '../lib/pinterest-feeds';

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = site ? site.href.replace(/\/$/, '') : SITE.url.replace(/\/$/, '');
  const wallpapers = filterMainPinterestWallpapers(await getWallpapers());

  const itemsXml = wallpapers
    .map((wp) => ({ wp, pinRel: `/wallpapers/${wp.id}/pin.jpg` }))
    .filter(({ pinRel }) => mediaFileExists(pinRel))
    // Pinterest publishes at most 200 Pins a day from one feed.
    .slice(0, 200)
    .map(({ wp, pinRel }) => {
      const d = wp.data;
      const link = `${baseUrl}/wallpaper/${wp.id}/`;
      const meta = buildPinterestPinMeta(wp);
      const pinUrl = new URL(img(pinRel), `${baseUrl}/`).href;
      return `    <item>
      <title>${escapeXml(meta.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${d.added.toUTCString()}</pubDate>
      <description>${escapeXml(meta.description)}</description>
      <enclosure url="${escapeXml(pinUrl)}" type="image/jpeg" length="${mediaFileSize(pinRel)}" />
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`${SITE.name} – new wallpapers`)}</title>
    <link>${escapeXml(baseUrl)}/</link>
    <description>${escapeXml(SITE.description)}</description>
    <language>en-us</language>
    <atom:link href="${escapeXml(baseUrl)}/pinterest.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
