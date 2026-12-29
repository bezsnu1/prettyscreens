// Session-scoped gallery state persistence so returning via browser Back restores
// expanded "Load more" cards and scroll position cleanly (P3).

export const GRID_STATE_PREFIX = 'wh_grid_state_v1:';
export const GRID_STATE_TTL_MS = 30 * 60 * 1000;

export interface GridFilterParts {
  screen: string;
  orient: string;
  aspect: string;
  tone: string;
  season: string;
  res: string;
  color: string;
  hex: string;
  cat: string;
  sort: string;
}

export interface SavedGridState {
  limit: number;
  filterSig: string;
  scrollY: number;
  slug?: string;
  ts: number;
}

export function buildGridFilterSignature(parts: GridFilterParts): string {
  return [
    parts.screen,
    parts.orient,
    parts.aspect,
    parts.tone,
    parts.season,
    parts.res,
    parts.color,
    parts.hex,
    parts.cat,
    parts.sort,
  ]
    .map((v) => String(v || '').trim().toLowerCase())
    .join('|');
}

export function gridStateKey(pathname: string): string {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  return `${GRID_STATE_PREFIX}${clean}`;
}

export function parseGridState(raw: string | null, now = Date.now()): SavedGridState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const limit = Number(parsed.limit);
    const scrollY = Number(parsed.scrollY);
    const ts = Number(parsed.ts);
    const filterSig = typeof parsed.filterSig === 'string' ? parsed.filterSig : '';
    if (!Number.isFinite(limit) || limit < 1 || limit > 5000) return null;
    if (!Number.isFinite(scrollY) || scrollY < 0 || scrollY > 500_000) return null;
    if (!Number.isFinite(ts) || now - ts > GRID_STATE_TTL_MS || ts - now > 60_000) return null;
    if (!filterSig) return null;
    const slug =
      typeof parsed.slug === 'string' && /^[a-z0-9-]+$/i.test(parsed.slug) ? parsed.slug : undefined;
    return {
      limit: Math.round(limit),
      filterSig,
      scrollY: Math.round(scrollY),
      slug,
      ts,
    };
  } catch {
    return null;
  }
}

export function shouldRestoreGridState(opts: {
  navType?: string;
  referrer?: string;
  origin?: string;
}): boolean {
  if (opts.navType === 'back_forward') return true;
  const ref = (opts.referrer || '').trim();
  const origin = (opts.origin || '').trim();
  if (!ref || !origin) return false;
  try {
    const u = new URL(ref);
    return u.origin === origin && /^\/wallpaper\/[^/]+\/?$/.test(u.pathname);
  } catch {
    return false;
  }
}

export function readGridState(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  pathname: string,
  now = Date.now(),
): SavedGridState | null {
  if (!storage) return null;
  try {
    return parseGridState(storage.getItem(gridStateKey(pathname)), now);
  } catch {
    return null;
  }
}

export function writeGridState(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  pathname: string,
  state: SavedGridState,
): void {
  if (!storage) return;
  try {
    storage.setItem(gridStateKey(pathname), JSON.stringify(state));
  } catch {
    /* ignore storage quota / private mode errors */
  }
}

export function clearGridState(
  storage: Pick<Storage, 'removeItem'> | null | undefined,
  pathname: string,
): void {
  if (!storage) return;
  try {
    storage.removeItem(gridStateKey(pathname));
  } catch {
    /* ignore */
  }
}
