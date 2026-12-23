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

const SHARED_DISALLOW = [
  'Disallow: /create/?*',
  'Disallow: /motivation/create/?*',
  'Disallow: /home-more/',
  'Disallow: /cards-all/',
  'Disallow: /api/',
].join('\n');

const blockFor = (agent: string) => `User-agent: ${agent}\nAllow: /\n${SHARED_DISALLOW}`;

export const GET: APIRoute = ({ site }) => {
  const blocks = [blockFor('*'), blockFor('Googlebot-Image'), ...AI_SEARCH_BOTS.map(blockFor)].join('\n\n');
  const body =
    `${blocks}\n\n` +
    `Sitemap: ${new URL('/sitemap-index.xml', site).href}\n` +
    `Sitemap: ${new URL('/sitemap-images.xml', site).href}\n`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
