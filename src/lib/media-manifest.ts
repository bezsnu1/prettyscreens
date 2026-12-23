import fs from 'node:fs';
import path from 'node:path';
import manifestData from '../data/media-manifest.json' with { type: 'json' };

export type MediaManifest = Record<string, Record<string, number>>;

const MANIFEST = manifestData as MediaManifest;

export function parseWallpaperMediaPath(relPath: string): { slug: string; file: string } | null {
  if (!relPath) return null;
  const clean = relPath.replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+/, '');
  const m = clean.match(/^wallpapers\/([^/]+)\/([^/?#]+)$/);
  if (!m) return null;
  return { slug: m[1], file: m[2] };
}

function localPublicPath(relPath: string): string {
  return path.join(process.cwd(), 'public', relPath.replace(/^\/+/, ''));
}

export function mediaFileExists(relPath: string, manifest: MediaManifest = MANIFEST): boolean {
  const parsed = parseWallpaperMediaPath(relPath);
  if (parsed) {
    const entry = manifest[parsed.slug];
    if (entry && Object.prototype.hasOwnProperty.call(entry, parsed.file)) {
      return true;
    }
  }
  try {
    return fs.existsSync(localPublicPath(relPath));
  } catch {
    return false;
  }
}

export function mediaFileSize(relPath: string, manifest: MediaManifest = MANIFEST): number {
  const parsed = parseWallpaperMediaPath(relPath);
  if (parsed) {
    const entry = manifest[parsed.slug];
    if (entry && Object.prototype.hasOwnProperty.call(entry, parsed.file)) {
      return entry[parsed.file];
    }
  }
  try {
    return fs.statSync(localPublicPath(relPath)).size;
  } catch {
    return 0;
  }
}
