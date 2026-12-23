/**
 * Forces a real file download for cross-origin URLs (e.g. R2 custom domain) where browsers
 * ignore the HTML `download` attribute and open the image in a tab instead.
 * Same-origin links are left untouched so native `<a download>` works as usual.
 */
export function handleCrossOriginDownload(link: HTMLAnchorElement, event: MouseEvent): boolean {
  const href = link.getAttribute('href') || '';
  if (!href || href === '/' || href.startsWith('#') || href.startsWith('blob:') || href.startsWith('data:')) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(href, window.location.href);
  } catch {
    return false;
  }

  if (parsed.origin === window.location.origin) return false;

  event.preventDefault();
  if (link.dataset.dlBusy === '1') return true;
  link.dataset.dlBusy = '1';
  link.setAttribute('aria-busy', 'true');

  const rawName = link.getAttribute('download')?.trim() || parsed.pathname.split('/').pop() || 'wallpaper.jpg';
  const filename = (() => {
    try {
      return decodeURIComponent(rawName);
    } catch {
      return rawName;
    }
  })();

  void fetch(parsed.href, { mode: 'cors' })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.blob();
    })
    .then((blob) => {
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
    })
    .catch(() => {
      window.location.assign(parsed.href);
    })
    .finally(() => {
      delete link.dataset.dlBusy;
      link.removeAttribute('aria-busy');
    });

  return true;
}
