// Every background of the wallpaper maker. The maker pages carry only the first few inline, so their
// HTML does not grow with the catalogue; scripts/maker.ts fetches this when more are needed.
import { makerSources } from '../lib/maker-sources';

export async function GET() {
  return new Response(JSON.stringify(await makerSources()), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
