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
    description: 'Download free dark gym and workout quote wallpapers for iPhone, Android, and 4K desktop. High-contrast OLED lock screens, zero watermarks.',
    h1: 'Gym & fitness wallpapers',
    intro: [
      'The hardest rep is walking into the gym. A good gym wallpaper does not need a muscular silhouette or a shouted slogan; it needs one honest line you can read in a second between sets. These designs use dark, high-contrast backgrounds and short sentences so they stay legible on a phone propped against a bench.',
      'Quotes are public-domain or original, never borrowed from living athletes or brands. Phone versions leave the clock area clear and are sized for QHD screens; desktop versions are 4K, with the text away from the icon columns. Dark backgrounds are also kind to OLED batteries during long workouts.',
    ],
    faqId: 'faq-motivation-gym-and-fitness',
    faqs: [
      {
        q: 'Why do these gym wallpapers use dark OLED-friendly backgrounds?',
        a: 'Dark, high-contrast backgrounds keep short workout reminders easy to glance at between sets under bright gym lighting while reducing screen glare and OLED battery drain.',
      },
      {
        q: 'Are the workout quotes positioned clear of the lock-screen clock?',
        a: 'Yes. Every vertical gym wallpaper places the text cleanly in the middle safe zone below the clock and above the bottom camera and flashlight controls.',
      },
      {
        q: 'Can I put my own training target or PR goal on a lock screen?',
        a: 'Yes. Open the Quote Editor (/motivation/create/) to write your own training cue or split target over any dark background and export at native phone resolution.',
      },
    ],
  },
  {
    slug: 'study-and-focus', name: 'Study & focus', tag: 'study and focus',
    title: 'Free Study & Focus Wallpapers: 4K Desktop & Phone',
    description: 'Download free study and focus quote wallpapers for deep work and exams. Distraction-free 4K desktops and clock-safe phone lock screens, no login.',
    h1: 'Study & focus wallpapers',
    intro: [
      'Studying is mostly about protecting attention. The wallpaper you stare at between tasks should lower the noise, not add to it, so these designs use quiet architecture, soft light and one short sentence about focus, patience or beginning.',
      'On desktop the text is set to one side so your files and tabs stay clear; on phone it sits in the middle of the screen below the clock. All quotes are public-domain or original. Try a dark one for evening sessions and a light one for the morning, and keep the rest of the screen empty.',
    ],
    faqId: 'faq-motivation-study-and-focus',
    faqs: [
      {
        q: 'How are study desktop wallpapers framed around folders and shortcuts?',
        a: 'Desktop 4K scenes offset the short focus line away from the left icon column and taskbar, keeping your workspace uncluttered during long study or coding sessions.',
      },
      {
        q: 'Should I use a light or dark study wallpaper for late-night revision?',
        a: 'Choose a dark or low-contrast twilight quote wallpaper at night to reduce eye strain, and switch to a softer daylight scene during morning study blocks.',
      },
      {
        q: 'Can I create a custom exam countdown or study checklist wallpaper?',
        a: 'Yes. Use the free Quote Editor (/motivation/create/) for a single focus mantra, or the 2027 Goals tool (/motivation/2027-goals/) to pin up to five key study milestones to your lock screen.',
      },
    ],
  },
  {
    slug: 'stoic', name: 'Stoic', tag: 'stoicism',
    title: 'Free Stoic Quote Wallpapers: Seneca & Marcus Aurelius',
    description: 'Download free Stoic quote wallpapers from Seneca, Marcus Aurelius, and Epictetus. Clock-safe dark lock screens and 4K desktops, zero watermarks.',
    h1: 'Stoic quote wallpapers',
    intro: [
      'Stoicism is a practical philosophy: separate what you can control from what you cannot, and spend your energy on the first. The old texts are full of lines that fit on a lock screen, and they are in the public domain, so each wallpaper credits the author and uses a standard translation or a short, faithful paraphrase of the idea.',
      'The backgrounds are still water, mist, mountains and night skies, quiet scenes that match the tone of the words. Text is set in a classic serif with generous spacing, sized to read at arm’s length. Use one as a daily reminder before a hard conversation, a deadline or simply a busy week.',
    ],
    faqId: 'faq-motivation-stoic',
    faqs: [
      {
        q: 'Which Stoic philosophers are included in these quote wallpapers?',
        a: 'The gallery features verified public-domain lines from Marcus Aurelius (Meditations), Seneca (Letters from a Stoic), and Epictetus (Enchiridion), paired with calm dark landscapes and minimal horizons.',
      },
      {
        q: 'Do Stoic phone wallpapers stay clear of the iOS and Android lock-screen clock?',
        a: 'Yes. Each vertical wallpaper leaves the top 34% clock zone and bottom 16% shortcut bar empty so the serif quote sits cleanly in the middle without overlapping widgets or notifications.',
      },
      {
        q: 'Can I edit a Stoic quote or write my own passage on these backgrounds?',
        a: 'Yes. Open the free Quote Editor (/motivation/create/) to type any custom line, adjust serif size and alignment, and export a sharp native phone or 4K desktop PNG in your browser.',
      },
    ],
  },
  {
    slug: 'morning-and-mindset', name: 'Morning & mindset', tag: 'morning and mindset',
    title: 'Free Morning Mindset Wallpapers: 4K & Lock Screens',
    description: 'Download free morning mindset quote wallpapers over calm sunrise and golden-hour scenes. Clock-safe phone lock screens and 4K desktops, free.',
    h1: 'Morning & mindset wallpapers',
    intro: [
      'The first screen you see sets a small tone for the day. These wallpapers use warm light, open skies and short lines about beginning, so the first glance at your phone or monitor is a nudge instead of a notification.',
      'Quotes are original lines or public-domain classics, kept to a dozen words at most and balanced across lines so there are no stray words. On phone the text sits below the clock and above the dock, on desktop it stays clear of icons. Pair one with a simple morning routine and swap it weekly so it keeps working.',
    ],
    faqId: 'faq-motivation-morning-and-mindset',
    faqs: [
      {
        q: 'What makes a good morning mindset lock-screen wallpaper?',
        a: 'Warm sunrise tones, uncluttered sky space behind the clock, and a single concise line under twelve words that sets a calm tone before notifications arrive.',
      },
      {
        q: 'Are these morning wallpapers available in both phone and 4K desktop sizes?',
        a: 'Yes. Every design is sized either for native QHD+ phone lock screens or 3840x2160 4K widescreen monitors with zero watermarks.',
      },
      {
        q: 'How often should I swap my morning quote wallpaper?',
        a: 'Swapping your lock screen once a week keeps the reminder fresh so your brain notices the phrase instead of tuning it out.',
      },
    ],
  },
  {
    slug: 'money-and-work', name: 'Money & work', tag: 'money and work',
    title: 'Free Work & Career Quote Wallpapers: 4K & Phone',
    description: 'Download free work and career quote wallpapers for 4K monitors and phone lock screens. Quiet, icon-safe typography on dark scenes, zero watermarks.',
    h1: 'Money & work wallpapers',
    intro: [
      'Work motivation is mostly about momentum: the next email, the next call, the next unglamorous task. These wallpapers avoid hustle clichés and use short, grounded lines from authors such as Emerson or Thoreau, or original sentences written for the site.',
      'Backgrounds are peaks, open skies and strong architecture, subjects that suggest effort and a long view. Text is set well inside the lock-screen safe zone and away from desktop icons. They look professional enough to leave on a work monitor.',
    ],
    faqId: 'faq-motivation-money-and-work',
    faqs: [
      {
        q: 'Are these work motivation wallpapers suitable for an office or laptop monitor?',
        a: 'Yes. Desktop editions are native 3840x2160 4K scenes with understated serif lines offset away from left-side desktop shortcuts, avoiding loud hustle clichés so they look clean on a work display.',
      },
      {
        q: 'Are both portrait phone and landscape 4K sizes included?',
        a: 'Yes. Use the orientation filter above the gallery to switch between vertical phone lock screens and 4K widescreen desktop backgrounds, all free to download without sign-up.',
      },
      {
        q: 'Can I replace the quote with my own quarterly goal or reminder?',
        a: 'Yes. Click Customize a Money & work quote (/motivation/create/) or try the 2027 Goals lock-screen maker (/motivation/2027-goals/) to place up to five personal milestones cleanly on your screen.',
      },
    ],
  },
  {
    slug: 'calm-and-self-care', name: 'Calm & self-care', tag: 'calm and self-care',
    title: 'Free Calm & Self-Care Quote Wallpapers: 4K & Phone',
    description: 'Download free calm and self-care quote wallpapers for iPhone, Android, and 4K desktop. Soft misty light and dark lock screens, zero watermarks.',
    h1: 'Calm & self-care wallpapers',
    intro: [
      'Motivation does not always mean pushing harder. Sometimes the useful message is to rest, to be kind to yourself and to keep a small pace. These wallpapers use soft light, mist and plenty of empty space, with short sentences that read like a quiet hand on the shoulder.',
      'Several are light-toned with dark type, so your phone does not always have to be a dark slab; others are deep and soft for evenings. Lines are original or public-domain. The type is kept clear of the clock and the dock so the screen stays calm even with widgets.',
    ],
    faqId: 'faq-motivation-calm-and-self-care',
    faqs: [
      {
        q: 'Do you offer both light and dark calm self-care wallpapers?',
        a: 'Yes. The collection includes soft warm-neutral and misty daylight scenes with dark serif text for daytime use, alongside low-glare twilight and dark backgrounds for restful evening viewing.',
      },
      {
        q: 'Will the quote overlap my phone clock or home-screen widgets?',
        a: 'No. Every phone lock screen keeps the upper clock band and bottom action buttons completely clear, leaving generous quiet breathing room around the reminder.',
      },
      {
        q: 'Are these wallpapers free for personal phone and desktop use?',
        a: 'Yes. Every download is free, full resolution, and carries zero watermarks or account prompts.',
      },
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
