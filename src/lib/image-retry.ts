/**
 * Loads a wallpaper image again when its first request dies (dropped connection, or the service worker
 * stopping mid-request). Browsers never retry a failed <img> themselves, so the card would stay empty.
 */
export const RETRY_DELAYS_MS = [800, 4000];

type Img = Pick<HTMLImageElement, 'complete' | 'naturalWidth' | 'currentSrc' | 'src' | 'isConnected'>;

const isWallpaperUrl = (url: string): boolean => /\/wallpapers\/[^?#]+\.(?:avif|webp|jpe?g|png)(?:[?#]|$)/i.test(url);

/** True for an image that finished without any pixels; images still waiting to lazy-load do not count. */
export const hasFailed = (img: Img): boolean =>
  img.complete && img.naturalWidth === 0 && isWallpaperUrl(img.currentSrc || '');

export function createImageRetry(wait: (run: () => void, ms: number) => void) {
  const tries = new WeakMap<object, number>();
  return (img: Img): boolean => {
    if (!isWallpaperUrl(img.currentSrc || img.src || '')) return false;
    const n = tries.get(img) ?? 0;
    if (n >= RETRY_DELAYS_MS.length) return false;
    tries.set(img, n + 1);
    wait(() => {
      // Assigning the same address restarts the load, also for the <source> picked inside a <picture>.
      if (img.isConnected && hasFailed(img)) img.src = img.src;
    }, RETRY_DELAYS_MS[n]);
    return true;
  };
}

export function installImageRetry(doc: Document = document): void {
  const retry = createImageRetry((run, ms) => {
    window.setTimeout(() => {
      if (navigator.onLine === false) window.addEventListener('online', run, { once: true });
      else run();
    }, ms);
  });
  // "error" does not bubble, so listen in the capture phase.
  doc.addEventListener('error', (e) => e.target instanceof HTMLImageElement && retry(e.target), true);
  // Images that failed before this script ran.
  for (const img of doc.images) if (hasFailed(img)) retry(img);
}
