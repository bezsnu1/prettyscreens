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
  'Disallow: /tools/*?*',
  'Disallow: /calendar/?*',
  'Disallow: /discover/?*',
  'Disallow: /search/?*',
  'Disallow: /home-more/',
  'Disallow: /cards-all/',
  'Disallow: /api/',
].join('\n');

const ADSENSE_BOTS = ['Mediapartners-Google', 'Google-Display-Ads-Bot'];

const blockFor = (agent: string) => `User-agent: ${agent}\nAllow: /\n${SHARED_DISALLOW}`;
const allowAllFor = (agent: string) => `User-agent: ${agent}\nAllow: /`;

export const GET: APIRoute = ({ site }) => {
  const blocks = [
    blockFor('*'),
    blockFor('Googlebot-Image'),
    ...ADSENSE_BOTS.map(allowAllFor),
    ...AI_SEARCH_BOTS.map(blockFor),
  ].join('\n\n');
  const body =
    `${blocks}\n\n` +
    `Sitemap: ${new URL('/sitemap-index.xml', site).href}\n` +
    `Sitemap: ${new URL('/sitemap-images.xml', site).href}\n`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
