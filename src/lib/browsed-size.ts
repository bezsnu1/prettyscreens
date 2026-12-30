/**
 * Remembers the size a visitor was browsing. A click on a picture at /resolution/2560x1600/ opens the
 * wallpaper page with 2560×1600 already selected, and it stays selected while they move from one
 * wallpaper page to the next. The Steam Deck page works the same way with 1280×800.
 * Any other way in (home, search, Google) forgets it.
 */
export interface Size {
  w: number;
  h: number;
}

export const BROWSED_SIZE_KEY = 'ps-browsed-size';

const parseSize = (value: string | null | undefined): Size | null => {
  const m = /^(\d{3,4})x(\d{3,4})$/.exec(value ?? '');
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
};

/** Size to preselect, from the previous page's address and the size stored in this tab. */
export function resolveBrowsedSize(referrer: string, origin: string, stored: string | null): Size | null {
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  const fromPage = /^\/resolution\/(\d+x\d+)\/?$/.exec(url.pathname);
  if (fromPage) return parseSize(fromPage[1]);
  if (/^\/devices\/steam-deck\/?$/.test(url.pathname)) return { w: 1280, h: 800 };
  return url.pathname.startsWith('/wallpaper/') ? parseSize(stored) : null;
}

/**
 * Select value for that size: the ready file when there is one, else a cut from the largest file.
 * Null when the cut would be visibly enlarged or would turn a wide picture upright (or the reverse).
 */
export function browsedSizeOption(files: { value: string; w: number; h: number }[], size: Size): string | null {
  const exact = files.find((f) => f.w === size.w && f.h === size.h);
  if (exact) return exact.value;
  const largest = [...files].sort((a, b) => b.w * b.h - a.w * a.h)[0];
  if (!largest || largest.w > largest.h !== size.w > size.h) return null;
  return Math.max(size.w / largest.w, size.h / largest.h) <= 1.02 ? `crop:${size.w}x${size.h}` : null;
}
