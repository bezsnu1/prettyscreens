import fs from 'node:fs';
import path from 'node:path';

export interface GuideDateEntry {
  published: string;
  modified: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const cache = new Map<string, Readonly<Record<string, GuideDateEntry>>>();

export function getStaticGuideDates(rootDir = process.cwd()): Readonly<Record<string, GuideDateEntry>> {
  const cached = cache.get(rootDir);
  if (cached) return cached;
  const jsonPath = path.join(rootDir, 'src', 'data', 'guide-dates.json');
  const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as Record<string, GuideDateEntry>;
  cache.set(rootDir, parsed);
  return parsed;
}

/**
 * Resolve deterministic YYYY-MM-DD published & modified dates for a guide.
 * Priority: explicit frontmatter -> static `src/data/guide-dates.json` -> file mtime fallback.
 * Never depends on `git log` at build/CI time, so shallow clones (`fetch-depth: 1`) on Cloudflare
 * and GitHub Actions always emit true historical dates.
 */
export function resolveGuideDates(
  slug: string,
  frontmatter?: { datePublished?: string; dateModified?: string },
  rootDir = process.cwd(),
): GuideDateEntry {
  const entry = getStaticGuideDates(rootDir)[slug];
  let fallbackDate: string | null = null;
  const getFallback = () => {
    if (fallbackDate) return fallbackDate;
    const filePath = path.join(rootDir, 'src', 'content', 'guides', `${slug}.md`);
    fallbackDate = fs.statSync(filePath).mtime.toISOString().slice(0, 10);
    return fallbackDate;
  };

  const published =
    frontmatter?.datePublished && DATE_RE.test(frontmatter.datePublished)
      ? frontmatter.datePublished
      : entry?.published && DATE_RE.test(entry.published)
        ? entry.published
        : getFallback();

  const modified =
    frontmatter?.dateModified && DATE_RE.test(frontmatter.dateModified)
      ? frontmatter.dateModified
      : entry?.modified && DATE_RE.test(entry.modified)
        ? entry.modified
        : published;

  return { published, modified };
}
