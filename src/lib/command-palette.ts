export type PaletteCommandId = 'dark' | 'light' | 'create' | 'saved' | 'random';

export interface PaletteCommand {
  id: PaletteCommandId;
  cmd: string;
  title: string;
  sub: string;
}

export const PALETTE_COMMANDS: readonly PaletteCommand[] = [
  { id: 'dark', cmd: '>dark', title: 'Dark theme', sub: 'Switch interface to dark mode' },
  { id: 'light', cmd: '>light', title: 'Light theme', sub: 'Switch interface to light mode' },
  { id: 'create', cmd: '>create', title: 'Wallpaper Maker', sub: 'Add custom text to a wallpaper' },
  { id: 'saved', cmd: '>saved', title: 'Saved Wallpapers', sub: 'Open your bookmarks and folders' },
  { id: 'random', cmd: '>random', title: 'Random Wallpaper', sub: 'Jump to a surprise pick for your screen' },
];

/**
 * Matches `>` palette commands. Returns `null` when the input is not a command query.
 */
export function matchPaletteCommands(rawQuery: string): PaletteCommand[] | null {
  const trimmed = (rawQuery || '').trim();
  if (!trimmed.startsWith('>')) return null;
  const needle = trimmed.slice(1).trim().toLowerCase();
  if (!needle) return [...PALETTE_COMMANDS];
  return PALETTE_COMMANDS.filter(
    (c) =>
      c.id.startsWith(needle) ||
      c.id.includes(needle) ||
      `${c.title} ${c.sub}`.toLowerCase().includes(needle),
  );
}
