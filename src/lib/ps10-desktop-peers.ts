import { curateOrder, RETIRED, type WallpaperEntry } from './utils';
import { matchResolution, RESOLUTIONS } from './resolutions';
import { allocatePs10DesktopPeers, type Ps10DesktopPeerPath } from './ps10-hubs';

const peerOrderCache = new WeakMap<WallpaperEntry[], Record<Ps10DesktopPeerPath, WallpaperEntry[]>>();

function getResolutionOrThrow(slug: string) {
  const found = RESOLUTIONS.find((r) => r.slug === slug);
  if (!found) throw new Error(`Missing resolution definition for ${slug}`);
  return found;
}

/**
 * Computes (and caches per browse array) the coordinated PS-10 gallery ordering
 * for the 4 desktop peer hubs: /resolution/3840x2160/, /resolution/2560x1440/,
 * /resolution/2560x1600/, and /mac/.
 */
export function getPs10DesktopPeerOrder(
  route: Ps10DesktopPeerPath,
  allBrowse: WallpaperEntry[],
): WallpaperEntry[] {
  let cached = peerOrderCache.get(allBrowse);
  if (!cached) {
    const macPool = curateOrder(
      allBrowse.filter((w) => w.data.orientation === 'landscape' && w.data.width >= 3000),
    );
    cached = allocatePs10DesktopPeers(
      {
        '/resolution/3840x2160/': matchResolution(allBrowse, getResolutionOrThrow('3840x2160')),
        '/resolution/2560x1440/': matchResolution(allBrowse, getResolutionOrThrow('2560x1440')),
        '/resolution/2560x1600/': matchResolution(allBrowse, getResolutionOrThrow('2560x1600')),
        '/mac/': macPool,
      },
      RETIRED,
    );
    peerOrderCache.set(allBrowse, cached);
  }
  return cached[route];
}
