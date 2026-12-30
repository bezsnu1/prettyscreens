declare global {
  interface Window {
    whToast?: (msg: string) => void;
    adsbygoogle?: unknown[];
  }
}

export const SAVED_KEY = 'wh_saved_wallpapers_v1';
export const RECENT_KEY = 'wh_recent_wallpapers_v1';
export const FOLDERS_KEY = 'wh_saved_folders_v1';
export const THEME_KEY = 'wh_theme_v1';
export const NO_TRACK_KEY = 'ps_no_track';

export interface SearchIndexItem {
  slug: string;
  title: string;
  description?: string;
  category: string;
  tags?: string[];
  orientation: 'landscape' | 'portrait' | 'square' | string;
  width: number;
  height: number;
  color: string;
  palette?: string[];
  oled?: number;
  family?: string;
  thumb: string;
  dl?: string;
  dlSize?: [number, number];
  tier?: string | null;
  date?: string;
  excludeFromHome?: boolean;
  code?: boolean;
  /** Season page slugs (winter, christmas, …) the picture belongs to. */
  seasons?: string[];
  /** Mood id (calm, cozy, …) to how clearly the picture has it; at most two. */
  moods?: Record<string, number>;
}

/** The default JPG can be cropped differently from the gallery image. */
export function quickDownloadSize(item: SearchIndexItem): string {
  const [width, height] = item.dlSize ?? [item.width, item.height];
  return `${width}×${height}`;
}

export interface DiscoverDownload {
  label: string;
  width: number;
  height: number;
  file: string;
}

export interface DiscoverFeedItem {
  id: string;
  title: string;
  url: string;
  thumb: string;
  color: string;
  palette?: string[];
  colorFamily?: string;
  preview?: string;
  width: number;
  height: number;
  orientation: 'landscape' | 'portrait' | 'square' | string;
  category: string;
  categoryLabel: string;
  tier: string;
  tags: string[];
  collections?: string[];
  added: string;
  downloads: DiscoverDownload[];
  /** preview.avif URL and its long side in px (used instead of a JPG when sharp enough) */
  previewAvif?: string;
  previewLong?: number;
  /** True when a sharper detail-2400.avif variant exists alongside preview.avif. */
  hasDetail2400?: boolean;
  /** Flat code art queued for retirement (docs/RETIRE_QUEUE.md): shown after everything else. */
  flat?: boolean;
  code?: boolean;
  /** Months (1–12) in which the picture is in season. */
  months?: number[];
  /** Widths of smaller hero-<w>.avif files next to previewAvif, ascending. */
  heroes?: number[];
  /** Niche wallpapers opted out of the default homepage wall & default /discover/ feed. */
  excludeFromHome?: boolean;
}

export function escHtml(s: unknown): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeHex(c: unknown, fallback = '#181818'): string {
  const s = String(c || '');
  return /^#[0-9a-f]{6}$/i.test(s) ? s : fallback;
}

export function readStringList(key: string): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function getSearchIndexUrl(): string {
  return (
    document.getElementById('search-page-form')?.getAttribute('data-index-url') ||
    document.documentElement.getAttribute('data-search-index') ||
    '/search-index.json'
  );
}

let indexPromise: Promise<SearchIndexItem[]> | null = null;

/**
 * The wallpaper index, loaded once per page for every feature that needs it.
 * One retry for a dropped connection; a failure is not kept, so the next action tries again.
 */
export function fetchSearchIndex(): Promise<SearchIndexItem[]> {
  if (!indexPromise) {
    const load = () =>
      fetch(getSearchIndexUrl()).then((r) => {
        if (!r.ok) throw new Error('Failed to load index');
        return r.json() as Promise<SearchIndexItem[]>;
      });
    indexPromise = load().catch(() => new Promise((resolve) => setTimeout(resolve, 800)).then(load));
    indexPromise.catch(() => (indexPromise = null));
  }
  return indexPromise;
}

/** The visitor's screen as set early in Base.astro: 'phone', 'desktop', 'ultrawide', 'dual' or ''. */
export function visitorScreen(): string {
  const root = document.documentElement;
  return root.getAttribute('data-home-screen') || root.getAttribute('data-screen-profile') || '';
}

export interface TrackingEnv {
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  webdriver?: boolean;
  search?: string;
}

/** Sync ?qa=1 / ?qa=0 opt-out flag and return true when QA or automated browsers must not be tracked. */
export function shouldSkipTracking(env?: TrackingEnv): boolean {
  const search = env !== undefined ? (env.search ?? '') : typeof location !== 'undefined' ? location.search : '';
  const storage =
    env !== undefined
      ? env.storage
      : (() => {
          try {
            return typeof localStorage !== 'undefined' ? localStorage : null;
          } catch {
            return null;
          }
        })();
  const webdriver = env !== undefined ? Boolean(env.webdriver) : typeof navigator !== 'undefined' && navigator.webdriver === true;

  let qa: string | null = null;
  try {
    if (search) qa = new URLSearchParams(search).get('qa');
  } catch {}

  try {
    if (qa === '1') storage?.setItem(NO_TRACK_KEY, '1');
    else if (qa === '0') storage?.removeItem(NO_TRACK_KEY);
    if (storage?.getItem(NO_TRACK_KEY) === '1') return true;
  } catch {}

  return qa === '1' || webdriver;
}

export type HitEvent = 'download' | 'save';

const HIT_DEDUPE_KEY = 'ps_hit_seen_v1';
const sentHitPairs = new Set<string>();

function hasSentHitPair(pairKey: string): boolean {
  if (sentHitPairs.has(pairKey)) return true;
  try {
    if (typeof sessionStorage !== 'undefined') {
      const raw = sessionStorage.getItem(HIT_DEDUPE_KEY);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.includes(pairKey)) {
          sentHitPairs.add(pairKey);
          return true;
        }
      }
    }
  } catch {}
  return false;
}

function markSentHitPair(pairKey: string): void {
  sentHitPairs.add(pairKey);
  try {
    if (typeof sessionStorage !== 'undefined') {
      const raw = sessionStorage.getItem(HIT_DEDUPE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
      if (!list.includes(pairKey)) {
        list.push(pairKey);
        sessionStorage.setItem(HIT_DEDUPE_KEY, JSON.stringify(list.slice(-120)));
      }
    }
  } catch {}
}

/** Clears in-memory and session hit deduplication state (used in unit tests). */
export function resetTrackHitDedupe(): void {
  sentHitPairs.clear();
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(HIT_DEDUPE_KEY);
  } catch {}
}

export function trackHit(slug: string, event: HitEvent, variant = ''): void {
  try {
    // Branch previews and local builds intentionally have no analytics database.
    if (location.hostname !== 'prettyscreens.com' && location.hostname !== 'www.prettyscreens.com') return;
    if (shouldSkipTracking()) return;
    if (!slug || !/^[a-z0-9-]{2,120}$/.test(slug)) return;
    const pairKey = `${event}:${slug}`;
    if (hasSentHitPair(pairKey)) return;
    markSentHitPair(pairKey);
    const devPrefix =
      typeof window !== 'undefined' && window.matchMedia?.('(max-width: 820px), (pointer: coarse)').matches ? 'm' : 'd';
    const rawVar = variant.trim().toLowerCase();
    const tagged = event === 'download' ? `${devPrefix}:${rawVar || 'original'}` : rawVar;
    const cleanVariant = tagged.slice(0, 40);
    const payload = cleanVariant ? JSON.stringify({ slug, event, variant: cleanVariant }) : JSON.stringify({ slug, event });
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const ok = navigator.sendBeacon('/api/hit', new Blob([payload], { type: 'application/json' }));
      if (ok) return;
    }
    if (typeof fetch === 'function') {
      void fetch('/api/hit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
        credentials: 'omit',
      }).catch(() => {});
    }
  } catch {}
}
