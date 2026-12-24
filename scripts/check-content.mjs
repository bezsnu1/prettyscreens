#!/usr/bin/env node
// Validates wallpaper JSON files. Runs automatically before every build.
import fs from 'node:fs/promises';
import path from 'node:path';
import { CONTENT_DIR, ROOT, exists } from './lib.mjs';

import { SITE } from '../src/site.config.mjs';

const errors = [];
const warnings = [];
const titles = new Map();
const tagCounts = new Map();
const files = (await fs.readdir(CONTENT_DIR)).filter((f) => f.endsWith('.json'));
const usesR2 = Boolean(process.env.PUBLIC_IMAGE_BASE || SITE.imageBase);

let mediaManifest = null;
if (usesR2) {
  const manifestPath = path.join(ROOT, 'src', 'data', 'media-manifest.json');
  try {
    mediaManifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  } catch {
    errors.push('Missing or invalid src/data/media-manifest.json (required when imageBase / R2 is enabled)');
  }
}

if (SITE.contactEmail?.includes('example.com')) {
  warnings.push('site.config.mjs: replace placeholder contactEmail before applying for AdSense');
}

const descriptions = new Map();
const descTokens = [];
let missingStory = 0;
const PHOTO_CLAIM = /\bphotographed\b|\bthis photo(?:graph)?\b|\breal photo(?:graph)?\b|\bshot on\b|\bcaptured (?:on|with) (?:a |an )?(?:camera|film|drone|dslr)\b/i;

for (const f of files) {
  const d = JSON.parse(await fs.readFile(path.join(CONTENT_DIR, f), 'utf8'));
  const e = (m) => errors.push(`${f}: ${m}`);
  const w = (m) => warnings.push(`${f}: ${m}`);

  if (JSON.stringify(d).includes('TODO')) e('contains TODO – fill in title/description/category/tags');
  if (!/^[a-z0-9-]+$/.test(f.replace('.json', ''))) e('file name must be a lowercase slug');

  // The wallpapers are digital artwork (see /license/), so the texts must not say someone took a photo.
  const claim = PHOTO_CLAIM.exec(`${d.title} ${d.description} ${d.story || ''}`);
  if (claim) w(`says "${claim[0]}", but the wallpapers are digital artwork, not photographs`);

  if (!d.title || typeof d.title !== 'string') {
    e('missing title');
  } else {
    if (d.title.length < 20) w(`title shorter than 20 chars (${d.title.length})`);
    if (d.title.length > 60) w(`title longer than 60 chars (${d.title.length})`);
    if (/\bwallpapers?\b/i.test(d.title)) w('title should not include the word "wallpaper"');
    if (titles.has(d.title)) e(`duplicate title with ${titles.get(d.title)}`);
    titles.set(d.title, f);
  }

  if (!d.description || typeof d.description !== 'string') {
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
    for (const tag of d.tags) {
      if (tag !== tag.toLowerCase()) e(`tag "${tag}" must be lowercase`);
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }

  if (!d.category || typeof d.category !== 'string') {
    e('missing category');
  } else if (d.category !== d.category.toLowerCase()) {
    e('category must be lowercase');
  }

  // A future date pins a file to the top of "Newest" and shows visitors days that have not happened.
  // One day of slack covers timezones.
  if (d.added && Date.parse(d.added) > Date.now() + 86_400_000) e(`"added" is in the future (${d.added})`);

  if (d.color && !/^#[0-9a-fA-F]{6}$/.test(d.color)) {
    e(`invalid hex color "${d.color}"`);
  }

  if (d.excludeFromHome !== undefined && typeof d.excludeFromHome !== 'boolean') {
    e(`excludeFromHome must be a boolean (got ${typeof d.excludeFromHome})`);
  }

  if (d.width && d.height && Math.max(d.width, d.height) < 2560) {
    w(`low resolution ${d.width}x${d.height} – upscale with "npm run upscale -- <realesrgan exe> ${f.replace('.json', '')}"`);
  }

  // Texts must not quote a resolution that does not exist for this wallpaper.
  {
    // Common ultrawide display sizes may be named as supported screens.
    const known = new Set(['3440x1440', '2560x1080', `${d.width}x${d.height}`, ...(d.downloads ?? []).map((x) => `${x.width}x${x.height}`)]);
    for (const field of ['description', 'story']) {
      for (const m of String(d[field] ?? '').matchAll(/\b(\d{3,5})\s*[x×]\s*(\d{3,5})\b/g)) {
        if (!known.has(`${m[1]}x${m[2]}`)) w(`${field} mentions ${m[0]}, which is not a size of this wallpaper`);
      }
    }
  }

  const assetPaths = [d.thumb, d.preview, ...(d.downloads ?? []).map((x) => x.file)].filter(Boolean);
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
        if (!hasInManifest && !(await exists(path.join(ROOT, 'public', p)))) {
          e(`missing R2 manifest entry for ${p} (run "npm run manifest:update")`);
        }
      } else if (!(await exists(path.join(ROOT, 'public', p)))) {
        e(`missing file public${p}`);
      }
    } else if (!(await exists(path.join(ROOT, 'public', p)))) {
      e(`missing file public${p}`);
    }
  }
}

if (missingStory > 0) warnings.push(`${missingStory} wallpaper(s) missing optional "story" field`);

// Matching sets (src/data/pairs.json) must stay [landscape slug, portrait slug].
for (const pair of JSON.parse(await fs.readFile(path.join(ROOT, 'src/data/pairs.json'), 'utf8'))) {
  for (const [i, slug] of pair.entries()) {
    const file = path.join(CONTENT_DIR, `${slug}.json`);
    if (!(await exists(file))) errors.push(`pairs.json: unknown wallpaper "${slug}"`);
    else if (JSON.parse(await fs.readFile(file, 'utf8')).orientation !== (i ? 'portrait' : 'landscape'))
      errors.push(`pairs.json: "${slug}" is in the wrong position (desktop first, phone second)`);
  }
}

warnings.forEach((msg) => console.warn('⚠', msg));
if (errors.length) {
  errors.forEach((x) => console.error('✗', x));
  process.exit(1);
}
const singletons = [...tagCounts.values()].filter((c) => c === 1).length;
console.log(`✓ ${files.length} wallpapers OK (${tagCounts.size} unique tags, ${singletons} single-item tags marked noindex)`);
