import { sanitizeSafeUrl, validateDecodedImageDimensions } from './tool-hardening.ts';

export type SplitterBgRequest =
  | { kind: 'none' }
  | { kind: 'slug'; slug: string; raw: string; source: 'hash' | 'search' }
  | { kind: 'invalid'; raw: string; source: 'hash' | 'search'; reason: string };

export interface SplitterCatalogEntry {
  slug: string;
  title?: string;
  category?: string;
  tags?: string[];
  orientation?: string;
  thumb?: string;
  dl?: string;
  dlSize?: [number, number];
  width?: number;
  height?: number;
  code?: boolean;
}

export type SplitterBgErrorCode = 'invalid' | 'motivation' | 'unsupported' | 'not_found' | 'index_error';

export type SplitterBgResolution =
  | {
      ok: true;
      slug: string;
      title: string;
      fullUrl: string;
      previewUrl: string;
      width: number;
      height: number;
    }
  | {
      ok: false;
      code: SplitterBgErrorCode;
      retryable: boolean;
      reason: string;
    };

export type SplitterBgAsyncResult =
  | { stale: true }
  | ({ stale: false } & SplitterBgResolution);

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,119}$/i;

export const SPLITTER_BG_MESSAGES = {
  invalid: 'That wallpaper link isn’t supported. Choose a photo, pick another wallpaper, or load the default panorama.',
  motivation: 'Motivation quote wallpapers aren’t available in the monitor splitter. Choose another wallpaper or upload your own photo.',
  unsupported: 'That wallpaper isn’t supported in the multi-monitor splitter. Choose a wide wallpaper or upload your own photo.',
  notFound: 'That wallpaper isn’t available in the splitter. Choose another wallpaper, upload your own photo, or load the default panorama.',
  indexError: 'Could not load the wallpaper list. Try again, upload your own photo, or load the default panorama.',
  imageError: 'Could not load the requested wallpaper image. Try again, upload your own photo, or load the default panorama.',
} as const;

/**
 * Extracts explicit `#bg` or `?bg` background requests without silently discarding
 * malformed, empty, or unsupported values. `#bg` takes precedence over `?bg`.
 */
export function extractSplitterBgRequest(search: string, hash = ''): SplitterBgRequest {
  const cleanHash = (hash || '').startsWith('#') ? (hash || '').slice(1) : (hash || '');
  const cleanSearch = (search || '').startsWith('?') ? (search || '').slice(1) : (search || '');

  let source: 'hash' | 'search' | null = null;
  let rawValue = '';

  if (cleanHash) {
    if (cleanHash === 'bg') {
      source = 'hash';
      rawValue = '';
    } else if (cleanHash.includes('=')) {
      const hp = new URLSearchParams(cleanHash);
      if (hp.has('bg')) {
        source = 'hash';
        rawValue = hp.get('bg') ?? '';
      }
    }
  }

  if (!source && cleanSearch) {
    const sp = new URLSearchParams(cleanSearch);
    if (sp.has('bg')) {
      source = 'search';
      rawValue = sp.get('bg') ?? '';
    }
  }

  if (!source) return { kind: 'none' };

  const trimmed = rawValue.trim();
  if (!trimmed || !SLUG_RE.test(trimmed)) {
    return {
      kind: 'invalid',
      raw: trimmed,
      source,
      reason: SPLITTER_BG_MESSAGES.invalid,
    };
  }

  return {
    kind: 'slug',
    slug: trimmed.toLowerCase(),
    raw: trimmed,
    source,
  };
}

/**
 * Default panorama auto-load is allowed ONLY when the URL does not request a background.
 */
export function shouldAutoLoadDefaultPanorama(req: SplitterBgRequest): boolean {
  return req.kind === 'none';
}

export function isMotivationCatalogEntry(entry: Pick<SplitterCatalogEntry, 'category' | 'tags'>): boolean {
  return entry.category === 'motivation' || (Array.isArray(entry.tags) && entry.tags.includes('motivation'));
}

/**
 * Resolves a requested `#bg`/`?bg` slug against the raw catalog index while enforcing
 * strict `/motivation/` isolation and rejecting portrait, code-art, or invalid entries.
 */
export function resolveSplitterBgFromIndex(
  slug: string,
  rawIndex: ReadonlyArray<SplitterCatalogEntry>,
): SplitterBgResolution {
  const cleanSlug = String(slug ?? '').trim().toLowerCase();
  if (!cleanSlug || !SLUG_RE.test(cleanSlug)) {
    return {
      ok: false,
      code: 'invalid',
      retryable: false,
      reason: SPLITTER_BG_MESSAGES.invalid,
    };
  }

  const match = rawIndex.find((item) => item && typeof item.slug === 'string' && item.slug.toLowerCase() === cleanSlug);
  if (!match) {
    return {
      ok: false,
      code: 'not_found',
      retryable: false,
      reason: SPLITTER_BG_MESSAGES.notFound,
    };
  }

  if (isMotivationCatalogEntry(match)) {
    return {
      ok: false,
      code: 'motivation',
      retryable: false,
      reason: SPLITTER_BG_MESSAGES.motivation,
    };
  }

  if (match.code || match.orientation !== 'landscape' || !match.dl || !match.thumb) {
    return {
      ok: false,
      code: 'unsupported',
      retryable: false,
      reason: SPLITTER_BG_MESSAGES.unsupported,
    };
  }

  const fullUrl = sanitizeSafeUrl(match.thumb.replace(/\/[^/]+$/, `/${match.dl}`));
  const previewUrl = sanitizeSafeUrl(match.thumb.replace(/\/[^/]+$/, '/preview.avif'));
  const width = Array.isArray(match.dlSize) ? Number(match.dlSize[0]) : Number(match.width || 0);
  const height = Array.isArray(match.dlSize) ? Number(match.dlSize[1]) : Number(match.height || 0);

  if (!fullUrl || !validateDecodedImageDimensions(width, height).ok) {
    return {
      ok: false,
      code: 'unsupported',
      retryable: false,
      reason: SPLITTER_BG_MESSAGES.unsupported,
    };
  }

  return {
    ok: true,
    slug: match.slug,
    title: match.title || match.slug,
    fullUrl,
    previewUrl,
    width,
    height,
  };
}

export interface SplitterBgGuard {
  /** Starts a new request generation, aborting any previous in-flight request. */
  begin(): { generation: number; signal: AbortSignal };
  /** Aborts any in-flight request and invalidates earlier generations. */
  abort(): number;
  /** Returns true only if the given generation is still the active request. */
  isCurrent(generation: number): boolean;
  /** Current active generation counter. */
  readonly current: number;
}

/**
 * Coordinates generation numbers and AbortControllers so a late network response
 * (success or failure) can never overwrite a newer selection or error state.
 */
export function createSplitterBgGuard(): SplitterBgGuard {
  let generation = 0;
  let controller: AbortController | null = null;

  const abortExisting = () => {
    if (controller) {
      controller.abort();
      controller = null;
    }
  };

  return {
    begin() {
      abortExisting();
      generation += 1;
      controller = new AbortController();
      return { generation, signal: controller.signal };
    },
    abort() {
      abortExisting();
      generation += 1;
      return generation;
    },
    isCurrent(gen: number) {
      return gen === generation;
    },
    get current() {
      return generation;
    },
  };
}

/**
 * Executes a race-safe `#bg`/`?bg` index resolution with AbortController cancellation.
 * Late responses from superseded requests always resolve to `{ stale: true }`.
 */
export async function executeSplitterBgLookup(
  req: SplitterBgRequest,
  guard: SplitterBgGuard,
  fetchIndex: (signal: AbortSignal) => Promise<ReadonlyArray<SplitterCatalogEntry>>,
): Promise<SplitterBgAsyncResult> {
  if (req.kind === 'invalid') {
    guard.abort();
    return {
      stale: false,
      ok: false,
      code: 'invalid',
      retryable: false,
      reason: req.reason,
    };
  }
  if (req.kind !== 'slug') {
    return { stale: true };
  }

  const { generation, signal } = guard.begin();
  let rawIndex: ReadonlyArray<SplitterCatalogEntry>;
  try {
    rawIndex = await fetchIndex(signal);
  } catch {
    if (signal.aborted || !guard.isCurrent(generation)) {
      return { stale: true };
    }
    return {
      stale: false,
      ok: false,
      code: 'index_error',
      retryable: true,
      reason: SPLITTER_BG_MESSAGES.indexError,
    };
  }

  if (signal.aborted || !guard.isCurrent(generation)) {
    return { stale: true };
  }

  return {
    stale: false,
    ...resolveSplitterBgFromIndex(req.slug, rawIndex),
  };
}
