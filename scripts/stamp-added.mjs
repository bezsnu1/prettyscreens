// Gives every wallpaper an exact "added" time so "Newest" puts the latest uploads first.
// A date-only "added" ("2026-12-08") ties with every other wallpaper of that day, and the tie
// falls back to the curated order, so fresh uploads sank to the middle of the day's group.
//
// For each date-only entry:
//   - committed file: use the time of the commit that first added it, when that commit falls on the
//     written day or up to two days after it (otherwise the date was set on purpose and is kept);
//   - new, uncommitted file: use the current time.
// Entries that already have a time are never touched, so this is safe to run any number of times.
// Run: node scripts/stamp-added.mjs   (also part of `npm run verify`)

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DIRS = ['src/content/wallpapers', 'src/content/premium'];
const DATE_ONLY = /("added"\s*:\s*")(\d{4}-\d{2}-\d{2})(")/;

// path -> ISO time of the commit that first added it (oldest wins)
const firstAdded = new Map();
try {
  const log = execFileSync(
    'git',
    ['log', '--diff-filter=A', '--name-only', '--format=@%cI', '--', ...DIRS],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  let when = '';
  for (const line of log.split('\n')) {
    const l = line.trim();
    if (!l) continue;
    if (l.startsWith('@')) when = l.slice(1);
    else firstAdded.set(l, when); // log is newest-first, so the last write is the oldest add
  }
} catch {
  console.warn('stamp-added: git history unavailable, only new files get a time');
}

const now = new Date();
let stamped = 0;
for (const dir of DIRS) {
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    const path = join(dir, f);
    const rel = `${dir}/${f}`;
    const text = readFileSync(path, 'utf8');
    const m = text.match(DATE_ONLY);
    if (!m) continue;
    const day = m[2];
    let iso = null;
    const gitWhen = firstAdded.get(rel);
    if (gitWhen) {
      const t = new Date(gitWhen);
      const lag = t.getTime() - Date.parse(day); // ms since the start of the written day (UTC)
      // Same day, or committed up to two days late (written before midnight, pushed after).
      if (lag >= 0 && lag < 3 * 86_400_000) iso = t.toISOString();
    } else if (now.toISOString().slice(0, 10) === day) {
      iso = now.toISOString();
    } else if (Date.parse(day) < now.getTime()) {
      // New file with an earlier date: keep its day, put it at the end of that day.
      iso = `${day}T23:59:00.000Z`;
    }
    if (!iso) continue;
    writeFileSync(path, text.replace(DATE_ONLY, `$1${iso.replace('.000Z', 'Z')}$3`));
    stamped++;
  }
}
console.log(`stamp-added: ${stamped} wallpaper(s) got an exact added time`);
