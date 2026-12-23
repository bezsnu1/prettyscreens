import fs from 'node:fs';
import path from 'node:path';
import type { APIRoute } from 'astro';
import { SITE } from '../../site.config.mjs';
import { getWallpapers, img } from '../../lib/utils';
import { dailyIndex, dailyOrder, epochDay, motivationItems } from '../../lib/motivation';

export const escapeXml = (str: string) =>
  str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export const buildMotivationRssDescription = (image: string, title: string, description: string) => {
  const safeAlt = title.replace(/"/g, '');
  return escapeXml(`<p><img src="${image}" alt="${safeAlt}" width="600" /></p><p>${description}</p>`);
};

const publicFileSize = (relPath: string): number => {
  try {
    return fs.statSync(path.join(process.cwd(), 'public', relPath.replace(/^\/+/, ''))).size;
  } catch {
    return 0;
  }
};

// Daily motivation feed: one item per day for the last 14 days, using the same pick as
// "Today's motivation" on /motivation/. The site rebuilds several times a day, so it stays current.
export const GET: APIRoute = async ({ site }) => {
  const baseUrl = site ? site.href.replace(/\/$/, '') : SITE.url.replace(/\/$/, '');
  const items = dailyOrder(motivationItems(await getWallpapers()));
  const today = epochDay(new Date());

  const itemsXml = Array.from({ length: Math.min(14, items.length) }, (_, k) => today - k)
    .map((day) => {
      const wp = items[dailyIndex(day, items.length)];
      const d = wp.data;
      const date = new Date(day * 86400000);
      const link = `${baseUrl}/wallpaper/${wp.id}/`;
      const image = new URL(img(d.preview), `${baseUrl}/`).href;
      const bytes = publicFileSize(d.preview);
      const label = date.toISOString().slice(0, 10);
      return `    <item>
      <title>${escapeXml(`Today's motivation, ${label}: ${d.title}`)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="false">${escapeXml(`${link}#${label}`)}</guid>
      <pubDate>${new Date(date.getTime() + 6 * 3600000).toUTCString()}</pubDate>
      <description>${buildMotivationRssDescription(image, d.title, d.description)}</description>
      <enclosure url="${escapeXml(image)}" type="image/webp" length="${bytes}" />
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`Today's motivation – ${SITE.name}`)}</title>
    <link>${escapeXml(baseUrl)}/motivation/</link>
    <description>One motivational wallpaper a day: a short quote set in clean type, free for phone and desktop.</description>
    <language>en-us</language>
    <ttl>720</ttl>
    <atom:link href="${escapeXml(baseUrl)}/motivation/rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
