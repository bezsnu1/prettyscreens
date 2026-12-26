#!/usr/bin/env node
// Fully automatic pipeline: for each image in inbox/ → local QA + similarity gate →
// Gemini writes title, description, category and tags → all sizes are generated →
// JSON is written → the source file is removed from inbox/.
// Rejected files stay in inbox/ and are recorded in `failed` with the exact reason.
// Needs env GEMINI_API_KEY (free key from https://aistudio.google.com/apikey).
// Optional: GEMINI_MODEL (default gemini-flash-latest), MAX_PER_RUN (default 20).
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { INBOX_DIR, IMAGE_EXT, existingCategories, processImage, slugify, uniqueSlug } from './lib.mjs';
import { assertWallpaperQuality } from './qa-wallpaper.mjs';
import { loadCatalogSignatures } from './similar-check.mjs';

const PHOTO_CLAIM_RE = /\bphotographed\b|\bthis photo(?:graph)?\b|\breal photo(?:graph)?\b|\bshot on\b|\bcaptured (?:on|with) (?:a |an )?(?:camera|film|drone|dslr)\b/i;

/**
 * Validates metadata returned by describeFn before writing files or removing the source from inbox.
 */
export function validateInboxMetadata(meta) {
  const issues = [];
  if (!meta || typeof meta !== 'object') {
    return { valid: false, issues: ['metadata must be an object'] };
  }
  const title = typeof meta.title === 'string' ? meta.title.trim() : '';
  const description = typeof meta.description === 'string' ? meta.description.trim() : '';
  const category = typeof meta.category === 'string' ? meta.category.trim() : '';
  const rawSlug = typeof meta.slug === 'string' ? meta.slug.trim() : '';

  if (!title || title.length < 10 || title.length > 70) {
    issues.push(`title must be a 10-70 char string (got ${title.length})`);
  }
  if (/\bwallpapers?\b/i.test(title)) {
    issues.push('title must not include the word "wallpaper"');
  }
  if (!description || !/[.!?)"”]$/.test(description)) {
    issues.push('description must be a full sentence ending with punctuation');
  }
  if (PHOTO_CLAIM_RE.test(`${title} ${description}`)) {
    issues.push('metadata claims a real photograph instead of digital artwork');
  }
  if (!category || category !== category.toLowerCase() || !/^[a-z0-9-]+$/.test(category)) {
    issues.push(`invalid lowercase category "${category}"`);
  } else if (category === 'motivation') {
    issues.push('category "motivation" is isolated and cannot be imported via auto-inbox');
  }
  if (!Array.isArray(meta.tags) || meta.tags.length < 3) {
    issues.push('needs at least 3 tags');
  } else {
    const validTags = [];
    for (const t of meta.tags) {
      if (typeof t !== 'string' || !t.trim() || t !== t.toLowerCase()) {
        issues.push(`invalid lowercase tag (${JSON.stringify(t)})`);
      } else {
        validTags.push(t.trim());
      }
    }
    if (new Set(validTags).size < 3) issues.push('needs at least 3 distinct lowercase tags');
  }
  if (!rawSlug || /[\\/]|\.\./.test(rawSlug) || !slugify(rawSlug)) {
    issues.push(`invalid slug "${rawSlug}"`);
  }
  if (JSON.stringify({ title, description, category, tags: meta.tags, slug: rawSlug }).includes('TODO')) {
    issues.push('metadata contains TODO placeholder');
  }
  return { valid: issues.length === 0, issues };
}

const KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const FALLBACK = 'gemini-flash-lite-latest';
const MAX = Number(process.env.MAX_PER_RUN || 20);

async function askGemini(model, imageB64, categories) {
  const prompt = `You are an SEO copywriter for an English wallpaper website.
Look at this wallpaper and return ONLY JSON with these keys:
- "title": natural, descriptive English title, 30-60 characters, no word "wallpaper", Title Case.
- "description": 120-160 characters, natural English, describes what is visible, mood and colors, and mentions it suits desktop or phone backgrounds. No keyword stuffing.
- "category": ONE lowercase category. Prefer one of the existing: [${categories.join(', ')}]. Create a new short one (e.g. "nature", "minimal", "abstract", "space", "dark", "city", "animals", "anime", "cars", "gradient") only if none fits.
- "tags": 5-8 lowercase English tags (style, colors, subject, mood), each 1-3 words.
- "slug": short URL slug from the title, lowercase, hyphens, max 6 words.`;
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageB64}` } },
      ] }],
    }),
  });
  if (!res.ok) {
    const err = new Error(`Gemini ${model} HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    if ([400, 401, 403].includes(res.status) && /api key/i.test(err.message)) err.fatal = true; // bad key – no point retrying
    throw err;
  }
  const text = (await res.json()).choices[0].message.content;
  const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  if (!json.title || !json.description || !json.category || !Array.isArray(json.tags)) throw new Error('Incomplete JSON from Gemini');
  return {
    title: json.title.trim(),
    description: json.description.trim(),
    category: json.category.toLowerCase().trim(),
    tags: [...new Set(json.tags.map((t) => t.toLowerCase().trim()))].slice(0, 8),
    slug: json.slug || json.title,
  };
}

async function describe(file, categories) {
  const small = (await sharp(file).rotate().resize({ width: 1024, height: 1024, fit: 'inside' }).jpeg({ quality: 80 }).toBuffer()).toString('base64');
  for (const model of [MODEL, FALLBACK]) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try { return await askGemini(model, small, categories); }
      catch (err) {
        if (err.fatal) { console.error('Invalid GEMINI_API_KEY – check the secret.'); process.exit(1); }
        console.warn(`  ${err.message} (attempt ${attempt})`);
        await new Promise((r) => setTimeout(r, 4000 * attempt));
      }
    }
  }
  throw new Error('Gemini failed for ' + file);
}

/**
 * Processes a batch of inbox image filenames through the strict QA + similarity gate
 * (no --force bypass). Rejected files remain in inboxDir and are listed in `failed`.
 */
export async function processInboxBatch(files, opts = {}) {
  const {
    inboxDir = INBOX_DIR,
    describeFn = describe,
    processImageFn = processImage,
    uniqueSlugFn = uniqueSlug,
    existingCategoriesFn = existingCategories,
    similarityLimit,
    contentDir,
    publicRoot,
    logger = console,
  } = opts;

  const similarityCatalog = opts.similarityCatalog
    ? [...opts.similarityCatalog]
    : await loadCatalogSignatures({ contentDir, publicRoot });

  const added = [];
  const failed = [];

  for (const f of files) {
    const full = path.join(inboxDir, f);
    logger.log(`→ ${f}`);
    try {
      // Hard gate: no override in auto-inbox; rejects low-res, blurry, flat, slop, bordered or duplicate images
      const qa = await assertWallpaperQuality(full, {
        name: f,
        checkSimilar: true,
        similarLimit: similarityLimit,
        similarityCatalog,
        force: false,
      });
      if (qa.status === 'WARN') {
        throw new Error('Review required before import: ' + qa.reasons.join('; '));
      }

      const meta = await describeFn(full, await existingCategoriesFn());
      const metaCheck = validateInboxMetadata(meta);
      if (!metaCheck.valid) {
        throw new Error(`Invalid metadata before import: ${metaCheck.issues.join('; ')}`);
      }
      const slug = await uniqueSlugFn(meta.slug);
      await processImageFn(full, slug, meta);
      await fs.rm(full);
      if (qa.similarity?.signature) {
        similarityCatalog.push({
          slug,
          source: 'inbox',
          orientation: qa.dimensions.orientation,
          sig: qa.similarity.signature,
        });
      }
      added.push(`${meta.title} (/wallpaper/${slug}/)`);
      logger.log(`  ✓ ${slug}`);
    } catch (err) {
      failed.push(`${f}: ${err.message}`);
      logger.error(`  ✗ ${err.message}`);
    }
  }

  return { added, failed };
}

async function runCli() {
  const files = (await fs.readdir(INBOX_DIR)).filter((f) => IMAGE_EXT.test(f)).slice(0, MAX);
  if (!files.length) {
    console.log('Inbox empty – nothing to do.');
    return 0;
  }
  if (!KEY) {
    console.error('Missing GEMINI_API_KEY – add it in GitHub: Settings → Secrets and variables → Actions.');
    return 1;
  }

  const { added, failed } = await processInboxBatch(files);
  const summary = `Added ${added.length} wallpaper(s):\n${added.map((a) => `- ${a}`).join('\n')}` +
    (failed.length ? `\n\nFailed:\n${failed.map((a) => `- ${a}`).join('\n')}` : '');
  console.log('\n' + summary);
  await fs.writeFile(path.join(INBOX_DIR, '.last-run.txt'), summary + '\n');
  if (process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
  return !added.length && failed.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli();
}
