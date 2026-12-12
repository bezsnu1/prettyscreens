// Search engine for /search/: synonyms, plurals, typo correction, pre-indexing,
// multi-level relevance scoring, faceted filtering, and autocomplete counts.
// Pure ES module so node --test covers it directly.

/** @type {Record<string, string | string[]>} */
const SYNONYMS = {
  // Devices & proportions
  iphone: 'portrait',
  ios: 'portrait',
  android: 'portrait',
  samsung: 'portrait',
  pixel: 'portrait',
  mobile: 'portrait',
  vertical: 'portrait',
  pc: 'landscape',
  monitor: 'landscape',
  mac: 'landscape',
  macbook: 'landscape',
  windows: 'landscape',
  widescreen: 'landscape',
  horizontal: 'landscape',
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
  superwide: ['32:9', 'dual', 'dual-monitor', '5120x1440', '3840x1080', 'super-ultrawide', 'ultrawide'],
  'super-ultrawide': ['32:9', 'dual', 'dual-monitor', '5120x1440', '3840x1080', 'superwide'],
  // Quality & display
  '4k': ['uhd', '3840'],
  uhd: ['4k', '3840'],
  amoled: ['oled', 'true-black'],
  oled: ['amoled', 'true-black'],
  // Gaming niche
  gaming: ['gamer', 'battlestation', 'setup', 'esports', 'scifi', 'sci-fi', 'arcade', 'oled', 'cyberpunk', 'jdm'],
  gamer: ['gaming', 'battlestation', 'setup', 'esports', 'arcade'],
  battlestation: ['gaming', 'gamer', 'setup', 'oled', 'dual'],
  setup: ['gaming', 'battlestation', 'desk', 'workspace', 'minimal'],
  esports: ['gaming', 'gamer', 'battlestation', 'arcade'],
  scifi: ['sci-fi', 'gaming', 'cyberpunk', 'futuristic', 'monolith'],
  'sci-fi': ['scifi', 'gaming', 'cyberpunk', 'futuristic'],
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
  minimalist: ['minimal', 'clean'],
  minimal: ['minimalist', 'clean'],
  clean: ['minimal', 'minimalist'],
  japanese: ['japan', 'kyoto', 'tokyo'],
  japan: ['japanese', 'kyoto', 'tokyo'],
  kyoto: ['japan', 'japanese'],
  tokyo: ['japan', 'japanese'],
  car: ['automotive', 'vehicle'],
  cars: ['automotive', 'vehicle'],
  automotive: ['car', 'vehicle'],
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
  sea: 'ocean',
  ocean: 'sea',
  galaxy: ['space', 'nebula'],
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
 * @typedef {{ term: string, whole: boolean, synonym?: boolean }} TermVariant
 */

/** @param {string} key @returns {string[]} */
function synonymList(key) {
  const entry = SYNONYMS[key];
  if (!entry) return [];
  return Array.isArray(entry) ? entry : [entry];
}

/** @param {string} query lowercase words, each with the other spellings that also count @returns {TermVariant[][]} */
export function termGroups(query) {
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => {
      /** @type {TermVariant[]} */
      const group = [];
      const seen = new Set();
      /** @param {string} t @param {boolean} whole @param {boolean} synonym */
      const push = (t, whole, synonym) => {
        if (!t || seen.has(t)) return;
        seen.add(t);
        group.push({ term: t, whole, synonym });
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
      return group;
    });
}

/** @param {string} text @param {TermVariant[]} group */
export const matchesGroup = (text, group) => group.some((v) => containsTerm(text, v.term, v.whole));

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
 * Words under 5 letters are left alone, and 5-letter words are not given a different
 * letter ("anime" must not become "anise").
 * @param {string} term @param {Map<string, number>} counts
 */
export function correctWord(term, counts) {
  if (term.length < 5 || counts.has(term)) return null;
  let best = null;
  let bestCount = 0;
  for (const [word, count] of counts) {
    if (word[0] !== term[0] || count <= bestCount) continue;
    const kind = oneMistake(term, word);
    if (!kind || (kind === 'wrong' && term.length < 6)) continue;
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
 *   family?: string,
 *   thumb: string,
 *   dl?: string,
 *   tier?: string | null,
 *   date?: string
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
 *   isUltrawide: boolean,
 *   isDual: boolean,
 *   is4k: boolean,
 *   isAmoled: boolean,
 *   pixels: number,
 *   dateKey: string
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

/** @param {string} orientation @param {boolean} isUltrawide @param {boolean} isDual */
function orientAlias(orientation, isUltrawide, isDual) {
  if (orientation === 'portrait') return 'portrait phone mobile vertical';
  if (orientation === 'landscape') {
    if (isDual) {
      return 'landscape desktop widescreen horizontal dual dual-monitor 32:9 32-9 5120x1440 3840x1080 superwide super-ultrawide ultrawide panoramic';
    }
    return isUltrawide
      ? 'landscape desktop widescreen horizontal ultrawide 21:9 3440 panoramic'
      : 'landscape desktop widescreen horizontal';
  }
  return 'square';
}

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
    const aspect = width / Math.max(1, height);
    const isDual = item.orientation === 'landscape' && aspect >= 3.0;
    const isUltrawide = item.orientation === 'landscape' && aspect >= 2.0 && aspect < 3.0;
    const is4k = item.tier === '4K' || Math.max(width, height) >= 3840;
    const isAmoled = tagsLower.includes('amoled') || tagsLower.includes('true-black');
    const tierLower = String(item.tier || '').toLowerCase();
    const qualityAlias = `${is4k ? '4k uhd 3840' : ''} ${isAmoled ? 'amoled oled true-black' : ''}`.trim();

    const haystack = [
      titleLower,
      tagsText,
      categoryLower,
      descLower,
      orientAlias(item.orientation, isUltrawide, isDual),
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
      isUltrawide,
      isDual,
      is4k,
      isAmoled,
      pixels: width * height,
      dateKey: String(item.date || ''),
    });

    // Count unique terms per wallpaper so autocomplete counts match actual wallpaper counts
    const uniqueTerms = new Set(tagsLower);
    if (categoryLower) uniqueTerms.add(categoryLower);
    for (const term of uniqueTerms) {
      termFreq.set(term, (termFreq.get(term) || 0) + 1);
    }
    wordTexts.push(`${titleLower} ${tagsText} ${categoryLower}`);
  }

  /** @type {VocabEntry[]} */
  const vocab = [...termFreq.entries()]
    .map(([term, count]) => ({ term, count }))
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term));

  const words = wordCounts(wordTexts);
  return { items, vocab, words };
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
    if (!matchesGroup(prepared.haystack, group)) return 0;

    let best = 0;
    for (const v of group) {
      const isSyn = Boolean(v.synonym);
      let s = 0;
      if (containsTerm(prepared.titleLower, v.term, true)) {
        s = isSyn ? 56 : 120;
      } else if (containsTerm(prepared.titleLower, v.term, v.whole)) {
        s = isSyn ? 42 : 84;
      } else if (prepared.tagsLower.includes(v.term)) {
        s = isSyn ? 36 : 68;
      } else if (containsTerm(prepared.tagsText, v.term, v.whole)) {
        s = isSyn ? 26 : 44;
      } else if (prepared.categoryLower === v.term || containsTerm(prepared.categoryLower, v.term, v.whole)) {
        s = isSyn ? 22 : 48;
      } else if (containsTerm(prepared.descLower, v.term, v.whole)) {
        s = isSyn ? 12 : 20;
      } else if (containsTerm(prepared.haystack, v.term, v.whole)) {
        s = isSyn ? 6 : 10;
      }
      if (s > best) best = s;
    }
    total += best;
  }

  // Exact multi-word phrase match in title gets a clear boost
  if (groups.length > 1 && rawQueryLower && prepared.titleLower.includes(rawQueryLower)) {
    total += 90;
  }

  return total;
}

/**
 * @typedef {'all' | 'desktop' | 'ultrawide' | 'dual' | 'phone'} DeviceFilter
 * @typedef {'best' | 'newest' | 'resolution'} SortMode
 * @typedef {{
 *   query?: string,
 *   device?: DeviceFilter,
 *   category?: string,
 *   color?: string,
 *   res?: 'all' | '4k',
 *   amoled?: boolean,
 *   sort?: SortMode
 * }} SearchFilterState
 */

/**
 * Filter, compute dynamic category counts, and sort pre-indexed wallpapers.
 * Category counts reflect all OTHER active filters (query, device, color, 4K+, AMOLED)
 * so users see exact match counts for every category before clicking.
 * @param {PreparedSearchItem[]} preparedItems
 * @param {SearchFilterState} state
 */
export function filterAndRank(preparedItems, state = {}) {
  const rawQuery = String(state.query || '').trim().toLowerCase();
  const device = state.device || 'all';
  const category = String(state.category || 'all').toLowerCase();
  const color = String(state.color || 'all').toLowerCase();
  const res = state.res || 'all';
  const amoled = Boolean(state.amoled);
  const sort = state.sort || 'best';

  const groups = termGroups(rawQuery);
  /** @type {Map<string, number>} */
  const categoryCounts = new Map();
  let totalBeforeCategory = 0;
  /** @type {{ entry: PreparedSearchItem, score: number }[]} */
  const scored = [];

  for (const entry of preparedItems) {
    if (device === 'desktop' && (entry.item.orientation !== 'landscape' || entry.isUltrawide || entry.isDual)) continue;
    if (device === 'ultrawide' && !entry.isUltrawide) continue;
    if (device === 'dual' && !entry.isDual) continue;
    if (device === 'phone' && entry.item.orientation !== 'portrait') continue;
    if (color !== 'all' && entry.familyLower !== color) continue;
    if (res === '4k' && !entry.is4k) continue;
    if (amoled && !entry.isAmoled) continue;

    const score = groups.length ? scoreItem(entry, groups, rawQuery) : 1;
    if (score <= 0) continue;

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
  } else if (groups.length) {
    scored.sort((a, b) => b.score - a.score || a.entry.idx - b.entry.idx);
  } else {
    scored.sort((a, b) => a.entry.idx - b.entry.idx);
  }

  return {
    items: scored.map((s) => s.entry.item),
    categoryCounts,
    totalBeforeCategory,
  };
}

/**
 * Autocomplete tag & category matches with wallpaper counts (prefix matches first, then popularity).
 * @param {VocabEntry[]} vocab
 * @param {string} rawQuery
 * @param {number} [limit]
 * @returns {VocabEntry[]}
 */
export function matchAutocomplete(vocab, rawQuery, limit = 8) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q || !vocab.length) return [];
  /** @type {VocabEntry[]} */
  const prefix = [];
  /** @type {VocabEntry[]} */
  const contains = [];
  for (const entry of vocab) {
    if (entry.term === q) continue;
    if (entry.term.startsWith(q)) prefix.push(entry);
    else if (entry.term.includes(q)) contains.push(entry);
  }
  return [...prefix, ...contains].slice(0, limit);
}
