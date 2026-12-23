import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const GUIDE_DIR_REL = 'src/content/guides/';

/**
 * Build a map of guide slug -> YYYY-MM-DD date from the most recent git commit touching each guide file.
 * Runs a single `git log` invocation so builds stay fast across all 89+ guides.
 */
export function getGuideGitDates(rootDir = process.cwd()): Map<string, string> {
  const dates = new Map<string, string>();
  try {
    const out = execFileSync(
      'git',
      ['log', '--format=__DATE__%cI', '--name-only', '--', GUIDE_DIR_REL],
      { cwd: rootDir, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
    );
    let currentDate = '';
    for (const rawLine of out.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('__DATE__')) {
        currentDate = line.slice('__DATE__'.length, '__DATE__'.length + 10);
        continue;
      }
      if (!currentDate || !line.startsWith(GUIDE_DIR_REL) || !line.endsWith('.md')) continue;
      const slug = line.slice(GUIDE_DIR_REL.length, -3);
      if (slug && !dates.has(slug)) {
        dates.set(slug, currentDate);
      }
    }
  } catch {
    // Non-git build environment: callers fall back to file mtime.
  }
  return dates;
}

/**
 * Resolve a stable YYYY-MM-DD last-modified date for a guide without ever falling back to `new Date()`.
 */
export function resolveGuideDateModified(
  slug: string,
  gitDates: ReadonlyMap<string, string>,
  rootDir = process.cwd(),
): string {
  const fromGit = gitDates.get(slug);
  if (fromGit && /^\d{4}-\d{2}-\d{2}$/.test(fromGit)) return fromGit;
  const filePath = path.join(rootDir, 'src', 'content', 'guides', `${slug}.md`);
  return fs.statSync(filePath).mtime.toISOString().slice(0, 10);
}
