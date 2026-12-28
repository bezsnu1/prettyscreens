import { COMPARE_FORMATS, comparisonHash, previewTone, resolveComparison, retainedPercent, type PreviewTone } from '../lib/comparison';
import { sanitizeSafeUrl } from '../lib/tool-hardening';
import type { SearchIndexItem } from './shared';

type Photo = SearchIndexItem;

export function createComparison(root: HTMLDetailsElement) {
  const format = root.querySelector<HTMLSelectElement>('[data-compare-format]')!;
  const stage = root.querySelector<HTMLElement>('[data-compare-stage]')!;
  const tone = root.querySelector<HTMLSelectElement>('[data-preview-tone]')!;
  const label = root.querySelector<HTMLElement>('[data-preview-label]')!;
  const range = root.querySelector<HTMLInputElement>('[data-compare-range]')!;
  const copy = root.querySelector<HTMLButtonElement>('[data-compare-copy]')!;
  const message = root.querySelector<HTMLElement>('[data-compare-message]')!;
  const sides = ['a', 'b'].map((side) => ({
    select: root.querySelector<HTMLSelectElement>(`[data-compare-side="${side}"]`)!,
    image: root.querySelector<HTMLImageElement>(`[data-compare-img="${side}"]`)!,
    stats: root.querySelector<HTMLElement>(`[data-compare-stats="${side}"]`)!,
    link: root.querySelector<HTMLAnchorElement>(`[data-compare-link="${side}"]`)!,
  }));
  let photos = new Map<string, Photo>();
  let lastHash: string | undefined;
  let pendingHash = '';
  let previousKeys = '';
  let groups: [string, Photo[]][] = [];
  let needsOptions = true;
  const screen = () => COMPARE_FORMATS.find((item) => item.id === format.value) ?? COMPARE_FORMATS[1];
  const setSplit = () => {
    message.textContent = '';
    stage.style.setProperty('--split', range.value + '%');
    range.setAttribute('aria-valuetext', range.value + '% A, ' + (100 - range.valueAsNumber) + '% B');
  };
  const display = () => {
    const target = screen();
    stage.dataset.screen = target.id;
    stage.dataset.tone = tone.value;
    label.textContent = target.id === 'phone' ? 'Lock screen clock' : 'Desktop icons';
    stage.style.setProperty('--ratio', String(target.width / target.height));
    setSplit();
    message.textContent = '';
    for (const { select, image, stats, link } of sides) {
      const photo = photos.get(select.value);
      if (!photo) continue;
      if (image.dataset.slug !== photo.slug) {
        const safeThumb = sanitizeSafeUrl(photo.thumb);
        const safePreview = sanitizeSafeUrl(photo.thumb.replace(/thumb\.webp$/, 'preview.webp')) || safeThumb;
        image.dataset.slug = photo.slug;
        image.alt = photo.title;
        image.width = photo.width;
        image.height = photo.height;
        image.onerror = () => {
          if (image.dataset.slug !== photo.slug) return;
          if (safeThumb && image.getAttribute('src') !== safeThumb) image.src = safeThumb;
          else message.textContent = 'Could not load a preview. Choose another wallpaper or try again.';
        };
        if (safePreview) image.src = safePreview;
      }
      stats.textContent = `${photo.width}×${photo.height} · ${retainedPercent(photo, target)}% visible`;
      link.href = '/wallpaper/' + encodeURIComponent(photo.slug) + '/';
    }
  };

  function show() {
    if (!root.open || root.hidden) return;
    if (needsOptions) {
      const pair = resolveComparison([...photos.values()], pendingHash);
      if (!pair) return;
      const options = document.createDocumentFragment();
      for (const [label, items] of groups) {
        if (!items.length) continue;
        const group = document.createElement('optgroup');
        group.label = label;
        for (const photo of items) group.append(new Option(photo.title, photo.slug));
        options.append(group);
      }
      sides.forEach(({ select }, i) => {
        select.replaceChildren(options.cloneNode(true));
        select.value = i === 0 ? pair.a.slug : pair.b.slug;
        select.dataset.previous = select.value;
      });
      format.value = pair.format.id;
      tone.value = previewTone(pendingHash);
      range.value = String(pair.split);
      needsOptions = false;
    }
    display();
  }
  root.addEventListener('toggle', show);
  range.addEventListener('input', setSplit);
  format.addEventListener('change', display);
  tone.addEventListener('change', display);
  sides.forEach(({ select }, index) => {
    select.addEventListener('change', () => {
      const other = sides[1 - index].select;
      if (other.value === select.value) {
        other.value = select.dataset.previous!;
        other.dataset.previous = other.value;
      }
      select.dataset.previous = select.value;
      display();
    });
  });
  const linkHash = () => {
    const a = photos.get(sides[0].select.value);
    const b = photos.get(sides[1].select.value);
    if (!a || !b) return '';
    return comparisonHash(a, b, screen(), range.valueAsNumber, tone.value as PreviewTone);
  };
  copy.addEventListener('click', async () => {
    const hash = linkHash();
    if (!hash) {
      message.textContent = 'Select two wallpapers to copy a comparison link.';
      return;
    }
    const link = location.origin + location.pathname + hash;
    try {
      await navigator.clipboard.writeText(link);
      message.textContent = 'Link copied. It shares just these two wallpapers and the preview settings.';
    } catch {
      window.prompt('Copy this comparison link', link);
    }
  });

  // Preserve the open comparison when the visitor saves another card or changes folders.
  return (catalog: Photo[], saved: Photo[], recent: Photo[], shared: Photo[]) => {
    const keys = [saved, recent, shared].map((group) => group.map((p) => p.slug).join(',')).join('|');
    const changedHash = lastHash !== location.hash;
    if (keys === previousKeys && !changedHash) return;
    pendingHash = !changedHash && !needsOptions ? (linkHash() || location.hash) : location.hash;
    previousKeys = keys;
    lastHash = location.hash;
    photos = new Map();
    const add = (list: Photo[]) => list.filter((p) => {
      if (photos.has(p.slug)) return false;
      photos.set(p.slug, p);
      return true;
    });
    groups = [
      ['Saved', add(saved)], ['Shared', add(shared)], ['Recently viewed', add(recent)],
      ['Gallery', add(catalog).sort((a, b) => a.title.localeCompare(b.title, 'en'))],
    ];
    root.hidden = photos.size < 2;
    needsOptions = true;
    if (root.hidden) return;
    if (changedHash && resolveComparison([...photos.values()], pendingHash)?.open) root.open = true;
    show();
  };
}
