// Shared client-side security, file validation, XSS sanitization, ObjectURL lifecycle,
// and Canvas performance helpers used across all 13 PrettyScreens browser tools.

export const MAX_LOCAL_IMAGE_BYTES = 25 * 1024 * 1024; // 25 MB hard cap to prevent browser OOM / DoS
export const MAX_IMAGE_EDGE_PX = 16384;
export const MAX_IMAGE_TOTAL_PIXELS = 80_000_000; // 80 MP decompression-bomb guard
export const SAFE_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/avif,image/gif';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/avif',
  'image/gif',
]);

const ALLOWED_IMAGE_EXT_RE = /\.(png|jpe?g|webp|avif|gif)$/i;
const BLOCKED_SVG_RE = /\.svgz?$/i;

export interface FileLike {
  name: string;
  type: string;
  size: number;
}

export type FileValidationResult =
  | { ok: true; safeName: string }
  | { ok: false; code: 'missing' | 'svg' | 'mime' | 'empty' | 'too_large'; reason: string };

/**
 * Escapes all 5 HTML special characters (&, <, >, ", ') for safe template interpolation.
 */
export function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Reads URL parameters preferring `#hash` (so tool deep-links never generate crawlable query URLs)
 * with full fallback to `?search` for backward compatibility with existing bookmarks and shares.
 */
export function readHashOrSearchParams(
  loc: { hash?: string; search?: string } = typeof location !== 'undefined' ? location : { hash: '', search: '' },
): URLSearchParams {
  const rawSearch = loc.search ? (loc.search.startsWith('?') ? loc.search.slice(1) : loc.search) : '';
  const merged = new URLSearchParams(rawSearch);
  const rawHash = loc.hash ? (loc.hash.startsWith('#') ? loc.hash.slice(1) : loc.hash) : '';
  if (rawHash && rawHash.includes('=')) {
    const hashParams = new URLSearchParams(rawHash);
    for (const [k, v] of hashParams.entries()) {
      merged.set(k, v);
    }
  }
  return merged;
}

/**
 * Strictly validates a wallpaper/preset slug from URL parameters (#slug=, #bg=, #preset= or legacy ?*).
 * Rejects XSS payloads, path traversal, protocol prefixes, whitespace, and oversized strings.
 */
export function sanitizeSlugParam(raw: unknown, maxLen = 120): string {
  const s = String(raw ?? '').trim();
  if (!s || s.length > maxLen) return '';
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(s)) return '';
  return s.toLowerCase();
}

/**
 * Sanitizes a free-text display label passed via URL query params (?label=) or local filename.
 * Strips control chars and HTML/quote metacharacters to guarantee zero XSS or attribute breakout.
 */
export function sanitizeLabelParam(raw: unknown, maxLen = 28, fallback = ''): string {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F<>`"'\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
    .trim();
  return cleaned || fallback;
}

/**
 * Parses and clamps a numeric pixel dimension from untrusted URL parameters (?w=, ?h=).
 */
export function sanitizePixelDimParam(raw: unknown, fallback: number, min = 320, max = 11520): number {
  const str = String(raw ?? '').trim();
  if (!/^\d{1,6}(\.\d+)?$/.test(str)) return fallback;
  const num = Number(str);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

/**
 * Validates URLs before writing them into href/src attributes.
 * Blocks javascript:, data:, vbscript:, and protocol-relative //evil.com URLs.
 */
export function sanitizeSafeUrl(raw: unknown, options: { allowBlob?: boolean } = {}): string {
  const s = String(raw ?? '').trim();
  if (!s || /[\u0000-\u001F\u007F]/.test(s)) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  if (/^https?:\/\//i.test(s)) return s;
  if (options.allowBlob && /^blob:/i.test(s)) return s;
  return '';
}

/**
 * Sanitizes a download filename stem so local filenames cannot inject path separators or control chars.
 */
export function sanitizeDownloadFilename(raw: unknown, fallback = 'wallpaper'): string {
  const stem = String(raw ?? '')
    .replace(/\.[^./\\]+$/, '')
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
    .slice(0, 80);
  return stem || fallback;
}

/**
 * Validates a locally uploaded image file before calling URL.createObjectURL().
 * Blocks SVG (image/svg+xml), non-raster files, empty files, and >25 MB DoS payloads.
 */
export function validateLocalImageFile(
  file: FileLike | null | undefined,
  maxBytes = MAX_LOCAL_IMAGE_BYTES,
): FileValidationResult {
  if (!file) {
    return { ok: false, code: 'missing', reason: 'No image file was selected.' };
  }
  const mime = String(file.type || '').trim().toLowerCase();
  const name = String(file.name || '').trim();

  if (mime === 'image/svg+xml' || BLOCKED_SVG_RE.test(name)) {
    return {
      ok: false,
      code: 'svg',
      reason: 'SVG files are blocked for security. Please upload a raster PNG, JPG, WebP, or AVIF image.',
    };
  }

  const mimeAllowed = mime ? ALLOWED_IMAGE_MIME_TYPES.has(mime) : ALLOWED_IMAGE_EXT_RE.test(name);
  if (!mimeAllowed) {
    return {
      ok: false,
      code: 'mime',
      reason: 'Unsupported file type. Please choose a PNG, JPG, WebP, or AVIF image.',
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, code: 'empty', reason: 'That image file appears to be empty.' };
  }

  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      code: 'too_large',
      reason: `Image is too large (max ${mb} MB) to process safely in the browser.`,
    };
  }

  const safeName = sanitizeLabelParam(name, 80, 'local-image');
  return { ok: true, safeName };
}

/**
 * Guards decoded HTMLImageElement dimensions against decompression bombs before Canvas allocation.
 */
export function validateDecodedImageDimensions(
  width: number,
  height: number,
  maxEdge = MAX_IMAGE_EDGE_PX,
  maxPixels = MAX_IMAGE_TOTAL_PIXELS,
): { ok: true } | { ok: false; reason: string } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { ok: false, reason: 'Image has invalid dimensions.' };
  }
  if (width > maxEdge || height > maxEdge || width * height > maxPixels) {
    return {
      ok: false,
      reason: `Image resolution (${width}×${height}) exceeds the safe browser Canvas limit (${Math.round(maxPixels / 1_000_000)} MP).`,
    };
  }
  return { ok: true };
}

/** Resolve only a fully decoded file of the requested size. Never substitute a thumbnail. */
export async function loadVerifiedImage(url: string, width: number, height: number): Promise<HTMLImageElement | null> {
  const src = sanitizeSafeUrl(url);
  if (!src || !validateDecodedImageDimensions(width, height).ok) return null;
  const image = new Image();
  image.crossOrigin = 'anonymous';
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Image load failed'));
      image.src = src;
    });
    await image.decode();
    return image.complete && image.naturalWidth === width && image.naturalHeight === height ? image : null;
  } catch {
    return null;
  } finally {
    image.onload = image.onerror = null;
  }
}

/**
 * Zero-leak ObjectURL lifecycle tracker for single-slot or multi-slot local uploads.
 * Automatically revokes replaced URLs immediately and cleans everything on pagehide/beforeunload.
 */
export interface ObjectUrlManager {
  /** Creates a new upload ObjectURL for a named slot, revoking any previous URL in that slot. */
  replace(file: Blob, slot?: string): string;
  /**
   * Stages a new ObjectURL for a named slot without revoking the currently committed URL yet.
   * Any earlier staged (uncommitted) URL in the same slot is revoked immediately.
   * Call `commit(url, slot)` after decoding succeeds, or `discard(url, slot)` on failure.
   */
  stage(file: Blob, slot?: string): string;
  /** Promotes a staged ObjectURL to active for the slot and revokes the previous committed URL. */
  commit(url: string, slot?: string): void;
  /** Revokes a failed or superseded staged ObjectURL while leaving the committed URL intact. */
  discard(url: string, slot?: string): void;
  /** Explicitly revokes one slot's committed and staged ObjectURLs. */
  revokeSlot(slot?: string): void;
  /** Revokes all tracked ObjectURLs (call on pagehide / beforeunload). */
  revokeAll(): void;
}

export function createObjectUrlManager(): ObjectUrlManager {
  const committed = new Map<string, string>();
  const staged = new Map<string, string>();

  const revokeUrl = (url: string) => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* ignore already-revoked URLs */
    }
  };

  const manager: ObjectUrlManager = {
    replace(file: Blob, slot = 'default'): string {
      const prevStaged = staged.get(slot);
      if (prevStaged) {
        revokeUrl(prevStaged);
        staged.delete(slot);
      }
      const prev = committed.get(slot);
      if (prev) revokeUrl(prev);
      const next = URL.createObjectURL(file);
      committed.set(slot, next);
      return next;
    },
    stage(file: Blob, slot = 'default'): string {
      const prevStaged = staged.get(slot);
      if (prevStaged) {
        revokeUrl(prevStaged);
        staged.delete(slot);
      }
      const next = URL.createObjectURL(file);
      staged.set(slot, next);
      return next;
    },
    commit(url: string, slot = 'default'): void {
      if (staged.get(slot) === url) {
        staged.delete(slot);
      }
      const prev = committed.get(slot);
      if (prev && prev !== url) {
        revokeUrl(prev);
      }
      committed.set(slot, url);
    },
    discard(url: string, slot = 'default'): void {
      if (staged.get(slot) === url) {
        staged.delete(slot);
      }
      if (committed.get(slot) !== url) {
        revokeUrl(url);
      }
    },
    revokeSlot(slot = 'default'): void {
      const prevStaged = staged.get(slot);
      if (prevStaged) {
        revokeUrl(prevStaged);
        staged.delete(slot);
      }
      const prev = committed.get(slot);
      if (prev) {
        revokeUrl(prev);
        committed.delete(slot);
      }
    },
    revokeAll(): void {
      for (const u of staged.values()) revokeUrl(u);
      staged.clear();
      for (const u of committed.values()) revokeUrl(u);
      committed.clear();
    },
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => manager.revokeAll());
  }

  return manager;
}

const pendingDownloadUrls = new Map<string, ReturnType<typeof setTimeout>>();
let downloadCleanupBound = false;

/**
 * Immediately revokes all pending temporary Blob URLs created by `triggerSafeBlobDownload`.
 */
export function revokePendingDownloadUrls(): void {
  for (const [url, timer] of pendingDownloadUrls.entries()) {
    clearTimeout(timer);
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* noop */
    }
  }
  pendingDownloadUrls.clear();
}

/**
 * Creates a safe download anchor for a Blob and guarantees URL.revokeObjectURL runs afterward
 * (both on timer expiry and on `pagehide`, even if clicking the anchor throws).
 */
export function triggerSafeBlobDownload(blob: Blob, filename: string, revokeDelayMs = 5000): void {
  if (!downloadCleanupBound && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    downloadCleanupBound = true;
    window.addEventListener('pagehide', revokePendingDownloadUrls);
  }
  const url = URL.createObjectURL(blob);
  const timer = setTimeout(() => {
    pendingDownloadUrls.delete(url);
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* noop */
    }
  }, revokeDelayMs);
  pendingDownloadUrls.set(url, timer);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  try {
    document.body.appendChild(a);
    a.click();
  } finally {
    a.remove();
  }
}

/**
 * Coalesces rapid slider / pointermove / wheel callbacks into at most 1 render per animation frame.
 */
export function createRafScheduler(fn: () => void): { schedule: () => void; cancel: () => void } {
  let rafId = 0;
  return {
    schedule() {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        fn();
      });
    },
    cancel() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
  };
}

/**
 * Yields one browser paint frame so status updates and disabled buttons paint before heavy Canvas work.
 */
export function yieldToMain(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => window.setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 0);
    }
  });
}

/**
 * Immediately releases backing-store RAM of an offscreen HTMLCanvasElement.
 */
export function releaseCanvas(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}
