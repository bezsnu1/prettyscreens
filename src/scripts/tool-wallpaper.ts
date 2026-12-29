import { buildToolHref } from '../lib/tool-dock.ts';
import { readHashOrSearchParams } from '../lib/tool-hardening.ts';

// Only call with a resolved catalog entry. An upload or a generated background clears the links.
export function setToolWallpaper(slug?: string, portrait = false) {
  const valid = slug && /^[a-z0-9-]{2,120}$/.test(slug) ? slug : '';
  const menu = document.querySelector<HTMLElement>('[data-tool-menu]');
  if (!menu) return;
  const key = valid + (portrait ? ':phone' : '');
  if (menu.dataset.context === key) return;
  menu.dataset.context = key;
  for (const link of menu.querySelectorAll<HTMLAnchorElement>('a[data-photo-param]')) {
    const paramMode = link.dataset.photoParam;
    if (paramMode !== 'bg' && paramMode !== 'slug') continue;
    const href = link.pathname;
    link.href = buildToolHref({
      href,
      paramMode,
      landscapeOnlyParam: link.hasAttribute('data-wide-only'),
    }, {slug: valid, orientation: portrait ? 'portrait' : 'landscape'});
    const carries = !!valid && readHashOrSearchParams(link).get(paramMode) === valid;
    link.toggleAttribute('data-carries-photo', carries);
    if (carries) link.setAttribute('aria-label', link.textContent?.trim() + ' with this wallpaper');
    else link.removeAttribute('aria-label');
  }
}
