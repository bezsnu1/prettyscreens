#!/usr/bin/env node
// Validates wallpaper JSON files. Runs automatically before every build.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONTENT_DIR, ROOT, exists } from './lib.mjs';
import { SITE } from '../src/site.config.mjs';

const PHOTO_CLAIM = /\bphotographed\b|\bthis photo(?:graph)?\b|\breal photo(?:graph)?\b|\bshot on\b|\bcaptured (?:on|with) (?:a |an )?(?:camera|film|drone|dslr)\b/i;
const VALID_FAMILIES = new Set(['black', 'gray', 'white', 'red', 'orange', 'green', 'blue', 'purple', 'pink']);
const VALID_ORIENTATIONS = new Set(['landscape', 'portrait', 'square']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/**
 * Validates wallpaper JSON files, pairs.json, and retired.json.
 * Reusable on isolated temporary directories in tests as well as the main catalog.
 */
export async function validateContent(opts = {}) {
  const contentDir = opts.contentDir || CONTENT_DIR;
  const publicRoot = opts.publicRoot || path.join(ROOT, 'public');
  const pairsPath = opts.pairsPath !== undefined ? opts.pairsPath : path.join(ROOT, 'src/data/pairs.json');
  const retiredPath = opts.retiredPath !== undefined ? opts.retiredPath : path.join(ROOT, 'src/data/retired.json');
  const mediaManifestPath = opts.mediaManifestPath || path.join(ROOT, 'src', 'data', 'media-manifest.json');
  const usesR2 = opts.usesR2 !== undefined ? Boolean(opts.usesR2) : Boolean(process.env.PUBLIC_IMAGE_BASE || SITE.imageBase);
  const now = opts.now ?? Date.now();

  const errors = [];
  const warnings = [];
  const titles = new Map();
  const tagCounts = new Map();
  const parsedBySlug = new Map();
  const files = (await fs.readdir(contentDir)).filter((f) => f.endsWith('.json')).sort();

  let mediaManifest = null;
  if (usesR2) {
    try {
      mediaManifest = JSON.parse(await fs.readFile(mediaManifestPath, 'utf8'));
    } catch {
      errors.push('Missing or invalid src/data/media-manifest.json (required when imageBase / R2 is enabled)');
    }
  }

  if (opts.checkSiteConfig !== false && SITE.contactEmail?.includes('example.com')) {
    warnings.push('site.config.mjs: replace placeholder contactEmail before applying for AdSense');
  }

  const descriptions = new Map();
  const descTokens = [];
  let missingStory = 0;

  for (const f of files) {
    const e = (m) => errors.push(`${f}: ${m}`);
    const w = (m) => warnings.push(`${f}: ${m}`);
    const slug = f.replace(/\.json$/, '');

    let d;
    try {
      d = JSON.parse(await fs.readFile(path.join(contentDir, f), 'utf8'));
    } catch (err) {
      e(`invalid JSON (${err.message})`);
      continue;
    }
    if (!d || typeof d !== 'object' || Array.isArray(d)) {
      e('root value must be a JSON object');
      continue;
    }
    parsedBySlug.set(slug, d);

    if (JSON.stringify(d).includes('TODO')) e('contains TODO – fill in title/description/category/tags');
    if (!/^[a-z0-9-]+$/.test(slug)) e('file name must be a lowercase slug');

    // The wallpapers are digital artwork (see /license/), so the texts must not say someone took a photo.
    const claim = PHOTO_CLAIM.exec(`${typeof d.title === 'string' ? d.title : ''} ${typeof d.description === 'string' ? d.description : ''} ${typeof d.story === 'string' ? d.story : ''}`);
    if (claim) w(`says "${claim[0]}", but the wallpapers are digital artwork, not photographs`);

    if (!d.title || typeof d.title !== 'string' || !d.title.trim()) {
      e('missing title');
    } else {
      if (d.title.length < 20) w(`title shorter than 20 chars (${d.title.length})`);
      if (d.title.length > 70) e(`title longer than schema limit of 70 chars (${d.title.length})`);
      else if (d.title.length > 60) w(`title longer than 60 chars (${d.title.length})`);
      if (/\bwallpapers?\b/i.test(d.title)) w('title should not include the word "wallpaper"');
      if (titles.has(d.title)) e(`duplicate title with ${titles.get(d.title)}`);
      titles.set(d.title, f);
    }

    if (!d.description || typeof d.description !== 'string' || !d.description.trim()) {
      e('missing description');
    } else {
      if (d.description.length < 100 || d.description.length > 160) {
        w(`description should be 100-160 chars (is ${d.description.length})`);
      }
      // A description cut mid-word (an old generator truncated at 158 chars) shows up in search results.
      if (!/[.!?)"”]$/.test(d.description.trim())) e('description must end with a full sentence (looks truncated)');
      const normDesc = d.description.trim().toLowerCase();
      if (descriptions.has(normDesc)) e(`duplicate description with ${descriptions.get(normDesc)}`);
      descriptions.set(normDesc, f);
      const words = new Set(normDesc.split(/[^a-z0-9]+/).filter((x) => x.length > 3));
      for (const prev of descTokens) {
        let inter = 0;
        for (const word of words) if (prev.words.has(word)) inter++;
        const union = new Set([...words, ...prev.words]).size;
        if (union > 0 && inter / union > 0.85) {
          w(`description very similar to ${prev.file}`);
        }
      }
      descTokens.push({ file: f, words });
    }

    if (!d.story || typeof d.story !== 'string' || d.story.trim().length < 20) {
      missingStory++;
    }

    if (!Array.isArray(d.tags) || d.tags.length < 3) {
      e('needs at least 3 tags');
    } else {
      if (d.tags.length < 5 || d.tags.length > 8) w(`recommended 5-8 tags (has ${d.tags.length})`);
      const seenItemTags = new Set();
      for (const tag of d.tags) {
        if (typeof tag !== 'string' || !tag.trim()) {
          e(`invalid tag (${JSON.stringify(tag)}) must be a non-empty string`);
          continue;
        }
        if (tag !== tag.toLowerCase()) e(`tag "${tag}" must be lowercase`);
        if (seenItemTags.has(tag)) e(`duplicate tag "${tag}"`);
        seenItemTags.add(tag);
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }

    if (!d.category || typeof d.category !== 'string' || !d.category.trim()) {
      e('missing category');
    } else if (d.category !== d.category.toLowerCase()) {
      e('category must be lowercase');
    }

    // A future date pins a file to the top of "Newest" and shows visitors days that have not happened.
    // One day of slack covers timezones.
    if (!d.added || typeof d.added !== 'string' || Number.isNaN(Date.parse(d.added))) {
      e(`invalid or missing "added" date (${JSON.stringify(d.added)})`);
    } else if (Date.parse(d.added) > now + 86_400_000) {
      e(`"added" is in the future (${d.added})`);
    }

    if (!d.color || typeof d.color !== 'string' || !HEX_COLOR_RE.test(d.color)) {
      e(`invalid hex color "${d.color}"`);
    }

    if (d.family !== undefined && (typeof d.family !== 'string' || !VALID_FAMILIES.has(d.family))) {
      e(`invalid family "${d.family}"`);
    }

    if (d.palette !== undefined) {
      if (!Array.isArray(d.palette) || d.palette.some((h) => typeof h !== 'string' || !HEX_COLOR_RE.test(h))) {
        e('palette must be an array of #RRGGBB hex colors');
      }
    }

    if (d.excludeFromHome !== undefined && typeof d.excludeFromHome !== 'boolean') {
      e(`excludeFromHome must be a boolean (got ${typeof d.excludeFromHome})`);
    }

    const validWidth = Number.isInteger(d.width) && d.width > 0;
    const validHeight = Number.isInteger(d.height) && d.height > 0;
    if (!validWidth) e(`invalid width (${JSON.stringify(d.width)})`);
    if (!validHeight) e(`invalid height (${JSON.stringify(d.height)})`);

    if (!VALID_ORIENTATIONS.has(d.orientation)) {
      e(`invalid orientation (${JSON.stringify(d.orientation)})`);
    } else if (validWidth && validHeight) {
      const ratio = d.width / d.height;
      const expectedOrient = ratio > 1.15 ? 'landscape' : ratio < 0.87 ? 'portrait' : 'square';
      if (d.orientation !== expectedOrient) {
        e(`orientation "${d.orientation}" mismatches dimensions ${d.width}x${d.height} (expected "${expectedOrient}")`);
      }
    }

    if (validWidth && validHeight && Math.max(d.width, d.height) < 2560) {
      w(`low resolution ${d.width}x${d.height} – upscale with "npm run upscale -- <realesrgan exe> ${slug}"`);
    }

    // Texts must not quote a resolution that does not exist for this wallpaper.
    if (validWidth && validHeight) {
      // Common ultrawide display sizes may be named as supported screens.
      const dlSizes = Array.isArray(d.downloads) ? d.downloads.map((x) => `${x?.width}x${x?.height}`) : [];
      const known = new Set(['3440x1440', '2560x1080', `${d.width}x${d.height}`, ...dlSizes]);
      for (const field of ['description', 'story']) {
        for (const m of String(d[field] ?? '').matchAll(/\b(\d{3,5})\s*[x×]\s*(\d{3,5})\b/g)) {
          if (!known.has(`${m[1]}x${m[2]}`)) w(`${field} mentions ${m[0]}, which is not a size of this wallpaper`);
        }
      }
    }

    if (typeof d.thumb !== 'string' || !d.thumb.trim()) e('missing thumb path');
    if (typeof d.preview !== 'string' || !d.preview.trim()) e('missing preview path');

    const dlFiles = new Set();
    if (!Array.isArray(d.downloads) || d.downloads.length === 0) {
      e('downloads must be a non-empty array');
    } else {
      for (const dl of d.downloads) {
        if (!dl || typeof dl !== 'object') {
          e('downloads entry must be an object');
          continue;
        }
        if (typeof dl.label !== 'string' || !dl.label.trim()) e('downloads entry missing label');
        if (!Number.isInteger(dl.width) || dl.width <= 0 || !Number.isInteger(dl.height) || dl.height <= 0) {
          e(`downloads entry has invalid dimensions (${dl.width}x${dl.height})`);
        }
        if (typeof dl.file !== 'string' || !dl.file.trim()) {
          e('downloads entry missing file path');
        } else {
          if (dlFiles.has(dl.file)) e(`duplicate download file "${dl.file}"`);
          dlFiles.add(dl.file);
        }
      }
    }

    const assetPaths = [
      typeof d.thumb === 'string' ? d.thumb : null,
      typeof d.preview === 'string' ? d.preview : null,
      ...(Array.isArray(d.downloads) ? d.downloads.map((x) => (typeof x?.file === 'string' ? x.file : null)) : []),
    ].filter(Boolean);
    for (const p of assetPaths) {
      if (!p.startsWith('/')) e(`asset path must start with "/" (got "${p}")`);
      if (usesR2) {
        const m = p.match(/^\/wallpapers\/([^/]+)\/([^/]+)$/);
        if (m) {
          const hasInManifest = Boolean(
            mediaManifest &&
            mediaManifest[m[1]] &&
            Object.prototype.hasOwnProperty.call(mediaManifest[m[1]], m[2]),
          );
          if (!hasInManifest && !(await exists(path.join(publicRoot, p)))) {
            e(`missing R2 manifest entry for ${p} (run "npm run manifest:update")`);
          }
        } else if (!(await exists(path.join(publicRoot, p)))) {
          e(`missing file public${p}`);
        }
      } else if (!(await exists(path.join(publicRoot, p)))) {
        e(`missing file public${p}`);
      }
    }
  }

  if (missingStory > 0) warnings.push(`${missingStory} wallpaper(s) missing optional "story" field`);

  // Matching sets (src/data/pairs.json) must stay [landscape slug, portrait slug].
  if (pairsPath && (await exists(pairsPath))) {
    let pairs;
    try {
      pairs = JSON.parse(await fs.readFile(pairsPath, 'utf8'));
    } catch (err) {
      errors.push(`pairs.json: invalid JSON (${err.message})`);
      pairs = [];
    }
    if (!Array.isArray(pairs)) {
      errors.push('pairs.json: expected an array of [landscape, portrait] slug pairs');
    } else {
      for (const pair of pairs) {
        if (!Array.isArray(pair) || pair.length !== 2) {
          errors.push(`pairs.json: invalid pair entry ${JSON.stringify(pair)}`);
          continue;
        }
        for (const [i, slug] of pair.entries()) {
          const entry = parsedBySlug.get(slug);
          if (!entry) errors.push(`pairs.json: unknown wallpaper "${slug}"`);
          else if (entry.orientation !== (i ? 'portrait' : 'landscape')) {
            errors.push(`pairs.json: "${slug}" is in the wrong position (desktop first, phone second)`);
          }
        }
      }
    }
  }

  // Retired slugs list (src/data/retired.json) must contain unique valid lowercase slugs.
  if (retiredPath && (await exists(retiredPath))) {
    try {
      const rawRetired = JSON.parse(await fs.readFile(retiredPath, 'utf8'));
      const list = Array.isArray(rawRetired) ? rawRetired : Array.isArray(rawRetired?.slugs) ? rawRetired.slugs : null;
      if (!list) {
        errors.push('retired.json: expected an array of retired slugs');
      } else {
        const seenRetired = new Set();
        for (const slug of list) {
          if (typeof slug !== 'string' || !/^[a-z0-9-]+$/.test(slug)) {
            errors.push(`retired.json: invalid slug ${JSON.stringify(slug)}`);
            continue;
          }
          if (seenRetired.has(slug)) {
            errors.push(`retired.json: duplicate slug "${slug}"`);
          }
          seenRetired.add(slug);
        }
      }
    } catch (err) {
      errors.push(`retired.json: invalid JSON (${err.message})`);
    }
  }

  const singletons = [...tagCounts.values()].filter((c) => c === 1).length;
  return {
    filesCount: files.length,
    uniqueTagCount: tagCounts.size,
    singletons,
    errors,
    warnings,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = await validateContent();
  res.warnings.forEach((msg) => console.warn('⚠', msg));
  if (res.errors.length) {
    res.errors.forEach((x) => console.error('✗', x));
    process.exit(1);
  }
  console.log(`✓ ${res.filesCount} wallpapers OK (${res.uniqueTagCount} unique tags, ${res.singletons} single-item tags marked noindex)`);
}
