import type { APIRoute } from 'astro';
import { ADSENSE_CLIENT } from '../lib/utils';

export function buildAdsTxt(clientId: string): string {
  const trimmed = (clientId || '').trim();
  const match = trimmed.match(/^(?:ca-)?pub-(\d+)$/i);
  if (match) {
    return `google.com, pub-${match[1]}, DIRECT, f08c47fec0942fa0\n`;
  }
  return '# Authorized digital sellers will be published here once Google AdSense is enabled.\n';
}

export const GET: APIRoute = () => {
  return new Response(buildAdsTxt(ADSENSE_CLIENT), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
