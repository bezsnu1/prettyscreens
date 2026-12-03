// Renders motivational quote wallpapers: an existing catalog wallpaper as a darkened/softened
// background + typeset quote (Instrument Serif / Inter, self-hosted TTFs in scripts/fonts).
// Usage: node scripts/motivation-wallpapers.mjs [slug …]   (no args = all entries below that don't exist yet)
// Quotes: public-domain authors or original lines only (see ROADMAP Phase 12).
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT, PUBLIC_DIR, processImage, exists } from './lib.mjs';

const SERIF = path.join(ROOT, 'scripts/fonts/instrument-serif-latin.ttf');
const SANS = path.join(ROOT, 'scripts/fonts/inter-latin-var.ttf');

/** layout: where the text block's vertical centre sits (0–1) and horizontal anchor. */
export const ITEMS = [
  {
    slug: 'discipline-single-step-moonlit-dune-quote-phone',
    bg: 'moonlit-silver-desert-dune-milky-way-phone', size: [1440, 2560],
    lines: ['A journey of', 'a thousand miles', 'begins with', 'a single step.'], by: 'Lao Tzu',
    tone: 'dark', cy: 0.5, fs: 0.108, scrim: 0.55,
    meta: {
      title: 'A Single Step – Discipline Quote for Phone',
      description: 'Lao Tzu\'s line about the first step, set in elegant serif type over a moonlit desert dune under the Milky Way. A calm discipline lock screen for phones.',
      story: 'A thousand miles looks impossible until you only look at the next step. This lock screen pairs Lao Tzu\'s line with a lone dune under the Milky Way: one ridge, one direction, nothing to distract you. The type sits below the clock zone, so the quote stays readable on both the lock screen and the home screen. Use it on days when the plan feels too big and the only task is to begin.',
      category: 'motivation',
      tags: ['motivation', 'discipline', 'lao tzu quote', 'lock screen', 'desert', 'dark', 'phone'],
    },
  },
  {
    slug: 'stoic-imagination-fjord-quote-phone',
    bg: 'nordic-dark-fjord-cliffs-silver-mist-phone', size: [1440, 2560],
    lines: ['We suffer more', 'often in imagination', 'than in reality.'], by: 'Seneca',
    tone: 'dark', cy: 0.52, fs: 0.1, scrim: 0.5,
    meta: {
      title: 'Imagination vs Reality – Seneca Stoic Phone',
      description: 'Seneca\'s reminder that most fears never happen, typeset in refined serif over a still, misty fjord. A quiet stoic wallpaper for phone lock screens.',
      story: 'Seneca wrote this to a friend almost two thousand years ago, and it still fits an anxious Monday. The still black water and low mist of the fjord give the sentence room to land. The quote is placed in the middle of the screen, below the lock-screen clock and above the dock. Choose it when you want a gentle stoic nudge every time you pick up your phone.',
      category: 'motivation',
      tags: ['motivation', 'stoic', 'seneca quote', 'stoicism', 'fjord', 'dark', 'phone'],
    },
  },
  {
    slug: 'work-great-enthusiasm-alpine-spire-quote-phone',
    bg: 'dolomites-solitary-snow-spire-cloud-sea-phone', size: [1440, 2560],
    lines: ['Nothing great was', 'ever achieved without', 'enthusiasm.'], by: 'Ralph Waldo Emerson',
    tone: 'dark', cy: 0.4, fs: 0.092, scrim: 0.45,
    meta: {
      title: 'Nothing Great Without Enthusiasm – Emerson Phone',
      description: 'Emerson\'s line on enthusiasm in clean serif type over a lone alpine spire rising from a sea of clouds. A motivating work and career phone wallpaper.',
      story: 'Emerson wrote that nothing great was ever achieved without enthusiasm, and the spire above the clouds is a good picture of it: one hard peak, a long way up, a clear sky. The photo is darkened and softened just enough that the white serif stays crisp. A fitting lock screen for a big project, a new job or a hard season at work.',
      category: 'motivation',
      tags: ['motivation', 'money and work', 'emerson quote', 'career', 'mountain', 'clouds', 'phone'],
    },
  },
  {
    slug: 'calm-be-gentle-keep-going-birch-mist-quote-phone',
    bg: 'snowy-silver-birch-winter-mist-phone', size: [1440, 2560],
    lines: ['Be gentle.', 'Keep going.'], by: '',
    tone: 'light', cy: 0.52, fs: 0.125, scrim: 0.5,
    meta: {
      title: 'Be Gentle, Keep Going – Calm Phone Quote',
      description: 'A soft, original two-line reminder in dark serif type over snowy birches in winter mist. A calm self-care lock screen for phone, light and airy.',
      story: 'Not every motivational wallpaper has to shout. This one is a soft reminder for slow days: be kind to yourself and keep walking. The pale birch forest in winter mist keeps the screen light and quiet, and the dark serif type stays easy to read on bright backgrounds. It works well with dark widgets and light-mode icons.',
      category: 'motivation',
      tags: ['motivation', 'calm and self-care', 'original quote', 'winter', 'light', 'minimal', 'phone'],
    },
  },
  {
    slug: 'study-focus-quiet-strength-concrete-light-quote-4k',
    bg: 'brutalist-concrete-gallery-sunlight-beam', size: [3840, 2160],
    lines: ['Focus is a', 'quiet kind', 'of strength.'], by: '',
    tone: 'dark', cx: 0.27, cy: 0.5, fs: 0.1, scrim: 0.5, side: 'left',
    meta: {
      title: 'Focus Is Quiet Strength – Study Desktop 4K',
      description: 'An original focus line in elegant serif type beside a beam of light in a concrete hall. A calm 4K study and deep-work desktop that keeps icons clear.',
      story: 'A single beam of light, a lone figure and a lot of empty concrete: the picture of undivided attention. The line is original and set on the plain concrete wall, away from the beam and the figure. Native 3840×2160, with type large enough to read from a desk but quiet enough to forget while you work.',
      category: 'motivation',
      tags: ['motivation', 'study and focus', 'original quote', 'deep work', 'concrete', 'desktop', '4k'],
    },
  },
  {
    slug: 'morning-begin-before-ready-saharan-dunes-quote-4k',
    bg: 'golden-hour-saharan-desert-dunes', size: [3840, 2160],
    lines: ['Begin before', 'you feel ready.'], by: '',
    tone: 'dark', cx: 0.3, cy: 0.42, fs: 0.115, scrim: 0.3, side: 'left',
    meta: {
      title: 'Begin Before You Feel Ready – Morning Desktop 4K',
      description: 'An original morning-mindset line in serif type over golden-hour Saharan dunes. A warm 4K desktop that nudges you to start the day before you feel ready.',
      story: 'Waiting to feel ready is the most common way to never start. This wallpaper puts the reminder above a golden-hour dune ridge, where one sharp line of light splits the shadow from the sun. The text sits in the quiet sky area, above the shadowed dune flank. Native 4K, ideal for the first screen you see in the morning.',
      category: 'motivation',
      tags: ['motivation', 'morning and mindset', 'original quote', 'sunrise', 'desert', 'desktop', '4k'],
    },
  },
];

async function textImage(text, { font, size, color, spacing = 0, align = 'centre', lineH = 1 }) {
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const markup = `<span foreground="${color}" letter_spacing="${Math.round(spacing * 1024)}">${esc}</span>`;
  return sharp({
    text: { text: markup, font: `${font} ${size}`, fontfile: font.startsWith('Inter') ? SANS : SERIF, rgba: true, align, dpi: 72, spacing: Math.round(size * (lineH - 1.2)), wrap: 'none' },
  }).png().toBuffer();
}

async function noise(w, h, amp) {
  const buf = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const v = 128 + (Math.random() - 0.5) * 255 * amp * 2;
    buf[i * 4] = buf[i * 4 + 1] = buf[i * 4 + 2] = v; buf[i * 4 + 3] = 255;
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

export async function render(it) {
  const [W, H] = it.size;
  const srcFile = path.join(PUBLIC_DIR, it.bg, `${it.bg}-${W}x${H}.jpg`);
  const dark = it.tone === 'dark';
  const phone = H > W;
  let bg = sharp(srcFile).resize(W, H, { fit: 'cover' }).blur(phone ? 4 : 3).modulate({ brightness: dark ? 0.72 : 1.04, saturation: dark ? 0.9 : 0.75 });
  const scrim = Buffer.from(`<svg width="${W}" height="${H}"><defs>
    <radialGradient id="g" cx="${(it.cx ?? 0.5) * 100}%" cy="${it.cy * 100}%" r="${phone ? 62 : 55}%">
      <stop offset="0" stop-color="${dark ? '#000' : '#fff'}" stop-opacity="${it.scrim}"/>
      <stop offset="1" stop-color="${dark ? '#000' : '#fff'}" stop-opacity="${dark ? 0.12 : 0.05}"/></radialGradient>
    <linearGradient id="v" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${dark ? '#000' : '#fff'}" stop-opacity="${dark ? 0.28 : 0.1}"/>
      <stop offset="0.35" stop-color="#000" stop-opacity="0"/>
      <stop offset="0.7" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="${dark ? '#000' : '#fff'}" stop-opacity="${dark ? 0.35 : 0.12}"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" fill="url(#v)"/></svg>`);
  const base = await bg.composite([{ input: scrim }]).png().toBuffer();

  const px = Math.round((phone ? W : H) * it.fs);
  const ink = dark ? '#f4efe6' : '#1d1f24';
  const quote = await textImage(it.lines.join('\n'), { font: 'Instrument Serif', size: px, color: ink, spacing: -px * 0.005, lineH: 1.08 });
  const qm = await sharp(quote).metadata();
  const layers = [];
  const gap = Math.round(px * 0.5);
  let attr = null, rule = null, am = { width: 0, height: 0 };
  if (it.by) {
    const apx = Math.round(px * 0.24);
    attr = await textImage(it.by.toUpperCase(), { font: 'Inter', size: apx, color: dark ? '#d8d2c6' : '#3a3d44', spacing: apx * 0.22 });
    am = await sharp(attr).metadata();
  }
  const ruleH = Math.max(3, Math.round(px * 0.025)), ruleW = Math.round(px * 0.55);
  const blockH = qm.height + gap + ruleH + (attr ? gap * 0.8 + am.height : 0);
  const cx = Math.round((it.cx ?? 0.5) * W);
  let y = Math.round(it.cy * H - blockH / 2);
  layers.push({ input: quote, left: Math.round(cx - qm.width / 2), top: y });
  y += qm.height + gap;
  rule = await sharp({ create: { width: ruleW, height: ruleH, channels: 4, background: dark ? '#e0b873' : '#8a6a3a' } }).png().toBuffer();
  layers.push({ input: rule, left: Math.round(cx - ruleW / 2), top: y });
  y += ruleH + Math.round(gap * 0.8);
  if (attr) layers.push({ input: attr, left: Math.round(cx - am.width / 2), top: y });

  const grain = await noise(W, H, 0.012);
  layers.push({ input: grain, blend: 'overlay' });
  return sharp(base).composite(layers).png().toBuffer();
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const want = process.argv.slice(2);
  const preview = process.env.PREVIEW_DIR;
  for (const it of ITEMS) {
    if (want.length && !want.includes(it.slug)) continue;
    if (!preview && (await exists(path.join(ROOT, 'src/content/wallpapers', `${it.slug}.json`)))) continue;
    const buf = await render(it);
    if (preview) { await sharp(buf).jpeg({ quality: 88 }).toFile(path.join(preview, `${it.slug}.jpg`)); console.log('preview', it.slug); continue; }
    const tmp = path.join('/tmp', `${it.slug}.png`);
    await fs.writeFile(tmp, buf);
    await processImage(tmp, it.slug, { ...it.meta, added: new Date().toISOString().slice(0, 10) });
    console.log('published', it.slug);
  }
}
