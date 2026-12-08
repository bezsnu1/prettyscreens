// Word matching for /search/: synonyms, plurals and typo correction. Pure, so node --test covers it.

/** @type {Record<string, string>} */
const SYNONYMS = {
  iphone: 'portrait',
  ios: 'portrait',
  android: 'portrait',
  samsung: 'portrait',
  pixel: 'portrait',
  pc: 'landscape',
  monitor: 'landscape',
  mac: 'landscape',
  macbook: 'landscape',
  windows: 'landscape',
  oled: 'amoled',
  black: 'dark',
  bright: 'light',
  xmas: 'christmas',
  fall: 'autumn',
  sea: 'ocean',
  ocean: 'sea',
  galaxy: 'space',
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
 * @param {string} text @param {string} term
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

/** @param {string} query lowercase words, each with the other spellings that also count */
export function termGroups(query) {
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => {
      const group = [{ term, whole: false }];
      if (SYNONYMS[term]) group.push({ term: SYNONYMS[term], whole: false });
      for (const one of singulars(term)) {
        group.push({ term: one, whole: one.length <= 4 });
        if (SYNONYMS[one]) group.push({ term: SYNONYMS[one], whole: false });
      }
      return group;
    });
}

/** @param {string} text @param {{ term: string, whole: boolean }[]} group */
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
