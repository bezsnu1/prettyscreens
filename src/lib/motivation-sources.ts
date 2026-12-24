// Lightweight lookup mapping motivation quote wallpaper slugs to their editable source data
// (synced with scripts/motivation-wallpapers.mjs). Used for 1-click "Edit quote" links to /motivation/create/.

export interface MotivationSource {
  bg?: string;
  text: string;
  author?: string;
  tone: 'dark' | 'light';
}

export const MOTIVATION_SOURCES: Record<string, MotivationSource> = {
  'discipline-single-step-moonlit-dune-quote-phone': {
    bg: 'moonlit-silver-desert-dune-milky-way-phone',
    text: 'A journey of a thousand miles begins with a single step.',
    author: 'Lao Tzu',
    tone: 'dark',
  },
  'stoic-imagination-fjord-quote-phone': {
    bg: 'nordic-dark-fjord-cliffs-silver-mist-phone',
    text: 'We suffer more often in imagination than in reality.',
    author: 'Seneca',
    tone: 'dark',
  },
  'work-great-enthusiasm-alpine-spire-quote-phone': {
    bg: 'dolomites-solitary-snow-spire-cloud-sea-phone',
    text: 'Nothing great was ever achieved without enthusiasm.',
    author: 'Ralph Waldo Emerson',
    tone: 'dark',
  },
  'calm-be-gentle-keep-going-birch-mist-quote-phone': {
    bg: 'snowy-silver-birch-winter-mist-phone',
    text: 'Be gentle.\nKeep going.',
    tone: 'light',
  },
  'study-focus-quiet-strength-concrete-light-quote-4k': {
    bg: 'brutalist-concrete-gallery-sunlight-beam',
    text: 'Focus is a quiet kind of strength.',
    tone: 'dark',
  },
  'morning-begin-before-ready-saharan-dunes-quote-4k': {
    bg: 'warm-linen-sunlit-plaster-shadows-4k',
    text: 'Begin before you feel ready.',
    tone: 'dark',
  },
  'gym-show-up-lift-repeat-molten-gold-quote-phone': {
    bg: 'black',
    text: 'Show up.\nLift.\nRepeat.',
    tone: 'dark',
  },
  'discipline-do-it-tired-gold-contours-quote-phone': {
    bg: 'black',
    text: 'Do it tired.\nDo it anyway.',
    tone: 'dark',
  },
  'stoic-obstacle-becomes-the-way-black-sand-coast-quote-4k': {
    bg: 'icelandic-black-sand-basalt-coast',
    text: 'What stands in the way becomes the way.',
    author: 'Marcus Aurelius',
    tone: 'dark',
  },
  'work-build-slowly-build-daily-patagonia-quote-4k': {
    bg: 'patagonia-granite-spires-alpenglow-lake',
    text: 'Build slowly.\nBuild daily.',
    tone: 'dark',
  },
  'calm-nothing-to-solve-bamboo-grove-quote-4k': {
    bg: 'kyoto-emerald-bamboo-grove-morning-mist',
    text: 'Breathe.\nNothing has to be solved right now.',
    tone: 'dark',
  },
  'study-one-task-one-hour-concrete-stairwell-quote-phone': {
    bg: 'white-calla-lily-water-drops-charcoal-dark-phone',
    text: 'One hour.\nOne task.\nNothing else.',
    tone: 'dark',
  },
  'gym-sweat-now-thank-yourself-crimson-orbit-quote-phone': {
    bg: 'black',
    text: 'Sweat now.\nThank yourself later.',
    tone: 'dark',
  },
  'morning-today-is-a-clean-page-amber-horizon-quote-phone': {
    bg: 'frozen-ice-waves-lake-shore-pink-sunset-phone',
    text: 'Today is a clean page.',
    tone: 'dark',
  },
  'stoic-difficulties-strengthen-the-mind-aurora-quote-phone': {
    bg: 'red-cabin-frozen-lake-northern-lights-phone',
    text: 'Difficulties strengthen the mind, as labor does the body.',
    tone: 'dark',
  },
  'discipline-keep-the-promise-timberline-quote-phone': {
    bg: 'icy-peak-last-red-light-snowy-spruce-valley-phone',
    text: 'Keep the promise you made yourself.',
    tone: 'dark',
  },
  'gym-strong-is-built-one-rep-crimson-mesa-quote-4k': {
    bg: 'lighthouse-basalt-headland-winter-storm-blue-hour-4k',
    text: 'Strong is built one rep at a time.',
    tone: 'dark',
  },
  'work-ship-it-then-make-it-better-timberline-quote-4k': {
    bg: 'hot-air-balloons-misty-river-valley-sunrise-4k',
    text: 'Ship it.\nThen make it better.',
    tone: 'dark',
  },
  'calm-slow-is-still-moving-archipelago-mist-quote-phone': {
    bg: 'cypress-lined-road-rolling-hills-dawn-mist-phone',
    text: 'Slow is still moving.',
    tone: 'dark',
  },
  'morning-make-today-count-travertine-arches-quote-phone': {
    bg: 'mediterranean-travertine-arches-sunlight-phone',
    text: 'Make today count.',
    tone: 'dark',
  },
  'work-what-you-do-daily-matters-eclipse-quote-phone': {
    bg: 'amoled-bioluminescent-mushrooms-teal-glow-black-phone',
    text: 'What you do daily matters more than what you do rarely.',
    tone: 'dark',
  },
  'study-open-the-book-terracotta-stairs-quote-phone': {
    bg: 'stone-spiral-staircase-from-above-warm-light-phone',
    text: 'Open the book.\nThe rest follows.',
    tone: 'dark',
  },
  'stoic-you-have-power-over-your-mind-aurora-fjord-quote-phone': {
    bg: 'total-solar-eclipse-corona-twilight-peaks-phone',
    text: 'You have power over your mind, not outside events.',
    tone: 'dark',
  },
  'discipline-want-most-over-want-now-copper-canyon-quote-4k': {
    bg: 'red-deer-stag-snowy-highland-glen-dawn-4k',
    text: 'Discipline is choosing what you want most over what you want now.',
    tone: 'dark',
  },
  'calm-slow-is-still-moving-cypress-road-quote-phone': {
    bg: 'cypress-lined-road-rolling-hills-dawn-mist-phone',
    text: 'Slow is\nstill moving.',
    tone: 'dark',
  },
  'discipline-do-it-tired-snow-wolf-quote-phone': {
    bg: 'grey-wolf-snowy-pine-forest-falling-snow-phone',
    text: 'Do it tired.\nDo it anyway.',
    tone: 'dark',
  },
  'discipline-keep-the-promise-red-summit-quote-phone': {
    bg: 'icy-peak-last-red-light-snowy-spruce-valley-phone',
    text: 'Keep the promise\nyou made\nyourself.',
    tone: 'dark',
  },
  'gym-sweat-now-thank-yourself-icefall-quote-phone': {
    bg: 'frozen-icefall-mountain-wall-crescent-moon-stars-phone',
    text: 'Sweat now.\nThank yourself\nlater.',
    tone: 'dark',
  },
  'morning-today-is-a-clean-page-pink-ice-quote-phone': {
    bg: 'frozen-ice-waves-lake-shore-pink-sunset-phone',
    text: 'Today is\na clean page.',
    tone: 'dark',
  },
  'stoic-difficulties-strengthen-the-mind-red-cabin-quote-phone': {
    bg: 'red-cabin-frozen-lake-northern-lights-phone',
    text: 'Difficulties strengthen the mind, as labor does the body.',
    tone: 'dark',
  },
  'stoic-power-over-your-mind-total-eclipse-quote-phone': {
    bg: 'total-solar-eclipse-corona-twilight-peaks-phone',
    text: 'You have power over your mind, not outside events.',
    tone: 'dark',
  },
  'study-one-task-one-hour-calla-lily-quote-phone': {
    bg: 'white-calla-lily-water-drops-charcoal-dark-phone',
    text: 'One hour.\nOne task.\nNothing else.',
    tone: 'dark',
  },
  'study-open-the-book-spiral-stairs-quote-phone': {
    bg: 'stone-spiral-staircase-from-above-warm-light-phone',
    text: 'Open the book.\nThe rest follows.',
    tone: 'dark',
  },
  'work-what-you-do-daily-matters-glowing-mushrooms-quote-phone': {
    bg: 'amoled-bioluminescent-mushrooms-teal-glow-black-phone',
    text: 'What you do daily matters more than what you do rarely.',
    tone: 'dark',
  },
  'gym-strong-is-built-one-rep-storm-lighthouse-quote-4k': {
    bg: 'lighthouse-basalt-headland-winter-storm-blue-hour-4k',
    text: 'Strong is built\none rep at a time.',
    tone: 'dark',
  },
  'discipline-want-most-over-want-now-highland-stag-quote-4k': {
    bg: 'red-deer-stag-snowy-highland-glen-dawn-4k',
    text: 'Discipline is choosing what you want most over what you want now.',
    tone: 'dark',
  },
  'work-ship-it-then-make-it-better-balloon-valley-quote-4k': {
    bg: 'hot-air-balloons-misty-river-valley-sunrise-4k',
    text: 'Ship it.\nThen make it better.',
    tone: 'dark',
  },
  'discipline-no-great-thing-suddenly-mossy-forest-quote-4k': {
    bg: 'mossy-old-growth-forest-fog-light-rays-4k',
    text: 'No great thing\nis created suddenly.',
    author: 'Epictetus',
    tone: 'dark',
  },
  'discipline-first-say-who-you-would-be-wheat-road-quote-4k': {
    bg: 'storm-clouds-golden-wheat-field-sun-rays-4k',
    text: 'First say what you would be.\nThen do what you have to do.',
    author: 'Epictetus',
    tone: 'dark',
  },
  'work-what-are-you-industrious-about-pink-aurora-quote-phone': {
    bg: 'pink-violet-aurora-snowy-spruce-forest-phone',
    text: 'What are you\nindustrious about?',
    author: 'Henry David Thoreau',
    tone: 'dark',
  },
  'work-foundations-under-castles-snowy-ruin-quote-4k': {
    bg: 'castle-ruin-snowy-hill-golden-sunset-4k',
    text: 'Now put the foundations\nunder your castles.',
    author: 'Henry David Thoreau',
    tone: 'dark',
  },
  'morning-direction-over-speed-warm-plaster-quote-phone': {
    bg: 'warm-linen-sunlit-plaster-shadows-phone',
    text: 'Direction\nover speed.',
    tone: 'light',
  },
  'calm-protect-your-peace-sage-eucalyptus-quote-phone': {
    bg: 'sage-eucalyptus-frosted-glass-oak-phone',
    text: 'Protect\nyour peace.',
    tone: 'light',
  },
  'discipline-small-steps-compound-matcha-linen-quote-phone': {
    bg: 'matcha-ceramic-cup-sunlit-linen-phone',
    text: 'Small steps\ncompound.',
    tone: 'light',
  },
  'morning-start-before-ready-earthrise-quote-phone': {
    bg: 'amoled-crescent-earthrise-deep-space-phone',
    text: 'Start before\nyou feel ready.',
    tone: 'dark',
  },
  'discipline-future-self-watching-dark-academia-quote-phone': {
    bg: 'dark-academia-linen-books-brass-lamp-phone',
    text: 'Your future self\nis watching.',
    tone: 'dark',
  },
  'calm-softly-keep-going-coastal-portra-quote-phone': {
    bg: 'soft-coastal-mediterranean-stone-portra-phone',
    text: 'Softly,\nkeep going.',
    tone: 'light',
  },
  'study-one-honest-hour-warm-linen-quote-4k': {
    bg: 'warm-linen-sunlit-plaster-shadows-4k',
    text: 'One honest\nhour.',
    tone: 'light',
  },
  'work-quietly-unstoppable-dark-academia-quote-4k': {
    bg: 'dark-academia-linen-books-brass-lamp-4k',
    text: 'Quietly\nunstoppable.',
    tone: 'dark',
  },
  'calm-attention-energy-sage-eucalyptus-quote-4k': {
    bg: 'sage-eucalyptus-frosted-glass-oak-4k',
    text: 'Where attention goes,\nenergy flows.',
    tone: 'light',
  },
  'gym-earned-not-given-volcanic-ember-quote-4k': {
    bg: 'volcanic-ember-black-basalt-dark-4k',
    text: 'Earned,\nnot given.',
    tone: 'dark',
  },
  'discipline-work-nobody-sees-crimson-track-quote-phone': {
    bg: 'wet-crimson-running-track-dawn-mist-phone',
    text: 'The work\nnobody sees\nstill counts.',
    tone: 'dark',
  },
  'discipline-well-done-better-than-well-said-silver-ridge-quote-phone': {
    bg: 'amoled-obsidian-ridge-silver-horizon-phone',
    text: 'Well done is better\nthan well said.',
    author: 'Benjamin Franklin',
    tone: 'dark',
  },
  'discipline-finish-what-you-started-golden-crescent-quote-phone': {
    bg: 'minimal-golden-crescent-moon-obsidian-ridge-amoled-phone',
    text: 'Finish what\nyou started.',
    tone: 'dark',
  },
  'discipline-day-by-day-stone-by-stone-cairn-quote-phone': {
    bg: 'stone-cairn-misty-mountain-lake-pastel-dawn-phone',
    text: 'Day by day,\nstone by stone.',
    tone: 'light',
  },
  'discipline-slow-days-count-too-cedar-ridge-quote-phone': {
    bg: 'emerald-cedar-ridge-morning-mist-layers-phone',
    text: 'Slow days\ncount too.',
    tone: 'dark',
  },
  'discipline-keep-going-when-it-gets-boring-larch-trail-quote-phone': {
    bg: 'dolomites-peak-cloud-sea-golden-larches-trail-phone',
    text: 'Keep going\nwhen it gets\nboring.',
    tone: 'dark',
  },
  'discipline-motivation-visits-discipline-stays-winter-oak-quote-4k': {
    bg: 'lone-oak-tree-snowy-field-winter-fog-4k',
    text: 'Motivation visits.\nDiscipline stays.',
    tone: 'light',
  },
  'discipline-little-strokes-fell-great-oaks-spring-hill-quote-4k': {
    bg: 'green-hills-winding-road-lone-oak-spring-sunrise-4k',
    text: 'Little strokes\nfell great oaks.',
    author: 'Benjamin Franklin',
    tone: 'dark',
  },
  'discipline-up-early-no-audience-mountain-cyclist-quote-4k': {
    bg: 'lone-road-cyclist-alpine-mist-dawn-4k',
    text: 'Up early.\nNo audience.',
    tone: 'dark',
  },
  'discipline-go-again-tomorrow-coastal-runner-quote-4k': {
    bg: 'golden-hour-coastal-runner-cliff-trail-4k',
    text: 'Go again\ntomorrow.',
    tone: 'dark',
  },
  'discipline-do-the-hard-thing-first-crescent-venus-quote-4k': {
    bg: 'crescent-moon-venus-snowy-pine-ridge-twilight-4k',
    text: 'Do the hard\nthing first.',
    tone: 'dark',
  },
};

export function buildEditQuoteHref(slug: string): string {
  const src = MOTIVATION_SOURCES[slug];
  if (!src) return '/motivation/create/';
  const p = new URLSearchParams();
  if (src.bg) p.set('bg', src.bg);
  if (src.text) p.set('text', src.text);
  if (src.author) p.set('author', src.author);
  if (src.tone) p.set('tone', src.tone);
  return `/motivation/create/?${p.toString()}`;
}
