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
  /** One sentence above the grid. Everything longer goes in `intro`, below it. */
  lead: string;
  /** 2 short paragraphs shown under the grid */
  intro: string[];
  /** Slugs of close themes shown as a separate, labelled group under the grid */
  related: string[];
  faqId?: string;
  faqs?: { q: string; a: string }[];
}

export const MOTIVATION_MIN_ITEMS = 6;
export const MOTIVATION_TAG = 'motivation';

export const THEMES: MotivationTheme[] = [
  {
    slug: 'discipline', name: 'Discipline', tag: 'discipline',
    title: 'Discipline Wallpapers for Phone & 4K Desktop (Free)',
    description: 'Free discipline wallpapers with one short line on a quiet picture. Phone lock screens up to 1440 x 2560, desktop backgrounds in 4K. No sign-up needed.',
    h1: 'Discipline wallpapers',
    lead: 'Discipline wallpapers with one short line about starting, showing up or keeping your word. Choose a phone lock screen or a 4K desktop background.',
    intro: [
      'Discipline is rarely dramatic. It is the small, repeated decision to begin when you would rather not, and a lock screen is a good place for a reminder because you see it many times a day. Pick the line that matches the habit you are building, and change it when you stop noticing it.',
      'On phones the words sit around the middle of the screen. On desktop they start at least a tenth of the way in from the left edge, so a column of icons fits beside them.',
    ],
    related: ['gym-and-fitness', 'study-and-focus', 'stoic'],
    faqId: 'faq-motivation-discipline',
    faqs: [
      {
        q: 'Are these discipline phone wallpapers formatted below the lock-screen clock?',
        a: 'Most of them. The quote usually starts about a third of the way down or lower, and it always ends well above the bottom buttons. The snow wolf wallpaper starts higher, a little over a quarter of the way down, so a large clock or a row of widgets can touch it. Check it with your own layout in the lock screen preview before you set it.',
      },
      {
        q: 'Can I download 4K desktop discipline wallpapers as well as phone lock screens?',
        a: 'Yes. Open Filters above the gallery and choose Desktop or Phone under Device. Desktop files are 3840 x 2160, with 2560 x 1440 and 1920 x 1080 versions. Phone files are 1440 x 2560 and 1080 x 1920.',
      },
      {
        q: 'Will the phone wallpapers fit a taller screen, such as a recent iPhone?',
        a: 'Yes, with a small crop. The files are 9:16 and most current phones are taller, so the phone fills the height and trims a little from the left and right. The words stay inside the middle of the picture, so they remain in view.',
      },
      {
        q: 'Who wrote the quotes on PrettyScreens discipline wallpapers?',
        a: 'The single step line is from Lao Tzu (Tao Te Ching, chapter 64). Two lines are from Epictetus: "No great thing is created suddenly" (Discourses 1.15) and a shortened "First say what you would be" (Discourses 3.23). The others are short sayings with no credited author.',
      },
    ],
  },
  {
    slug: 'gym-and-fitness', name: 'Gym & fitness', tag: 'gym and fitness',
    title: 'Free Gym & Workout Wallpapers: Dark 4K & Lock Screens',
    description: 'Download free dark gym and workout quote wallpapers for iPhone, Android, and 4K desktop. High-contrast OLED lock screens, zero watermarks.',
    h1: 'Gym & fitness wallpapers',
    lead: 'Short lines for training days on dark, high-contrast pictures.',
    intro: [
      'The hardest rep is walking into the gym. A good gym wallpaper does not need a muscular silhouette or a shouted slogan; it needs one honest line you can read in a second between sets.',
      'The lines carry no author name. Phone versions leave the clock area clear and are 1440 x 2560; desktop versions are 4K, with the words set in from the left edge so a column of icons fits beside them.',
    ],
    related: ['discipline', 'morning-and-mindset'],
    faqId: 'faq-motivation-gym-and-fitness',
    faqs: [
      {
        q: 'Why do these gym wallpapers use dark backgrounds?',
        a: 'White words on a dark picture are quick to read between sets. On an OLED phone, dark areas also use less power than bright ones.',
      },
      {
        q: 'Are the workout quotes positioned clear of the lock-screen clock?',
        a: 'Yes. On the phone wallpapers the quote starts more than a third of the way down and ends well above the camera and flashlight buttons. If you use a large clock or several widgets, check the picture in the lock screen preview first.',
      },
      {
        q: 'Can I put my own training target or PR goal on a lock screen?',
        a: 'Yes. Use the customize link on this page to open the quote editor, type your own line over a dark picture and save it as a phone wallpaper.',
      },
    ],
  },
  {
    slug: 'study-and-focus', name: 'Study & focus', tag: 'study and focus',
    title: 'Free Study & Focus Wallpapers: 4K Desktop & Phone',
    description: 'Download free study and focus quote wallpapers for deep work and exams. Distraction-free 4K desktops and clock-safe phone lock screens, no login.',
    h1: 'Study & focus wallpapers',
    lead: 'One short line about focus or beginning, on a plain, quiet picture.',
    intro: [
      'Studying is mostly about protecting attention. The wallpaper you see between tasks should lower the noise, not add to it, so these designs use quiet architecture, soft light and one short sentence.',
      'On desktop the words are set to one side; on phones they sit low, well below the clock. The lines carry no author name. Try a dark one for evening sessions and a light one for the morning, and keep the rest of the screen empty.',
    ],
    related: ['discipline', 'calm-and-self-care'],
    faqId: 'faq-motivation-study-and-focus',
    faqs: [
      {
        q: 'How are study desktop wallpapers framed around folders and shortcuts?',
        a: 'The line starts well in from the left edge and ends well above the taskbar, so there is room for a column or two of icons on the left.',
      },
      {
        q: 'Should I use a light or dark study wallpaper for late-night revision?',
        a: 'In a dim room a dark wallpaper is less glaring. In daylight a light one matches the room better. Pick the one you can ignore while you work.',
      },
      {
        q: 'Can I create a custom exam goal or study checklist wallpaper?',
        a: 'Yes. Use the quote editor for a single line, or the 2027 Goals tool in the Motivation section to put up to five study goals on your lock screen.',
      },
    ],
  },
  {
    slug: 'stoic', name: 'Stoic', tag: 'stoicism',
    title: 'Free Stoic Quote Wallpapers: Seneca & Marcus Aurelius',
    description: 'Download free Stoic quote wallpapers from Seneca, Marcus Aurelius, and Epictetus. Clock-safe dark lock screens and 4K desktops, zero watermarks.',
    h1: 'Stoic quote wallpapers',
    lead: 'Short lines from Seneca, Marcus Aurelius and Epictetus, and a few modern Stoic sayings, over quiet landscapes.',
    intro: [
      'Stoicism is a practical philosophy: separate what you can control from what you cannot, and spend your energy on the first. The old texts are full of ideas that fit on a lock screen. A wallpaper names an author only when we could trace the line to his texts. Popular sayings that we could not trace carry no name, and some lines are shortened, so check a translation before you cite one.',
      'The backgrounds are quiet scenes that match the tone of the words, such as a fjord, a cold black-sand coast, a misty forest and a total eclipse. Use one as a daily reminder before a hard conversation, a deadline or simply a busy week.',
    ],
    related: ['discipline', 'calm-and-self-care'],
    faqId: 'faq-motivation-stoic',
    faqs: [
      {
        q: 'Which Stoic philosophers are included in these quote wallpapers?',
        a: "Seneca, Marcus Aurelius and Epictetus. \"We suffer more often in imagination than in reality\" is from Seneca's Moral Letters (letter 13). The Epictetus lines are from the Discourses (1.15 and 3.23, the second one shortened). \"What stands in the way becomes the way\" is from the Meditations (book 5, section 20) of Marcus Aurelius, in Gregory Hays's translation. The lines about power over your mind and about difficulties are often credited to Marcus Aurelius and Seneca, but we could not trace them to their texts, so they carry no name.",
      },
      {
        q: 'Do Stoic phone wallpapers stay clear of the iOS and Android lock-screen clock?',
        a: 'Mostly. On the phone wallpapers the quote starts about a third of the way down or lower and ends well above the bottom buttons. The red cabin wallpaper starts the highest, so check it with a large clock or widgets in the lock screen preview first.',
      },
      {
        q: 'Can I edit a Stoic quote or write my own passage on these backgrounds?',
        a: 'Yes. Use the customize link on this page to open the quote editor, type any line and save it as a phone or desktop wallpaper.',
      },
    ],
  },
  {
    slug: 'morning-and-mindset', name: 'Morning & mindset', tag: 'morning and mindset',
    title: 'Free Morning Mindset Wallpapers: 4K & Lock Screens',
    description: 'Download free morning mindset quote wallpapers over calm sunrise and golden-hour scenes. Clock-safe phone lock screens and 4K desktops, free.',
    h1: 'Morning & mindset wallpapers',
    lead: 'Short lines about beginning, for the first look at your phone or monitor.',
    intro: [
      'The first screen you see sets a small tone for the day. These wallpapers pair calm scenes with a few words about beginning, so the first glance is a nudge instead of a notification.',
      'The lines are only a few words long and carry no author name. On most of the phone wallpapers the words sit below the clock area. The pink ice one starts higher, about a quarter of the way down, so check it with your own clock and widgets.',
    ],
    related: ['discipline', 'calm-and-self-care'],
    faqId: 'faq-motivation-morning-and-mindset',
    faqs: [
      {
        q: 'What makes a good morning mindset lock-screen wallpaper?',
        a: 'Soft light, a plain area behind the clock and one short line that you can read before the notifications arrive.',
      },
      {
        q: 'Are these morning wallpapers available in both phone and 4K desktop sizes?',
        a: 'Each wallpaper is made for one screen: phone files are 1440 x 2560 and desktop files are 3840 x 2160. All are free and have no watermark.',
      },
      {
        q: 'How often should I swap my morning quote wallpaper?',
        a: 'There is no fixed rule. Change it when you stop noticing the words.',
      },
    ],
  },
  {
    slug: 'money-and-work', name: 'Money & work', tag: 'money and work',
    title: 'Free Work & Career Quote Wallpapers: 4K & Phone',
    description: 'Download free work and career quote wallpapers for 4K monitors and phone lock screens. Quiet, icon-safe typography on dark scenes, zero watermarks.',
    h1: 'Money & work wallpapers',
    lead: 'Short, grounded lines about steady work, some of them from Emerson and Thoreau.',
    intro: [
      "Work motivation is mostly about momentum: the next email, the next call, the next unglamorous task. These wallpapers avoid hustle clichés and keep to one short line. The enthusiasm line is from Emerson's essay Circles. The two Thoreau lines come from Walden (reworded slightly) and from a letter. The rest carry no author name.",
      'The pictures range from mountain peaks and a balloon valley to a dark study and glowing mushrooms. On desktop the words start at least a tenth of the way in from the left edge, so a column of icons fits beside them. On phones most quotes sit around the middle of the screen; the glowing mushrooms one starts higher, so check it with your own clock and widgets.',
    ],
    related: ['discipline', 'study-and-focus'],
    faqId: 'faq-motivation-money-and-work',
    faqs: [
      {
        q: 'Are these work motivation wallpapers suitable for an office or laptop monitor?',
        a: 'Yes. The desktop wallpapers are 3840 x 2160, with 2560 x 1440 and 1920 x 1080 versions. Each has one short line in a plain serif, set in from the left edge so a column of icons fits beside it.',
      },
      {
        q: 'Are both portrait phone and landscape 4K sizes included?',
        a: 'Yes. Open Filters above the gallery and choose Desktop or Phone under Device. Everything is free to download without signing up.',
      },
      {
        q: 'Can I replace the quote with my own quarterly goal or reminder?',
        a: 'Yes. Use the customize link on this page to open the quote editor, or the 2027 Goals tool in the Motivation section to put up to five goals on your lock screen.',
      },
    ],
  },
  {
    slug: 'calm-and-self-care', name: 'Calm & self-care', tag: 'calm and self-care',
    title: 'Free Calm & Self-Care Quote Wallpapers: 4K & Phone',
    description: 'Download free calm and self-care quote wallpapers for iPhone, Android, and 4K desktop. Soft misty light and dark lock screens, zero watermarks.',
    h1: 'Calm & self-care wallpapers',
    lead: 'Gentle lines about rest and a slower pace, on soft light or a darker evening scene.',
    intro: [
      'Motivation does not always mean pushing harder. Sometimes the useful message is to rest, to be kind to yourself and to keep a small pace. These wallpapers use soft light, mist and plenty of empty space, with short sentences that read like a quiet hand on the shoulder.',
      'Most are light with dark type, so your phone does not always have to be a dark slab; the bamboo grove and the cypress road are darker and suit the evening. The lines carry no author name.',
    ],
    related: ['morning-and-mindset', 'stoic'],
    faqId: 'faq-motivation-calm-and-self-care',
    faqs: [
      {
        q: 'Do you offer both light and dark calm self-care wallpapers?',
        a: 'Yes. Most have a light, soft background with dark words. The bamboo grove (desktop) and the cypress road (phone) are darker.',
      },
      {
        q: 'Will the quote overlap my phone clock or home-screen widgets?',
        a: 'Usually not on the lock screen. On most of the phone wallpapers the words start more than a third of the way down and end well above the bottom buttons. The cypress road one starts higher, about a quarter of the way down. On a home screen, icons and widgets can cover the words, so these work best as lock screens.',
      },
      {
        q: 'Are these wallpapers free for personal phone and desktop use?',
        a: 'Yes. Every download is free, in full resolution, with no watermark and no account.',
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

/** Wallpapers from a theme's close themes, without the ones already on its page and without repeats. */
export function relatedItems(all: Wp[], t: MotivationTheme) {
  const tags = THEMES.filter((o) => t.related.includes(o.slug)).map((o) => o.tag);
  return motivationItems(all).filter((w) => !w.data.tags.includes(t.tag) && w.data.tags.some((tag) => tags.includes(tag)));
}

/**
 * "Today's motivation": a stable daily pick. Items are ordered by id so the pick only changes when the
 * date changes (or wallpapers are added). The same formula runs in the browser (local date) and at build
 * time for the RSS feed; keep them in sync.
 */
export const dailyOrder = (items: Wp[]) => [...items].sort((a, b) => a.id.localeCompare(b.id));
export const epochDay = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
export const dailyIndex = (day: number, n: number) => (n ? ((day % n) + n) % n : 0);
