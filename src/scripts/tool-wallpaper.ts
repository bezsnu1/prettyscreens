import { buildToolHref } from '../lib/tool-dock';

// Only call with a resolved catalog entry. An upload or a generated background clears the links.
export function setToolWallpaper(slug?: string, portrait = false) {
  const valid = slug && /^[a-z0-9-]{2,120}$/.test(slug) ? slug : '';
  const menu = document.querySelector<HTMLElement>('[data-tool-menu]');
  if (!menu) return;
  const key = valid + (portrait ? ':phone' : '');
  if (menu.dataset.context === key) return;
  menu.dataset.context = key;
  for (const link of menu.querySelectorAll<HTMLAnchorElement>('a[data-photo-param]')) {
    const href = link.pathname;
    link.href = buildToolHref({
      href,
      paramMode: link.dataset.photoParam === 'slug' ? 'slug' : 'bg',
      landscapeOnlyParam: link.hasAttribute('data-wide-only'),
    }, {slug: valid, orientation: portrait ? 'portrait' : 'landscape'});
    link.toggleAttribute('data-carries-photo', !!link.search);
    if (link.search) link.setAttribute('aria-label', link.textContent?.trim() + ' with this wallpaper');
    else link.removeAttribute('aria-label');
  }
}
