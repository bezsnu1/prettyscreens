// Search engine for /search/: stop-word & device-model normalization, synonyms, plurals,
// typo correction, pre-indexing, multi-level relevance scoring, faceted filtering, and autocomplete counts.
// Pure ES module so node --test covers it directly.
import { isAmoledWallpaper, isTrue4kWallpaper, matchesToneFilter } from './wallpaper-predicates.mjs';

/** Match the search field's UTF-16 maxlength without splitting a surrogate pair. */
export function limitSearchQuery(value, limit = 120) {
  return value.slice(0, limit).replace(/[\uD800-\uDBFF]$/, '');
}

// Generic intent words stripped during search matching so "green wallpaper 4k" matches "green 4k".
// Note: "aesthetic" is intentionally NOT a stop-word because it is a curated catalog tag; "uhd" stays a 4K synonym.
const STOP_WORDS = new Set([
  'wallpaper',
  'wallpapers',
  'background',
  'backgrounds',
  'photo',
  'photos',
  'picture',
  'pictures',
  'image',
  'images',
  'free',
  'download',
  'downloads',
  'best',
  'hd',
  'for',
  'the',
  'a',
  'an',
  'on',
  'my',
  'screen',
  'screens',
  'lockscreen',
  'homescreen',
  'with',
  'and',
  'of',
  'in',
  // Praise words say nothing about the picture ("cool wallpapers" is a request for the whole gallery).
  'cool',
  'awesome',
  'amazing',
  'beautiful',
  'pretty',
  'nice',
  'epic',
]);

/** @type {[RegExp, string][]} Multi-word device, model, and resolution aliases rewritten before tokenization. */
const PHRASE_ALIASES = [
  [/\b(?:samsung\s+)?odyssey\s+(?:oled\s+)?g9\b/g, 'dual-monitor'],
  [/\b49[\s-]*(?:inch|in|")\b/g, 'dual-monitor'],
  [/\b(?:triple|three|3)[\s-]+(?:monitors?|screens?|displays?)\b/g, 'triple-monitor'],
  [/\b(?:nvidia\s+)?surround\b/g, 'triple-monitor'],
  [/\b(?:amd\s+)?eyefinity\b/g, 'triple-monitor'],
  [/\b(?:dual|two)\s+monitors?\b/g, 'dual-monitor'],
  [/\bsuper[\s-]+ultrawide\b/g, 'dual-monitor'],
  [/\b(?:samsung\s+)?galaxy\s+(?:book|tab)(?:\s*[a-z]?\d+)?\b/g, 'tablet'],
  // "samsung galaxy s25 ultra", "samsung s25", bare "s24+", "galaxy a55"
  [/\b(?:samsung\s+)?(?:galaxy\s+)?s(?:1\d|2\d|3\d)(?:\s*(?:ultra|plus|edge|fe|\+))?(?![a-z0-9+])/g, 'portrait'],
  [/\b(?:samsung|galaxy|samsung\s+galaxy)\s+[am]\d{2}(?![a-z0-9])/g, 'portrait'],
  [/\bgalaxy\s+ultra\b/g, 'portrait'],
  [/\b(?:samsung\s+)?galaxy\s+z\s*flip(?:\s*\d+)?\b/g, 'portrait'],
  [/\bz\s*flip(?:\s*\d+)?\b/g, 'portrait'],
  [/\b(?:samsung\s+)?galaxy\s+z\s*fold(?:\s*\d+)?\b/g, 'foldable'],
  [/\bz\s*fold(?:\s*\d+)?\b/g, 'foldable'],
  [/\bpixel\s+fold(?:\s*\d+)?\b/g, 'foldable'],
  [/\bfoldable\s+phones?\b/g, 'foldable'],
  [/\biphone\s*(?:[7-9]|1\d|2\d|se|x[rs]?)(?:\s*(?:pro\s*max|pro|plus|mini|air|max|e))?(?![a-z0-9])/g, 'portrait'],
  [/\biphone\s+(?:air|pro(?:\s*max)?)\b/g, 'portrait'],
  [/\b(?:google\s+)?pixel\s*(?:[4-9]|1\d)(?:\s*(?:pro\s*xl|pro|a|xl))?(?![a-z0-9])/g, 'portrait'],
  [/\b(?:xiaomi|redmi|huawei|motorola|nothing\s+phone|oppo|vivo|realme)(?:\s+(?:note\s+)?\d+[a-z]?)?(?:\s+(?:pro|ultra|plus|lite))*\b/g, 'portrait'],
  [/\boneplus\s*\d*\b/g, 'portrait'],
  // Single wide screens: the 16:9 / 16:10 family, not the 21:9, 32:9, and 48:9 panoramas.
  [/\bmacbook(?:\s+(?:pro|air))?(?:\s+(?:m[1-9]|1[3-6]))*\b/g, '16:9'],
  [/\b(?:imac|laptops?|chromebook|studio\s+display|steam\s+deck)\b/g, '16:9'],
  [/\bwindows\s+(?:10|11|12)\b/g, '16:9'],
  [/\b(?:ps[45]|playstation(?:\s*[45])?|xbox)\b/g, '16:9'],
  [/\bipad\s+(?:pro|air|mini)\b/g, 'tablet'],
  [/\b(?:pure|true|pitch)\s+black\b/g, 'amoled'],
  [/\b(?:northern|polar)\s+lights?\b/g, 'aurora'],
  [/\b(?:cherry|sakura)\s+blossoms?\b/g, 'sakura'],
  // Black-and-white photos, not pictures that hold both words.
  [/\bblack\s*(?:-|&|\+|\/|\s(?:and|n)\s|-and-)\s*white\b|\bb\s*[&/]\s*w\b/g, 'monochrome'],
  [/\bsci[\s-]*fi\b/g, 'sci-fi'],
  [/\b(?:1320x2868|1290x2796|1440x3200|1440x3120|1179x2556|1170x2532|1080x2400)\b/g, 'portrait'],
  [/\b3840x2160\b/g, '4k 16:9'],
  [/\b(?:2560x1440|1920x1080|1920x1200|2560x1600|2880x1800|3024x1964|5120x2880|1366x768|1440p|1080p)\b/g, '16:9'],
  [/\b(?:3440x1440|3840x1600|2560x1080)\b/g, '21:9-only'],
  [/\b(?:5120x1440|3840x1080)\b/g, 'dual-monitor'],
  [/\b(?:5760x1080|7680x1440|11520x2160)\b/g, 'triple-monitor'],
];

// Translate individual words before device and phrase expansion. Keep the typed query in the UI.
const POLISH = new Map(Object.entries({
  tapety: '', tapeta: '', tapete: '', tlo: '', tla: '', telefon: 'phone', telefonu: 'phone',
  komputer: 'desktop', pulpit: 'desktop', monitorow: 'monitors', monitory: 'monitors',
  niebieskie: 'blue', niebieska: 'blue', zielone: 'green', zielona: 'green',
  czarne: 'black', czarna: 'black', czarny: 'black', ciemna: 'dark', ciemne: 'dark',
  czerwone: 'red', czerwona: 'red', rozowe: 'pink', fioletowe: 'purple', biale: 'white',
  gory: 'mountains', gorach: 'mountains', las: 'forest', lasy: 'forest', kosmos: 'space',
  mglawica: 'nebula', galaktyka: 'galaxy', ksiezyc: 'moon', gwiazdy: 'stars',
  samochody: 'cars', samochod: 'car', auta: 'cars', miasto: 'city', noc: 'night',
  natura: 'nature', morze: 'sea', jezioro: 'lake', zima: 'winter', snieg: 'snow',
  zorza: 'aurora', polarna: '', zachod: 'sunset', slonca: '', dwa: 'dual', trzy: 'triple',
}));

/**
 * Fold Latin diacritics and ligatures into plain ASCII before tokenizing, so non-ASCII letters
 * (e.g. Polish ą ć ę ł ń ó ś ź ż, German ß, Nordic ø/æ, French œ) stay whole words.
 * @param {string} str
 */
export function foldDiacritics(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/ß/g, 'ss')
    .replace(/đ/g, 'd')
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe');
}

/**
 * Normalize a user search query: expand device/resolution model phrases and strip generic stop-words.
 * Returns empty string when only stop-words were entered (so the full gallery shows instead of 0 matches).
 * @param {string} rawQuery
 */
export function normalizeSearchQuery(rawQuery) {
  let q = foldDiacritics(rawQuery)
    .replace(/["“”‘’'`]/g, ' ')
    .replace(/(\d{3,5})\s*[×x*]\s*(\d{3,5})/g, '$1x$2')
    .replace(/#/g, ' ')
    .replace(/[,;!?()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!q) return '';
  q = q
    .replace(/\b(?:na|dla)\s+(?=telefon|komputer|pulpit|iphone|android|dwa|trzy|pc)/g, '')
    .split(' ').map(word => POLISH.get(word) ?? word).filter(Boolean).join(' ');
  for (const [re, replacement] of PHRASE_ALIASES) {
    q = q.replace(re, replacement);
  }
  const tokens = [];
  const seen = new Set();
  for (const token of q.split(/\s+/)) {
    if (!token || STOP_WORDS.has(token) || seen.has(token)) continue;
    seen.add(token);
    tokens.push(token);
  }
  return tokens.join(' ');
}

/** @type {Record<string, string | string[]>} */
const SYNONYMS = {
  // Devices & proportions
  iphone: 'portrait',
  ios: 'portrait',
  android: 'portrait',
  samsung: 'portrait',
  galaxy: 'portrait',
  pixel: 'portrait',
  mobile: 'portrait',
  vertical: 'portrait',
  foldable: ['portrait', '4k'],
  ipad: 'tablet',
  tablet: ['ipad', '2k', '4k'],
  pc: 'landscape',
  monitor: 'landscape',
  mac: '16:9',
  windows: '16:9',
  widescreen: 'landscape',
  horizontal: 'landscape',
  '16x9': '16:9',
  '16-9': '16:9',
  '16:10': '16:9',
  g9: ['dual-monitor', '32:9', '5120x1440'],
  odyssey: ['dual-monitor', '32:9', '5120x1440'],
  ultrawide: ['21:9', '3440', 'panoramic'],
  '21:9': ['ultrawide', '3440'],
  '21x9': ['ultrawide', '21:9'],
  '3440': ['ultrawide', '21:9'],
  dual: ['dual-monitor', '32:9', '32-9', '5120x1440', '3840x1080', 'superwide', 'super-ultrawide', 'panorama'],
  'dual-monitor': ['dual', '32:9', '32-9', '5120x1440', '3840x1080', 'superwide', 'super-ultrawide'],
  '32:9': ['dual', 'dual-monitor', '32-9', '5120x1440', '3840x1080', 'superwide', 'super-ultrawide'],
  '32-9': ['32:9', 'dual', 'dual-monitor', '5120x1440', '3840x1080', 'superwide'],
  '32x9': ['32:9', 'dual', 'dual-monitor', '5120x1440', '3840x1080', 'superwide'],
  '5120x1440': ['32:9', 'dual', 'dual-monitor', '3840x1080', 'superwide', 'super-ultrawide'],
  '3840x1080': ['32:9', 'dual', 'dual-monitor', '5120x1440', 'superwide', 'super-ultrawide'],
  triple: ['triple-monitor', '48:9', '48-9', '48x9', '5760x1080', '7680x1440', '11520x2160', 'panorama'],
  'triple-monitor': ['triple', '48:9', '48-9', '48x9', '5760x1080', '7680x1440', '11520x2160'],
  '48:9': ['triple', 'triple-monitor', '48-9', '48x9', '5760x1080', '7680x1440', '11520x2160'],
  '48-9': ['48:9', 'triple', 'triple-monitor', '48x9', '5760x1080', '7680x1440', '11520x2160'],
  '48x9': ['48:9', 'triple', 'triple-monitor', '48-9', '5760x1080', '7680x1440', '11520x2160'],
  '5760x1080': ['48:9', 'triple', 'triple-monitor', '7680x1440', '11520x2160'],
  '7680x1440': ['48:9', 'triple', 'triple-monitor', '5760x1080', '11520x2160'],
  '11520x2160': ['48:9', 'triple', 'triple-monitor', '5760x1080', '7680x1440'],
  superwide: ['32:9', 'dual', 'dual-monitor', '5120x1440', '3840x1080', 'super-ultrawide', 'ultrawide'],
  'super-ultrawide': ['32:9', 'dual', 'dual-monitor', '5120x1440', '3840x1080', 'superwide'],
  // Quality & display
  '4k': ['uhd', '3840'],
  uhd: ['4k', '3840'],
  amoled: ['oled', 'true-black'],
  oled: ['amoled', 'true-black'],
  // Gaming niche
  gaming: ['gamer', 'battlestation', 'esports', 'scifi', 'sci-fi', 'arcade', 'cyberpunk', 'neon'],
  gamer: ['gaming', 'battlestation', 'esports', 'arcade', 'cyberpunk', 'neon'],
  battlestation: ['gaming', 'gamer', 'setup'],
  setup: ['gaming', 'battlestation', 'desk', 'workspace', 'minimal'],
  esports: ['gaming', 'gamer', 'battlestation', 'arcade'],
  'sci-fi': ['cyberpunk', 'futuristic', 'neon', 'ringed', 'exoplanet', 'outpost'],
  arcade: ['gaming', 'gamer', 'neon', 'cyberpunk', 'synthwave'],
  // Aesthetic & editorial niche
  aesthetic: ['cozy', 'lofi', 'dreamy', 'pastel', 'vintage', 'analog', 'matcha', 'academia', 'wabi-sabi', 'editorial'],
  cozy: ['warm', 'cosy', 'aesthetic', 'lofi', 'academia', 'autumn', 'rainy'],
  cosy: ['cozy', 'warm', 'aesthetic'],
  lofi: ['aesthetic', 'cozy', 'dreamy', 'rainy', 'analog', 'vintage'],
  dreamy: ['aesthetic', 'pastel', 'soft', 'misty', 'lofi'],
  pastel: ['aesthetic', 'dreamy', 'soft', 'blush', 'lavender'],
  vintage: ['analog', 'aesthetic', 'retro', 'film', 'classic'],
  analog: ['vintage', 'film', 'cinestill', 'aesthetic', 'grain'],
  matcha: ['sage', 'green', 'ceramic', 'wabi-sabi', 'aesthetic', 'tea'],
  academia: ['library', 'cozy', 'aesthetic', 'bookshop', 'vintage', 'dark'],
  // Style & visual themes
  simple: ['minimal', 'clean'],
  plain: ['minimal', 'clean'],
  solid: ['minimal', 'clean'],
  minimalist: ['minimal', 'clean'],
  minimal: ['minimalist', 'clean'],
  clean: ['minimal', 'minimalist'],
  japanese: ['japan', 'kyoto', 'tokyo'],
  japan: ['japanese', 'kyoto', 'tokyo'],
  kyoto: ['japan', 'japanese'],
  tokyo: ['japan', 'japanese'],
  car: ['automotive', 'vehicle', 'supercar', 'hypercar', 'coupe', 'suv', 'roadster'],
  cars: ['automotive', 'vehicle', 'supercar', 'hypercar', 'coupe', 'suv', 'roadster'],
  automotive: ['car', 'cars', 'vehicle'],
  supercar: ['hypercar', 'coupe'],
  hypercar: ['supercar'],
  sport: ['sports'],
  brutalist: ['brutalism', 'concrete'],
  brutalism: ['brutalist', 'concrete'],
  concrete: ['brutalist', 'brutalism'],
  warm: ['cozy', 'amber', 'golden'],
  botanical: ['floral', 'plant', 'flower', 'leaf'],
  floral: ['botanical', 'flower', 'blossom'],
  glass: ['ceramic', 'crystal', 'frosted'],
  ceramic: ['glass', 'porcelain', 'pottery'],
  // General colour, season & nature synonyms
  black: 'dark',
  bright: 'light',
  xmas: 'christmas',
  fall: 'autumn',
  sea: ['ocean', 'seascape', 'coast'],
  ocean: 'sea',
  sun: ['sunset', 'sunrise', 'sunlit', 'sunlight'],
  moon: ['lunar', 'moonlit'],
  mist: ['fog', 'foggy'],
  fog: ['mist', 'misty'],
  foggy: ['misty', 'mist'],
  gold: 'golden',
  city: ['cityscape', 'skyline', 'urban'],
  skyline: ['cityscape', 'skyscrapers'],
  flower: ['floral', 'blossom', 'bloom'],
  tree: ['forest', 'woodland'],
  galaxies: ['space', 'nebula'],
  nebula: ['galaxy', 'space'],
  universe: ['space', 'galaxy'],
  cosmos: ['space', 'galaxy'],
  snowy: ['snow', 'winter'],
  holiday: ['christmas'],
  oceans: 'sea',
  plane: ['jet', 'aircraft'],
  airplane: ['jet', 'aircraft'],
  aircraft: ['jet', 'helicopter'],
  boat: ['sailboat', 'yacht', 'superyacht', 'runabout'],
  ship: ['superyacht', 'yacht', 'sailboat'],
  yacht: ['superyacht'],
  building: ['architecture', 'villa', 'skyscraper'],
  animal: ['wildlife'],
  star: ['starry', 'milky'],
  sakura: ['blossom'],
  grey: 'gray',
  grayscale: 'monochrome',
  monochrome: ['black-and-white', 'grayscale', 'noir'],
};

/** @param {string} word @returns {string[]} likely singular forms of an English plural */
export function singulars(word) {
  if (word.length < 4 || !word.endsWith('s') || word.endsWith('ss')) return [];
  if (word.endsWith('ies')) return [`${word.slice(0, -3)}y`];
  if (word.endsWith('ves')) return [`${word.slice(0, -3)}f`, word.slice(0, -1)];
  if (/(ch|sh|x|ss)es$/.test(word)) return [word.slice(0, -2)];
  return [word.slice(0, -1)];
}

const isWordChar = (/** @type {string | undefined} */ c) => Boolean(c) && /[a-z0-9]/.test(/** @type {string} */ (c));

/**
 * Short words must start a word ("ice" is not "slice", "cat" is not "delicate");
 * longer ones may sit inside a compound ("flower" in "wildflower").
 * `whole` also requires the word to end there, so "cars" does not find "carved".
 * @param {string} text @param {string} term @param {boolean} [whole]
 */
export function containsTerm(text, term, whole = false) {
  const anywhere = !whole && term.length > 4;
  for (let i = text.indexOf(term); i !== -1; i = text.indexOf(term, i + 1)) {
    if (anywhere) return true;
    if (isWordChar(text[i - 1])) continue;
    if (!whole || !isWordChar(text[i + term.length])) return true;
  }
  return false;
}

/**
 * Popular searches the gallery has no pictures for, with the nearest thing it does have.
 * Only used when a search finds nothing. Format: [words and phrases, chip label, query to run].
 * @type {[string, string, string][]}
 */
const RELATED = [
  ['bmw|audi|mercedes|mercedes benz|amg|porsche|911|ferrari|lamborghini|lambo|bugatti|mclaren|tesla|mustang|corvette|camaro|dodge|nissan|gtr|skyline gtr|supra|toyota|honda|koenigsegg|pagani|rolls royce|bentley|aston martin|range rover|jeep|ford|kia|fiat|volkswagen|vw|subaru|mazda|lexus|maserati|volvo|g wagon|jdm|drift|drifting|f1|formula 1|formula one|nascar|racing|race car|sports car|muscle car|motorcycle|motorbike', 'Cars', 'cars'],
  ['dog|dogs|puppy|puppies|cat|cats|kitten|kittens|lion|lions|tiger|tigers|wolf|wolves|bear|bears|fox|foxes|panda|leopard|panther|elephant|rabbit|bunny|monkey|gorilla|duck|frog|pet|pets|animal', 'Wildlife', 'wildlife'],
  ['anime|manga|naruto|one piece|goku|dragon ball|jujutsu kaisen|demon slayer|attack on titan|studio ghibli|ghibli|samurai|ninja|japanese art', 'Japan', 'japan'],
  ['minecraft|fortnite|valorant|roblox|call of duty|cod|gta|league of legends|pubg|csgo|counter strike|elden ring|god of war|pokemon|mario|zelda|gamers|video game|video games|ps5|xbox|playstation|nintendo', 'Gaming', 'gaming'],
  ['star wars|interstellar|astronaut|nasa|alien|ufo|rocket|saturn|jupiter|mars', 'Space', 'space'],
  ['marvel|spiderman|spider man|batman|superman|avengers|iron man|joker|harry potter|stranger things|cyberpunk 2077|matrix|vaporwave|synthwave|retrowave|outrun|80s|90s|retro|trippy|psychedelic', 'Neon', 'neon'],
  ['new york|nyc|manhattan|paris|london|dubai|chicago|los angeles|las vegas|singapore|miami|hong kong|istanbul|berlin|toronto|san francisco|seoul|shanghai|downtown', 'City', 'city'],
  ['football|soccer|messi|ronaldo|neymar|basketball|nba|nfl|jordan|lebron|kobe|lakers|cricket|tennis|baseball|hockey|golf|boxing|ufc|mma|gym|fitness|running|skateboard|skate', 'Sports', 'sports'],
  ['cute|kawaii|girl|girls|girly|boy|love|hearts|valentine|valentines|valentines day|hello kitty|sanrio|preppy|baddie|y2k|coquette|barbie|princess|unicorn|butterfly|butterflies|couple|soft girl', 'Pastel', 'pastel'],
  ['skull|skulls|horror|scary|creepy|ghost|gothic|goth|demon|devil|evil|death|grim reaper|grunge|emo|punk|vampire|zombie|halloween|spooky|sad|alone|lonely', 'Dark', 'dark'],
  ['money|cash|dollar|dollars|rich|wealth|millionaire|billionaire|luxury lifestyle|rolex|louis vuitton|gucci|supreme|nike|designer', 'Quiet luxury', 'quiet luxury'],
  ['8k|5k|6k|10k|16k|high resolution|high quality', '4K', '4k'],
  ['rose|roses|tulip|tulips|sunflower|daisy|lily|bouquet|cherry blossom|cherry blossoms', 'Flowers', 'flowers'],
  ['easter|thanksgiving|spring break|picnic', 'Spring', 'spring'],
  ['smoke|fire|flames|lava|liquid|3d|geometry|gradient|gradients|pattern|patterns|fluid|holographic', 'Abstract', 'abstract'],
  ['island|islands|palm trees|vacation|hawaii|maldives|bali|surf|surfing|underwater|fish|shark|dolphin|whale', 'Ocean', 'ocean'],
  ['farm|field|grass|jungle|park|camping|hiking', 'Nature', 'nature'],
];

/** Searches answered by another page. Quotes live only in /motivation/ and never appear in search results. */
const RELATED_LINKS = [
  {
    words: 'motivation|motivational|motivated|quote|quotes|inspirational|inspiration|inspiring|affirmation|affirmations|stoic|stoicism|discipline|mindset|hustle|success|goals|vision board|study motivation|gym motivation',
    label: 'Quote wallpapers in Motivation',
    href: '/motivation/',
  },
  { words: 'calendar|calendars|planner|2027 calendar', label: 'Make a calendar wallpaper', href: '/calendar/' },
];

/**
 * Words that ask for a mood. The moods of a wallpaper come from the build (index field `moods`), so these words
 * find the right pictures even when nobody wrote the word in a title.
 * @type {Record<string, string>}
 */
const MOOD_WORDS = {
  calm: 'calm', relaxing: 'calm', relaxed: 'calm', peaceful: 'calm', serene: 'calm', soothing: 'calm', tranquil: 'calm',
  cozy: 'cozy', cosy: 'cozy',
  moody: 'moody', gloomy: 'moody',
  dreamy: 'dreamy',
  fresh: 'fresh', refreshing: 'fresh',
  bold: 'bold', vibrant: 'bold',
};
/** These mean Cozy only next to a room or a drink: "warm bedroom" yes, "warm desert" no. */
const INDOOR_MOOD_WORDS = new Set(['warm', 'snug']);
const INDOOR_SUBJECTS = new Set(
  ('bedroom room rooms interior interiors home house cabin cabins chalet cottage lodge attic kitchen library fireplace fireplaces hearth sofa nook window windows ' +
    'cafe coffee tea cocoa candle candles lamp lamps blanket bookshop study').split(' '),
);

/** @param {string} term @param {string[]} terms all words of the query @returns {string} mood id or '' */
function moodOfWord(term, terms) {
  if (Object.hasOwn(MOOD_WORDS, term)) return MOOD_WORDS[term];
  return INDOOR_MOOD_WORDS.has(term) && terms.some((t) => INDOOR_SUBJECTS.has(t)) ? 'cozy' : '';
}

/** Colour, screen and describing words: in a search with no full match the subject matters more than these. */
const COLOR_WORDS = new Set(
  ('black white gray grey red orange yellow green blue purple violet pink brown beige gold golden silver teal turquoise navy magenta crimson emerald ' +
    'dark light bright pastel').split(' '),
);
const QUALITY_WORDS = new Set(['4k', '2k', 'uhd', 'amoled', 'oled', 'true-black']);
const DESCRIBING_WORDS = new Set(
  'aesthetic cyberpunk vintage retro minimal minimalist abstract macro aerial snowy rainy misty foggy stormy sunny frozen modern futuristic luxury'.split(' '),
);

const BROWN_SUBJECTS = /(?:^|[^a-z])(?:wood|wooden|walnut|oak|timber|log|leather|coffee|cappuccino|espresso|latte|cafe|kissaten|library|books?|dark academia|academia|gingerbread|attic|hearth)(?![a-z])/;
/**
 * Brown has no colour family of its own (it lands in orange). The palette alone also catches skylines and sunsets,
 * so a picture is brown when it shows a brown subject (wood, coffee, books) and has dark or muted orange twice.
 * With a near-white wall or table in it, two of the browns have to be deep.
 * @returns {{ isBrown: boolean, brownHits: number }}
 */
function brownOf(/** @type {RawSearchItem} */ item) {
  const subject = BROWN_SUBJECTS.test([item.title, ...(item.tags ?? [])].join(' ').toLowerCase());
  let brownHits = 0;
  let deep = 0;
  let pale = false;
  for (const hex of new Set([item.color, ...(item.palette ?? [])].map((c) => String(c || '').replace('#', '').toLowerCase()))) {
    if (!/^[0-9a-f]{6}$/.test(hex)) continue;
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    if (Math.min(r, g, b) >= 160) pale = true;
    const spread = r - b;
    if (r < 64 || r > 176 || r < g || g < b || spread / r < 0.3) continue;
    const hue = (60 * (g - b)) / spread;
    if (hue < 12 || hue > 42) continue;
    brownHits++;
    if (r <= 96) deep++;
  }
  return { isBrown: subject && String(item.family || '').toLowerCase() === 'orange' && (pale ? deep : brownHits) >= 2, brownHits };
}

/** @type {Map<string, { label: string, query: string }>} */
const relatedByWord = new Map();
for (const [words, label, query] of RELATED) {
  for (const w of words.split('|')) if (!relatedByWord.has(w)) relatedByWord.set(w, { label, query });
}
const relatedPhrases = [...relatedByWord.keys()].sort((a, b) => b.length - a.length);

/** @param {string} word True for a finished word of its own, so it is never "corrected" or treated as a beginning. */
export const isRelatedWord = (word) => relatedByWord.has(word) || Object.hasOwn(MOOD_WORDS, word) || INDOOR_MOOD_WORDS.has(word) || RELATED_LINKS.some((l) => l.words.split('|').includes(word));

const hasPhrase = (/** @type {string} */ text, /** @type {string} */ phrase) => ` ${text} `.includes(` ${phrase} `);

/** @param {string} rawQuery @returns {{ label: string, href: string } | null} the page that answers this search, if it is not /search/ */
export function relatedLink(rawQuery) {
  const q = foldDiacritics(rawQuery).replace(/[^a-z0-9]+/g, ' ').trim();
  const hit = RELATED_LINKS.find((l) => l.words.split('|').some((w) => hasPhrase(q, w)));
  return hit ? { label: hit.label, href: hit.href } : null;
}

/** Endings that keep the meaning of a short word: "snow" → snowy, snowfall; but not "car" → carving, "cat" → cathedral. */
const SHORT_ENDINGS = new Set(
  ('s es y gy ny ry ly en ed er lit light lights scape scapes side shore fall falls field fields set sets rise beam beams drop drops ' +
    'top tops line lines capped berg bergs place flake flakes storm board boarder boarding land lands life work works mill sill').split(' '),
);
/** Pairs the endings rule would join although the two words have nothing in common. */
const FALSE_FRIENDS = new Set([
  'background', 'backgrounds', 'foreground', 'surround', 'surrounded', 'surrounding', 'finely', 'fireworks', 'firework', 'highlight', 'highlights', 'iced',
  'twilight', 'antarctic', 'antarctica', 'starting', 'carry', 'caress', 'larches',
]);

/**
 * Match for a finished word that the catalog knows. Unlike `containsTerm` it never crosses into an
 * unrelated word: "car" finds cars, not carving; "earth" is not "hearth"; "plane" is not "planet".
 * @param {string} text @param {string} term
 */
export function containsWord(text, term) {
  for (let i = text.indexOf(term); i !== -1; i = text.indexOf(term, i + 1)) {
    let from = i;
    let to = i + term.length;
    while (from > 0 && isWordChar(text[from - 1])) from--;
    while (to < text.length && isWordChar(text[to])) to++;
    const before = i - from;
    const rest = text.slice(i + term.length, to);
    if (before === 0 && rest === '') return true;
    if (FALSE_FRIENDS.has(text.slice(from, to))) continue;
    if (before === 0) {
      if (SHORT_ENDINGS.has(rest)) return true;
      if (term.length > 4 && (rest.length >= 3 || /^(?:d|n|al|ic|ing)$/.test(rest))) return true;
      continue;
    }
    // The end of a compound: "wildflower", "limestone", "midnight".
    if (term.length > 4 && before >= 3 && (rest === '' || SHORT_ENDINGS.has(rest))) return true;
  }
  return false;
}

/**
 * @typedef {{ term: string, whole: boolean, synonym?: boolean, known?: boolean, mood?: string, brown?: boolean }} TermVariant
 */

/** @param {string} text @param {TermVariant} v */
const hasVariant = (text, v) => (v.mood || v.brown ? false : v.known ? containsWord(text, v.term) : containsTerm(text, v.term, v.whole));

/** @param {string} key @returns {string[]} */
function synonymList(key) {
  const entry = SYNONYMS[key];
  if (!entry) return [];
  return Array.isArray(entry) ? entry : [entry];
}

/**
 * Lowercase words of the query, each with the other spellings that also count.
 * @param {string} query
 * @param {Set<string>} [knownWords] whole catalog words. A typed word found here is finished, so it must
 *   match as a word; anything else is treated as a word still being typed and matches as a beginning.
 * @returns {TermVariant[][]}
 */
export function termGroups(query, knownWords) {
  const normalized = normalizeSearchQuery(query);
  if (!normalized) return [];
  const terms = normalized.split(/\s+/).filter(Boolean);
  return terms.map((term) => {
      /** @type {TermVariant[]} */
      const group = [];
      const seen = new Set();
      /** @param {string} t @param {boolean} whole @param {boolean} synonym */
      const push = (t, whole, synonym) => {
        if (!t || seen.has(t)) return;
        seen.add(t);
        const known = Boolean(knownWords) && (synonym || /** @type {Set<string>} */ (knownWords).has(t) || SYNONYMS[t] !== undefined || isRelatedWord(t));
        group.push(known ? { term: t, whole, synonym, known } : { term: t, whole, synonym });
      };

      push(term, false, false);
      for (const one of singulars(term)) {
        push(one, one.length <= 4, false);
      }
      for (const syn of synonymList(term)) {
        push(syn, syn.length <= 3, true);
      }
      for (const one of singulars(term)) {
        for (const syn of synonymList(one)) {
          push(syn, syn.length <= 3, true);
        }
      }
      const mood = moodOfWord(term, terms);
      if (mood) group.push({ term: mood, whole: true, mood });
      if (term === 'brown') group.push({ term, whole: true, brown: true });
      return group;
    });
}

/** @param {string} text @param {TermVariant[]} group */
export const matchesGroup = (text, group) => group.some((v) => hasVariant(text, v));

/** One typing mistake between two words: swapped neighbours, a missed or extra letter, or a wrong letter. */
function oneMistake(/** @type {string} */ a, /** @type {string} */ b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return null;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    if (a.slice(i + 1) === b.slice(i + 1)) return 'wrong';
    if (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)) return 'swapped';
    return null;
  }
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i) ? 'length' : null;
}

/** @param {string[]} texts @returns {Map<string, number>} how often each word occurs */
export function wordCounts(texts) {
  const counts = new Map();
  for (const text of texts) {
    for (const word of text.toLowerCase().match(/[a-z]{4,}/g) || []) {
      counts.set(word, (counts.get(word) || 0) + 1);
    }
  }
  return counts;
}

/**
 * The catalog word a mistyped term most likely meant, or null.
 * 5-letter words are not given a different letter ("anime" must not become "anise"). 4-letter words are only
 * given back a missed letter or a swapped pair, and only when the catalog uses that word often ("gren" → green).
 * Shorter words are left alone.
 * @param {string} term @param {Map<string, number>} counts
 */
export function correctWord(term, counts) {
  if (term.length < 4 || counts.has(term) || isRelatedWord(term)) return null;
  let best = null;
  let bestCount = 0;
  for (const [word, count] of counts) {
    if (word[0] !== term[0] || count <= bestCount) continue;
    const kind = oneMistake(term, word);
    if (!kind || (kind === 'wrong' && term.length < 6)) continue;
    if (term.length === 4 && (word.length < 4 || count < 10)) continue;
    best = word;
    bestCount = count;
  }
  return best;
}

/**
 * @typedef {{
 *   slug: string,
 *   title: string,
 *   description?: string,
 *   category: string,
 *   tags?: string[],
 *   orientation: string,
 *   width: number,
 *   height: number,
 *   color: string,
 *   palette?: string[],
 *   oled?: number,
 *   family?: string,
 *   thumb: string,
 *   dl?: string,
 *   tier?: string | null,
 *   date?: string,
 *   seasons?: string[],
 *   moods?: Record<string, number>
 * }} RawSearchItem
 *
 * @typedef {{
 *   item: RawSearchItem,
 *   idx: number,
 *   titleLower: string,
 *   tagsLower: string[],
 *   tagsText: string,
 *   categoryLower: string,
 *   descLower: string,
 *   familyLower: string,
 *   haystack: string,
 *   bucket: 'desktop' | 'ultrawide' | 'dual' | 'triple' | 'phone' | 'square',
 *   isUltrawide: boolean,
 *   isDual: boolean,
 *   isTriple: boolean,
 *   is4k: boolean,
 *   isAmoled: boolean,
 *   pixels: number,
 *   dateKey: string,
 *   moods: Record<string, number>,
 *   isBrown: boolean,
 *   brownHits: number
 * }} PreparedSearchItem
 *
 * @typedef {{ term: string, count: number }} VocabEntry
 */

/** Strict /motivation/ isolation: quote wallpapers never appear in general /search/.
 * @param {{ category?: string, tags?: string[] }} item
 */
export function isGeneralSearchItem(item) {
  if (!item) return false;
  if (String(item.category || '').toLowerCase() === 'motivation') return false;
  if (Array.isArray(item.tags) && item.tags.some((t) => String(t).toLowerCase() === 'motivation')) {
    return false;
  }
  return true;
}

/** @param {string} orientation @param {boolean} isUltrawide @param {boolean} isDual @param {boolean} isTriple @param {number} width @param {number} height */
function orientAlias(orientation, isUltrawide, isDual, isTriple, width, height) {
  const tabletTag = Math.max(width, height) >= 2560 ? ' tablet ipad' : '';
  const foldableTag = (orientation === 'portrait' && width >= 1440) || (width >= 3840 && height >= 2160) ? ' foldable' : '';
  if (orientation === 'portrait') return `portrait phone mobile vertical${tabletTag}${foldableTag}`;
  if (orientation === 'landscape') {
    if (isTriple) {
      return `landscape desktop widescreen horizontal triple triple-monitor 48:9 48-9 48x9 5760x1080 7680x1440 11520x2160 superwide ultrawide panoramic${tabletTag}`;
    }
    if (isDual) {
      return `landscape desktop widescreen horizontal dual dual-monitor 32:9 32-9 5120x1440 3840x1080 superwide super-ultrawide ultrawide panoramic odyssey g9${tabletTag}`;
    }
    return isUltrawide
      ? `landscape desktop widescreen horizontal ultrawide 21:9 21:9-only 3440 panoramic${tabletTag}`
      : `landscape desktop widescreen horizontal 16:9${tabletTag}${foldableTag}`;
  }
  return `square${tabletTag}${foldableTag}`;
}

/** @param {{ orientation: string, width: number, height: number }} item @returns {'desktop' | 'ultrawide' | 'dual' | 'triple' | 'phone' | 'square'} the screen a picture is made for */
export function screenOf(item) {
  if (item.orientation === 'portrait') return 'phone';
  if (item.orientation !== 'landscape') return 'square';
  const aspect = (Number(item.width) || 0) / Math.max(1, Number(item.height) || 0);
  return aspect >= 4.4 ? 'triple' : aspect >= 2.85 ? 'dual' : aspect >= 2 ? 'ultrawide' : 'desktop';
}

/** @param {string} tag @returns {string} the tag as visitors write it */
const tagLabel = (tag) => (tag === 'sci-fi' ? tag : tag.replace(/^(\d+)-(\d+)$/, '$1:$2').replace(/-/g, ' '));

/**
 * Pre-index all general wallpapers once after loading search-index.json.
 * Scales effortlessly to 3,000+ wallpapers without rebuilding strings per keystroke.
 * @param {RawSearchItem[]} rawItems
 */
export function prepareSearchIndex(rawItems) {
  /** @type {PreparedSearchItem[]} */
  const items = [];
  /** @type {Map<string, number>} */
  const termFreq = new Map();
  /** @type {string[]} */
  const wordTexts = [];
  /** @type {Set<string>} */
  const known = new Set();

  let idx = 0;
  for (const item of rawItems) {
    if (!isGeneralSearchItem(item)) continue;
    const titleLower = String(item.title || '').toLowerCase();
    const categoryLower = String(item.category || '').toLowerCase();
    const tagsLower = Array.isArray(item.tags)
      ? item.tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean)
      : [];
    const tagsText = tagsLower.join(' ');
    const descLower = String(item.description || '').toLowerCase();
    const familyLower = String(item.family || '').toLowerCase();
    const width = Number(item.width) || 0;
    const height = Number(item.height) || 0;
    const bucket = screenOf(item);
    const isTriple = bucket === 'triple';
    const isDual = bucket === 'dual';
    const isUltrawide = bucket === 'ultrawide';
    const is4k = isTrue4kWallpaper(item);
    const isAmoled = isAmoledWallpaper(item);
    const tierLower = String(item.tier || '').toLowerCase();
    const qualityAlias = `${is4k ? '4k uhd 3840' : ''} ${isAmoled ? 'amoled oled true-black' : ''}`.trim();

    const haystack = [
      titleLower,
      tagsText,
      categoryLower,
      descLower,
      orientAlias(item.orientation, isUltrawide, isDual, isTriple, width, height),
      tierLower,
      familyLower,
      qualityAlias,
    ]
      .filter(Boolean)
      .join(' ');

    items.push({
      item,
      idx: idx++,
      titleLower,
      tagsLower,
      tagsText,
      categoryLower,
      descLower,
      familyLower,
      haystack,
      bucket,
      isUltrawide,
      isDual,
      isTriple,
      is4k,
      isAmoled,
      pixels: width * height,
      dateKey: String(item.date || ''),
      moods: item.moods ?? {},
      ...brownOf(item),
    });

    // Count unique terms per wallpaper so autocomplete counts match actual wallpaper counts
    // and tags read like words: "carbon fiber", "32:9".
    const uniqueTerms = new Set(tagsLower.map(tagLabel));
    if (categoryLower) uniqueTerms.add(categoryLower);
    for (const term of uniqueTerms) {
      termFreq.set(term, (termFreq.get(term) || 0) + 1);
    }
    const text = `${titleLower} ${tagsText} ${categoryLower}`;
    wordTexts.push(text);
    for (const word of text.match(/[a-z0-9]+/g) || []) known.add(word);
  }

  /** @type {VocabEntry[]} */
  const vocab = [...termFreq.entries()]
    .map(([term, count]) => ({ term, count }))
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term));

  const words = wordCounts(wordTexts);
  return { items, vocab, words, known };
}

/**
 * Multi-level relevance scoring for a pre-indexed wallpaper against parsed query groups.
 * Exact word in title > title substring > exact tag > tag substring > category > description > meta alias.
 * Returns 0 if any query word fails to match.
 * @param {PreparedSearchItem} prepared
 * @param {TermVariant[][]} groups
 * @param {string} [rawQueryLower]
 */
export function scoreItem(prepared, groups, rawQueryLower = '') {
  if (groups.length === 0) return 1;
  let total = 0;

  for (const group of groups) {
    const mood = group.find((v) => v.mood)?.mood ?? '';
    const moodScore = mood ? prepared.moods[mood] || 0 : 0;
    const brown = prepared.isBrown && group.some((v) => v.brown);
    if (!moodScore && !brown && !matchesGroup(prepared.haystack, group)) return 0;

    // A mood read from the whole picture ranks under the exact word in a title or tag, over a word in the description.
    let best = moodScore ? 30 + Math.min(moodScore, 12) : brown ? 30 : 0;
    for (const v of group) {
      if (v.mood || v.brown) continue;
      const isSyn = Boolean(v.synonym);
      let s = 0;
      if (containsTerm(prepared.titleLower, v.term, true)) {
        s = isSyn ? 56 : 120;
      } else if (hasVariant(prepared.titleLower, v)) {
        s = isSyn ? 42 : 84;
      } else if (prepared.tagsLower.includes(v.term)) {
        s = isSyn ? 36 : 68;
      } else if (hasVariant(prepared.tagsText, v)) {
        s = isSyn ? 26 : 44;
      } else if (prepared.categoryLower === v.term || hasVariant(prepared.categoryLower, v)) {
        s = isSyn ? 22 : 48;
      } else if (hasVariant(prepared.descLower, v)) {
        s = isSyn ? 12 : 20;
      } else if (hasVariant(prepared.haystack, v)) {
        s = isSyn ? 6 : 10;
      }
      // "cozy" also accepts warm or lofi, but only after the pictures that are cozy.
      if (mood && isSyn) s = Math.min(s, 8);
      if (s > best) best = s;
    }
    // "calm" or "fresh" as a mood: one word in the title ("fresh snow", a calm boxing ring) is not the mood itself.
    if (mood && !moodScore && group[0].term === mood) best = Math.min(best, 28);
    total += best;
  }

  // Exact multi-word phrase match in title gets a clear boost
  if (groups.length > 1 && rawQueryLower && prepared.titleLower.includes(rawQueryLower)) {
    total += 90;
  }

  return total;
}

/**
 * @typedef {'all' | 'desktop' | 'ultrawide' | 'dual' | 'triple' | 'phone'} DeviceFilter
 * @typedef {'best' | 'newest' | 'resolution'} SortMode
 * @typedef {{
 *   query?: string,
 *   device?: DeviceFilter,
 *   category?: string,
 *   color?: string,
 *   res?: 'all' | '4k',
 *   amoled?: boolean,
 *   tone?: 'all' | 'dark' | 'light',
 *   season?: string,
 *   mood?: string,
 *   sort?: SortMode,
 *   prefer?: string,
 *   known?: Set<string>,
 *   itemFilter?: (item: RawSearchItem) => boolean
 * }} SearchFilterState
 *
 * `prefer` = the visitor's own screen: with "All devices" and "Best match", pictures that fit it come first.
 * `known` = whole catalog words from prepareSearchIndex (see termGroups).
 */

/** Words that already name a screen, so the visitor's own screen must not change the order. */
const SCREEN_WORDS = new Set([
  'portrait', 'phone', 'phones', 'mobile', 'iphone', 'android', 'samsung', 'vertical', 'landscape', 'desktop', 'pc', 'computer', 'monitor', 'mac', 'windows',
  'widescreen', 'horizontal', '16:9', '16x9', '16-9', 'ultrawide', '21:9', '21x9', '21:9-only', '3440', 'dual', 'dual-monitor', '32:9', '32x9', '32-9', 'superwide',
  'super-ultrawide', 'g9', 'odyssey', 'triple', 'triple-monitor', '48:9', '48x9', '48-9', '5760x1080', '7680x1440', '11520x2160', 'tablet', 'ipad', 'foldable',
]);
/** Lifts a tag match on the visitor's screen just above a title match on another one. */
const FIT_BOOST = 1.8;

/**
 * Filter, compute dynamic category counts, and sort pre-indexed wallpapers.
 * Category counts reflect all OTHER active filters (query, device, color, 4K+, AMOLED)
 * so users see exact match counts for every category before clicking.
 * @param {PreparedSearchItem[]} preparedItems
 * @param {SearchFilterState} state
 */
export function filterAndRank(preparedItems, state = {}) {
  const rawQuery = String(state.query || '').trim().toLowerCase();
  const normalizedQuery = normalizeSearchQuery(rawQuery);
  const device = state.device || 'all';
  const category = String(state.category || 'all').toLowerCase();
  const color = String(state.color || 'all').toLowerCase();
  const res = state.res || 'all';
  const amoled = Boolean(state.amoled);
  const sort = state.sort || 'best';
  const tone = state.tone || 'all';
  const season = String(state.season || 'all').toLowerCase();
  const mood = String(state.mood || 'all').toLowerCase();
  const itemFilter = typeof state.itemFilter === 'function' ? state.itemFilter : null;

  const words = normalizedQuery.split(' ').filter(Boolean);
  const isScreen = (/** @type {string} */ w) => SCREEN_WORDS.has(w) || QUALITY_WORDS.has(w);
  // "cozy" or "cozy phone" names only a mood: loose words such as warm or rainy would bury it, so they do not count.
  const onlyMood = words.some((w) => Object.hasOwn(MOOD_WORDS, w)) && words.every((w) => Object.hasOwn(MOOD_WORDS, w) || isScreen(w));
  const groups = termGroups(rawQuery, state.known).map((group) => {
    const wanted = onlyMood ? group.find((v) => v.mood)?.mood : '';
    return wanted ? group.filter((v) => !v.synonym || MOOD_WORDS[v.term] === wanted) : group;
  });
  // A colour search needs the colour in the picture; "brown car" may still trust the description.
  const onlyBrown =
    words.includes('brown') && words.every((w) => COLOR_WORDS.has(w) || isScreen(w) || w === 'aesthetic' || Object.hasOwn(MOOD_WORDS, w));
  const wantsDual = /\b(?:dual(?:-monitor)?|32[:x-]9)\b/.test(normalizedQuery);
  const wantsTriple = /\b(?:triple(?:-monitor)?|48[:x-]9)\b/.test(normalizedQuery);
  const prefer =
    device === 'all' && sort === 'best' && state.prefer && !normalizedQuery.split(' ').some((w) => SCREEN_WORDS.has(w)) ? state.prefer : '';
  /** @type {Map<string, number>} */
  const categoryCounts = new Map();
  /** Pictures per mood under all the other filters, so a mood button shows what a click will really give. @type {Map<string, number>} */
  const moodCounts = new Map();
  let totalBeforeMood = 0;
  let totalBeforeCategory = 0;
  /** @type {{ entry: PreparedSearchItem, score: number }[]} */
  const scored = [];

  for (const entry of preparedItems) {
    if (wantsDual && !entry.isDual) continue;
    if (wantsTriple && !entry.isTriple) continue;
    if (device === 'desktop' && (entry.item.orientation !== 'landscape' || entry.isUltrawide || entry.isDual || entry.isTriple)) continue;
    if (device === 'ultrawide' && !entry.isUltrawide) continue;
    if (device === 'dual' && !entry.isDual) continue;
    if (device === 'triple' && !entry.isTriple) continue;
    if (device === 'phone' && entry.item.orientation !== 'portrait') continue;
    if (color !== 'all' && entry.familyLower !== color) continue;
    if (res === '4k' && !entry.is4k) continue;
    if (amoled && !entry.isAmoled) continue;
    if (tone !== 'all' && !matchesToneFilter(entry.item, tone)) continue;
    if (season !== 'all' && !(entry.item.seasons || []).includes(season)) continue;
    if (itemFilter && !itemFilter(entry.item)) continue;
    if (onlyBrown && !entry.isBrown && !entry.brownHits) continue;

    // A mood filter without words puts the clearest pictures of that mood first.
    let score = groups.length ? scoreItem(entry, groups, normalizedQuery) : mood !== 'all' ? entry.moods[mood] || 1 : 1;
    if (score <= 0) continue;
    if (prefer && entry.bucket === prefer) score *= FIT_BOOST;

    if (category === 'all' || entry.categoryLower === category) {
      totalBeforeMood++;
      for (const id of Object.keys(entry.moods)) moodCounts.set(id, (moodCounts.get(id) || 0) + 1);
    }
    if (mood !== 'all' && !entry.moods[mood]) continue;

    totalBeforeCategory++;
    if (entry.categoryLower) {
      categoryCounts.set(entry.categoryLower, (categoryCounts.get(entry.categoryLower) || 0) + 1);
    }

    if (category !== 'all' && entry.categoryLower !== category) continue;
    scored.push({ entry, score });
  }

  if (sort === 'newest') {
    scored.sort(
      (a, b) =>
        b.entry.dateKey.localeCompare(a.entry.dateKey) ||
        (groups.length ? b.score - a.score : 0) ||
        a.entry.idx - b.entry.idx,
    );
  } else if (sort === 'resolution') {
    scored.sort(
      (a, b) =>
        b.entry.pixels - a.entry.pixels ||
        (groups.length ? b.score - a.score : 0) ||
        a.entry.idx - b.entry.idx,
    );
  } else if (groups.length || prefer || mood !== 'all') {
    scored.sort((a, b) => b.score - a.score || a.entry.idx - b.entry.idx);
  } else {
    scored.sort((a, b) => a.entry.idx - b.entry.idx);
  }

  return {
    items: scored.map((s) => s.entry.item),
    categoryCounts,
    moodCounts,
    /** What the mood button "All" would show. */
    totalBeforeMood,
    totalBeforeCategory,
    /** True when pictures for the visitor's own screen were put first. */
    fitFirst: Boolean(prefer),
  };
}

/**
 * One search as the visitor means it: when nothing matches, each unknown word is replaced with the
 * catalog word it most likely meant and the search runs once more.
 * @param {{ items: PreparedSearchItem[], words: Map<string, number>, known: Set<string> }} bundle
 * @param {SearchFilterState} state
 */
export function runSearchQuery(bundle, state) {
  const base = { ...state, known: bundle.known };
  const ranked = filterAndRank(bundle.items, base);
  const query = foldDiacritics(state.query).replace(/[,;!?()]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!query || ranked.items.length) return { ranked, corrected: '' };
  const fixed = query
    .split(/\s+/)
    .map((term) => correctWord(term, bundle.words) || term)
    .join(' ');
  if (fixed === query) return { ranked, corrected: '' };
  const retry = filterAndRank(bundle.items, { ...base, query: fixed });
  return retry.items.length ? { ranked: retry, corrected: fixed } : { ranked, corrected: '' };
}

/** @typedef {{ label: string, query: string, count: number, items: RawSearchItem[], used: string[], missing: string[], related: string }} ClosestOption */

/**
 * What to show when a search finds nothing: the nearest searches that do have pictures.
 * Order: a related subject ("bmw" → cars, "red ferrari" → red cars), then the subject with its colour and screen,
 * the subject alone, and only then colour, screen and mood. The mood word is the first one to go.
 * `used` and `missing` say which typed words an option kept, `related` which ones it swapped for a nearby subject.
 * @param {{ items: PreparedSearchItem[], known: Set<string>, words?: Map<string, number> }} bundle
 * @param {SearchFilterState} state
 * @param {number} [limit]
 * @returns {{ options: ClosestOption[], withoutFilters: number }}
 */
export function closestSearches(bundle, state, limit = 4) {
  const run = (/** @type {string} */ query, /** @type {SearchFilterState} */ base = state) =>
    filterAndRank(bundle.items, { ...base, query, known: bundle.known }).items;
  const open = { sort: state.sort, prefer: state.prefer };
  const raw = foldDiacritics(state.query).replace(/[^a-z0-9:.-]+/g, ' ').trim();
  const withoutFilters = bundle.words
    ? runSearchQuery({ items: bundle.items, known: bundle.known, words: bundle.words }, { ...open, query: raw }).ranked.items.length
    : run(raw, open).length;

  /** @type {{ label: string, query: string, related: string }[]} */
  const tries = [];
  const add = (/** @type {string[]} */ words, label = '', related = '') => {
    const query = words.join(' ');
    if (query && query !== raw && !tries.some((t) => t.query === query)) tries.push({ label: label || query, query, related });
  };

  let rest = raw;
  /** @type {{ label: string, query: string, from: string }[]} */
  const subjects = [];
  for (const phrase of relatedPhrases) {
    if (!hasPhrase(rest, phrase)) continue;
    const hit = /** @type {{ label: string, query: string }} */ (relatedByWord.get(phrase));
    rest = ` ${rest} `.replace(` ${phrase} `, ' ').trim();
    if (!subjects.some((x) => x.query === hit.query)) subjects.push({ ...hit, from: phrase });
  }
  const words = normalizeSearchQuery(rest).split(' ').filter((w) => w && run(w, open).length > 0);
  const isMood = (/** @type {string} */ w) => Boolean(moodOfWord(w, [w])) || INDOOR_MOOD_WORDS.has(w);
  const isScreen = (/** @type {string} */ w) => SCREEN_WORDS.has(w) || QUALITY_WORDS.has(w);
  const isColor = (/** @type {string} */ w) => COLOR_WORDS.has(w);
  const isSubject = (/** @type {string} */ w) => !isMood(w) && !isScreen(w) && !isColor(w);
  /** The typed words that pass, in the order they were typed. */
  const keep = (/** @type {((w: string) => boolean)[]} */ ...tests) => words.filter((w) => tests.some((t) => t(w)));

  for (const { query, label, from } of subjects) {
    for (const kept of [words, keep(isSubject, isColor, isScreen), keep(isColor, isScreen), keep(isColor), keep(isScreen)]) {
      if (kept.length) add([...kept, query], '', from);
    }
    add([query], label, from);
  }
  // Every word exists, but never together. The rarest noun is usually the subject; "snowy" or "cyberpunk" only describe it.
  const nouns = keep(isSubject).sort(
    (a, b) => Number(DESCRIBING_WORDS.has(a)) - Number(DESCRIBING_WORDS.has(b)) || run(a, open).length - run(b, open).length,
  );
  if (nouns.length) {
    add(words);
    add(keep(isSubject, isColor, isScreen));
    add(keep(isSubject, isColor));
    add(keep(isSubject, isScreen));
    add(keep(isSubject));
    for (const noun of nouns) {
      const only = (/** @type {string} */ w) => w === noun;
      add(keep(only, isColor, isScreen));
      add(keep(only, isColor));
      add(keep(only, isScreen));
      add([noun]);
    }
  }
  add(words);
  add(keep(isColor, isScreen));
  add(keep(isColor, isMood));
  add(keep(isScreen, isMood));
  for (const w of [...keep(isColor), ...keep(isScreen), ...keep(isMood)]) add([w]);

  const typed = normalizeSearchQuery(raw).split(' ').filter(Boolean);
  /** @type {ClosestOption[]} */
  const options = [];
  for (const t of tries) {
    if (options.length >= limit) break;
    const items = run(t.query);
    if (!items.length) continue;
    const kept = t.query.split(' ');
    const swapped = t.related.split(' ');
    const used = typed.filter((w) => kept.includes(w));
    options.push({ ...t, count: items.length, items, used, missing: typed.filter((w) => !used.includes(w) && !swapped.includes(w)) });
  }
  return { options, withoutFilters };
}

/** A full match with this many pictures or fewer gets a second, clearly named group of close matches under it. */
export const FEW_RESULTS = 5;

/**
 * Close matches to show under a short list of full matches, without repeating any of them. Null when there is nothing to add.
 * With a subject in the query only options that keep a subject count: "warm bedroom" must not end in deserts.
 * @param {{ items: PreparedSearchItem[], known: Set<string>, words?: Map<string, number> }} bundle
 * @param {SearchFilterState} state @param {RawSearchItem[]} shown the full matches already on the page
 * @returns {(ClosestOption & { title: string }) | null}
 */
export function closeMatches(bundle, state, shown) {
  if (!shown.length || shown.length > FEW_RESULTS) return null;
  const seen = new Set(shown.map((i) => i.slug));
  const isDetail = (/** @type {string} */ w) =>
    COLOR_WORDS.has(w) || SCREEN_WORDS.has(w) || QUALITY_WORDS.has(w) || Object.hasOwn(MOOD_WORDS, w) || INDOOR_MOOD_WORDS.has(w);
  const { options } = closestSearches(bundle, state, 12);
  const hasSubject = normalizeSearchQuery(state.query || '').split(' ').some((w) => !isDetail(w));
  for (const option of options) {
    if (hasSubject && !option.related && option.used.every(isDetail)) continue;
    const items = option.items.filter((i) => !seen.has(i.slug));
    if (!items.length) continue;
    const list = (/** @type {string[]} */ words) => words.map((w) => `"${w}"`).join(', ');
    const title = option.related
      ? `Close matches: ${option.label}`
      : `Close matches for ${list(option.used)}${option.missing.length ? `, without ${list(option.missing)}` : ''}`;
    return { ...option, items, count: items.length, title };
  }
  return null;
}

/** @typedef {'mood' | 'season' | 'tone' | 'color' | 'hex' | 'amoled' | 'res' | 'category' | 'device'} FilterKey */

/** Each filter switched off. The order is what to give up first: the look of a picture before its subject and screen. @type {Record<FilterKey, SearchFilterState>} */
const FILTER_OFF = {
  mood: { mood: 'all' },
  season: { season: 'all' },
  tone: { tone: 'all' },
  color: { color: 'all' },
  hex: { itemFilter: undefined },
  amoled: { amoled: false },
  res: { res: 'all' },
  category: { category: 'all' },
  device: { device: 'all' },
};

/**
 * The nearest pictures when filters together leave nothing: one filter less where that is enough,
 * otherwise as few as possible. Null when the query finds nothing even without filters.
 * @param {{ items: PreparedSearchItem[], known: Set<string>, words: Map<string, number> }} bundle
 * @param {SearchFilterState} state
 * @returns {{ dropped: FilterKey[], items: RawSearchItem[] } | null}
 */
export function relaxFilters(bundle, state) {
  const isOn = (/** @type {FilterKey} */ key) => {
    if (key === 'hex') return Boolean(state.itemFilter);
    const value = state[key];
    return Boolean(value) && value !== 'all';
  };
  const active = /** @type {FilterKey[]} */ (Object.keys(FILTER_OFF)).filter(isOn);
  const tries = [...active.map((key) => [key]), ...active.map((_, i) => active.slice(0, i + 1)).slice(1)];
  for (const dropped of tries) {
    const { items } = runSearchQuery(bundle, Object.assign({}, state, ...dropped.map((key) => FILTER_OFF[key]))).ranked;
    if (items.length) return { dropped, items };
  }
  return null;
}

/** One honest sentence about the closest results: what they match and what they do not. @param {ClosestOption} option */
export function closestNote(option) {
  const list = (/** @type {string[]} */ words) => words.map((w) => `"${w}"`).join(', ');
  const parts = [];
  if (option.related) parts.push(`We have no wallpapers for "${option.related}". These are the closest results: ${option.label}.`);
  else parts.push(`No wallpaper matches every word. These are the closest results for ${list(option.used)}.`);
  if (option.missing.length) parts.push(`Not matched: ${list(option.missing)}.`);
  return parts.join(' ');
}

/**
 * Autocomplete tag & category matches with wallpaper counts (prefix matches first, then popularity).
 * @param {VocabEntry[]} vocab
 * @param {string} rawQuery
 * @param {number} [limit]
 * @returns {VocabEntry[]}
 */
export function matchAutocomplete(vocab, rawQuery, limit = 8) {
  const q = foldDiacritics(rawQuery).trim();
  if (!q || !vocab.length) return [];
  /** @type {VocabEntry[]} */
  const prefix = [];
  /** @type {VocabEntry[]} */
  const contains = [];
  const wordRe = new RegExp(`[^a-z0-9]${q.replace(/[^a-z0-9]/g, '\\$&')}`);
  for (const entry of vocab) {
    if (entry.term === q) continue;
    if (entry.term.startsWith(q)) prefix.push(entry);
    else if (wordRe.test(entry.term)) contains.push(entry);
  }
  const matches = [...prefix, ...contains];
  // Complete the unfinished word without dropping the subject or color already entered.
  const space = q.lastIndexOf(' ');
  if (space > 0 && q.length - space > 2 && matches.length < limit) {
    const stem = q.slice(0, space + 1);
    const last = q.slice(space + 1);
    const seen = new Set(matches.map(m => m.term));
    for (const entry of vocab) {
      if (!entry.term.startsWith(last) || entry.term === last) continue;
      const term = stem + entry.term;
      if (!seen.has(term) && !stem.includes(entry.term + ' ')) {
        matches.push({ term, count: entry.count });
        seen.add(term);
      }
      if (matches.length >= limit) break;
    }
  }
  return matches.slice(0, limit);
}
