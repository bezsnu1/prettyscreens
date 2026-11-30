#!/usr/bin/env node
// Fully automatic pipeline: for each image in inbox/ → Gemini writes title,
// description, category and tags → all sizes are generated → JSON is written →
// the source file is removed from inbox/.
// Needs env GEMINI_API_KEY (free key from https://aistudio.google.com/apikey).
// Optional: GEMINI_MODEL (default gemini-flash-latest), MAX_PER_RUN (default 20).
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { INBOX_DIR, IMAGE_EXT, existingCategories, processImage, uniqueSlug } from './lib.mjs';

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

const files = (await fs.readdir(INBOX_DIR)).filter((f) => IMAGE_EXT.test(f)).slice(0, MAX);
if (!files.length) { console.log('Inbox empty – nothing to do.'); process.exit(0); }
if (!KEY) { console.error('Missing GEMINI_API_KEY – add it in GitHub: Settings → Secrets and variables → Actions.'); process.exit(1); }

const added = [];
const failed = [];
for (const f of files) {
  const full = path.join(INBOX_DIR, f);
  console.log(`→ ${f}`);
  try {
    const meta = await describe(full, await existingCategories());
    const slug = await uniqueSlug(meta.slug);
    await processImage(full, slug, meta);
    await fs.rm(full);
    added.push(`${meta.title} (/wallpaper/${slug}/)`);
    console.log(`  ✓ ${slug}`);
  } catch (err) {
    failed.push(`${f}: ${err.message}`);
    console.error(`  ✗ ${err.message}`);
  }
}

const summary = `Added ${added.length} wallpaper(s):\n${added.map((a) => `- ${a}`).join('\n')}` +
  (failed.length ? `\n\nFailed:\n${failed.map((a) => `- ${a}`).join('\n')}` : '');
console.log('\n' + summary);
await fs.writeFile(path.join(INBOX_DIR, '.last-run.txt'), summary + '\n');
if (process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
if (!added.length && failed.length) process.exit(1);
