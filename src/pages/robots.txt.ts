import type { APIRoute } from 'astro';

const AI_SEARCH_BOTS = [
  'OAI-SearchBot',
  'GPTBot',
  'ChatGPT-User',
  'PerplexityBot',
  'ClaudeBot',
  'Claude-SearchBot',
  'Google-Extended',
  'Applebot-Extended',
];

export const GET: APIRoute = ({ site }) => {
  const aiRules = AI_SEARCH_BOTS.map((bot) => `User-agent: ${bot}\nAllow: /`).join('\n\n');
  const body =
    `User-agent: *\nAllow: /\nDisallow: /create/?*\nDisallow: /motivation/create/?*\n\n` +
    `User-agent: Googlebot-Image\nAllow: /\n\n${aiRules}\n\n` +
    `Sitemap: ${new URL('/sitemap-index.xml', site).href}\n` +
    `Sitemap: ${new URL('/sitemap-images.xml', site).href}\n`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
