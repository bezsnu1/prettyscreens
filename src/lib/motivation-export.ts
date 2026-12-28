import {
  MAX_IMAGE_EDGE_PX,
  MAX_IMAGE_TOTAL_PIXELS,
  sanitizeDownloadFilename,
} from './tool-hardening.ts';

const DEFAULT_EXPORT_SIZE: [number, number] = [1290, 2796];
const MIN_EXPORT_EDGE_PX = 640;

function isSafeExportPair(w: number, h: number): boolean {
  return (
    Number.isFinite(w) &&
    Number.isFinite(h) &&
    w >= MIN_EXPORT_EDGE_PX &&
    h >= MIN_EXPORT_EDGE_PX &&
    w <= MAX_IMAGE_EDGE_PX &&
    h <= MAX_IMAGE_EDGE_PX &&
    w * h <= MAX_IMAGE_TOTAL_PIXELS
  );
}

/**
 * Safely parses an export resolution string ("auto" or "WxH") with strict Canvas bounds.
 */
export function parseExportDimensions(
  raw: string,
  auto: readonly [number, number],
): [number, number] {
  if (raw === 'auto') {
    const aw = Math.round(auto[0]);
    const ah = Math.round(auto[1]);
    return isSafeExportPair(aw, ah) ? [aw, ah] : [...DEFAULT_EXPORT_SIZE];
  }
  const match = /^(\d{3,5})x(\d{3,5})$/i.exec(String(raw ?? '').trim());
  if (!match) return [...DEFAULT_EXPORT_SIZE];
  const w = Number(match[1]);
  const h = Number(match[2]);
  return isSafeExportPair(w, h) ? [w, h] : [...DEFAULT_EXPORT_SIZE];
}

/**
 * Strips ASCII control characters, collapses whitespace, and enforces HTML maxlength on URL-restored text.
 */
export function sanitizeGoalText(raw: string | null | undefined, maxLen: number): string {
  const limit = Math.max(0, Math.floor(maxLen));
  return String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit)
    .trim();
}

export interface YearProgressMetrics {
  totalDays: number;
  dayIndex: number;
  passedDays: number;
  remainingDays: number;
  percent: number;
  monthDays: number[];
  statusLabel: string;
}

/**
 * Computes DST-safe UTC year-progress metrics and per-month day counts (including leap years).
 */
export function computeYearProgressMetrics(year: number, now: Date = new Date()): YearProgressMetrics {
  const startMs = Date.UTC(year, 0, 1);
  const totalDays = Math.round((Date.UTC(year + 1, 0, 1) - startMs) / 86_400_000);
  const todayMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const dayIndex = Math.round((todayMs - startMs) / 86_400_000);
  const passedDays = Math.max(0, Math.min(totalDays, dayIndex));
  const remainingDays = totalDays - passedDays;
  const percent = Math.round((passedDays / totalDays) * 100);
  const monthDays = Array.from({ length: 12 }, (_, m) => new Date(Date.UTC(year, m + 1, 0)).getUTCDate());
  const statusLabel =
    dayIndex < 0
      ? `${totalDays} days ahead`
      : dayIndex >= totalDays
        ? 'Complete'
        : `${percent}% gone · ${remainingDays} days left`;

  return {
    totalDays,
    dayIndex,
    passedDays,
    remainingDays,
    percent,
    monthDays,
    statusLabel,
  };
}

const PACK_SLOTS = ['desktop', 'panorama', 'phone'] as const;

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
};

const VALID_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif']);

/**
 * Builds a traversal-safe, query-free ZIP entry filename for multi-device setup pack downloads.
 */
export function buildPackZipEntryName(
  index: number,
  rawUrl: string,
  contentType?: string | null,
): string {
  const slot = PACK_SLOTS[index] ?? `screen-${index + 1}`;
  const cleanPath = String(rawUrl ?? '').split(/[?#]/, 1)[0];
  const segment = cleanPath.split('/').filter(Boolean).pop() || 'wallpaper';

  const extMatch = /\.([a-z0-9]+)$/i.exec(segment);
  const rawExt = extMatch ? extMatch[1].toLowerCase() : '';
  const mimeKey = String(contentType ?? '')
    .split(';', 1)[0]
    .trim()
    .toLowerCase();

  let ext = '';
  if (rawExt && VALID_IMAGE_EXTS.has(rawExt)) {
    ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  } else if (MIME_TO_EXT[mimeKey]) {
    ext = MIME_TO_EXT[mimeKey];
  } else {
    ext = 'jpg';
  }

  const stem = sanitizeDownloadFilename(segment, 'wallpaper');
  return `${slot}-${stem}.${ext}`;
}
