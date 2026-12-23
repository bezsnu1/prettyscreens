import fs from 'node:fs';
import path from 'node:path';
import type { APIRoute } from 'astro';
import { SITE } from '../site.config.mjs';
import { getBrowseWallpapers, img } from '../lib/utils';

const escapeXml = (str: string) =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const publicFileSize = (relPath: string): number => {
  try {
    return fs.statSync(path.join(process.cwd(), 'public', relPath.replace(/^\/+/, ''))).size;
  } catch {
    return 0;
  }
};

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = site ? site.href.replace(/\/$/, '') : SITE.url.replace(/\/$/, '');
  const wallpapers = await getBrowseWallpapers();

  const itemsXml = wallpapers
    .slice(0, 50)
    .map((wp) => {
      const d = wp.data;
      const link = `${baseUrl}/wallpaper/${wp.id}/`;
      const thumbUrl = new URL(img(d.thumb), `${baseUrl}/`).href;
      const bytes = publicFileSize(d.thumb);
      return `    <item>
      <title>${escapeXml(d.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${d.added.toUTCString()}</pubDate>
      <category>${escapeXml(d.category)}</category>
      <description>${escapeXml(d.description)}</description>
      <enclosure url="${escapeXml(thumbUrl)}" type="image/webp" length="${bytes}" />
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE.name)}</title>
    <link>${escapeXml(baseUrl)}/</link>
    <description>${escapeXml(SITE.description)}</description>
    <language>en-us</language>
    <atom:link href="${escapeXml(baseUrl)}/rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
