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

  // Emit one canonical high-resolution <image:loc> per wallpaper (matching ImageObject.contentUrl and <img> srcset)
  // so Googlebot-Image consolidates image signals instead of splitting between primaryDl and generic preview.webp.
  const urlsXml = wallpapers
    .map((wp) => {
      const d = wp.data;
      const pageUrl = `${baseUrl}/wallpaper/${wp.id}/`;
      const primaryDl = pickPrimaryImageDownload(d) ?? d.downloads[0];
      const canonicalFile = primaryDl?.file || d.preview;
      if (!canonicalFile) return '';
      const loc = new URL(img(canonicalFile), `${baseUrl}/`).href;
      return `  <url>
    <loc>${escapeXml(pageUrl)}</loc>
    <image:image>
      <image:loc>${escapeXml(loc)}</image:loc>
    </image:image>
  </url>`;
    })
    .filter(Boolean)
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
