// RSS 2.0 feed for Pinterest's "auto-publish from RSS": the vertical 1000x1500 pin image of the
// newest wallpapers. Kept apart from /rss.xml, whose small thumbnails suit feed readers.
import fs from 'node:fs';
import path from 'node:path';
import type { APIRoute } from 'astro';
import { SITE } from '../site.config.mjs';
import { getWallpapers } from '../lib/utils';
import { filterMainPinterestWallpapers } from '../lib/pinterest-feeds';

const escapeXml = (str: string) =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = site ? site.href.replace(/\/$/, '') : SITE.url.replace(/\/$/, '');
  const wallpapers = filterMainPinterestWallpapers(await getWallpapers());

  const itemsXml = wallpapers
    .map((wp) => ({ wp, file: path.join(process.cwd(), 'public', 'wallpapers', wp.id, 'pin.jpg') }))
    .filter(({ file }) => fs.existsSync(file))
    // Pinterest publishes at most 200 Pins a day from one feed.
    .slice(0, 200)
    .map(({ wp, file }) => {
      const d = wp.data;
      const link = `${baseUrl}/wallpaper/${wp.id}/`;
      const device = d.orientation === 'portrait' ? 'phone' : 'desktop';
      return `    <item>
      <title>${escapeXml(`${d.title} – ${device} wallpaper`)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${d.added.toUTCString()}</pubDate>
      <description>${escapeXml(d.description)}</description>
      <enclosure url="${escapeXml(`${baseUrl}/wallpapers/${wp.id}/pin.jpg`)}" type="image/jpeg" length="${fs.statSync(file).size}" />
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
