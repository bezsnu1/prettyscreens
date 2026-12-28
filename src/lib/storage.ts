export const SAVED_KEY = 'wh_saved_wallpapers_v1';
export const RECENT_KEY = 'wh_recent_wallpapers_v1';
export const FOLDERS_KEY = 'wh_saved_folders_v1';
export const STREAK_KEY = 'wh_daily_streak_v1';
export const DENSITY_KEY = 'wh_grid_density_v1';
export const MAKER_SAVED_KEY = 'wh_maker_designs_v1';
export const STUDIO_SAVED_KEY = 'wh_studio_designs_v1';
export const STUDIO_HISTORY_KEY = 'wh_studio_export_history_v1';

export function readStringList(key: string): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function writeStringList(key: string, list: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {}
}

export function readSaved(): string[] {
  return readStringList(SAVED_KEY);
}

export function toggleSaved(slug: string): { saved: boolean; list: string[] } {
  const list = readSaved();
  const exists = list.includes(slug);
  const next = exists ? list.filter((s) => s !== slug) : [slug, ...list];
  writeStringList(SAVED_KEY, next);
  return { saved: !exists, list: next };
}

export function readRecent(): string[] {
  return readStringList(RECENT_KEY);
}

export function recordRecent(slug: string, max = 12): string[] {
  const list = readRecent().filter((s) => s !== slug);
  const next = [slug, ...list].slice(0, max);
  writeStringList(RECENT_KEY, next);
  return next;
}

export interface StreakState {
  count: number;
  lastDate: string;
}

export function touchDailyStreak(now = new Date()): StreakState {
  const today = now.toISOString().slice(0, 10);
  try {
    const raw = JSON.parse(localStorage.getItem(STREAK_KEY) || 'null');
    if (raw && typeof raw.lastDate === 'string' && typeof raw.count === 'number') {
      if (raw.lastDate === today) return raw;
      const yesterday = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
      const next: StreakState = {
        count: raw.lastDate === yesterday ? raw.count + 1 : 1,
        lastDate: today,
      };
      localStorage.setItem(STREAK_KEY, JSON.stringify(next));
      return next;
    }
  } catch {}
  const initial: StreakState = { count: 1, lastDate: today };
  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify(initial));
  } catch {}
  return initial;
}

export function exportAllLocalData(): Record<string, unknown> {
  const keys = [
    SAVED_KEY,
    RECENT_KEY,
    FOLDERS_KEY,
    STREAK_KEY,
    DENSITY_KEY,
    MAKER_SAVED_KEY,
    STUDIO_SAVED_KEY,
    STUDIO_HISTORY_KEY,
    'wh_theme_v1',
    'wh_discover_taste_v1',
    'wh_recent_searches_v1',
  ];
  const data: Record<string, unknown> = { exportedAt: new Date().toISOString() };
  for (const k of keys) {
    try {
      const val = localStorage.getItem(k);
      if (val !== null) {
        try {
          data[k] = JSON.parse(val);
        } catch {
          data[k] = val;
        }
      }
    } catch {}
  }
  return data;
}
