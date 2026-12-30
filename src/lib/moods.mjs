// Mood rules for /search/. Plain data first, one small function after it.
//
// A mood has to follow from the whole picture, so only the TITLE and the TAGS
// are read. The description is ignored: one "calm" in a sentence about a boxing
// ring says nothing about the wallpaper.
//
//   strong  3 points each: the subject or light that makes the mood
//   soft    1 point each:  supports a strong word, never enough alone
//   never   any hit removes the mood
//   from    needed points; a wallpaper keeps its two best moods at most
//
// Device tags (steam-deck, iphone, 4k ...) are never read.

export const DEVICE_TAGS = /^(steam-deck|iphone|ipad|android|phone|mobile|tablet|laptop|macbook|desktop|pc|ultrawide|dual monitor|dual-monitor|4k|8k|5k|oled|amoled|wallpaper|vertical|portrait|landscape|21x9|32x9|21:9|32:9|16:9|9:16)$/i;

export const MOODS = [
  {
    id: 'calm', label: 'Calm', from: 4,
    strong: ['calm lake|calm sea|calm water|calm ocean|calm morning|calm misty', 'mirror|glassy|still pond|still misty|still turquoise|still reflecting', 'misty lake|misty alpine|misty fjord|misty frozen|misty dawn|misty winter', 'zen garden|raked gravel', 'lone tree|lone oak|lone pine|lone sailboat|lone cabin', 'plaster wall|limewash|linen|stoneware|oak shelf|oak desk|celadon|wabi-sabi|travertine', 'sand dunes|dune crest|soft sand|desert pan|beige and terracotta dunes', 'pier|dock|jetty|cairn|canal|rowboat|kayak|sailboat', 'snowfield|foggy snow|minimal snowfall|snowy silver birch|frosted reeds|frosted willows|hoarfrost branches', 'rolling hills|celadon mist|highland hills'],
    soft: ['calm', 'minimal|minimalist', 'mist|misty|fog', 'dawn|sunrise|morning', 'soft|pastel|muted', 'pond|lake|fjord', 'quiet-luxury', 'serene|peaceful|zen'],
    never: 'car|cars|coupe|supercar|hypercar|suv|jet|watch|tourbillon|carbon|storm|stormy|lightning|fireworks?|lava|crashing|boxing|court|track|gym|skier|snowboarder|skis|stadium|racetrack|brutalist|obsidian|noir|milky way|nebula|eclipse|crimson|burgundy|supernova|galaxy|exoplanet|christmas|kissaten|books?|horses|wolf',
  },
  {
    id: 'cozy', label: 'Cozy', from: 4,
    strong: ['cozy|cosy', 'fireplace|hearth|embers|mantelpiece', 'candles?|candle jars|lantern|lanterns|fairy lights|fairy-light|fairy-lights', 'reading nook|window seat|bedroom|library|living room|kitchen|scandinavian room|tea room', 'mug|cocoa|latte|cappuccino|mulled wine|steaming tea|and tea|coffee|espresso|kissaten|cafe', 'gingerbread', 'brass lamp|reading lamp|study lamp|banker lamp|desk lamp|linen lamp|warm lamp', 'log cabin|glowing wooden house|frosted cabin|snow cabin|chalet hearth|timber cabin', 'mitten|blanket|kraft gift'],
    soft: ['warm|warm light|glow|glowing', 'window|windowsill', 'books?', 'wood|wooden|walnut|oak', 'christmas|winter|snow|snowy', 'autumn', 'rain|rainy', 'dark academia', 'interior|home'],
    never: 'car|cars|supercar|hypercar|jet|watch|carbon|penthouse terrace|courtyard|garden step|concrete|moss|fluted glass|aurora|minimal oak|flutes|amplifier',
  },
  {
    id: 'moody', label: 'Moody', from: 4,
    strong: ['storm|stormy|lightning|supercell', 'noir|gothic|dark academia', 'moody|dramatic', 'foggy|night mist|night coastal fog|dark moorland|nordic twilight mist', 'rainy|rain-slicked|rain-wet|after rain|rain on a window', 'dark still life|dark dried|charcoal ground|deep charcoal|dark slate', 'black sand|black volcanic|basalt|black tide', 'dark ocean|dark fjord|dark burgundy|burgundy dusk|dark cedar|dark mountains', 'ruin|ruins|moorland', 'black-clad|silhouette'],
    soft: ['dark', 'night|dusk|twilight', 'fog|mist|misty', 'black', 'monochrome|black-and-white', 'wet', 'silver', 'deep'],
    never: 'pastel|christmas|cozy|sunny|sunlit|sunrise|spring|meadow|turquoise|titanium|watch|tourbillon|carbon fiber|ceramic|amethyst|bismuth|butterfly|aurora|emerald moss|kyoto moss|jade|minimal black ink|lavender dusk|pink dawn|matcha',
  },
  {
    id: 'dreamy', label: 'Dreamy', from: 4,
    strong: ['pastel', 'sea of clouds|cloud sea|above clouds|above the clouds|above sunset clouds', 'lavender|wisteria|lupines|heather|crocus', 'cherry blossom|sakura|magnolia|blossoms?|camellias?', 'aurora|northern lights', 'milky way|nebula|starry', 'violet twilight|pink dusk|pink dawn|pink sunset|rose-quartz|purple twilight|lavender dusk|amethyst dusk|violet clouds|dusty rose light|alpenglow', 'hot air balloons|bioluminescent|jellyfish|soap bubble|frozen bubble|iridescent', 'salt lake|salt evaporation|lagoon ice', 'fuji|crane'],
    soft: ['mist|misty', 'dawn|sunrise|dusk|twilight', 'pink|purple|violet|rose|orchid', 'soft|glow|glowing', 'dreamy|aesthetic', 'stars|moon|clouds', 'reflection|mirror'],
    never: 'car|cars|coupe|suv|jet|helicopter|watch|carbon|storm|fluorite|basketball|brutalist|charoite|lava|bismuth|comb jelly|burgundy|matte black',
  },
  {
    id: 'fresh', label: 'Fresh', from: 4,
    strong: ['spring|snowdrop|meadow|wildflowers?', 'moss|mossy|fern|ferns', 'bamboo', 'turquoise|aqua|lagoon|teal channels', 'monstera|eucalyptus|succulent|echeveria|olive branch|olive sprig|beech leaves|maple canopy', 'emerald cedar|emerald wave|emerald canyon|emerald spruce|rainforest|green valley|tea plantation|rice terraces', 'dew|dewy|raindrops|water drops|dewdrops', 'sage|matcha|mint', 'coral reef|underwater|pool caustics|waves on white sand|sea turtle', 'waterfall|forest stream|clear forest'],
    soft: ['green|emerald', 'leaf|leaves|plant|botanical', 'water|river|stream|sea', 'morning|dawn|sunlit|sun|sunbeams', 'clear|crisp', 'white', 'forest|garden'],
    never: 'car|cars|coupe|hypercar|dark|black|amoled|autumn|fox|snowy|frozen|night|nebula|aurora|villa|velvet|crimson|glazed|basalt ridge|ruins?|silk|vessel|sunset|dusk|iris|leather|icicles?|winter',
  },
  {
    id: 'bold', label: 'Bold', from: 4,
    strong: ['crimson|ruby|scarlet', 'magenta|fuchsia', 'lava|molten|supernova', 'neon|led', 'fireworks?|confetti|mirror ball', 'cobalt|bauhaus', 'rainbow|colorful|vibrant', 'liquid gold|gold sequin|marbled ink|ink swirling|oil droplets', 'red canyon|red rock|namib|slot canyon|red sandstone', 'peacock|morpho|coral reef', 'nebula', 'oxblood', 'red tulip|sunflower|poppies|dahlia'],
    soft: ['red|orange|purple|pink|gold', 'glass|liquid|ink|swirl|swirls|swirling|swirled', 'macro', 'abstract', 'supercar|hypercar|speedster', 'glow|glowing', 'high contrast|high-contrast'],
    never: 'pastel|muted|soft shadow|washi|soft dawn|snowy|misty|monochrome|minimal|blush|calm|garden|train',
  },
];

// Pictures the rules read wrongly. Checked by eye on the contact sheets.
// slug: moods it should have ([] = none). The first one is the main mood.
/** @type {Record<string, string[]>} */
export const MOOD_EXCEPTIONS = {
  'lone-road-cyclist-alpine-mist-dawn-4k': [],
  'bw-modern-superyacht-misty-nordic-fjord-4k': ['moody'],
  'lone-surfer-glassy-emerald-wave-sunrise-phone': [],
  'new-year-mirror-ball-party-colored-light-spots-4k': ['bold'],
  'lone-tree-snowstorm-violet-dusk-phone': ['moody'],
  'sea-kayak-emerald-fjord-sea-cliffs-phone': [],
  'violet-glazed-ceramic-tiles-shadow-purple-4k': [],
  'misty-fjord-valley-silver-waterfalls-sunrise-phone': [],
  'obsidian-basalt-reflecting-pool-qd-oled-dual-32x9': ['moody'],
  'amoled-moonlit-black-desert-dunes-dual-32x9': ['moody'],
  'charred-oak-alcove-dark-tadelakt-sanctuary-oled-dual-32x9': ['moody'],
  'celadon-tea-bowl-rainy-cedar-forest-window-phone': ['calm'],
  'minimal-japanese-cedar-eaves-rain-garden-dual-32x9': ['moody', 'calm'],
  'black-gear-snowboarder-alpine-ridge-powder-phone': [],
  'amber-sea-glass-pebbles-black-sand-blue-hour-phone': [],
  'emerald-cedar-ridge-morning-mist-layers-phone': ['fresh'],
  'sculpted-liquid-chrome-dark-slate-y2k-phone': [],
  'rainforest-emerald-river-mossy-basalt-cascades-dual-32x9': ['fresh'],
  'rainy-cobblestone-alley-lanterns-dusk-phone': ['cozy'],
  'reindeer-silhouette-orange-winter-sunset-ridge-phone': [],
  'basalt-sea-stacks-calm-horizon-dual-32x9': ['calm'],
  'milky-way-galactic-arch-basalt-desert-night': ['dreamy'],
  'frozen-waterfall-basalt-gorge-blue-hour-4k': [],
  'volcanic-ember-black-basalt-dark-4k': ['bold'],
  'pacific-basalt-sea-stacks-lavender-twilight': ['dreamy', 'moody'],
  'peacock-feather-eye-iridescent-macro-phone': ['bold'],
  'blue-morpho-butterfly-wing-scales-macro-phone': ['bold'],
  'nordic-sauna-cabin-frozen-lake-pastel-sunrise-4k': [],
  'aspen-alpenglow-glass-mountain-estate-snow-ultrawide-21x9': [],
  'earth-night-city-lights-green-aurora-orbit-4k': [],
  'aurora-from-orbit-night-earth-city-lights-4k': [],
  'mountain-goat-cliff-sea-of-clouds-sunrise-phone': [],
  'skyline-penthouse-floor-to-ceiling-sunset-clouds-phone': [],
  'chiaroscuro-magnolia-amoled-phone': [],
  'deep-violet-nebula-amoled-phone': ['dreamy'],
  'minimal-oak-shelf-eucalyptus-vase-plaster-wall-phone': ['calm'],
  'mediterranean-terracotta-shutter-morning-sea-4k': ['calm'],
  'soft-coastal-mediterranean-stone-portra-4k': ['calm'],
  'kyoto-raked-gravel-twin-moss-stones-dual-32x9': ['calm'],
  'kyoto-cedar-veranda-raked-zen-garden-mist-4k': ['calm'],
  'rainy-window-warm-interior-aesthetic-phone': ['cozy', 'moody'],
  'orchid-pink-bougainvillea-rain-macro-4k': ['bold'],
  'cool-rose-peony-rain-macro-4k': ['bold'],
  'coral-pink-camellia-petals-dew-macro-4k': [],
  'aegean-whitewash-arch-olive-dawn-35mm-phone': ['calm'],
  'sea-glass-pebbles-wet-sand-wave-edge-4k': [],
  'dual-monitor-olive-green-amazon-river-canopy-dawn-32x9': [],
  'emerald-spruce-forest-morning-mist-4k': ['moody'],
  'carved-nephrite-jade-emerald-moss-basalt-4k': [],
  'atlantic-cliff-switchbacks-emerald-hypercar-aerial-ultrawide-21x9': [],
  'sedona-red-canyon-switchbacks-carbon-hypercar-aerial-ultrawide-21x9': [],
  'wadi-rum-crimson-sandstone-monoliths-pearl-hypercar-dusk-ultrawide-21x9': [],
  'red-fox-asleep-mossy-log-autumn-forest-phone': [],
  'new-year-fireworks-frosted-window-candle-phone': ['bold'],
  'rain-on-window-city-lights-bokeh-night-4k': [],
  'cyberpunk-rainy-seoul-crimson-reflections-night-4k': ['moody'],
  'crimson-japanese-maple-wet-slate-4k': ['moody'],
};

// One mood taken away after the review of the full sheets (30 December 2026). The other mood keeps its score.
/** @type {Record<string, string>} */
export const MOOD_REMOVED = {
  'rain-wet-stadium-goal-net-mist-ultrawide': 'moody',
  'columnar-basalt-turf-sea-stack-misty-surf-dual-32x9': 'moody',
  'castle-ruin-snowy-hill-golden-sunset-4k': 'moody',
  'crimson-japanese-maple-leaves-rain-slate-4k': 'bold',
  'dual-utah-red-rock-highway-black-suv-dusk-32x9': 'bold',
  'red-sandstone-canyon-sunset-ultrawide': 'bold',
  'ringed-ice-planet-moon-purple-nebula-phone': 'bold',
  'blue-reflection-nebula-young-star-cluster-4k': 'bold',
  'spiral-galaxy-luminous-core-deep-cosmos': 'bold',
  'deep-space-nebula-amber-starfield': 'bold',
  'turquoise-copper-deep-space-nebula-filaments-phone': 'dreamy',
  'binary-stars-blue-orange-nebula-deep-space-4k': 'dreamy',
  'golden-bronze-molecular-cavity-bok-globules-deep-space-4k': 'dreamy',
  'red-tulip-water-drops-pastel-pink-phone': 'dreamy',
  'pastel-arches-staircase-modern-terrace-blue-sky-4k': 'dreamy',
  'soap-bubble-film-rainbow-swirls-macro-phone': 'dreamy',
  'fuchsia-cyclamen-tree-peony-raindrops-pink-4k': 'fresh',
  'magenta-orchid-petals-raindrops-macro-4k': 'fresh',
  'rainy-tokyo-lantern-alley-night': 'cozy',
};

const compiled = MOODS.map((mood) => ({
  ...mood,
  strong: mood.strong.map(words), soft: mood.soft.map(words), never: words(mood.never),
}));
/** @param {string} list */
function words(list) { return new RegExp(`(?:^|[^a-z0-9])(?:${list})(?=$|[^a-z0-9])`, 'i'); }

/**
 * @param {{ slug: string, title?: string, category?: string, tags?: string[] }} item
 * @returns {{id: string, score: number}[]} at most two, best first
 */
export function moodsFor(item) {
  if (item.category === 'motivation' || item.tags?.includes('motivation')) return [];
  const fixed = MOOD_EXCEPTIONS[item.slug];
  if (fixed) return fixed.map((id, i) => ({ id, score: 5 - i }));
  const title = String(item.title ?? '');
  const tags = (item.tags ?? []).filter((tag) => !DEVICE_TAGS.test(tag)).join(' | ');
  const all = `${title} | ${tags}`;
  const found = [];
  for (const mood of compiled) {
    if (mood.never.test(all)) continue;
    let score = 0;
    let strong = 0;
    // The title names the picture, so a hit there counts one point more.
    for (const rule of mood.strong) if (rule.test(all)) { strong++; score += rule.test(title) ? 4 : 3; }
    if (!strong) continue;
    for (const rule of mood.soft) if (rule.test(all)) score++;
    if (score >= mood.from) found.push({ id: mood.id, score });
  }
  found.sort((a, b) => b.score - a.score);
  // The second mood has to be nearly as strong as the first.
  return found.slice(0, 2).filter((entry) => entry.score >= found[0].score - 2 && entry.id !== MOOD_REMOVED[item.slug]);
}

/**
 * The `moods` field of /search-index.json: mood id to score, or null when the picture has no clear mood.
 * @param {Parameters<typeof moodsFor>[0]} item
 * @returns {Record<string, number> | null}
 */
export function moodField(item) {
  const found = moodsFor(item);
  return found.length ? Object.fromEntries(found.map((m) => [m.id, m.score])) : null;
}
