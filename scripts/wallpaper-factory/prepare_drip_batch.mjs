#!/usr/bin/env node
/**
 * PrettyScreens Wallpaper Factory — Automated Astro / Drip-Feed Batch Importer
 *
 * Selects the top N highest-priority, QA-approved wallpapers from manifest.jsonl using a
 * catalog-gap + diversity mixer (balancing formats, categories, and color families), guards
 * strictly against live-catalog, retired, queued, and perceptual duplicates, and generates
 * 1:1 PrettyScreens-compatible Astro JSON drafts + SEO titles, descriptions, stories, and alt texts.
 *
 * Usage:
 *   node scripts/wallpaper-factory/prepare_drip_batch.mjs [options]
 *
 * Options:
 *   --count <N>            Number of wallpapers to include in the Drip-Feed pack (default: 8)
 *   --manifest <path>      Path to factory manifest.jsonl (default: scripts/wallpaper-factory/manifest.jsonl)
 *   --taxonomy <path>      Path to wallpaper_taxonomy.json (default: scripts/wallpaper-factory/wallpaper_taxonomy.json)
 *   --metadata <path>      Optional metadata.json with pre-authored titles/descriptions/tags (e.g. ag-pilot-wallpapers/metadata.json)
 *   --source-dir <dir>     Directory where image files referenced by manifest.jsonl live (for staging copies)
 *   --out-dir <dir>        Output staging directory (default: ./drip-batch-staging)
 *   --state-file <path>    JSONL/JSON ledger tracking previously queued/published slugs & SHA-256s
 *   --mark-queued          Append selected batch to --state-file so subsequent runs never re-pick them
 *   --max-per-category <n> Max wallpapers from the same site category in one batch (default: 2)
 *   --check-catalog        Run perceptual similarity check against live catalog thumbnails if available
 *   --dry-run              Compute selection & validate SEO without writing any files
 *   --json                 Print full JSON output
 *   --help, -h             Show usage
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CONTENT_DIR, ROOT, selectDownloadPresets, slugify } from '../lib.mjs';
import {
  SIMILAR_THRESHOLDS,
  loadCatalogSignatures,
  signatureDistanceDetail,
  countSharedSpecificTokens,
} from '../similar-check.mjs';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { THRESHOLDS } from '../qa-wallpaper.mjs';
import { DEFAULT_MANIFEST_PATH, loadManifest, classifyFactoryDimensions } from './qa_check.mjs';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function isInsideDir(baseDir, candidatePath) {
  const rel = path.relative(path.resolve(baseDir), path.resolve(candidatePath));
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function effectiveMetadataDims(meta) {
  if (!meta?.width || !meta?.height) return null;
  const swap = meta.orientation && meta.orientation >= 5;
  return swap ? { width: meta.height, height: meta.width } : { width: meta.width, height: meta.height };
}

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_TAXONOMY_PATH = path.join(THIS_DIR, 'wallpaper_taxonomy.json');
export const DEFAULT_RETIRED_PATH = path.join(ROOT, 'src', 'data', 'retired.json');

export const ALLOWED_SITE_CATEGORIES = new Set([
  'nature',
  'minimal',
  'dark',
  'architecture',
  'abstract',
  'space',
  'cars',
  'sports',
]);

const PHOTO_CLAIM_RE =
  /\bphotographed\b|\bthis photo(?:graph)?\b|\breal photo(?:graph)?\b|\bshot on\b|\bcaptured (?:on|with) (?:a |an )?(?:camera|film|drone|dslr)\b/i;

const FORMAT_PRIORITY_SCORE = {
  triple_48_9: 42,
  ultrawide_21_9: 32,
  dual_32_9: 24,
  phone_9_16: 18,
  desktop_16_9: 14,
};

const CATEGORY_PRIORITY_SCORE = {
  sports: 26,
  cars: 23,
  abstract: 21,
  space: 19,
  dark: 15,
  architecture: 15,
  minimal: 15,
  nature: 6,
};

const FORMAT_META_COPY = {
  phone_9_16: {
    deviceShort: 'AMOLED & OLED phone lock screens',
    deviceSetup: 'iPhone and Android vertical lock screens with an uncluttered upper clock zone',
    altSuffix: 'iPhone & Android Phone Lock Screen Wallpaper',
    amoledAltSuffix: 'Dark AMOLED iPhone & Android Wallpaper',
    cardSuffix: 'iPhone & Phone Wallpaper',
    amoledCardSuffix: 'AMOLED iPhone & Phone Wallpaper',
    ratioLabel: '9:16',
  },
  desktop_16_9: {
    deviceShort: '4K desktop monitors and laptops',
    deviceSetup: '4K UHD widescreen monitors and 16:9 laptops with calm space on the left for icons',
    altSuffix: '4K UHD Desktop Wallpaper',
    amoledAltSuffix: '4K OLED Dark Desktop Wallpaper',
    cardSuffix: '4K Desktop Wallpaper',
    amoledCardSuffix: '4K OLED Desktop Wallpaper',
    ratioLabel: '16:9',
  },
  ultrawide_21_9: {
    deviceShort: '21:9 ultrawide curved monitors',
    deviceSetup: '34-inch 21:9 ultrawide and QD-OLED monitors with balanced panoramic depth',
    altSuffix: '21:9 Ultrawide Desktop Wallpaper',
    amoledAltSuffix: '21:9 Ultrawide OLED Wallpaper',
    cardSuffix: '21:9 Ultrawide Wallpaper',
    amoledCardSuffix: '21:9 Ultrawide Wallpaper',
    ratioLabel: '21:9',
  },
  dual_32_9: {
    deviceShort: '32:9 dual-monitor and super-ultrawide setups',
    deviceSetup: 'dual 27-inch monitors and 49-inch 32:9 super-ultrawide desks with a bezel-safe center seam',
    altSuffix: '32:9 Dual-Monitor Wallpaper',
    amoledAltSuffix: '32:9 Dual-Monitor OLED Wallpaper',
    cardSuffix: '32:9 Dual-Monitor Wallpaper',
    amoledCardSuffix: '32:9 Dual-Monitor Wallpaper',
    ratioLabel: '32:9',
  },
  triple_48_9: {
    deviceShort: '48:9 triple-monitor panoramic desks',
    deviceSetup: 'three side-by-side displays in Windows Span mode or split across bezel-safe triple screens',
    altSuffix: '48:9 Triple-Monitor Wallpaper',
    amoledAltSuffix: '48:9 Triple-Monitor OLED Wallpaper',
    cardSuffix: '48:9 Triple-Monitor Wallpaper',
    amoledCardSuffix: '48:9 Triple-Monitor Wallpaper',
    ratioLabel: '48:9',
  },
};

const SMALL_TITLE_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with', 'over', 'under', 'into', 'from']);

export function toTitleCase(input) {
  const words = String(input || '')
    .replace(/\bwallpapers?\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  return words
    .map((word, idx) => {
      if (/^(4K|5K|8K|OLED|AMOLED|UHD|QHD|21:9|32:9|48:9|9:16)$/i.test(word)) return word.toUpperCase();
      const lower = word.toLowerCase();
      if (idx > 0 && idx < words.length - 1 && SMALL_TITLE_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

/**
 * Fits a string cleanly at a word boundary into [minLen, maxLen] without cutting mid-word.
 */
function fitWords(text, maxLen) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const cut = slice.lastIndexOf(' ');
  return (cut > Math.floor(maxLen * 0.55) ? slice.slice(0, cut) : slice).replace(/[\s,;:–—-]+$/, '').trim();
}

/**
 * Loads existing live wallpaper slugs, titles, normalized descriptions, and retired slugs
 * to enforce zero collisions with PrettyScreens' live catalog.
 */
export async function loadLiveCatalogIndex({ contentDir = CONTENT_DIR, retiredPath = DEFAULT_RETIRED_PATH } = {}) {
  const slugs = new Set();
  const titles = new Set();
  const descriptions = new Set();
  const descWordSets = [];

  try {
    const files = (await fs.readdir(contentDir)).filter((f) => f.endsWith('.json'));
    for (const f of files) {
      const slug = f.replace(/\.json$/, '');
      slugs.add(slug);
      try {
        const d = JSON.parse(await fs.readFile(path.join(contentDir, f), 'utf8'));
        if (d.title) titles.add(String(d.title).trim().toLowerCase());
        if (d.description) {
          const norm = String(d.description).trim().toLowerCase();
          descriptions.add(norm);
          descWordSets.push(new Set(norm.split(/[^a-z0-9]+/).filter((w) => w.length > 3)));
        }
      } catch {
        /* ignore malformed entry */
      }
    }
  } catch {
    /* missing contentDir in isolated tests */
  }

  const retired = new Set();
  try {
    const raw = JSON.parse(await fs.readFile(retiredPath, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw?.slugs || [];
    for (const s of list) retired.add(String(s));
  } catch {
    /* optional retired.json */
  }

  return { slugs, titles, descriptions, descWordSets, retired };
}

/**
 * Loads optional queued/published state ledger (JSON array or JSONL).
 */
export async function loadQueuedState(stateFile) {
  const slugs = new Set();
  const sha256s = new Set();
  const conceptIds = new Set();
  if (!stateFile) return { slugs, sha256s, conceptIds };

  try {
    const raw = await fs.readFile(stateFile, 'utf8');
    const trimmed = raw.trim();
    if (!trimmed) return { slugs, sha256s, conceptIds };
    let entries;
    if (trimmed.startsWith('[')) {
      try {
        entries = JSON.parse(trimmed);
      } catch (err) {
        throw new Error(`Invalid JSON in ${path.basename(stateFile)}: ${err.message}`);
      }
    } else {
      entries = [];
      const lines = raw.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        try {
          entries.push(JSON.parse(line));
        } catch (err) {
          throw new Error(`Invalid JSON in ${path.basename(stateFile)} at line ${i + 1}: ${err.message}`);
        }
      }
    }
    for (const e of entries) {
      if (e.slug) slugs.add(e.slug);
      if (e.sha256) sha256s.add(e.sha256);
      if (e.concept_id) conceptIds.add(e.concept_id);
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return { slugs, sha256s, conceptIds };
}

/**
 * Builds PrettyScreens-compatible alt, card_alt, page_title, and figcaption
 * mirroring src/lib/image-seo.ts (extended cleanly for 48:9 Triple-Monitor).
 */
export function buildSeoImageAttributes({ title, width, height, orientation, category, tags, format }) {
  const cleanTitle = title.replace(/\s*[–—-]\s*wallpaper$/i, '').trim();
  const lowerTags = (tags || []).map((t) => String(t).toLowerCase());
  const isAmoled = lowerTags.includes('amoled') || lowerTags.includes('oled') || lowerTags.includes('true black');
  const ratio = height > 0 ? width / height : 1;
  const both4k = width >= 3840 && height >= 2160;
  const dims = `${width}×${height}`;

  const fmtKey =
    format ||
    (ratio >= 4.5
      ? 'triple_48_9'
      : ratio >= 3.0
        ? 'dual_32_9'
        : ratio >= 2.0
          ? 'ultrawide_21_9'
          : orientation === 'portrait'
            ? 'phone_9_16'
            : 'desktop_16_9');
  const copy = FORMAT_META_COPY[fmtKey] || FORMAT_META_COPY.desktop_16_9;

  const alt =
    fmtKey === 'phone_9_16'
      ? `${cleanTitle} — ${isAmoled ? copy.amoledAltSuffix : copy.altSuffix}`
      : fmtKey === 'desktop_16_9' && !both4k
        ? `${cleanTitle} — HD Desktop Wallpaper (${dims})`
        : `${cleanTitle} — ${isAmoled ? copy.amoledAltSuffix : copy.altSuffix} (${dims})`;

  const card_alt = `${cleanTitle} — ${isAmoled ? copy.amoledCardSuffix : copy.cardSuffix}`;

  const suffixes =
    fmtKey === 'triple_48_9'
      ? ['– 48:9 Triple-Monitor Wallpaper', '– 48:9 Triple Wallpaper', '– Triple Wallpaper']
      : fmtKey === 'dual_32_9'
        ? ['– 32:9 Dual-Monitor Wallpaper', '– 32:9 Dual Wallpaper', '– Dual Wallpaper']
        : fmtKey === 'ultrawide_21_9'
          ? ['– 21:9 Ultrawide Wallpaper', '– Ultrawide Wallpaper', '– 21:9 Wallpaper']
          : fmtKey === 'phone_9_16'
            ? isAmoled
              ? ['– AMOLED Phone Wallpaper', '– AMOLED Wallpaper', '– Phone Wallpaper']
              : ['– Free iPhone & Phone Wallpaper', '– iPhone & Phone Wallpaper', '– Phone Wallpaper']
            : both4k
              ? ['– Free 4K Desktop Wallpaper', '– 4K Desktop Wallpaper', '– 4K Wallpaper']
              : ['– Free Desktop Wallpaper', '– Desktop Wallpaper', '– Wallpaper'];

  let page_title = '';
  for (const s of suffixes) {
    const cand = `${cleanTitle} ${s}`;
    if (cand.length <= 60) {
      page_title = cand;
      break;
    }
  }
  if (!page_title) {
    const shortSuf = suffixes[suffixes.length - 1];
    page_title = `${fitWords(cleanTitle, Math.max(12, 60 - shortSuf.length - 1))} ${shortSuf}`;
  }

  const figcaption =
    fmtKey === 'triple_48_9'
      ? `${cleanTitle} — free ${dims} (48:9) triple-monitor wallpaper. Instant download, no watermark.`
      : fmtKey === 'dual_32_9'
        ? `${cleanTitle} — free ${dims} (32:9) dual-monitor wallpaper. Instant download, no watermark.`
        : fmtKey === 'ultrawide_21_9'
          ? `${cleanTitle} — free ${dims} (21:9) ultrawide desktop wallpaper. Instant download, no watermark.`
          : fmtKey === 'phone_9_16'
            ? `${cleanTitle} — free ${dims} vertical wallpaper for iPhone and Android lock screens. No watermark.`
            : `${cleanTitle} — free ${both4k ? '4K UHD ' : ''}${dims} desktop wallpaper. Instant download, no watermark.`;

  return { alt, card_alt, page_title, figcaption };
}

/**
 * Generates deterministic, 100% PrettyScreens-compliant SEO copy + Astro JSON structure
 * for a single manifest candidate enriched by taxonomy and optional metadata.json.
 */
export function buildPrettyScreensDraft(candidate, { taxonomyById, taxonomyBySlug, metaByFile, liveIndex, usedBatch }) {
  const fileBase = path.basename(candidate.file || `${candidate.slug}.webp`);
  const preMeta = metaByFile?.get(fileBase) || null;
  const concept =
    (candidate.concept_id && taxonomyById?.get(candidate.concept_id)) ||
    (preMeta?.concept_id && taxonomyById?.get(preMeta.concept_id)) ||
    taxonomyBySlug?.get(candidate.slug) ||
    null;

  const format = candidate.format || preMeta?.format || concept?.format || 'desktop_16_9';
  const copy = FORMAT_META_COPY[format] || FORMAT_META_COPY.desktop_16_9;
  const width = Number(candidate.width) || 3840;
  const height = Number(candidate.height) || 2160;
  const ratio = width / Math.max(1, height);
  const orientation = ratio > 1.15 ? 'landscape' : ratio < 0.87 ? 'portrait' : 'square';

  const rawCategory = String(preMeta?.category || concept?.site_category || 'minimal').toLowerCase().trim();
  const category = ALLOWED_SITE_CATEGORIES.has(rawCategory) ? rawCategory : 'minimal';
  const isAmoled =
    Boolean(preMeta?.is_amoled) ||
    Boolean(concept?.is_amoled) ||
    (Number(candidate.amoled_oled_black_pct) >= 40 && (format === 'phone_9_16' || category === 'dark'));

  // 1. Unique Slug (never collides with live catalog, retired.json, or current batch)
  const baseSlug = slugify(preMeta?.slug || candidate.slug || concept?.slug || fileBase.replace(/\.[^.]+$/, ''));
  let slug = baseSlug || 'curated-artwork';
  let slugSuffix = 2;
  while (liveIndex.slugs.has(slug) || liveIndex.retired.has(slug) || usedBatch.slugs.has(slug)) {
    slug = `${baseSlug.slice(0, 72)}-${slugSuffix++}`;
  }
  usedBatch.slugs.add(slug);

  // 2. Title (30-60 chars, Title Case, no word "wallpaper", unique, no TODO / photo claim)
  const rawPreTitle = typeof preMeta?.title === 'string' ? preMeta.title.trim() : '';
  const usablePreTitle =
    rawPreTitle && !rawPreTitle.includes('TODO') && !PHOTO_CLAIM_RE.test(rawPreTitle) ? rawPreTitle : '';
  let title = usablePreTitle
    ? usablePreTitle.replace(/\bwallpapers?\b/gi, '').replace(/\s+/g, ' ').trim()
    : concept?.subject
      ? toTitleCase(`${isAmoled ? 'AMOLED ' : ''}${concept.subject} ${concept.variation_key?.replace(/-/g, ' ') || ''}`)
      : toTitleCase(slug.replace(/-/g, ' '));
  title = fitWords(title, 58);
  if (title.length < 30) {
    const padSuffix = isAmoled ? 'in Pure Black OLED' : format === 'dual_32_9' ? 'Dual Monitor Panorama' : format === 'triple_48_9' ? 'Triple Screen Horizon' : format === 'ultrawide_21_9' ? 'Ultrawide Scenic View' : 'Minimalist Digital Artwork';
    title = fitWords(`${title} ${padSuffix}`, 58);
  }
  let titleBump = 2;
  const origTitle = title;
  while (liveIndex.titles.has(title.toLowerCase()) || usedBatch.titles.has(title.toLowerCase())) {
    const tag = `Edition ${titleBump++}`;
    title = `${fitWords(origTitle, 58 - tag.length - 1)} ${tag}`;
  }
  usedBatch.titles.add(title.toLowerCase());

  // 3. Description (120-160 chars, natural English, full sentence, no photo claims, no TODO, unique)
  const isDuplicateDesc = (desc) => {
    const norm = desc.trim().toLowerCase();
    return Boolean(liveIndex.descriptions?.has(norm) || usedBatch.descriptions?.has(norm));
  };
  let description = typeof preMeta?.description === 'string' ? preMeta.description.trim() : '';
  if (
    !description ||
    description.length < 110 ||
    description.length > 160 ||
    description.includes('TODO') ||
    PHOTO_CLAIM_RE.test(description) ||
    isDuplicateDesc(description)
  ) {
    const subj = concept?.subject || title.toLowerCase();
    const setting = concept?.setting
      ? concept.setting.replace(/pure #000000/gi, 'pure black').replace(/\s+/g, ' ').trim()
      : `rendered in crisp ${candidate.color_family || 'editorial'} tones with balanced depth`;
    const rawDesc = `${subj.charAt(0).toUpperCase() + subj.slice(1)} ${setting}, crafted for ${copy.deviceShort}.`;
    description = fitWords(rawDesc, 158).replace(/[.!?]+$/, '') + '.';
    if (description.length < 120) {
      const ext = `${description.slice(0, -1)} with clean contrast and crisp detail.`;
      description = ext.length <= 160 ? ext : description;
    }
  }
  if (!/[.!?)"”]$/.test(description)) description = `${description}.`;
  let descBump = 2;
  const baseDescBody = description.replace(/[.!?]+$/, '');
  while (isDuplicateDesc(description)) {
    const suffix = ` in ${copy.ratioLabel} edition ${descBump++}.`;
    description = `${fitWords(baseDescBody, Math.max(100, 160 - suffix.length))}${suffix}`;
  }
  usedBatch.descriptions.add(description.toLowerCase());

  // 4. Editorial Story (60-110 words, zero photo claims, no TODO)
  let story = typeof preMeta?.story === 'string' ? preMeta.story.trim() : '';
  if (!story || story.length < 80 || story.includes('TODO') || PHOTO_CLAIM_RE.test(story)) {
    const subj = concept?.subject || title.toLowerCase();
    const toneDesc = isAmoled
      ? `Over ${Math.round(candidate.amoled_oled_black_pct || 65)}% of the canvas sits in deep OLED black so dark pixels switch off cleanly and keep glare away at night.`
      : `Carefully balanced ${candidate.color_family || 'neutral'} tones preserve tactile surface micro-detail without harsh clipping or visual clutter.`;
    story = `This digital artwork centers on ${subj}, composed with quiet depth and restrained studio contrast for ${copy.deviceSetup}. ${toneDesc} Built to pair effortlessly with minimal widgets and clean icon rows, it brings calm architectural clarity to everyday screens without overpowering open application windows.`;
  }

  // 5. Tags (5-8 lowercase English tags, 1-3 words each)
  const rawTags = [
    ...(Array.isArray(preMeta?.tags) ? preMeta.tags : []),
    ...(concept?.seo_tags || []),
    category,
    candidate.color_family || 'dark',
    ...(isAmoled ? ['amoled', 'oled'] : []),
    ...(format === 'phone_9_16'
      ? ['phone', 'lockscreen']
      : format === 'ultrawide_21_9'
        ? ['ultrawide', '21x9', 'desktop']
        : format === 'dual_32_9'
          ? ['dual monitor', '32x9', 'desktop']
          : format === 'triple_48_9'
            ? ['triple monitor', '48x9', 'desktop']
            : ['desktop', '4k']),
  ]
    .filter((t) => typeof t === 'string' && !t.includes('TODO'))
    .map((t) => t.toLowerCase().trim())
    .filter((t) => t.length >= 2 && t !== 'none' && t !== 'unknown');
  const tags = [...new Set(rawTags)].slice(0, 8);
  while (tags.length < 5) {
    for (const fallback of ['minimal', 'calm', 'aesthetic', 'modern', 'clean']) {
      if (!tags.includes(fallback) && tags.length < 5) tags.push(fallback);
    }
  }

  // 6. Colors & PrettyScreens download ladder (using scripts/lib.mjs selectDownloadPresets)
  const color = HEX_COLOR_RE.test(candidate.dominant_hex || '') ? candidate.dominant_hex.toLowerCase() : '#111111';
  const validHexList = (list) =>
    Array.isArray(list) ? list.filter((h) => typeof h === 'string' && HEX_COLOR_RE.test(h)).map((h) => h.toLowerCase()) : [];
  const prePalette = validHexList(preMeta?.colors_hex);
  const candPalette = validHexList(candidate.palette_hex);
  const conceptPalette = validHexList(concept?.palette_hex);
  const palette = prePalette.length ? prePalette : candPalette.length ? candPalette : conceptPalette.length ? conceptPalette : [color];
  const validFamilies = new Set(['black', 'gray', 'white', 'red', 'orange', 'green', 'blue', 'purple', 'pink']);
  const family = validFamilies.has(candidate.color_family) ? candidate.color_family : 'black';

  const base = `/wallpapers/${slug}`;
  const { includeOriginal, fitting } = selectDownloadPresets(width, height);
  const downloads = [];
  if (includeOriginal) {
    downloads.push({ label: 'Original', width, height, file: `${base}/${slug}-original.jpg` });
  }
  for (const s of fitting) {
    downloads.push({ label: s.label, width: s.width, height: s.height, file: `${base}/${slug}-${s.width}x${s.height}.jpg` });
  }
  if (!downloads.length) {
    downloads.push({ label: 'Original', width, height, file: `${base}/${slug}-original.jpg` });
  }

  const astro_json = {
    title,
    description,
    story,
    category,
    tags,
    color,
    family,
    palette: palette.slice(0, 5),
    orientation,
    width,
    height,
    thumb: `${base}/thumb.webp`,
    preview: `${base}/preview.webp`,
    downloads,
    added: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
  };

  const seo = buildSeoImageAttributes({ title, width, height, orientation, category, tags, format });

  return {
    slug,
    concept_id: candidate.concept_id || preMeta?.concept_id || concept?.id || null,
    source_file: candidate.file,
    sha256: candidate.sha256,
    format,
    is_amoled: isAmoled,
    seo,
    astro_json,
  };
}

/**
 * Validates generated Astro JSON strictly against scripts/check-content.mjs rules.
 */
export function validatePrettyScreensDraft(draft, { liveIndex = null } = {}) {
  const d = draft.astro_json;
  const errors = [];
  if (JSON.stringify(d).includes('TODO')) errors.push('draft contains TODO placeholder');
  if (!/^[a-z0-9-]+$/.test(draft.slug)) errors.push(`invalid slug "${draft.slug}"`);
  if (!d.title || typeof d.title !== 'string' || d.title.length < 20 || d.title.length > 60) {
    errors.push(`title length ${d.title?.length} outside 20-60`);
  }
  if (/\bwallpapers?\b/i.test(d.title || '')) errors.push('title contains banned word "wallpaper"');
  if (!d.description || typeof d.description !== 'string' || d.description.length < 100 || d.description.length > 160) {
    errors.push(`description length ${d.description?.length} outside 100-160`);
  }
  if (typeof d.description === 'string' && !/[.!?)"”]$/.test(d.description.trim())) {
    errors.push('description missing ending punctuation');
  }
  if (typeof d.description === 'string' && liveIndex?.descriptions?.has(d.description.trim().toLowerCase())) {
    errors.push('duplicate description already exists in live catalog');
  }
  if (PHOTO_CLAIM_RE.test(`${d.title} ${d.description} ${d.story || ''}`)) errors.push('contains banned photo claim');
  if (!Array.isArray(d.tags) || d.tags.length < 5 || d.tags.length > 8) {
    errors.push(`tags count ${d.tags?.length} outside 5-8`);
  } else {
    if (d.tags.some((t) => typeof t !== 'string' || !t.trim() || t !== t.toLowerCase())) {
      errors.push('tags contain invalid or uppercase characters');
    }
    if (new Set(d.tags).size !== d.tags.length) errors.push('tags contain duplicate tags');
  }
  if (!ALLOWED_SITE_CATEGORIES.has(d.category)) errors.push(`unexpected category "${d.category}"`);
  if (!HEX_COLOR_RE.test(d.color || '')) errors.push(`invalid hex color "${d.color}"`);
  if (!Array.isArray(d.palette) || !d.palette.length || d.palette.some((h) => typeof h !== 'string' || !HEX_COLOR_RE.test(h))) {
    errors.push('palette must contain valid #RRGGBB hex colors');
  }
  if (!Number.isInteger(d.width) || d.width <= 0 || !Number.isInteger(d.height) || d.height <= 0) {
    errors.push(`invalid dimensions ${d.width}x${d.height}`);
  } else {
    const ratio = d.width / d.height;
    const expectedOrient = ratio > 1.15 ? 'landscape' : ratio < 0.87 ? 'portrait' : 'square';
    if (d.orientation !== expectedOrient) {
      errors.push(`orientation "${d.orientation}" mismatches ${d.width}x${d.height}`);
    }
    const known = new Set(['3440x1440', '2560x1080', `${d.width}x${d.height}`, ...(d.downloads ?? []).map((x) => `${x.width}x${x.height}`)]);
    for (const field of ['description', 'story']) {
      for (const m of String(d[field] ?? '').matchAll(/\b(\d{3,5})\s*[x×]\s*(\d{3,5})\b/g)) {
        if (!known.has(`${m[1]}x${m[2]}`)) errors.push(`${field} mentions ${m[0]}, which is not a size of this wallpaper`);
      }
    }
  }
  if (!Array.isArray(d.downloads) || d.downloads.length < 1) errors.push('missing downloads array');
  if (!draft.seo?.alt || !draft.seo?.card_alt || !draft.seo?.page_title) errors.push('missing SEO alt/page_title fields');
  if (draft.seo?.page_title?.length > 60) errors.push(`page_title exceeds 60 chars (${draft.seo.page_title.length})`);
  return { valid: errors.length === 0, errors };
}

/** Return a review reason for any master that is not ready to queue. */
export function productionHold(rec) {
  if (!rec || typeof rec !== 'object') return 'Missing manifest record';
  if (rec.qa_status !== 'PASS') return 'QA review required (' + (rec.qa_status || 'unchecked') + ')';
  const badSlug = rec.slug !== undefined && (typeof rec.slug !== 'string' || !rec.slug.trim());
  const hasSha = typeof rec.sha256 === 'string' && rec.sha256.trim().length > 0;
  const hasFmt = typeof rec.format === 'string' && rec.format.trim().length > 0;
  if (badSlug || !hasSha || !hasFmt || !Number.isInteger(rec.width) || !Number.isInteger(rec.height) || rec.width <= 0 || rec.height <= 0) {
    return 'Missing file identity or dimensions';
  }
  const size = classifyFactoryDimensions(rec.width, rec.height, { expectedFormat: rec.format });
  if (size.status !== 'PASS' || !size.meetsProductionMaster) return size.reason || 'Below production dimensions';
  // Older package records sometimes reported PASS even when measured detail was weak.
  const lapOk = typeof rec.sharpness_lap === 'number' && Number.isFinite(rec.sharpness_lap) && rec.sharpness_lap >= THRESHOLDS.sharpness.topLapWarn;
  const hfOk = typeof rec.sharpness_hf === 'number' && Number.isFinite(rec.sharpness_hf) && rec.sharpness_hf >= THRESHOLDS.sharpness.hfRatioWarn;
  if (!(lapOk && hfOk)) {
    return 'Inspect detail at 100% (weak or missing sharpness measurements)';
  }
  if (rec.scale_factor !== undefined && rec.scale_factor !== null) {
    if (typeof rec.scale_factor !== 'number' || !Number.isFinite(rec.scale_factor) || rec.scale_factor <= 0 || rec.scale_factor > 2) {
      return 'Verify original resolution before using this upscale';
    }
  } else if (rec.upscale_engine) {
    return 'Verify original resolution before using this upscale';
  }
  return null;
}

/**
 * Scores and selects up to `count` approved candidates with strict dedup + diversity mixing.
 */
export function selectDripCandidates(
  manifestRecords,
  {
    count = 8,
    maxPerCategory = 2,
    taxonomyById = new Map(),
    taxonomyBySlug = new Map(),
    metaByFile = new Map(),
    liveIndex = { slugs: new Set(), titles: new Set(), descriptions: new Set(), descWordSets: [], retired: new Set() },
    queuedState = { slugs: new Set(), sha256s: new Set(), conceptIds: new Set() },
    catalogSignatures = null,
  } = {},
) {
  const skipped = [];
  const eligible = [];
  const seenSha = new Set();
  const seenConceptIds = new Set();
  const seenEffectiveSlugs = new Set();

  // In append-only manifest.jsonl, the latest record for a slug supersedes earlier records.
  const latestIndexBySlug = new Map();
  for (let i = 0; i < manifestRecords.length; i++) {
    const s = typeof manifestRecords[i]?.slug === 'string' ? manifestRecords[i].slug.trim() : '';
    if (s) latestIndexBySlug.set(s, i);
  }

  for (let i = 0; i < manifestRecords.length; i++) {
    const rec = manifestRecords[i];
    const slugKey = typeof rec?.slug === 'string' ? rec.slug.trim() : '';
    if (slugKey && latestIndexBySlug.get(slugKey) !== i) {
      skipped.push({ slug: slugKey, reason: 'superseded by newer manifest record for same slug' });
      continue;
    }

    const hold = productionHold(rec);
    if (hold) {
      skipped.push({ slug: slugKey || '(missing-slug)', reason: hold });
      continue;
    }
    if (!slugKey) {
      skipped.push({ slug: '(missing-slug)', reason: 'Missing slug in manifest record' });
      continue;
    }

    const fileBase = path.basename(rec.file || `${rec.slug}.webp`);
    const preMeta = metaByFile.get(fileBase) || null;
    const concept =
      (rec.concept_id && taxonomyById.get(rec.concept_id)) ||
      (preMeta?.concept_id && taxonomyById.get(preMeta.concept_id)) ||
      taxonomyBySlug.get(rec.slug) ||
      null;
    const effectiveConceptId = rec.concept_id || preMeta?.concept_id || null;
    const preSlug = typeof preMeta?.slug === 'string' && preMeta.slug.trim() ? slugify(preMeta.slug) : null;
    const effectiveSlug = preSlug || rec.slug;

    if (rec.sha256 && (queuedState.sha256s.has(rec.sha256) || seenSha.has(rec.sha256))) {
      skipped.push({ slug: rec.slug, reason: 'duplicate or already queued sha256' });
      continue;
    }
    if (effectiveConceptId && (queuedState.conceptIds.has(effectiveConceptId) || seenConceptIds.has(effectiveConceptId))) {
      skipped.push({ slug: rec.slug, reason: `concept_id ${effectiveConceptId} already queued or duplicated in manifest` });
      continue;
    }
    if (
      liveIndex.slugs.has(rec.slug) ||
      liveIndex.retired.has(rec.slug) ||
      queuedState.slugs.has(rec.slug) ||
      liveIndex.slugs.has(effectiveSlug) ||
      liveIndex.retired.has(effectiveSlug) ||
      queuedState.slugs.has(effectiveSlug) ||
      seenEffectiveSlugs.has(effectiveSlug)
    ) {
      skipped.push({ slug: rec.slug, reason: 'slug already exists in live, retired, or queued state' });
      continue;
    }

    if (Array.isArray(catalogSignatures) && catalogSignatures.length && rec.signature) {
      let catalogClone = null;
      for (const item of catalogSignatures) {
        if (!item?.sig || item.slug === rec.slug || item.slug === effectiveSlug) continue;
        const detail = signatureDistanceDetail(rec.signature, item.sig);
        const sharedTokens = countSharedSpecificTokens(rec.slug, item.slug);
        const source = item.source || 'live';
        const visualFail = detail.distance < SIMILAR_THRESHOLDS.failDist && detail.structure <= SIMILAR_THRESHOLDS.failStructMax;
        const rejectedFail =
          source === 'rejected' &&
          detail.distance < SIMILAR_THRESHOLDS.rejectedFailDist &&
          detail.structure <= SIMILAR_THRESHOLDS.rejectedFailStructMax;
        const hybridFail =
          detail.distance < SIMILAR_THRESHOLDS.hybridFailDist &&
          sharedTokens.length >= SIMILAR_THRESHOLDS.hybridMinTokens;
        if (visualFail || rejectedFail || hybridFail) {
          catalogClone = { slug: item.slug, source, distance: detail.distance };
          break;
        }
      }
      if (catalogClone) {
        skipped.push({
          slug: rec.slug,
          reason: `perceptually too similar to catalog item "${catalogClone.slug}" [${catalogClone.source}] (distance ${catalogClone.distance.toFixed(3)})`,
        });
        continue;
      }
    }

    if (rec.sha256) seenSha.add(rec.sha256);
    if (effectiveConceptId) seenConceptIds.add(effectiveConceptId);
    seenEffectiveSlugs.add(effectiveSlug);

    const siteCat = String(preMeta?.category || concept?.site_category || 'minimal').toLowerCase();

    // Composite priority score: catalog gap + QA quality + AMOLED precision
    let score = 0;
    score += 30;
    score += FORMAT_PRIORITY_SCORE[rec.format] ?? 10;
    score += CATEGORY_PRIORITY_SCORE[siteCat] ?? 10;
    if (Number(rec.sharpness_hf) >= 0.52) score += 10;
    if (Number(rec.sharpness_lap) >= 18) score += 6;
    if (rec.format === 'phone_9_16' && Number(rec.amoled_exact_zero_pct) >= 55) score += 12;

    eligible.push({ rec, siteCat, family: rec.color_family || 'unknown', format: rec.format || 'desktop_16_9', score });
  }

  eligible.sort((a, b) => b.score - a.score || a.rec.slug.localeCompare(b.rec.slug));

  const selected = [];
  const catCounts = new Map();
  const fmtCounts = new Map();
  const familyCounts = new Map();

  const isPerceptualDuplicateInBatch = (candRec) => {
    if (!candRec.signature) return false;
    for (const s of selected) {
      if (!s.rec.signature) continue;
      const d = signatureDistanceDetail(candRec.signature, s.rec.signature);
      if (d.distance <= 0.085 && d.structure <= 0.18) return true;
    }
    return false;
  };

  // Multi-pass greedy diversity picker: prefers unseen formats + families while enforcing maxPerCategory
  const remaining = [...eligible];
  while (selected.length < count && remaining.length > 0) {
    let bestIdx = -1;
    let bestAdjusted = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const item = remaining[i];
      const cCount = catCounts.get(item.siteCat) || 0;
      if (cCount >= maxPerCategory) continue;
      const fCount = fmtCounts.get(item.format) || 0;
      const colCount = familyCounts.get(item.family) || 0;
      const adjusted = item.score - fCount * 18 - cCount * 14 - colCount * 8;
      if (adjusted > bestAdjusted) {
        bestAdjusted = adjusted;
        bestIdx = i;
      }
    }

    // Relax category cap only if no item fits under strict cap
    if (bestIdx === -1) {
      bestIdx = 0;
    }

    const [picked] = remaining.splice(bestIdx, 1);
    if (isPerceptualDuplicateInBatch(picked.rec)) {
      skipped.push({ slug: picked.rec.slug, reason: 'perceptually too close to another candidate in this batch' });
      continue;
    }
    selected.push({ ...picked, priority_score: picked.score });
    catCounts.set(picked.siteCat, (catCounts.get(picked.siteCat) || 0) + 1);
    fmtCounts.set(picked.format, (fmtCounts.get(picked.format) || 0) + 1);
    familyCounts.set(picked.family, (familyCounts.get(picked.family) || 0) + 1);
  }

  return { selected, skipped };
}

/**
 * Full pipeline: load manifest + taxonomy + live index -> select N diverse items ->
 * generate & validate 1:1 PrettyScreens SEO drafts -> stage batch directory (unless dryRun).
 */
export async function prepareDripBatch(options = {}) {
  const {
    count = 8,
    manifestPath = DEFAULT_MANIFEST_PATH,
    taxonomyPath = DEFAULT_TAXONOMY_PATH,
    metadataPath = null,
    sourceDir = null,
    outDir = path.resolve('drip-batch-staging'),
    stateFile = null,
    markQueued = false,
    maxPerCategory = 2,
    contentDir = CONTENT_DIR,
    publicRoot,
    retiredPath = DEFAULT_RETIRED_PATH,
    checkCatalog = false,
    catalogSignatures = null,
    dryRun = false,
  } = options;

  const manifestRecords = await loadManifest(manifestPath);
  const taxonomyById = new Map();
  const taxonomyBySlug = new Map();
  try {
    const tax = JSON.parse(await fs.readFile(taxonomyPath, 'utf8'));
    for (const c of tax.concepts || []) {
      taxonomyById.set(c.id, c);
      taxonomyBySlug.set(c.slug, c);
    }
  } catch {
    /* optional taxonomy */
  }

  const metaByFile = new Map();
  if (metadataPath) {
    const rawMeta = JSON.parse(await fs.readFile(metadataPath, 'utf8'));
    for (const item of Array.isArray(rawMeta) ? rawMeta : rawMeta.wallpapers || []) {
      if (item.file) metaByFile.set(path.basename(item.file), item);
    }
  }

  const liveIndex = await loadLiveCatalogIndex({ contentDir, retiredPath });
  const queuedState = await loadQueuedState(stateFile);
  const resolvedCatalogSignatures =
    checkCatalog
      ? (catalogSignatures ?? (await loadCatalogSignatures({ contentDir, publicRoot, retiredPath })))
      : null;

  // Do not stage a different file under a previously approved name.
  const unavailable = [];
  const verified = [];
  for (const rec of manifestRecords) {
    if (!sourceDir || productionHold(rec)) {
      verified.push(rec);
      continue;
    }
    const filename = rec.file || rec.slug + '.webp';
    const base = path.resolve(sourceDir);
    let ok = false;
    for (const name of new Set([filename, path.basename(filename)])) {
      const file = path.resolve(base, name);
      if (!isInsideDir(base, file)) continue;
      const bytes = await fs.readFile(file).catch(() => null);
      if (!bytes || createHash('sha256').update(bytes).digest('hex') !== rec.sha256) continue;
      const meta = await sharp(bytes, { limitInputPixels: 300_000_000 }).metadata().catch(() => null);
      const dims = effectiveMetadataDims(meta);
      if (dims && dims.width === rec.width && dims.height === rec.height) {
        verified.push({ ...rec, file: name });
        ok = true;
        break;
      }
    }
    if (!ok) unavailable.push({ slug: rec.slug, reason: 'Missing master or changed file. Run QA again.' });
  }
  const { selected, skipped } = selectDripCandidates(verified, {
    count,
    maxPerCategory,
    taxonomyById,
    taxonomyBySlug,
    metaByFile,
    liveIndex,
    queuedState,
    catalogSignatures: resolvedCatalogSignatures,
  });

  skipped.push(...unavailable);
  const usedBatch = { slugs: new Set(), titles: new Set(), descriptions: new Set() };
  const drafts = [];
  const validationErrors = [];

  for (const item of selected) {
    const draft = buildPrettyScreensDraft(item.rec, {
      taxonomyById,
      taxonomyBySlug,
      metaByFile,
      liveIndex,
      usedBatch,
    });
    const check = validatePrettyScreensDraft(draft, { liveIndex });
    if (!check.valid) {
      validationErrors.push({ slug: draft.slug, errors: check.errors });
      continue;
    }
    drafts.push({ ...draft, priority_score: item.priority_score });
  }

  if (validationErrors.length) {
    throw new Error(`SEO draft validation failed: ${JSON.stringify(validationErrors)}`);
  }

  const summary = {
    created_at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    requested_count: count,
    selected_count: drafts.length,
    skipped_count: skipped.length,
    by_format: drafts.reduce((m, d) => ((m[d.format] = (m[d.format] || 0) + 1), m), {}),
    by_category: drafts.reduce((m, d) => ((m[d.astro_json.category] = (m[d.astro_json.category] || 0) + 1), m), {}),
    by_family: drafts.reduce((m, d) => ((m[d.astro_json.family] = (m[d.astro_json.family] || 0) + 1), m), {}),
  };

  if (!dryRun) {
    const imagesOut = path.join(outDir, 'images');
    const draftsOut = path.join(outDir, 'astro-drafts');
    await fs.mkdir(imagesOut, { recursive: true });
    await fs.mkdir(draftsOut, { recursive: true });

    for (const d of drafts) {
      await fs.writeFile(path.join(draftsOut, `${d.slug}.json`), JSON.stringify(d.astro_json, null, 2) + '\n', 'utf8');
      if (sourceDir && d.source_file) {
        const base = path.resolve(sourceDir);
        const candidates = [
          path.resolve(base, d.source_file),
          path.resolve(base, path.basename(d.source_file)),
        ];
        for (const srcPath of candidates) {
          if (!isInsideDir(base, srcPath)) continue;
          const exists = await fs.access(srcPath).then(() => true).catch(() => false);
          if (exists) {
            const ext = path.extname(srcPath) || '.webp';
            await fs.copyFile(srcPath, path.join(imagesOut, `${d.slug}${ext}`));
            d.staged_image = path.join('images', `${d.slug}${ext}`);
            break;
          }
        }
      }
    }

    await fs.writeFile(
      path.join(outDir, 'batch-manifest.json'),
      JSON.stringify({ summary, items: drafts, skipped }, null, 2) + '\n',
      'utf8',
    );

    const readmeLines = [
      `# Drip-Feed Batch (${summary.created_at})`,
      '',
      `- Selected: **${summary.selected_count}** wallpapers (requested ${summary.requested_count}, skipped ${summary.skipped_count})`,
      `- Formats: \`${JSON.stringify(summary.by_format)}\``,
      `- Categories: \`${JSON.stringify(summary.by_category)}\``,
      `- Color families: \`${JSON.stringify(summary.by_family)}\``,
      '',
      '## Wallpapers in this pack',
      ...drafts.map(
        (d, idx) =>
          `${idx + 1}. **${d.astro_json.title}** (\`${d.slug}\`) — \`${d.format}\`, \`${d.astro_json.category}\`, \`${d.astro_json.family}\` | Alt: "${d.seo.card_alt}"`,
      ),
      '',
      '## Next steps to publish to PrettyScreens',
      '1. Review images in `images/` and verify master 4K/UW/32:9/48:9 resolution (`upscale_and_package.mjs` if needed).',
      '2. Process each approved master with `npm run process -- <image> <slug>` and merge SEO copy from `astro-drafts/<slug>.json`.',
      '3. Sync generated `public/wallpapers/` to Cloudflare R2: `node scripts/wallpaper-factory/r2_sync.mjs push public/wallpapers --prefix wallpapers --target live --update-manifest`.',
      '4. Run `npm run verify` before committing `src/content/wallpapers/` and `src/data/media-manifest.json`.',
      '',
    ];
    await fs.writeFile(path.join(outDir, 'README-batch.md'), readmeLines.join('\n'), 'utf8');

    if (markQueued && stateFile && drafts.length) {
      await fs.mkdir(path.dirname(stateFile), { recursive: true });
      const lines =
        drafts
          .map((d) =>
            JSON.stringify({
              queued_at: summary.created_at,
              slug: d.slug,
              concept_id: d.concept_id,
              sha256: d.sha256,
              format: d.format,
              category: d.astro_json.category,
            }),
          )
          .join('\n') + '\n';
      await fs.appendFile(stateFile, lines, 'utf8');
    }
  }

  return { summary, items: drafts, skipped, outDir: dryRun ? null : outDir };
}

async function runCli(argv) {
  const opts = {
    count: 8,
    manifestPath: DEFAULT_MANIFEST_PATH,
    taxonomyPath: DEFAULT_TAXONOMY_PATH,
    metadataPath: null,
    sourceDir: null,
    outDir: path.resolve('drip-batch-staging'),
    stateFile: null,
    markQueued: false,
    maxPerCategory: 2,
    checkCatalog: false,
    dryRun: false,
    json: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      console.log('Usage: node scripts/wallpaper-factory/prepare_drip_batch.mjs [--count 8] [--manifest <path>] [--metadata <path>] [--source-dir <dir>] [--out-dir <dir>] [--state-file <path>] [--mark-queued] [--check-catalog] [--dry-run] [--json]');
      return 0;
    } else if (a === '--count') opts.count = Number(argv[++i]);
    else if (a === '--manifest') opts.manifestPath = path.resolve(argv[++i]);
    else if (a === '--taxonomy') opts.taxonomyPath = path.resolve(argv[++i]);
    else if (a === '--metadata') opts.metadataPath = path.resolve(argv[++i]);
    else if (a === '--source-dir') opts.sourceDir = path.resolve(argv[++i]);
    else if (a === '--out-dir') opts.outDir = path.resolve(argv[++i]);
    else if (a === '--state-file') opts.stateFile = path.resolve(argv[++i]);
    else if (a === '--mark-queued') opts.markQueued = true;
    else if (a === '--max-per-category') opts.maxPerCategory = Number(argv[++i]);
    else if (a === '--check-catalog') opts.checkCatalog = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--json') opts.json = true;
    else {
      console.error(`Unknown option: ${a}`);
      return 1;
    }
  }

  const res = await prepareDripBatch(opts);
  if (opts.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(
      `✓ Drip-Feed batch prepared${opts.dryRun ? ' (dry-run)' : ''}: ${res.summary.selected_count}/${res.summary.requested_count} wallpapers | Formats: ${JSON.stringify(res.summary.by_format)} | Categories: ${JSON.stringify(res.summary.by_category)}`,
    );
    for (const d of res.items) {
      console.log(`  • [${d.format}] ${d.slug} — "${d.astro_json.title}" (${d.astro_json.category}, ${d.astro_json.family})`);
    }
    if (!opts.dryRun) console.log(`Staged to: ${res.outDir}`);
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
