import type { CollectionEntry } from 'astro:content';

type Wp = CollectionEntry<'wallpapers'>;

/** Sub-themes of the /motivation/ section. A theme page is built only with MIN_ITEMS wallpapers. */
export interface MotivationTheme {
  slug: string;
  name: string;
  /** Exact tag that puts a wallpaper in the theme */
  tag: string;
  title: string;
  description: string;
  h1: string;
  /** 2 paragraphs, ~150–200 words in total */
  intro: string[];
  faqId?: string;
  faqs?: { q: string; a: string }[];
}

export const MOTIVATION_MIN_ITEMS = 6;
export const MOTIVATION_TAG = 'motivation';

export const THEMES: MotivationTheme[] = [
  {
    slug: 'discipline', name: 'Discipline', tag: 'discipline',
    title: 'Free Discipline Wallpapers: 4K & Phone Lock Screens',
    description: 'Download free discipline quote wallpapers for iPhone, Android, and 4K desktop. Clock-safe Stoic & minimal dark lock screens, zero watermarks.',
    h1: 'Discipline wallpapers',
    intro: [
      'Discipline is rarely dramatic. It is the small, repeated decision to begin when you would rather not, and a lock screen is a good place for a reminder because you see it dozens of times a day. These wallpapers keep the message short and the picture calm, so the words land without shouting.',
      'Every quote here comes from a public-domain author such as Lao Tzu, Epictetus or Seneca, or is an original line written for this site. The text is set in a refined serif, kept below the lock-screen clock and above the dock on phones, and placed away from icons on desktop. Pick one that matches the habit you are building, then pair it with a simple widget layout so the screen supports the routine instead of competing with it.',
    ],
    faqId: 'faq-motivation-discipline',
    faqs: [
      {
        q: 'Are these discipline phone wallpapers formatted below the lock-screen clock?',
        a: 'Yes. Every vertical discipline wallpaper keeps the upper 34% clock zone and bottom 16% flashlight/camera bar completely clear so short serif reminders sit cleanly in the middle without colliding with iOS or Android widgets.',
      },
      {
        q: 'Can I download 4K desktop discipline wallpapers as well as phone lock screens?',
        a: 'Yes. Filter by Landscape above the gallery to grab native 3840x2160 4K desktop backgrounds with quotes offset away from left-side desktop icons, or use Customize a Discipline quote (/motivation/create/) to write your own line.',
      },
      {
        q: 'Who wrote the quotes on PrettyScreens discipline wallpapers?',
        a: 'Every quote comes either from verified public-domain Stoic and classical authors (such as Epictetus, Marcus Aurelius, Seneca, and Lao Tzu) or from concise original lines crafted specifically for daily habit focus.',
      },
    ],
  },
  {
    slug: 'gym-and-fitness', name: 'Gym & fitness', tag: 'gym and fitness',
    title: 'Free Gym & Workout Wallpapers: Dark 4K & Lock Screens',
    description: 'Free gym and fitness motivation wallpapers: short workout reminders in clean type over strong, moody backgrounds. Sharp phone and desktop sizes.',
    h1: 'Gym & fitness wallpapers',
    intro: [
      'The hardest rep is walking into the gym. A good gym wallpaper does not need a muscular silhouette or a shouted slogan; it needs one honest line you can read in a second between sets. These designs use dark, high-contrast backgrounds and short sentences so they stay legible on a phone propped against a bench.',
      'Quotes are public-domain or original, never borrowed from living athletes or brands. Phone versions leave the clock area clear and are sized for QHD screens; desktop versions are 4K, with the text away from the icon columns. Dark backgrounds are also kind to OLED batteries during long workouts.',
    ],
  },
  {
    slug: 'study-and-focus', name: 'Study & focus', tag: 'study and focus',
    title: 'Free Study & Focus Wallpapers: 4K Desktop & Phone',
    description: 'Free study and focus wallpapers with calm quotes in elegant type. Distraction-free 4K desktops and phone lock screens for deep work and exam season.',
    h1: 'Study & focus wallpapers',
    intro: [
      'Studying is mostly about protecting attention. The wallpaper you stare at between tasks should lower the noise, not add to it, so these designs use quiet architecture, soft light and one short sentence about focus, patience or beginning.',
      'On desktop the text is set to one side so your files and tabs stay clear; on phone it sits in the middle of the screen below the clock. All quotes are public-domain or original. Try a dark one for evening sessions and a light one for the morning, and keep the rest of the screen empty.',
    ],
  },
  {
    slug: 'stoic', name: 'Stoic', tag: 'stoicism',
    title: 'Free Stoic Quote Wallpapers: Seneca & Marcus Aurelius',
    description: 'Free stoic quote wallpapers featuring Seneca, Marcus Aurelius and Epictetus in refined serif type over calm landscapes. Phone and desktop sizes.',
    h1: 'Stoic quote wallpapers',
    intro: [
      'Stoicism is a practical philosophy: separate what you can control from what you cannot, and spend your energy on the first. The old texts are full of lines that fit on a lock screen, and they are in the public domain, so each wallpaper credits the author and uses a standard translation or a short, faithful paraphrase of the idea.',
      'The backgrounds are still water, mist, mountains and night skies, quiet scenes that match the tone of the words. Text is set in a classic serif with generous spacing, sized to read at arm’s length. Use one as a daily reminder before a hard conversation, a deadline or simply a busy week.',
    ],
  },
  {
    slug: 'morning-and-mindset', name: 'Morning & mindset', tag: 'morning and mindset',
    title: 'Free Morning Mindset Wallpapers: 4K & Lock Screens',
    description: 'Free morning and mindset wallpapers with short start-the-day quotes in clean type over sunrise and golden-hour scenes. Phone and 4K desktop.',
    h1: 'Morning & mindset wallpapers',
    intro: [
      'The first screen you see sets a small tone for the day. These wallpapers use warm light, open skies and short lines about beginning, so the first glance at your phone or monitor is a nudge instead of a notification.',
      'Quotes are original lines or public-domain classics, kept to a dozen words at most and balanced across lines so there are no stray words. On phone the text sits below the clock and above the dock, on desktop it stays clear of icons. Pair one with a simple morning routine and swap it weekly so it keeps working.',
    ],
  },
  {
    slug: 'money-and-work', name: 'Money & work', tag: 'money and work',
    title: 'Free Work & Career Quote Wallpapers: 4K & Phone',
    description: 'Free work and career motivation wallpapers: short, quietly confident quotes in elegant type over mountains, skylines and clean architecture.',
    h1: 'Money & work wallpapers',
    intro: [
      'Work motivation is mostly about momentum: the next email, the next call, the next unglamorous task. These wallpapers avoid hustle clichés and use short, grounded lines from authors such as Emerson or Thoreau, or original sentences written for the site.',
      'Backgrounds are peaks, open skies and strong architecture, subjects that suggest effort and a long view. Text is set well inside the lock-screen safe zone and away from desktop icons. They look professional enough to leave on a work monitor.',
    ],
  },
  {
    slug: 'calm-and-self-care', name: 'Calm & self-care', tag: 'calm and self-care',
    title: 'Free Calm & Self-Care Quote Wallpapers: 4K & Phone',
    description: 'Free calm and self-care wallpapers with soft, kind reminders in elegant type over misty, quiet backgrounds. Light and dark options for phone and desktop.',
    h1: 'Calm & self-care wallpapers',
    intro: [
      'Motivation does not always mean pushing harder. Sometimes the useful message is to rest, to be kind to yourself and to keep a small pace. These wallpapers use soft light, mist and plenty of empty space, with short sentences that read like a quiet hand on the shoulder.',
      'Several are light-toned with dark type, so your phone does not always have to be a dark slab; others are deep and soft for evenings. Lines are original or public-domain. The type is kept clear of the clock and the dock so the screen stays calm even with widgets.',
    ],
  },
];

export const isMotivation = (w: Wp) => w.data.tags.includes(MOTIVATION_TAG);

export function motivationItems(all: Wp[]) {
  return all.filter(isMotivation);
}

/** Themes with enough wallpapers to get their own page. */
export function builtThemes(all: Wp[]) {
  const items = motivationItems(all);
  return THEMES.map((t) => ({ t, items: items.filter((w) => w.data.tags.includes(t.tag)) })).filter(
    (x) => x.items.length >= MOTIVATION_MIN_ITEMS,
  );
}

/**
 * "Today's motivation": a stable daily pick. Items are ordered by id so the pick only changes when the
 * date changes (or wallpapers are added). The same formula runs in the browser (local date) and at build
 * time for the RSS feed; keep them in sync.
 */
export const dailyOrder = (items: Wp[]) => [...items].sort((a, b) => a.id.localeCompare(b.id));
export const epochDay = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
export const dailyIndex = (day: number, n: number) => (n ? ((day % n) + n) % n : 0);
