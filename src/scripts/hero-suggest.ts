import {
  closestSearches,
  countLabel,
  loadSearchBundle,
  matchAutocomplete,
  relatedLink,
  runSearchQuery,
  searchHref,
  thumbHtml,
  type SearchBundle,
} from './search-client';
import { escHtml, visitorScreen, type SearchIndexItem } from './shared';

// Suggestions under the big homepage search box. home.ts loads this file when the visitor first enters the
// box; without it (or offline) the form still opens /search/.
const input = document.getElementById('hero-search-input') as HTMLInputElement | null;
const panel = document.getElementById('hero-suggest');
const wrap = input?.closest<HTMLElement>('.hero-search-wrap');

const option = (href: string, className: string, body: string, label = '') =>
  `<a role="option" tabindex="-1" aria-selected="false" class="${className}" href="${escHtml(href)}"${label ? ` aria-label="${escHtml(label)}"` : ''}>${body}</a>`;
const row = (href: string, text: string, note = '', pic?: SearchIndexItem, className = 'hero-suggest-row') =>
  option(
    href,
    className,
    `${pic ? thumbHtml(pic, 'hero-suggest-pic') : '<svg width="16" height="16" aria-hidden="true"><use href="#ic-search" /></svg>'}<span>${escHtml(text)}</span>${note ? `<small>${escHtml(note)}</small>` : ''}`,
  );
const head = (text: string) => `<div class="hero-suggest-head" role="presentation">${escHtml(text)}</div>`;

/** Phrases with their real number of results, four pictures, then the link to everything. */
const suggestions = (bundle: SearchBundle, typed: string): string => {
  const state = { query: typed, prefer: visitorScreen() };
  const { ranked, corrected } = runSearchQuery(bundle, state);
  const link = relatedLink(typed);
  const linkRow = link ? row(link.href, link.label, 'Open page') : '';

  const query = corrected || typed;
  const phrases = matchAutocomplete(bundle.vocab, query, 3)
    .map(({ term }) => {
      const result = runSearchQuery(bundle, { query: term });
      return { term, count: result.corrected ? 0 : result.ranked.items.length };
    })
    .filter((p) => p.count > 0)
    .map((p) => row(searchHref(p.term), p.term, countLabel(p.count)));
  if (!ranked.items.length) {
    if (phrases.length) return linkRow + phrases.join('');
    const near = closestSearches(bundle, state).options.map((o) => row(searchHref(o.query), o.label, countLabel(o.count), o.items[0]));
    if (!near.length && !link) return head(`No match for “${typed}”`) + row('/search/', 'Browse all wallpapers');
    return linkRow + (near.length ? head(`No match for “${typed}”. Closest searches:`) + near.join('') : '');
  }

  const pics = ranked.items
    .slice(0, 4)
    .map((w) => option(`/wallpaper/${encodeURIComponent(w.slug)}/`, 'hero-suggest-shot', thumbHtml(w, 'hero-suggest-img'), w.title));
  return (
    (corrected ? head(`No match for “${typed}”. Showing “${corrected}”:`) : '') +
    linkRow +
    phrases.join('') +
    `<div class="hero-suggest-pics" role="presentation">${pics.join('')}</div>` +
    row(searchHref(query), `See all ${countLabel(ranked.items.length)} for “${query}”`, '', undefined, 'hero-suggest-row hero-suggest-all')
  );
};

if (input && panel && wrap) {
  let bundle: SearchBundle | null = null;
  let selected = -1;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const options = () => Array.from(panel.querySelectorAll<HTMLAnchorElement>('[role="option"]'));
  const select = (index: number) => {
    selected = index;
    options().forEach((el, i) => {
      el.classList.toggle('is-selected', i === index);
      el.setAttribute('aria-selected', String(i === index));
      if (i === index) el.scrollIntoView({ block: 'nearest' });
    });
    if (index >= 0) input.setAttribute('aria-activedescendant', `hero-option-${index}`);
    else input.removeAttribute('aria-activedescendant');
  };
  const setOpen = (open: boolean) => {
    clearTimeout(timer);
    timer = undefined;
    panel.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
    select(-1);
  };
  const render = () => {
    const typed = input.value.trim().slice(0, 80);
    if (!bundle || typed.length < 2) {
      setOpen(false);
      return;
    }
    panel.innerHTML = suggestions(bundle, typed);
    options().forEach((el, i) => (el.id = `hero-option-${i}`));
    panel.scrollTop = 0;
    setOpen(true);
  };

  input.addEventListener('input', () => {
    select(-1);
    clearTimeout(timer);
    timer = setTimeout(render, 90);
  });
  input.addEventListener('focus', () => {
    if (panel.hidden) render();
  });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape' && !panel.hidden) {
      // The first Escape closes the list, the next one clears the box (browser default).
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (panel.hidden || timer) render();
      const count = options().length;
      if (panel.hidden || !count) return;
      e.preventDefault();
      // One step past either end returns to the typed text.
      const next = selected + (e.key === 'ArrowDown' ? 1 : -1);
      select(next >= count ? -1 : next < -1 ? count - 1 : next);
    } else if (e.key === 'Enter' && !panel.hidden && selected >= 0) {
      e.preventDefault();
      const target = options()[selected];
      if (target) window.location.href = target.href;
    }
  });
  // Keep the cursor in the box while a suggestion is clicked.
  panel.addEventListener('mousedown', (e) => e.preventDefault());
  document.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !wrap.contains(e.target as Node)) setOpen(false);
  });
  wrap.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !wrap.contains(e.relatedTarget as Node)) setOpen(false);
  });
  // Back from a wallpaper: start with a closed list.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) setOpen(false);
  });

  loadSearchBundle()
    .then((loaded) => {
      bundle = loaded;
      if (document.activeElement === input) render();
    })
    .catch(() => {});
}
