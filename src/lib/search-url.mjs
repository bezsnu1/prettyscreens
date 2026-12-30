/**
 * A filter value from the address bar: anything the page does not offer counts as no filter.
 * @param {URLSearchParams} params
 * @param {string} key
 * @param {{ has(value: string): boolean }} valid
 */
export function readFilterParam(params, key, valid) {
  const value = (params.get(key) || 'all').toLowerCase();
  return valid.has(value) ? value : 'all';
}

/**
 * Write the search into an address: an empty value removes its parameter, unrelated parameters stay.
 * @param {URL} url
 * @param {Record<string, string>} values
 */
export function writeSearchParams(url, values) {
  // The homepage gallery uses other names for the same filters; keep one spelling here.
  for (const alias of ['cat', 'screen', 'orient']) url.searchParams.delete(alias);
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
}
