import type { APIRoute } from 'astro';
import { SITE } from '../site.config.mjs';
import { getWallpapers, img } from '../lib/utils';
import { pickPrimaryImageDownload } from '../lib/image-seo';

const escapeXml = (str: string) =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = site ? site.href.replace(/\/$/, '') : SITE.url.replace(/\/$/, '');
  const wallpapers = await getWallpapers();

  // Emit clean <image:loc> entries for both the primary full download and rendered preview.webp
  // (Google deprecated <image:title> and <image:caption> in XML sitemaps in Aug 2022; titles/alts live in HTML & ImageObject).
  const urlsXml = wallpapers
    .map((wp) => {
      const d = wp.data;
      const pageUrl = `${baseUrl}/wallpaper/${wp.id}/`;
      const primaryDl = pickPrimaryImageDownload(d) ?? d.downloads[0];
      const locs = [...new Set([primaryDl?.file, d.preview].filter(Boolean))].map(
        (file) => new URL(img(file as string), `${baseUrl}/`).href,
      );
      const imgBlocks = locs
        .map(
          (loc) => `    <image:image>
      <image:loc>${escapeXml(loc)}</image:loc>
    </image:image>`,
        )
        .join('\n');
      return `  <url>
    <loc>${escapeXml(pageUrl)}</loc>
${imgBlocks}
  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlsXml}
</urlset>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
