// Renders motivational quote wallpapers: an existing catalog wallpaper as a darkened/softened
// background + typeset quote (Instrument Serif / Inter, self-hosted TTFs in scripts/fonts).
// Usage: node scripts/motivation-wallpapers.mjs [slug …]   (no args = all entries below that don't exist yet)
// Quotes: public-domain authors or original lines only (see ROADMAP Phase 12).
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
    tone: 'dark', cy: 0.54, fs: 0.108, scrim: 0.55,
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
    tone: 'dark', cy: 0.5, fs: 0.092, scrim: 0.45,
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
  {
    slug: 'gym-show-up-lift-repeat-molten-gold-quote-phone',
    bg: 'amoled-molten-gold-obsidian-silk-phone', size: [1440, 2560],
    lines: ['Show up.', 'Lift.', 'Repeat.'], by: '',
    tone: 'dark', cy: 0.52, fs: 0.15, scrim: 0.45,
    meta: {
      title: 'Show Up, Lift, Repeat – Gym Motivation Phone',
      description: 'A three-word gym routine in bold serif type over flowing molten-gold silk on black. An original fitness motivation lock screen for AMOLED phones.',
      story: 'Training is mostly about turning up on the days you do not feel like it. This original three-line reminder sits over dark obsidian silk with a thread of molten gold, so the black stays deep on OLED screens and the type stays sharp. The text is placed below the lock-screen clock and above the dock. Put it where you will see it before every workout.',
      category: 'motivation',
      tags: ['motivation', 'gym and fitness', 'original quote', 'workout', 'amoled', 'gold', 'phone'],
    },
  },
  {
    slug: 'discipline-do-it-tired-gold-contours-quote-phone',
    bg: 'matte-obsidian-topographic-gold-contours-phone', size: [1440, 2560],
    lines: ['Do it tired.', 'Do it anyway.'], by: '',
    tone: 'dark', cy: 0.5, fs: 0.12, scrim: 0.5,
    meta: {
      title: 'Do It Tired, Do It Anyway – Discipline Phone',
      description: 'An original discipline line in serif type over matte black topographic gold contours. A stark, focused lock screen for phone on days motivation is missing.',
      story: 'Motivation comes and goes; discipline is what is left when it is gone. The fine gold contour lines look like a map of a long climb, and the matte black keeps the screen calm and high-contrast. The line is deliberately short so you can read it in one glance when you unlock your phone.',
      category: 'motivation',
      tags: ['motivation', 'discipline', 'original quote', 'lock screen', 'gold', 'dark', 'phone'],
    },
  },
  {
    slug: 'stoic-obstacle-becomes-the-way-black-sand-coast-quote-4k',
    bg: 'icelandic-black-sand-basalt-coast', size: [3840, 2160],
    lines: ['What stands in the way', 'becomes the way.'], by: 'Marcus Aurelius',
    tone: 'dark', cy: 0.5, fs: 0.095, scrim: 0.5,
    meta: {
      title: 'What Stands in the Way – Marcus Aurelius 4K',
      description: 'Marcus Aurelius on turning obstacles into the path, set in refined serif over an Icelandic black-sand basalt coast. A stoic 4K desktop for focused work.',
      story: 'In the Meditations, Marcus Aurelius argues that the impediment to action advances action. A wild black-sand coast, where every wave has to break against basalt, is a fitting backdrop. The photo is softened and darkened so the quote reads cleanly at 3840×2160 while the desktop icons stay easy to spot.',
      category: 'motivation',
      tags: ['motivation', 'stoic', 'marcus aurelius quote', 'stoicism', 'iceland', 'desktop', '4k'],
    },
  },
  {
    slug: 'work-build-slowly-build-daily-patagonia-quote-4k',
    bg: 'patagonia-granite-spires-alpenglow-lake', size: [3840, 2160],
    lines: ['Build slowly.', 'Build daily.'], by: '',
    tone: 'dark', cy: 0.66, fs: 0.1, scrim: 0.55,
    meta: {
      title: 'Build Slowly, Build Daily – Work Desktop 4K',
      description: 'An original line about steady progress in serif type over Patagonian granite spires at alpenglow. A grounded 4K desktop for long projects and career goals.',
      story: 'Granite spires took millions of years to rise, and your project does not need that long, but it does need every day. This original line is set low over the misty forest and still lake so the glowing red spires stay fully visible above it. A good desktop for a startup, a thesis or a slow career climb. Native 3840×2160.',
      category: 'motivation',
      tags: ['motivation', 'money and work', 'original quote', 'career', 'patagonia', 'desktop', '4k'],
    },
  },
  {
    slug: 'calm-nothing-to-solve-bamboo-grove-quote-4k',
    bg: 'kyoto-emerald-bamboo-grove-morning-mist', size: [3840, 2160],
    lines: ['Breathe.', 'Nothing has to be', 'solved right now.'], by: '',
    tone: 'dark', cy: 0.5, fs: 0.095, scrim: 0.5,
    meta: {
      title: 'Nothing to Solve Right Now – Calm Desktop 4K',
      description: 'A gentle original reminder to breathe, in serif type over a misty Kyoto bamboo grove. A calming 4K self-care desktop for stressful workdays.',
      story: 'Some days the most useful thing a wallpaper can do is slow you down. The soft morning mist between the bamboo stems gives the eye somewhere to rest, and the short reminder sits in the middle where your gaze naturally lands. Use it as a quiet pause between meetings. Native 4K.',
      category: 'motivation',
      tags: ['motivation', 'calm and self-care', 'original quote', 'bamboo', 'zen', 'desktop', '4k'],
    },
  },
  {
    slug: 'study-one-task-one-hour-concrete-stairwell-quote-phone',
    bg: 'minimal-concrete-stairwell-light-phone', size: [1440, 2560],
    lines: ['One hour.', 'One task.', 'Nothing else.'], by: '',
    tone: 'dark', cy: 0.5, fs: 0.115, scrim: 0.5,
    meta: {
      title: 'One Hour, One Task – Study Focus Phone',
      description: 'An original single-tasking rule in serif type over minimal concrete columns in the dark. A quiet study and focus lock screen for phone that discourages scrolling.',
      story: 'Studying works best in short, protected blocks. This lock screen states the rule plainly: one hour, one task, nothing else. The pale concrete columns in the dark have no colour to distract you and keep the eye on the words. Set it as your lock screen during exams or deep-work weeks.',
      category: 'motivation',
      tags: ['motivation', 'study and focus', 'original quote', 'single tasking', 'concrete', 'minimal', 'phone'],
    },
  },
  {
    slug: 'gym-sweat-now-thank-yourself-crimson-orbit-quote-phone',
    bg: 'amoled-crimson-laser-orbit-phone', size: [1440, 2560],
    lines: ['Sweat now.', 'Thank yourself', 'later.'], by: '',
    tone: 'dark', cy: 0.55, fs: 0.12, scrim: 0.5,
    meta: {
      title: 'Sweat Now, Thank Yourself Later – Gym Phone',
      description: 'An original workout reminder in bold serif type over a crimson laser orbit on pure black. A high-energy gym motivation lock screen for AMOLED phones.',
      story: 'The hardest rep of the day is walking into the gym. This original line promises the reward in advance, set over a thin crimson orbit on true black so the screen feels charged without being loud. The text sits below the lock-screen clock and above the dock. Save it for the weeks when training needs a push.',
      category: 'motivation',
      tags: ['motivation', 'gym and fitness', 'original quote', 'workout', 'amoled', 'red', 'phone'],
    },
  },
  {
    slug: 'morning-today-is-a-clean-page-amber-horizon-quote-phone',
    bg: 'solar-amber-zero-horizon-phone', size: [1440, 2560],
    lines: ['Today is', 'a clean page.'], by: '',
    tone: 'dark', cy: 0.72, fs: 0.12, scrim: 0.5,
    meta: {
      title: 'Today Is a Clean Page – Morning Mindset Phone',
      description: 'A fresh-start morning line in serif type over a warm amber horizon. An original, optimistic lock screen for phone to set the tone before the day begins.',
      story: 'Yesterday is finished; the page in front of you is blank. This original morning reminder floats above a quiet amber horizon, the colour of the first light before the day fills up. The type is placed below the clock zone, so the sentence is the first thing you read after the time. Pair it with a light icon pack for a warm, uncluttered start.',
      category: 'motivation',
      tags: ['motivation', 'morning and mindset', 'original quote', 'fresh start', 'amber', 'minimal', 'phone'],
    },
  },
  {
    slug: 'stoic-difficulties-strengthen-the-mind-aurora-quote-phone',
    bg: 'aurora-emerald-curtains-night-phone', size: [1440, 2560],
    lines: ['Difficulties', 'strengthen the mind,', 'as labor does', 'the body.'],
    tone: 'dark', cy: 0.534, fs: 0.098, scrim: 0.5,
    meta: {
      title: 'Difficulties Strengthen the Mind – Stoic Phone',
      description: 'A Stoic line on hardship making the mind stronger, in refined serif over a deep emerald wave of light with faint vertical bands. A calm phone lock screen.',
      story: 'The mind is a little like the body: neither grows without resistance. The slow green ribbon of light behind the words keeps the mood calm instead of dramatic, a reminder that a hard stretch is also training. The quote is centred below the lock-screen clock and above the dock. A good choice for exams, a tough project or a long recovery. The line is often credited to Seneca, but we could not trace it to his writings, so it carries no name here.',
      category: 'motivation',
      tags: ['motivation', 'stoic', 'stoicism', 'aurora', 'dark', 'phone'],
    },
  },
  {
    slug: 'discipline-keep-the-promise-timberline-quote-phone',
    bg: 'amoled-cyan-timberline-summit-phone', size: [1440, 2560],
    lines: ['Keep the promise', 'you made', 'yourself.'], by: '',
    tone: 'dark', cy: 0.49, fs: 0.11, scrim: 0.5,
    meta: {
      title: 'Keep the Promise You Made Yourself – Discipline',
      description: 'An original discipline line in serif type over a cool cyan timberline summit on black. A focused lock screen for phone about keeping commitments to yourself.',
      story: 'Most of us keep promises to others more reliably than the ones we make to ourselves. This lock screen turns that around with one plain sentence over a cold, clear summit line. The deep black keeps it sharp on OLED displays and the text stays out of the clock and dock zones. Look at it each time you are tempted to postpone.',
      category: 'motivation',
      tags: ['motivation', 'discipline', 'original quote', 'commitment', 'cyan', 'amoled', 'phone'],
    },
  },
  {
    slug: 'gym-strong-is-built-one-rep-crimson-mesa-quote-4k',
    bg: 'crimson-velvet-redrock-mesa-4k', size: [3840, 2160],
    lines: ['Strong is built', 'one rep at a time.'], by: '',
    tone: 'dark', cy: 0.5, fs: 0.095, scrim: 0.5,
    meta: {
      title: 'Strong Is Built One Rep at a Time – Gym Desktop 4K',
      description: 'An original gym line in serif type over a crimson red-rock mesa at dusk. A powerful, warm 4K desktop for training logs, fitness plans and workout days.',
      story: 'Strength is slow, repetitive and quietly impressive, much like a mesa shaped one layer at a time. The red rock is softened and darkened so the line reads cleanly at 3840×2160 without hiding the landscape. A good desktop for a training spreadsheet, a fitness-tracking tab or a gym-playlist machine.',
      category: 'motivation',
      tags: ['motivation', 'gym and fitness', 'original quote', 'workout', 'red rock', 'desktop', '4k'],
    },
  },
  {
    slug: 'work-ship-it-then-make-it-better-timberline-quote-4k',
    bg: 'nordic-emerald-timberline-summit-4k', size: [3840, 2160],
    lines: ['Ship it.', 'Then make it better.'], by: '',
    tone: 'dark', cy: 0.5, fs: 0.1, scrim: 0.5,
    meta: {
      title: 'Ship It, Then Make It Better – Work Desktop 4K',
      description: 'An original line against perfectionism in serif type over a calm emerald timberline summit. A clear 4K desktop for builders, makers and anyone with a launch.',
      story: 'Perfect never ships; good enough, improved, does. This original reminder sits over a quiet green ridge so it motivates without adding noise to a working desktop. Native 3840×2160 with generous space around the text for icons and windows. Made for founders, developers, writers and anyone sitting on an unfinished project.',
      category: 'motivation',
      tags: ['motivation', 'money and work', 'original quote', 'productivity', 'emerald', 'desktop', '4k'],
    },
  },
  {
    slug: 'calm-slow-is-still-moving-archipelago-mist-quote-phone',
    bg: 'midnight-cobalt-archipelago-mist-phone', size: [1440, 2560],
    lines: ['Slow is', 'still moving.'], by: '',
    tone: 'dark', cy: 0.5, fs: 0.13, scrim: 0.45,
    meta: {
      title: 'Slow Is Still Moving – Calm Self-Care Phone',
      description: 'An original gentle reminder in serif type over a midnight-blue night sky with a crescent moon and layered waves. A calm self-care lock screen for phone for days when progress feels slow.',
      story: 'Progress that looks slow from the inside is still progress. The layered cobalt waves under a pale crescent moon have the same patient rhythm, so the sentence feels like part of the scene. The type sits below the lock-screen clock and above the dock, with plenty of quiet space around it. Choose it for recovery weeks, long projects and anyone who needs permission to go at their own pace.',
      category: 'motivation',
      tags: ['motivation', 'calm and self-care', 'original quote', 'patience', 'blue', 'moon', 'phone'],
    },
  },
  {
    slug: 'morning-make-today-count-travertine-arches-quote-phone',
    bg: 'mediterranean-travertine-arches-sunlight-phone', size: [1440, 2560],
    lines: ['Make today', 'count.'], by: '',
    tone: 'dark', cy: 0.52, fs: 0.14, scrim: 0.5,
    meta: {
      title: 'Make Today Count – Morning Mindset Phone',
      description: 'A short original morning line in serif type over sunlit Mediterranean travertine arches. A warm, bright start-of-day lock screen for phone.',
      story: 'Two words of instruction and a lot of morning light. The sunlit travertine arches frame the day like a series of open doors, and the darkened, softened photo keeps the white serif readable. The type is placed under the clock zone so the first thing you read after the time is the reminder. Pair it with a light icon pack for a warm, open feel.',
      category: 'motivation',
      tags: ['motivation', 'morning and mindset', 'original quote', 'sunlight', 'arches', 'warm', 'phone'],
    },
  },
  {
    slug: 'work-what-you-do-daily-matters-eclipse-quote-phone',
    bg: 'golden-horizon-eclipse-cosmos-phone', size: [1440, 2560],
    lines: ['What you do', 'daily matters', 'more than what', 'you do rarely.'], by: '',
    tone: 'dark', cy: 0.55, fs: 0.092, scrim: 0.5,
    meta: {
      title: 'What You Do Daily Matters – Work Phone',
      description: 'An original line about daily habits in serif type over a glowing golden ringed planet in a dark starfield. A focused career and habits lock screen for phone.',
      story: 'A single heroic day changes less than a hundred ordinary ones. The golden ringed planet is a good symbol for it: a steady light that keeps its orbit on schedule. The quote is centred below the clock and above the dock. A fitting reminder for a side project, a savings goal or any skill you are building one session at a time.',
      category: 'motivation',
      tags: ['motivation', 'money and work', 'original quote', 'habits', 'gold', 'planet', 'phone'],
    },
  },
  {
    slug: 'study-open-the-book-terracotta-stairs-quote-phone',
    bg: 'brutalist-terracotta-staircase-geometry-phone', size: [1440, 2560],
    lines: ['Open the book.', 'The rest follows.'], by: '',
    tone: 'dark', cy: 0.5, fs: 0.115, scrim: 0.55,
    meta: {
      title: 'Open the Book, the Rest Follows – Study Phone',
      description: 'An original study nudge in serif type over a terracotta staircase under a pale sun. A warm, structured lock screen for phone to beat procrastination before exams.',
      story: 'The hardest part of studying is the first minute. The terracotta staircase climbs in clean steps, one at a time, which is exactly how a study session works once it has started. The photo is darkened and softened so the sentence stays crisp. Use it during exam weeks when you keep putting off the first page.',
      category: 'motivation',
      tags: ['motivation', 'study and focus', 'original quote', 'procrastination', 'terracotta', 'stairs', 'phone'],
    },
  },
  {
    slug: 'stoic-you-have-power-over-your-mind-aurora-fjord-quote-phone',
    bg: 'emerald-teal-aurora-fjord-reflections-phone', size: [1440, 2560],
    lines: ['You have power', 'over your mind,', 'not outside events.'],
    tone: 'dark', cy: 0.4845, fs: 0.095, scrim: 0.5,
    meta: {
      title: 'Power Over Your Mind – Aurora Stoic Phone',
      description: 'A Stoic line about mastering your mind, not events, in refined serif type over green aurora curtains and dark mountains. A calm lock screen for phone.',
      story: 'The idea is the core of Stoic practice: you cannot control what happens, only how you respond. The still lake under slow green aurora light matches the calm the line asks for. The quote sits in the middle of the screen, away from the clock and dock. Choose it for stressful news cycles, difficult colleagues or any day full of things you cannot change. The line is often credited to Marcus Aurelius, but it is not in any known translation of the Meditations, so it carries no name here.',
      category: 'motivation',
      tags: ['motivation', 'stoic', 'stoicism', 'aurora', 'mountains', 'phone'],
    },
  },
  {
    slug: 'discipline-want-most-over-want-now-copper-canyon-quote-4k',
    bg: 'copper-sunset-canyon-glow-4k', size: [3840, 2160],
    lines: ['Discipline is choosing', 'what you want most', 'over what you want now.'], by: '',
    tone: 'dark', cy: 0.5, fs: 0.085, scrim: 0.5,
    meta: {
      title: 'Choose What You Want Most – Discipline Desktop 4K',
      description: 'An original discipline line in serif type over soft copper dunes beneath a pale sun. A warm 4K desktop that keeps long-term goals in view while you work.',
      story: 'Most discipline is a quiet trade: the thing you want most against the thing you want right now. The smooth copper dunes were shaped by that kind of slow, repeated pressure. The photo is softened and darkened so the three lines read cleanly at 3840×2160 and your icons stay visible. Put it where the temptation is: your work desktop.',
      category: 'motivation',
      tags: ['motivation', 'discipline', 'original quote', 'long-term goals', 'copper', 'desktop', '4k'],
    },
  },
  { slug: "calm-slow-is-still-moving-cypress-road-quote-phone", bg: "cypress-lined-road-rolling-hills-dawn-mist-phone", size: [1440,2560], lines: ["Slow is","still moving."], by: "",
    tone: 'dark', cx: 0.5, cy: 0.36, fs: 0.13, scrim: 0.42, blur: 0, dim: 0.84,
    meta: {"title":"Slow Is Still Moving – Cypress Road Phone","description":"A gentle original reminder in serif type over a winding cypress road through misty hills at dawn. A calm self-care lock screen for slow, steady days.","story":"Progress that looks slow from the inside is still progress. A white road winds between dark cypresses toward a farmhouse, one bend at a time, while the valley is still full of morning mist. The words sit in the open sky below the clock, so the road stays visible underneath. Choose it for recovery weeks and long projects.","category":"motivation","tags":["motivation","calm and self-care","original quote","patience","dawn","road","phone"]} },
  { slug: "discipline-do-it-tired-snow-wolf-quote-phone", bg: "grey-wolf-snowy-pine-forest-falling-snow-phone", size: [1440,2560], lines: ["Do it tired.","Do it anyway."], by: "",
    tone: 'dark', cx: 0.5, cy: 0.37, fs: 0.12, scrim: 0.5, blur: 0, dim: 0.84,
    meta: {"title":"Do It Anyway – Snow Wolf Discipline Phone","description":"An original discipline line in serif type above a grey wolf walking through falling snow in a pine forest. A cool, focused lock screen for hard mornings.","story":"Motivation comes and goes; discipline is what is left when it is gone. The wolf keeps walking through the snow at the same steady pace, looking straight ahead. The line is set above the animal, between the tall snowy pines, so both read at a glance. Use it on the mornings when starting is the hardest part.","category":"motivation","tags":["motivation","discipline","original quote","wolf","winter","forest","phone"]} },
  { slug: "discipline-keep-the-promise-red-summit-quote-phone", bg: "icy-peak-last-red-light-snowy-spruce-valley-phone", size: [1440,2560], lines: ["Keep the promise","you made","yourself."], by: "",
    tone: 'dark', cx: 0.5, cy: 0.54, fs: 0.11, scrim: 0.45, blur: 0, dim: 0.84,
    meta: {"title":"Keep Your Promise – Red Summit Discipline Phone","description":"An original line about commitment in serif type below an icy peak catching the last red light. A focused discipline lock screen over a dark blue valley.","story":"Most of us keep promises to others more reliably than the ones we make to ourselves. Here the summit holds the last red light of the day while the valley below turns blue, and the sentence sits in that quiet shadow. The peak stays clear above the words. Look at it each time you are tempted to postpone.","category":"motivation","tags":["motivation","discipline","original quote","commitment","mountain","snow","phone"]} },
  { slug: "gym-sweat-now-thank-yourself-icefall-quote-phone", bg: "frozen-icefall-mountain-wall-crescent-moon-stars-phone", size: [1440,2560], lines: ["Sweat now.","Thank yourself","later."], by: "",
    tone: 'dark', cx: 0.5, cy: 0.52, fs: 0.12, scrim: 0.52, blur: 0, dim: 0.84,
    meta: {"title":"Sweat Now – Frozen Icefall Gym Phone","description":"An original workout reminder in serif type over a frozen waterfall on a dark mountain wall under a crescent moon. A cold, high-contrast gym lock screen.","story":"The hardest rep of the day is walking out of the door. This original line promises the reward in advance, set over a tall wall of ice that only gets climbed one swing at a time. The crescent moon and stars sit above the clock zone. Save it for the weeks when training in the cold and the dark needs a push.","category":"motivation","tags":["motivation","gym and fitness","original quote","workout","ice","night","phone"]} },
  { slug: "morning-today-is-a-clean-page-pink-ice-quote-phone", bg: "frozen-ice-waves-lake-shore-pink-sunset-phone", size: [1440,2560], lines: ["Today is","a clean page."], by: "",
    tone: 'dark', cx: 0.5, cy: 0.34, fs: 0.12, scrim: 0.34, blur: 0, dim: 0.84,
    meta: {"title":"A Clean Page – Pink Ice Morning Phone","description":"A fresh-start line in serif type in a soft pink sky above clear blue shards of ice on a frozen lake shore. An optimistic morning lock screen for phones.","story":"Yesterday is finished; the page in front of you is blank. This original morning reminder floats in a pale pink sky, with glassy shards of lake ice catching the first light below. The type is placed under the clock zone, so the sentence is the first thing you read after the time. A quiet, bright start for January or any Monday.","category":"motivation","tags":["motivation","morning and mindset","original quote","fresh start","ice","pastel","phone"]} },
  { slug: "stoic-difficulties-strengthen-the-mind-red-cabin-quote-phone", bg: "red-cabin-frozen-lake-northern-lights-phone", size: [1440,2560], lines: ["Difficulties","strengthen the mind,","as labor does","the body."],
    tone: 'dark', cx: 0.5, cy: 0.445, fs: 0.092, scrim: 0.45, blur: 0, dim: 0.84,
    meta: {"title":"Difficulties Strengthen – Stoic Aurora Phone","description":"A Stoic line on hardship making the mind stronger, in serif type across a green aurora above a small red cabin by a frozen lake. A calm lock screen.","story":"The mind is a little like the body: neither grows without resistance. One small cabin keeps its window lit through a long northern winter while the aurora moves overhead, a fair picture of getting through a hard season. The quote sits in the sky below the clock and the cabin stays visible above the dock. The line is often credited to Seneca, but we could not trace it to his writings, so it carries no name here.","category":"motivation","tags":["motivation","stoic","stoicism","aurora","winter","phone"]} },
  { slug: "stoic-power-over-your-mind-total-eclipse-quote-phone", bg: "total-solar-eclipse-corona-twilight-peaks-phone", size: [1440,2560], lines: ["You have power","over your mind,","not outside events."],
    tone: 'dark', cx: 0.5, cy: 0.5245, fs: 0.095, scrim: 0.3, blur: 0, dim: 0.84,
    meta: {"title":"Power Over Your Mind – Eclipse Stoic Phone","description":"A Stoic line about mastering your mind rather than events, in serif type under the white corona of a total solar eclipse above twilight peaks.","story":"The idea is the core of Stoic practice: you cannot control what happens, only how you respond. Nothing shows that better than an eclipse, which arrives on its own schedule whatever anyone thinks about it. The corona glows above the quote and a thin orange horizon sits below, leaving a deep, calm sky behind the words. The line is often credited to Marcus Aurelius, but it is not in any known translation of the Meditations, so it carries no name here.","category":"motivation","tags":["motivation","stoic","stoicism","eclipse","dark","phone"]} },
  { slug: "study-one-task-one-hour-calla-lily-quote-phone", bg: "white-calla-lily-water-drops-charcoal-dark-phone", size: [1440,2560], lines: ["One hour.","One task.","Nothing else."], by: "",
    tone: 'dark', cx: 0.5, cy: 0.69, fs: 0.115, scrim: 0.4, blur: 0, dim: 0.84,
    meta: {"title":"One Task – Calla Lily Study Focus Phone","description":"An original single-tasking rule in serif type below one white calla lily on charcoal. A quiet, dark study and focus lock screen that discourages scrolling.","story":"Studying works best in short, protected blocks. This lock screen states the rule plainly: one hour, one task, nothing else. The picture follows the same rule, with a single white lily, a few water drops and a lot of dark empty space. Set it as your lock screen during exams or deep-work weeks.","category":"motivation","tags":["motivation","study and focus","original quote","single tasking","flower","dark","phone"]} },
  { slug: "study-open-the-book-spiral-stairs-quote-phone", bg: "stone-spiral-staircase-from-above-warm-light-phone", size: [1440,2560], lines: ["Open the book.","The rest follows."], by: "",
    tone: 'dark', cx: 0.5, cy: 0.72, fs: 0.115, scrim: 0.62, blur: 0, dim: 0.84,
    meta: {"title":"Open the Book – Spiral Stairs Study Phone","description":"An original study nudge in serif type over an old stone spiral staircase seen from above in warm light. A lock screen to beat procrastination before exams.","story":"The hardest part of studying is the first minute. Seen from above, the old stone staircase turns step after step into the depth, and each one only matters once you stand on it. The sentence is set low, where the picture is darkest, so it stays crisp. Use it during exam weeks when you keep putting off the first page.","category":"motivation","tags":["motivation","study and focus","original quote","procrastination","stairs","stone","phone"]} },
  { slug: "work-what-you-do-daily-matters-glowing-mushrooms-quote-phone", bg: "amoled-bioluminescent-mushrooms-teal-glow-black-phone", size: [1440,2560], lines: ["What you do","daily matters","more than what","you do rarely."], by: "",
    tone: 'dark', cx: 0.5, cy: 0.4, fs: 0.092, scrim: 0.2, blur: 0, dim: 0.84,
    meta: {"title":"Daily Habits – Glowing Mushrooms Work Phone","description":"An original line about daily habits in serif type on pure black above a small cluster of teal glowing mushrooms. A dark AMOLED lock screen for habits.","story":"A single heroic day changes less than a hundred ordinary ones. Mushrooms grow quietly, out of sight, from work that goes on every night under the moss. The quote sits on true black below the clock zone, and the teal glow stays at the bottom of the screen. A fitting reminder for a side project or a savings goal.","category":"motivation","tags":["motivation","money and work","original quote","habits","amoled","teal","phone"]} },
  { slug: "gym-strong-is-built-one-rep-storm-lighthouse-quote-4k", bg: "lighthouse-basalt-headland-winter-storm-blue-hour-4k", size: [3840,2160], lines: ["Strong is built","one rep at a time."], by: "",
    tone: 'dark', cx: 0.31, cy: 0.34, fs: 0.095, scrim: 0.4, blur: 0, dim: 0.84,
    meta: {"title":"One Rep at a Time – Storm Lighthouse Gym 4K","description":"An original gym line in serif type beside a lighthouse on a basalt headland in a winter storm. A cool 4K desktop for training plans and workout days.","story":"Strength is slow and repetitive, like waves working on a headland. The sea breaks against black basalt again and again while the lighthouse keeps its beam steady through the blue hour. The line sits in the open sky on the left, clear of the tower. A good desktop for a training spreadsheet or a fitness plan.","category":"motivation","tags":["motivation","gym and fitness","original quote","workout","lighthouse","desktop","4k"]} },
  { slug: "discipline-want-most-over-want-now-highland-stag-quote-4k", bg: "red-deer-stag-snowy-highland-glen-dawn-4k", size: [3840,2160], lines: ["Discipline is choosing","what you want most","over what you want now."], by: "",
    tone: 'dark', cx: 0.31, cy: 0.38, fs: 0.085, scrim: 0.46, blur: 0, dim: 0.84,
    meta: {"title":"Want Most – Highland Stag Discipline 4K","description":"An original discipline line in serif type beside a red deer stag in a snowy highland glen at dawn. A 4K desktop that keeps long-term goals in view.","story":"Most discipline is a quiet trade: the thing you want most against the thing you want right now. The stag stands still in the frost and looks across the glen toward the lit mountains, in no hurry at all. The three lines sit on the left so the animal stays clear. Put it where the temptation is: your work desktop.","category":"motivation","tags":["motivation","discipline","original quote","long-term goals","stag","desktop","4k"]} },
  { slug: "work-ship-it-then-make-it-better-balloon-valley-quote-4k", bg: "hot-air-balloons-misty-river-valley-sunrise-4k", size: [3840,2160], lines: ["Ship it.","Then make it better."], by: "",
    tone: 'dark', cx: 0.29, cy: 0.4, fs: 0.095, scrim: 0.42, blur: 0, dim: 0.84,
    meta: {"title":"Ship It – Balloon Valley Work Desktop 4K","description":"An original line against perfectionism in serif type beside hot air balloons lifting over a misty river valley at sunrise. A bright 4K desktop for launches.","story":"Perfect never ships; good enough, improved, does. Dozens of balloons have already left the ground over the misty valley, none of them waiting for better weather than this. The line sits in the soft sky on the left, with room around it for icons and windows. Made for founders, developers and writers with an unfinished project.","category":"motivation","tags":["motivation","money and work","original quote","productivity","sunrise","desktop","4k"]} },
  { slug: "discipline-no-great-thing-suddenly-mossy-forest-quote-4k", bg: "mossy-old-growth-forest-fog-light-rays-4k", size: [3840,2160], lines: ["No great thing","is created suddenly."], by: "Epictetus",
    tone: 'dark', cx: 0.5, cy: 0.46, fs: 0.1, scrim: 0.45, blur: 0, dim: 0.84,
    meta: {"title":"Nothing Great Is Sudden – Epictetus Forest 4K","description":"Epictetus on slow growth, set in serif type over an old mossy forest with light falling through fog. A green 4K desktop for patient, disciplined work.","story":"In the Discourses, Epictetus says that no great thing is created suddenly, any more than a bunch of grapes or a fig. These old trees make the same point: moss, ferns and tall trunks that took centuries, standing in soft fog. The quote sits in the bright middle of the frame, large enough to read from your chair.","category":"motivation","tags":["motivation","discipline","epictetus quote","stoicism","forest","desktop","4k"]} },
  { slug: "discipline-first-say-who-you-would-be-wheat-road-quote-4k", bg: "storm-clouds-golden-wheat-field-sun-rays-4k", size: [3840,2160], lines: ["First say what you would be.","Then do what you have to do."], by: "Epictetus",
    tone: 'dark', cx: 0.5, cy: 0.3, fs: 0.075, scrim: 0.4, blur: 0, dim: 0.84,
    meta: {"title":"Then Do the Work – Epictetus Wheat Road 4K","description":"Epictetus on choosing who to be and then doing the work, in serif type under storm clouds above a golden wheat field and a long dirt road. 4K desktop.","story":"The advice from the Discourses comes in two steps, and the picture does too: the decision is up in the heavy sky, the doing is the long track through the wheat. Low sun breaks under the clouds at the horizon. The words are set high, clear of the road, so your icons can use the field below.","category":"motivation","tags":["motivation","discipline","epictetus quote","stoicism","road","desktop","4k"]} },
  { slug: "work-what-are-you-industrious-about-pink-aurora-quote-phone", bg: "pink-violet-aurora-snowy-spruce-forest-phone", size: [1440,2560], lines: ["What are you","industrious about?"], by: "Henry David Thoreau",
    tone: 'dark', cx: 0.5, cy: 0.42, fs: 0.11, scrim: 0.45, blur: 0, dim: 0.84,
    meta: {"title":"Busy About What – Thoreau Aurora Phone","description":"Thoreau asks what all the work is for, in serif type over pink and violet aurora above snowy spruces. A thoughtful career lock screen for phones.","story":"Thoreau wrote to a friend that it is not enough to be industrious, because so are the ants. The question that follows is the useful part, and it fits on a lock screen. Violet northern lights sweep over a narrow path between snowy spruces behind it. Choose it when your days are full but you want them pointed somewhere.","category":"motivation","tags":["motivation","money and work","thoreau quote","purpose","aurora","winter","phone"]} },
  { slug: "work-foundations-under-castles-snowy-ruin-quote-4k", bg: "castle-ruin-snowy-hill-golden-sunset-4k", size: [3840,2160], lines: ["Now put the foundations","under your castles."], by: "Henry David Thoreau",
    tone: 'dark', cx: 0.33, cy: 0.27, fs: 0.08, scrim: 0.45, blur: 0, dim: 0.84,
    meta: {"title":"Build the Foundations – Thoreau Castle 4K","description":"Thoreau's advice on turning big plans into real ones, in serif type beside a castle ruin on a snowy hill at sunset. A 4K desktop for long-term goals.","story":"In Walden, Thoreau says that castles in the air are not wasted work, because that is where they belong; the next step is to put the foundations under them. A stone ruin on a snowy hill, still standing on its footings, sits to the right of the words. A good desktop for a business plan, a degree or a house you are saving for.","category":"motivation","tags":["motivation","money and work","thoreau quote","big goals","castle","desktop","4k"]} },
  { slug: "morning-direction-over-speed-warm-plaster-quote-phone", bg: "warm-linen-sunlit-plaster-shadows-phone", size: [1440,2560], lines: ["Direction","over speed."], by: "",
    tone: 'light', cx: 0.5, cy: 0.48, fs: 0.125, scrim: 0.52, blur: 0,
    meta: {"title":"Direction Over Speed – Warm Linen Phone Quote","description":"An original morning mindset reminder in dark serif type over warm sunlit linen and plaster shadows. A calm, aesthetic lock screen for slow, intentional days.","story":"Moving fast in the wrong direction only tires you out. This warm wabi-sabi phone background pairs sunlit plaster shadows and soft linen tones with crisp dark charcoal serif typography. Placed cleanly in the clock-safe middle zone of your iPhone or Android lock screen, it gives you a quiet morning reset before notifications start pulling your attention.","category":"motivation","tags":["motivation","morning and mindset","original quote","aesthetic","warm neutral","minimal","phone"]} },
  { slug: "calm-protect-your-peace-sage-eucalyptus-quote-phone", bg: "sage-eucalyptus-frosted-glass-oak-phone", size: [1440,2560], lines: ["Protect","your peace."], by: "",
    tone: 'light', cx: 0.5, cy: 0.49, fs: 0.122, scrim: 0.56, blur: 0,
    meta: {"title":"Protect Your Peace – Sage Eucalyptus Phone Quote","description":"A calm self-care reminder in dark charcoal serif over sage green eucalyptus behind frosted glass. A soft botanical lock screen sized cleanly below the clock.","story":"Peace is not passive; it is something you protect by choosing what gets your attention. Soft sage eucalyptus leaves seen through frosted glass create an airy, restful backdrop that keeps your screen calm in bright daylight. The dark serif line sits below the lock-screen clock and above the dock so every glance lowers the noise of a busy afternoon.","category":"motivation","tags":["motivation","calm and self-care","original quote","aesthetic","sage green","botanical","phone"]} },
  { slug: "discipline-small-steps-compound-matcha-linen-quote-phone", bg: "matcha-ceramic-cup-sunlit-linen-phone", size: [1440,2560], lines: ["Small steps","compound."], by: "",
    tone: 'light', cx: 0.5, cy: 0.44, fs: 0.118, scrim: 0.55, blur: 0,
    meta: {"title":"Small Steps Compound – Matcha Linen Phone Quote","description":"A grounded discipline reminder in dark serif type over a sunlit matcha ceramic cup on warm linen. A clean, bright aesthetic lock screen for daily habits.","story":"Lasting habits rarely look heroic while you are building them. A quiet morning ceramic cup on sunlit linen sets a warm, tactile mood for steady routines and unhurried focus. The dark charcoal serif sits cleanly in the middle safe zone beneath your lock-screen clock, reminding you that modest daily effort quietly adds up over months.","category":"motivation","tags":["motivation","discipline","original quote","aesthetic","warm neutral","calm","phone"]} },
  { slug: "morning-start-before-ready-earthrise-quote-phone", bg: "amoled-crescent-earthrise-deep-space-phone", size: [1440,2560], lines: ["Start before","you feel ready."], by: "",
    tone: 'dark', cx: 0.5, cy: 0.47, fs: 0.11, scrim: 0.36, blur: 0, dim: 0.9,
    meta: {"title":"Start Before Ready – AMOLED Earthrise Phone","description":"An original morning mindset quote in crisp light serif over a deep-space crescent Earthrise on true black. A sharp OLED lock screen for bold beginnings.","story":"Readiness usually arrives after you begin, not before. Set against true OLED black with a thin crescent Earthrise glowing in the distance, this crisp cream serif line keeps your battery lean and your focus sharp. Positioned in the safe zone between the iOS clock and bottom shortcuts, it offers a calm push whenever you hesitate to take the first step.","category":"motivation","tags":["motivation","morning and mindset","original quote","amoled","space","dark","phone"]} },
  { slug: "discipline-future-self-watching-dark-academia-quote-phone", bg: "dark-academia-linen-books-brass-lamp-phone", size: [1440,2560], lines: ["Your future self","is watching."], by: "",
    tone: 'dark', cx: 0.5, cy: 0.48, fs: 0.108, scrim: 0.48, blur: 0, dim: 0.86,
    meta: {"title":"Your Future Self Is Watching – Dark Academia Phone","description":"A quiet discipline reminder in warm cream serif over linen-bound books under a brass reading lamp. A cozy dark academia phone lock screen for late study.","story":"Every ordinary choice is a quiet favour to the person you will be next year. Warm brass lamplight across linen-bound books gives this dark academia phone screen the calm weight of a late-night study session. Set cleanly below the clock zone in high-contrast cream serif, it keeps your long-term standards visible without ever feeling loud.","category":"motivation","tags":["motivation","discipline","original quote","dark academia","cozy","dark","phone"]} },
  { slug: "calm-softly-keep-going-coastal-portra-quote-phone", bg: "soft-coastal-mediterranean-stone-portra-phone", size: [1440,2560], lines: ["Softly,","keep going."], by: "",
    tone: 'light', cx: 0.5, cy: 0.48, fs: 0.122, scrim: 0.52, blur: 0,
    meta: {"title":"Softly, Keep Going – Coastal Stone Phone Quote","description":"A gentle self-care reminder in dark serif type over warm sunlit Mediterranean stone in soft film tones. An airy, encouraging lock screen for quiet resilience.","story":"Perseverance does not have to feel harsh or rushed. Sun-warmed Mediterranean limestone rendered in soft film tones brings light and breathing room to your phone lock screen. The dark charcoal serif rests comfortably below the clock and clear of widgets, giving you a steady, reassuring reminder to keep moving forward at a human pace.","category":"motivation","tags":["motivation","calm and self-care","original quote","aesthetic","coastal","light","phone"]} },
  { slug: "study-one-honest-hour-warm-linen-quote-4k", bg: "warm-linen-sunlit-plaster-shadows-4k", size: [3840,2160], lines: ["One honest","hour."], by: "",
    tone: 'light', cx: 0.32, cy: 0.48, fs: 0.105, scrim: 0.56, blur: 0,
    meta: {"title":"One Honest Hour – Warm Linen Study Desktop 4K","description":"An original deep-work quote in dark serif on warm sunlit plaster and linen shadows. A serene 4K study desktop with clean space for desktop icons.","story":"One focused hour without tab-switching accomplishes more than a distracted afternoon. This 4K desktop pairs warm sunlit plaster textures with crisp dark charcoal typography positioned on the left third, leaving plenty of clean space for windows and desktop icons. Ideal for bright morning writing, study blocks, and minimalist workspaces.","category":"motivation","tags":["motivation","study and focus","original quote","aesthetic","warm neutral","desktop","4k"]} },
  { slug: "work-quietly-unstoppable-dark-academia-quote-4k", bg: "dark-academia-linen-books-brass-lamp-4k", size: [3840,2160], lines: ["Quietly","unstoppable."], by: "",
    tone: 'dark', cx: 0.32, cy: 0.48, fs: 0.105, scrim: 0.52, blur: 0, dim: 0.85,
    meta: {"title":"Quietly Unstoppable – Dark Academia Desktop 4K","description":"A grounded work motivation quote in cream serif over linen-bound books and warm brass lamplight. A sharp 4K dark academia desktop for focused builders.","story":"Real momentum rarely needs an announcement. Warm brass lamplight falling over linen-bound books gives your monitor the steady atmosphere of a quiet library after hours. Typeset in crisp cream serif on the left side at native 3840×2160 resolution, it stays readable beside open windows while leaving the warm scene intact.","category":"motivation","tags":["motivation","money and work","original quote","dark academia","cozy","desktop","4k"]} },
  { slug: "calm-attention-energy-sage-eucalyptus-quote-4k", bg: "sage-eucalyptus-frosted-glass-oak-4k", size: [3840,2160], lines: ["Where attention goes,","energy flows."], by: "",
    tone: 'light', cx: 0.34, cy: 0.48, fs: 0.088, scrim: 0.58, blur: 0,
    meta: {"title":"Where Attention Goes – Sage Eucalyptus 4K","description":"A mindful focus line in dark charcoal serif over sage green eucalyptus behind frosted glass. A calm 4K botanical desktop designed for uncluttered workdays.","story":"What fills your mind shapes your day long before your to-do list does. Frosted glass, pale oak, and muted sage eucalyptus leaves bring organic calm to a wide 4K display without competing with your active apps. The dark serif typography is tucked cleanly on the left so your screen stays airy, readable, and grounded.","category":"motivation","tags":["motivation","calm and self-care","original quote","aesthetic","sage green","desktop","4k"]} },
  { slug: "gym-earned-not-given-volcanic-ember-quote-4k", bg: "volcanic-ember-black-basalt-dark-4k", size: [3840,2160], lines: ["Earned,","not given."], by: "",
    tone: 'dark', cx: 0.34, cy: 0.46, fs: 0.108, scrim: 0.42, blur: 0, dim: 0.88,
    meta: {"title":"Earned, Not Given – Volcanic Ember Gym 4K","description":"A concise gym and discipline quote in light serif over glowing volcanic embers and black basalt. A high-contrast 4K OLED desktop for training focus.","story":"Strength and resilience are built quietly through repetition, never handed over for free. Sharp volcanic basalt lit by deep amber embers creates an intense yet uncluttered OLED backdrop at native 3840×2160. The crisp cream serif sits over the darkest area on the left so the line reads immediately without hiding the glowing stone.","category":"motivation","tags":["motivation","gym and fitness","original quote","workout","amoled","desktop","4k"]} },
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
  // Largest download of the background: newer phone photos have no file at exactly W×H.
  const source = JSON.parse(await fs.readFile(path.join(ROOT, 'src/content/wallpapers', `${it.bg}.json`), 'utf8'));
  const largest = [...source.downloads].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const srcFile = path.join(PUBLIC_DIR, it.bg, path.basename(largest.file));
  const dark = it.tone === 'dark';
  const phone = H > W;
  let bg = sharp(srcFile).resize(W, H, { fit: 'cover' });
  // blur: 0 keeps photo backgrounds sharp; the scrim alone carries the contrast.
  const blur = it.blur ?? (phone ? 4 : 3);
  if (blur) bg = bg.blur(blur);
  bg = bg.modulate({ brightness: dark ? (it.dim ?? 0.72) : 1.04, saturation: dark ? 0.9 : 0.75 });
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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const want = process.argv.slice(2);
  const preview = process.env.PREVIEW_DIR;
  const force = process.env.FORCE_RENDER === '1';
  for (const it of ITEMS) {
    if (want.length && !want.includes(it.slug)) continue;
    const jsonPath = path.join(ROOT, 'src/content/wallpapers', `${it.slug}.json`);
    const alreadyExists = await exists(jsonPath);
    if (!preview && !force && alreadyExists) continue;
    const buf = await render(it);
    if (preview) { await sharp(buf).jpeg({ quality: 88 }).toFile(path.join(preview, `${it.slug}.jpg`)); console.log('preview', it.slug); continue; }
    let existingMeta = {};
    if (alreadyExists) {
      try { existingMeta = JSON.parse(await fs.readFile(jsonPath, 'utf8')); } catch {}
    }
    const tmp = path.join(os.tmpdir(), `${it.slug}.png`);
    await fs.writeFile(tmp, buf);
    await processImage(tmp, it.slug, {
      ...it.meta,
      title: existingMeta.title || it.meta.title,
      description: existingMeta.description || it.meta.description,
      story: existingMeta.story || it.meta.story,
      added: existingMeta.added || new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    });
    await fs.unlink(tmp).catch(() => {});
    console.log('published', it.slug);
  }
}
