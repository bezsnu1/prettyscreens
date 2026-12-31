import { openPixelPreview } from './pixel-preview';
import { fetchSearchIndex, quickDownloadSize, safeHex, trackHit, type SearchIndexItem } from './shared';
import { handleCrossOriginDownload } from './download-helper';
import { BROWSED_SIZE_KEY, browsedSizeOption, resolveBrowsedSize } from '../lib/browsed-size';
import { paintWithFilter } from '../lib/canvas-filter';
import { trackLocalTaste, type TasteSignalInput } from '../lib/home-rank';
import {
  matchesContextPill,
  pickUnvisitedNextSlug,
  rankSamePaletteWallpapers,
  rankSimilarWallpapers,
  type ContextPill,
} from '../lib/similar';
import {
  escapeHtml,
  releaseCanvas,
  sanitizeDownloadFilename,
  sanitizeSafeUrl,
  triggerSafeBlobDownload,
  validateDecodedImageDimensions,
  yieldToMain,
} from '../lib/tool-hardening';
import { detectBrowserZoomHint } from '../lib/tools-math';
import {
  isExcludedFromHome,
  isMangaInkWallpaper,
  isMotivationItem,
} from '../lib/wallpaper-predicates.mjs';
import {
  assessDownloadScale,
  computeCenterCoverCrop,
  resolveDownloadHint,
  resolveSizePreview,
  type PreviewMode,
  type PreviewTabMode,
} from '../lib/wallpaper-preview';

interface WindowWithToast extends Window {
  whToast?: (msg: string) => void;
}

interface NextQueueItem {
  slug: string;
  title: string;
  thumb: string;
}

interface ExploreConfig {
  slug: string;
  title: string;
  category: string;
  tags: string[];
  color: string;
  family: string;
  palette: string[];
  width: number;
  height: number;
  orientation: string;
  isMotivation: boolean;
  excludeFromHome?: boolean;
  excludeQuick: string[];
  initialSlugs: string[];
  contextPill: ContextPill;
}

const win = window as WindowWithToast;

// Live clock for Desktop (macOS / Windows) & iPhone Lock Screen preview frames
const updateClock = () => {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const shortDate = `${now.getMonth() + 1}/${now.getDate()}/${now.getFullYear()}`;
  document.querySelectorAll('[data-live-time]').forEach((el) => {
    el.textContent = `${hh}:${mm}`;
  });
  document.querySelectorAll('[data-live-date]').forEach((el) => {
    el.textContent = dateStr;
  });
  document.querySelectorAll('[data-live-short-date]').forEach((el) => {
    el.textContent = shortDate;
  });
};
updateClock();
setInterval(updateClock, 60000);

const frame = document.getElementById('wp-preview-frame');
const phoneSubtoggle = document.getElementById('phone-subtoggle');
const phoneViewBtns = document.querySelectorAll<HTMLButtonElement>('button[data-phone-view]');
const desktopSubtoggle = document.getElementById('desktop-subtoggle');
const desktopOsBtns = document.querySelectorAll<HTMLButtonElement>('button[data-desktop-os]');
const tabs = document.querySelectorAll<HTMLButtonElement>('.preview-tab');
const zoomBtn = document.getElementById('wp-zoom-btn');
const origW = Number(frame?.getAttribute('data-orig-w') || 0);
const origH = Number(frame?.getAttribute('data-orig-h') || 0);

const setPreviewMode = (
  mode: PreviewMode,
  opts?: {
    activeTab?: PreviewTabMode | null;
    aspectRatio?: string | null;
    orientation?: 'portrait' | 'landscape' | null;
    posX?: string;
  },
) => {
  if (frame) {
    const picture = frame.querySelector<HTMLElement>('#wp-main-img');
    if (picture) picture.style.objectPosition = opts?.posX ? `${opts.posX}% 50%` : '';
    frame.setAttribute('data-mode', mode);
    if (opts?.aspectRatio) frame.style.setProperty('--crop-ar', opts.aspectRatio);
    else frame.style.removeProperty('--crop-ar');
    if (opts?.orientation && (mode === 'ipad' || mode === 'crop')) {
      frame.setAttribute('data-crop-orient', opts.orientation);
    } else {
      frame.removeAttribute('data-crop-orient');
    }
  }
  if (phoneSubtoggle) phoneSubtoggle.hidden = mode !== 'phone';
  if (desktopSubtoggle) desktopSubtoggle.hidden = mode !== 'desktop';
  const tabTarget = opts && 'activeTab' in opts ? opts.activeTab : mode;
  tabs.forEach((t) => {
    const active = tabTarget !== null && t.getAttribute('data-mode') === tabTarget;
    t.classList.toggle('is-active', active);
    t.setAttribute('aria-selected', String(active));
  });
};

// On phones the buttons sit below the picture: bring it back into view, so the change is visible.
const showPreview = () => {
  if (!frame) return;
  const box = frame.getBoundingClientRect();
  const visible = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 64);
  if (visible >= Math.min(box.height, window.innerHeight) * 0.6) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: Math.max(0, box.top + window.scrollY - 76), behavior: reduced ? 'auto' : 'smooth' });
};

tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const mode = (tab.getAttribute('data-mode') || 'original') as PreviewMode;
    setPreviewMode(mode);
    showPreview();
  });
});

phoneViewBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const view = btn.getAttribute('data-phone-view') || 'lock';
    if (frame) frame.setAttribute('data-phone-view', view);
    showPreview();
    phoneViewBtns.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  });
});

desktopOsBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const os = btn.getAttribute('data-desktop-os') || 'mac';
    if (frame) frame.setAttribute('data-desktop-os', os);
    showPreview();
    desktopOsBtns.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  });
});

const lightbox = document.getElementById('wp-lightbox');
const openBtn = document.getElementById('open-lightbox');
const imgTrigger = document.getElementById('wp-image-trigger');
const closeBtn = document.getElementById('close-lightbox');

let lbLastFocus: HTMLElement | null = null;
let syncStickyBar: () => void = () => {};

let priorOverflow = '';
const openLightbox = () => {
  priorOverflow = document.body.style.overflow;
  if (!lightbox) return;
  lbLastFocus = document.activeElement as HTMLElement | null;
  lightbox.hidden = false;
  document.body.style.overflow = 'hidden';
  syncStickyBar();
  closeBtn?.focus();
};

const closeLightbox = (restoreFocus = true) => {
  if (!lightbox || lightbox.hidden) return;
  lightbox.hidden = true;
  document.body.style.overflow = priorOverflow;
  syncStickyBar();
  const target = lbLastFocus && document.contains(lbLastFocus) ? lbLastFocus : openBtn;
  lbLastFocus = null;
  if (restoreFocus && target && typeof target.focus === 'function') target.focus({ preventScroll: true });
};

openBtn?.addEventListener('click', openLightbox);
imgTrigger?.addEventListener('click', () => {
  openLightbox();
});
closeBtn?.addEventListener('click', () => closeLightbox(true));
lightbox?.addEventListener('click', (e) => {
  if (e.target === lightbox) closeLightbox(true);
});
const lightboxDl = document.getElementById('wp-lightbox-dl') as HTMLAnchorElement | null;
const lightboxMeta = document.getElementById('wp-lightbox-meta');
window.addEventListener('wh-close-lightbox', () => closeLightbox(false));

const saveBtn = document.getElementById('save-wallpaper-btn');

// Record in Recently Viewed (private localStorage) + gentle local taste signal (+1.5 view)
const currentSlug = saveBtn?.getAttribute('data-slug');
const pageTasteItem: TasteSignalInput | null = (() => {
  try {
    const raw = document.getElementById('keep-exploring')?.getAttribute('data-explore-config');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ExploreConfig>;
    if (!parsed.slug || parsed.isMotivation) return null;
    return {
      id: parsed.slug,
      title: parsed.title,
      category: parsed.category || '',
      tags: Array.isArray(parsed.tags) ? parsed.tags : [],
      colorFamily: parsed.family || '',
    };
  } catch {
    return null;
  }
})();
if (pageTasteItem) {
  trackLocalTaste(pageTasteItem, 'dwell');
}
if (currentSlug) {
  try {
    const RECENT_KEY = 'wh_recent_wallpapers_v1';
    const prev = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    const list: string[] = Array.isArray(prev) ? prev.filter((s: unknown) => s !== currentSlug) : [];
    list.unshift(currentSlug);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {}
}

const hasOpenModal = () => Boolean(document.querySelector('.shortcuts-backdrop:not([hidden])'));

document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[data-live-setup]')) return;
  if (e.key === 'Escape') closeLightbox();
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.metaKey || e.ctrlKey || e.altKey || hasOpenModal()) return;
  if (e.key === 'f' || e.key === 'F') {
    e.preventDefault();
    if (lightbox?.hidden) openLightbox();
    else closeLightbox();
    return;
  }
  if (e.key === 's' || e.key === 'S') {
    e.preventDefault();
    saveBtn?.click();
    return;
  }
  if (lightbox && !lightbox.hidden) return;
  if (e.defaultPrevented || document.activeElement?.closest('[role="tablist"]')) return;
  if (e.key === 'ArrowLeft') {
    const prev = document.getElementById('wp-prev-link');
    const href = prev?.getAttribute('href');
    if (href) window.location.href = href;
  } else if (e.key === 'ArrowRight') {
    const next = document.getElementById('wp-next-link');
    const href = next?.getAttribute('href');
    if (href) window.location.href = href;
  }
});

const copyTimers = new WeakMap<HTMLButtonElement, number>();
document.querySelectorAll<HTMLButtonElement>('.copy-hex-btn').forEach((btn) => {
  if (btn.id === 'wp-dim-dl-btn' || btn.id === 'wp-dim-reset' || btn.id === 'wp-pin-backdrop') return;
  btn.addEventListener('click', async () => {
    const hex = btn.getAttribute('data-hex');
    if (!hex) return;
    const orig = btn.dataset.origLabel ?? (btn.textContent || 'Copy');
    btn.dataset.origLabel = orig;
    try {
      await navigator.clipboard.writeText(hex);
      btn.textContent = 'Copied!';
      win.whToast?.(`Copied ${hex.length > 24 ? 'palette' : hex}`);
      const prevTimer = copyTimers.get(btn);
      if (prevTimer) window.clearTimeout(prevTimer);
      copyTimers.set(
        btn,
        window.setTimeout(() => {
          btn.textContent = orig;
          copyTimers.delete(btn);
        }, 1600),
      );
    } catch {
      btn.textContent = hex;
    }
  });
});

const shareBtn = document.getElementById('share-wallpaper-btn');
if (shareBtn) {
  const shareLabel = shareBtn.querySelector('.share-btn-label');
  let shareTimer = 0;
  shareBtn.addEventListener('click', async () => {
    const title = shareBtn.getAttribute('data-title') || document.title;
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      if (shareLabel) shareLabel.textContent = 'Link copied!';
      win.whToast?.('Wallpaper link copied');
      if (shareTimer) window.clearTimeout(shareTimer);
      shareTimer = window.setTimeout(() => {
        if (shareLabel) shareLabel.textContent = 'Share';
        shareTimer = 0;
      }, 1800);
    } catch {}
  });
}

// Single Download button + size dropdown (original files or client-side crop)
const dpr = Math.min(window.devicePixelRatio || 1, 3);
const screenW = Math.max(320, Math.round(window.screen.width * dpr));
const screenH = Math.max(320, Math.round(window.screen.height * dpr));

const dlContainer = document.getElementById('wp-downloads');
const sizeSelect = document.getElementById('wp-dl-size') as HTMLSelectElement | null;
const dlPrimary = document.getElementById('wp-dl-primary') as HTMLAnchorElement | null;
const stickyDlLink = document.querySelector<HTMLAnchorElement>('#sticky-mobile-dl a');
const dlDim = document.getElementById('wp-dl-dim');
const dlLabel = dlPrimary?.querySelector('.btn-label');
const bestHint = document.getElementById('best-screen-hint');

const dimRange = document.getElementById('wp-dim-range') as HTMLInputElement | null;
const dimOut = document.getElementById('wp-dim-out');
const blurRange = document.getElementById('wp-blur-range') as HTMLInputElement | null;
const blurOut = document.getElementById('wp-blur-out');
const dimVeil = document.getElementById('wp-dim-veil');
const dimDlBtn = document.getElementById('wp-dim-dl-btn') as HTMLButtonElement | null;
const dimResetBtn = document.getElementById('wp-dim-reset') as HTMLButtonElement | null;

const getStyleEffects = () => ({
  dimPct: Math.max(0, Math.min(50, Number(dimRange?.value) || 0)),
  blurPx: Math.max(0, Math.min(24, Number(blurRange?.value) || 0)),
});

let syncDownloadControls: () => void = () => {};

if (sizeSelect && dlPrimary) {
  const fileOpts = Array.from(sizeSelect.querySelectorAll<HTMLOptionElement>('option[data-href]'));
  // A phone looking at a desktop picture gets an upright crop for its screen, not a sideways file,
  // as long as the largest file is tall enough to stay sharp. The full picture stays under "More sizes".
  const dims = (o: HTMLOptionElement) => [Number(o.dataset.dlWidth || 0), Number(o.dataset.dlHeight || 0)];
  const tallest = Math.max(0, ...fileOpts.map((o) => dims(o)[1]));
  const cropForPhone =
    window.matchMedia('(pointer: coarse)').matches &&
    screenH > screenW * 1.5 &&
    fileOpts.every((o) => dims(o)[0] > dims(o)[1]) &&
    screenH <= tallest * 1.35;

  // A sideways file never "fits": a phone picture seen on a computer (or the reverse) gets the largest file.
  const sideways = fileOpts.every((o) => dims(o)[0] > dims(o)[1] !== screenW > screenH);

  // A visitor who came from a /resolution/ page keeps the size they were browsing.
  let storedSize: string | null = null;
  try {
    storedSize = sessionStorage.getItem(BROWSED_SIZE_KEY);
  } catch {}
  const browsed = resolveBrowsedSize(document.referrer, window.location.origin, storedSize);
  try {
    if (browsed) sessionStorage.setItem(BROWSED_SIZE_KEY, `${browsed.w}x${browsed.h}`);
    else sessionStorage.removeItem(BROWSED_SIZE_KEY);
  } catch {}
  const browsedValue =
    browsed &&
    browsedSizeOption(
      fileOpts.map((o) => ({ value: o.value, w: dims(o)[0], h: dims(o)[1] })),
      browsed,
    );

  const largestFileDims = fileOpts.reduce<[number, number]>(
    (best, o) => {
      const [w, h] = dims(o);
      return w * h > best[0] * best[1] ? [w, h] : best;
    },
    [0, 0],
  );
  const srcW = Number(dlPrimary.dataset.srcW) || largestFileDims[0] || origW || screenW;
  const srcH = Number(dlPrimary.dataset.srcH) || largestFileDims[1] || origH || screenH;

  let initialReason: 'browsed' | 'phone-crop' | 'best-fit' | 'none' = 'none';
  let initialHint = '';

  if (browsed && browsedValue) {
    const sizeText = `${browsed.w}×${browsed.h}`;
    if (!sizeSelect.querySelector(`option[value="${browsedValue}"]`)) {
      sizeSelect.add(new Option(sizeText, browsedValue));
      const firstBtn = document.querySelector<HTMLElement>('[data-dl-value="crop:auto"]');
      const btn = firstBtn?.cloneNode(true) as HTMLElement | undefined;
      if (firstBtn && btn) {
        btn.dataset.dlValue = browsedValue;
        const name = btn.querySelector('strong');
        const note = btn.querySelector('span');
        if (name) name.textContent = sizeText;
        if (note) note.textContent = 'The size you were browsing';
        firstBtn.before(btn);
      }
    }
    sizeSelect.value = browsedValue;
    initialReason = 'browsed';
    initialHint = `${sizeText} is selected, the size you were browsing.`;
  } else if (cropForPhone) {
    sizeSelect.value = 'crop:auto';
    document.querySelector('[data-dl-value="crop:auto"] strong')?.insertAdjacentHTML('beforeend', ' <em class="dl-best">Best fit</em>');
    initialReason = 'phone-crop';
    initialHint = 'Cut upright for your phone. The full wide picture is in More sizes.';
  } else if (sideways) {
    const area = (o: HTMLOptionElement) => dims(o)[0] * dims(o)[1];
    const largest = [...fileOpts].sort((a, b) => area(b) - area(a))[0];
    if (largest) largest.selected = true;
  } else if (fileOpts.length > 1) {
    let best: HTMLOptionElement | null = null;
    let bestScore = Infinity;
    for (const opt of fileOpts) {
      const w = Number(opt.getAttribute('data-dl-width') || 0);
      const h = Number(opt.getAttribute('data-dl-height') || 0);
      const fits =
        Math.max(w, h) >= Math.max(screenW, screenH) * 0.85 &&
        Math.min(w, h) >= Math.min(screenW, screenH) * 0.85;
      const score = (fits ? 0 : 100000) + Math.abs(w - screenW) + Math.abs(h - screenH);
      if (score < bestScore) {
        bestScore = score;
        best = opt;
      }
    }
    // Tiny or odd screens (smaller than every download) get no "best fit" claim.
    const smallestLong = Math.min(
      ...fileOpts.map((o) => Math.max(Number(o.getAttribute('data-dl-width') || 0), Number(o.getAttribute('data-dl-height') || 0))),
    );
    const screenIsTiny = Math.max(screenW, screenH) < smallestLong;
    if (best && !screenIsTiny) {
      best.selected = true;
      document.querySelector(`[data-dl-value="${best.value}"] strong`)?.insertAdjacentHTML('beforeend', ' <em class="dl-best">Best fit</em>');
      initialReason = 'best-fit';
      const zoomHint = detectBrowserZoomHint(screenW, screenH, window.devicePixelRatio || 1);
      initialHint = zoomHint.suspected
        ? `Best fit for your ${screenW}×${screenH} screen is preselected. ${zoomHint.note}`
        : `Best fit for your ${screenW}×${screenH} screen is preselected.`;
    }
  }

  const initialValue = sizeSelect.value;

  const getCropDims = (val: string) => {
    if (val === 'auto') return { w: screenW, h: screenH };
    const [w, h] = val.split('x').map(Number);
    return { w: w || screenW, h: h || screenH };
  };

  const optBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-dl-value]'));
  const getButtonLabel = (val: string): string => {
    const btn = optBtns.find((b) => b.dataset.dlValue === val);
    const strong = btn?.querySelector('strong');
    if (!strong) return '';
    const clone = strong.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.dl-best').forEach((el) => el.remove());
    return (clone.textContent || '').trim();
  };

  const getSelectedTarget = () => {
    const opt = sizeSelect.selectedOptions[0];
    if (!opt) {
      const w = origW || screenW;
      const h = origH || screenH;
      return {
        value: 'dl:0',
        isCrop: false,
        w,
        h,
        label: 'Original',
        shortLabel: 'Original',
        dimText: `${w}×${h}`,
        href: dlPrimary.getAttribute('href') || '',
        variant: `${w}x${h}`,
      };
    }
    const btnLabel = getButtonLabel(opt.value);
    if (opt.value.startsWith('crop:')) {
      const { w, h } = getCropDims(opt.value.slice(5));
      const label = btnLabel || (opt.textContent || '').trim();
      return {
        value: opt.value,
        isCrop: true,
        w,
        h,
        label,
        shortLabel: `${w}×${h}`,
        // A size added from a /resolution/ page is named after its pixels, so do not print them twice.
        dimText: [...new Set([(opt.textContent || '').trim(), `${w}×${h}`])].join(' · '),
        href: dlPrimary.getAttribute('data-src') || '',
        variant: `crop:${w}x${h}`,
      };
    }
    const w = Number(opt.getAttribute('data-dl-width') || origW || screenW);
    const h = Number(opt.getAttribute('data-dl-height') || origH || screenH);
    const rawText = (opt.textContent || '').trim();
    const shortLabel = rawText.split('—')[0]?.trim() || btnLabel || `${w}×${h}`;
    return {
      value: opt.value,
      isCrop: false,
      w,
      h,
      label: btnLabel || shortLabel,
      shortLabel,
      dimText: opt.getAttribute('data-dim') || `${w}×${h}`,
      href: opt.getAttribute('data-href') || dlPrimary.getAttribute('href') || '',
      variant: `${w}x${h}`,
    };
  };

  const applySelectedPreview = () => {
    const target = getSelectedTarget();
    const srcW = origW || target.w;
    const srcH = origH || target.h;
    const preview = resolveSizePreview({
      value: target.value,
      targetW: target.w,
      targetH: target.h,
      sourceW: srcW,
      sourceH: srcH,
      label: target.label,
    });
    setPreviewMode(preview.mode, {
      activeTab: preview.activeTab,
      aspectRatio: preview.aspectRatio,
      orientation: preview.orientation,
      posX: sizeSelect.selectedOptions[0]?.dataset.cropX,
    });
  };

  const syncPrimary = () => {
    const target = getSelectedTarget();
    const { dimPct, blurPx } = getStyleEffects();
    const hasStyle = dimPct > 0 || blurPx > 0;
    const needsCanvas = target.isCrop || hasStyle;
    const styleNote = [dimPct ? `Dim ${dimPct}%` : '', blurPx ? `Blur ${blurPx}px` : ''].filter(Boolean).join(', ');
    const scaleInfo = target.isCrop ? assessDownloadScale(srcW, srcH, target.w, target.h) : null;
    const scaleSuffix = scaleInfo?.badge ? ` · ${scaleInfo.badge}` : '';

    dlPrimary.dataset.mode = needsCanvas ? 'crop' : 'file';
    if (!needsCanvas && target.href) dlPrimary.setAttribute('href', target.href);
    if (dlDim) {
      dlDim.textContent = styleNote
        ? `${target.w}×${target.h} · ${styleNote}${scaleSuffix}`
        : `${target.dimText}${scaleSuffix}`;
    }

    if (bestHint) {
      const hintText = resolveDownloadHint({
        selectedValue: target.value,
        initialValue,
        initialReason,
        initialHint,
        isCrop: target.isCrop,
        sourceW: srcW,
        sourceH: srcH,
        targetW: target.w,
        targetH: target.h,
      });
      bestHint.textContent = hintText;
      bestHint.hidden = !hintText;
    }

    if (stickyDlLink) {
      stickyDlLink.dataset.mode = needsCanvas ? 'crop' : 'file';
      if (!needsCanvas && target.href) stickyDlLink.setAttribute('href', target.href);
    }

    if (lightboxMeta) {
      const baseTitle = lightboxMeta.getAttribute('data-title') || '';
      lightboxMeta.textContent = `${baseTitle} · ${target.w}×${target.h}${styleNote ? ` · ${styleNote}` : ''}${scaleSuffix}`;
    }
    if (lightboxDl) {
      lightboxDl.dataset.mode = needsCanvas ? 'crop' : 'file';
      lightboxDl.setAttribute('data-dl-variant', hasStyle ? `styled:${target.w}x${target.h}` : target.variant);
      if (!needsCanvas && target.href) lightboxDl.setAttribute('href', target.href);
      lightboxDl.textContent = hasStyle
        ? `Download Styled ${target.w}×${target.h}`
        : target.isCrop
          ? `Download ${target.w}×${target.h}`
          : `Download ${target.shortLabel}`;
    }

    if (dimDlBtn) {
      dimDlBtn.hidden = !hasStyle;
      dimDlBtn.textContent = `Download Styled JPG (${target.w}×${target.h})`;
    }
    if (dimResetBtn) dimResetBtn.hidden = !hasStyle;
  };
  syncDownloadControls = syncPrimary;

  let exporting = false;
  const runCanvasExport = async (trigger?: HTMLElement | null) => {
    if (exporting) return;
    const rawSrc = dlPrimary.getAttribute('data-src') || dimDlBtn?.getAttribute('data-src') || '';
    const src = sanitizeSafeUrl(rawSrc);
    const slug = sanitizeDownloadFilename(
      dlPrimary.getAttribute('data-slug') || dimDlBtn?.getAttribute('data-slug') || currentSlug || 'wallpaper',
      'wallpaper',
    );
    const trackSlug = dlPrimary.getAttribute('data-slug') || dimDlBtn?.getAttribute('data-slug') || currentSlug || '';
    if (!src) return;

    const target = getSelectedTarget();
    const cut = sizeSelect.selectedOptions[0]?.dataset;
    const cropX = Number(cut?.cropX ?? 50);
    const cropTrim = Number(cut?.cropTrim ?? 0);
    const { dimPct, blurPx } = getStyleEffects();
    const hasStyle = dimPct > 0 || blurPx > 0;
    const targetW = target.w;
    const targetH = target.h;

    exporting = true;
    dlPrimary.setAttribute('aria-busy', 'true');
    if (dlLabel) dlLabel.textContent = hasStyle ? 'Rendering styled…' : 'Preparing crop…';
    if (dimDlBtn) dimDlBtn.disabled = true;
    if (trigger && trigger !== dlPrimary) trigger.setAttribute('aria-busy', 'true');

    const canvas = document.createElement('canvas');
    const image = new Image();
    try {
      await yieldToMain();
      image.crossOrigin = 'anonymous';
      await new Promise<void>((res, rej) => {
        image.onload = () => res();
        image.onerror = () => rej(new Error('Image load failed'));
        image.src = src;
      });
      const dimCheck = validateDecodedImageDimensions(image.naturalWidth, image.naturalHeight);
      if (!dimCheck.ok) throw new Error(dimCheck.reason);
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('No 2d context');
      // Hand-picked cuts (Steam Deck) say which side to keep and how many bottom pixels to leave out.
      const { sx, sy, sw, sh } = computeCenterCoverCrop(image.naturalWidth, image.naturalHeight - cropTrim, targetW, targetH, cropX);
      if (blurPx > 0) {
        const r = Math.max(1, Math.round(blurPx * (targetW / 1200)));
        const pad = r * 2;
        paintWithFilter(ctx, `blur(${r}px)`, targetW, targetH, (p) =>
          p.drawImage(image, sx, sy, sw, sh, -pad, -pad, targetW + pad * 2, targetH + pad * 2),
        );
      } else {
        ctx.drawImage(image, sx, sy, sw, sh, 0, 0, targetW, targetH);
      }
      if (dimPct > 0) {
        ctx.fillStyle = `rgba(0,0,0,${(dimPct / 100).toFixed(2)})`;
        ctx.fillRect(0, 0, targetW, targetH);
      }
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
      if (!blob) throw new Error('No blob');
      const filename = `${slug}-${targetW}x${targetH}${dimPct ? `-dim${dimPct}` : ''}${blurPx ? `-blur${blurPx}` : ''}.jpg`;
      triggerSafeBlobDownload(blob, filename, 4000);
      if (trackSlug) trackHit(trackSlug, 'download', hasStyle ? `styled:${targetW}x${targetH}` : `crop:${targetW}x${targetH}`);
      if (pageTasteItem) trackLocalTaste(pageTasteItem, 'download');
      win.whToast?.(hasStyle ? `Downloaded styled ${targetW}×${targetH}` : `Downloaded ${targetW}×${targetH} crop`);
      const pdPanel = document.getElementById('post-dl-panel');
      if (pdPanel) pdPanel.hidden = false;
    } catch {
      win.whToast?.(hasStyle ? 'Could not export styled version' : 'Could not prepare crop');
    } finally {
      image.onload = null;
      image.onerror = null;
      image.src = '';
      releaseCanvas(canvas);
      exporting = false;
      dlPrimary.removeAttribute('aria-busy');
      if (dlLabel) dlLabel.textContent = 'Download';
      if (dimDlBtn) dimDlBtn.disabled = false;
      if (trigger && trigger !== dlPrimary) trigger.removeAttribute('aria-busy');
    }
  };

  sizeSelect.addEventListener('change', () => {
    syncPrimary();
    applySelectedPreview();
  });
  syncPrimary();

  stickyDlLink?.addEventListener('click', (e) => {
    if (dlPrimary.dataset.mode !== 'crop') {
      const slug = dlPrimary.getAttribute('data-slug') || currentSlug || '';
      const variant = getSelectedTarget().variant;
      if (pageTasteItem) trackLocalTaste(pageTasteItem, 'download');
      const fireHit = () => { if (slug) trackHit(slug, 'download', variant); };
      if (!handleCrossOriginDownload(stickyDlLink, e, fireHit)) fireHit();
      return;
    }
    e.preventDefault();
    void runCanvasExport(stickyDlLink);
  });

  lightboxDl?.addEventListener('click', (e) => {
    if (lightboxDl.dataset.mode === 'crop') {
      e.preventDefault();
      void runCanvasExport(lightboxDl);
      return;
    }
    const variant = lightboxDl.getAttribute('data-dl-variant') || 'original';
    if (pageTasteItem) trackLocalTaste(pageTasteItem, 'download');
    const fireHit = () => { if (currentSlug) trackHit(currentSlug, 'download', variant); };
    if (!handleCrossOriginDownload(lightboxDl, e, fireHit)) fireHit();
  });

  dimDlBtn?.addEventListener('click', () => {
    void runCanvasExport(dimDlBtn);
  });

  // Device buttons drive the (hidden) size list and live preview frame.
  const syncBtns = () => optBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dlValue === sizeSelect.value)));
  const autoDims = document.querySelector<HTMLElement>('[data-dl-value="crop:auto"] span');
  if (autoDims) {
    const autoScale = assessDownloadScale(srcW, srcH, screenW, screenH);
    autoDims.textContent = `${screenW}×${screenH}, cut to this device${autoScale.badge ? ` · ${autoScale.badge}` : ''}`;
  }
  optBtns.forEach((b) =>
    b.addEventListener('click', () => {
      sizeSelect.value = b.dataset.dlValue || sizeSelect.value;
      syncPrimary();
      syncBtns();
      applySelectedPreview();
    }),
  );
  syncBtns();

  dlPrimary.addEventListener('click', (e) => {
    if (dlPrimary.dataset.mode !== 'crop') {
      const slug = dlPrimary.getAttribute('data-slug') || currentSlug || '';
      const variant = getSelectedTarget().variant;
      if (pageTasteItem) trackLocalTaste(pageTasteItem, 'download');
      const fireHit = () => { if (slug) trackHit(slug, 'download', variant); };
      if (!handleCrossOriginDownload(dlPrimary, e, fireHit)) fireHit();
      return;
    }
    e.preventDefault();
    void runCanvasExport(dlPrimary);
  });
}

// Colors & Dim expandable panel toggle beneath the preview bar
const colorsToggle = document.getElementById('wp-colors-toggle') as HTMLButtonElement | null;
const colorsPanel = document.getElementById('wp-colors-panel');
colorsToggle?.addEventListener('click', () => {
  if (!colorsPanel) return;
  const nextOpen = colorsPanel.hidden;
  colorsPanel.hidden = !nextOpen;
  colorsToggle.setAttribute('aria-expanded', String(nextOpen));
});

// Extract 5 harmonious colors from preview image
const mainImg = document.getElementById('wp-main-img') as HTMLImageElement | null;
const paletteEl = document.getElementById('wp-palette');
const paletteSwatches = document.getElementById('wp-palette-swatches');
const paletteHint = document.getElementById('wp-palette-hint');

let paletteHintTimer = 0;
const bindSwatchClicks = () => {
  paletteSwatches?.querySelectorAll('.palette-chip').forEach((chip) => {
    if (chip.getAttribute('data-bound')) return;
    chip.setAttribute('data-bound', '1');
    chip.addEventListener('click', async () => {
      const hex = chip.getAttribute('data-hex');
      if (!hex) return;
      try {
        await navigator.clipboard.writeText(hex);
        win.whToast?.(`Copied ${hex}`);
        if (paletteHint) {
          paletteHint.textContent = `Copied ${hex}!`;
          if (paletteHintTimer) window.clearTimeout(paletteHintTimer);
          paletteHintTimer = window.setTimeout(() => {
            paletteHint.textContent = 'Click any swatch to copy hex';
            paletteHintTimer = 0;
          }, 1600);
        }
      } catch {}
    });
  });
};
bindSwatchClicks();

const extractPalette = () => {
  if (!mainImg || !paletteEl || !paletteSwatches || !mainImg.naturalWidth) return;
  const c = document.createElement('canvas');
  try {
    const size = 40;
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(mainImg, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    const buckets = new Map<string, number>();
    for (let i = 0; i < data.length; i += 4) {
      const r = Math.round(data[i] / 24) * 24;
      const g = Math.round(data[i + 1] / 24) * 24;
      const b = Math.round(data[i + 2] / 24) * 24;
      const key = `${Math.min(255, r)},${Math.min(255, g)},${Math.min(255, b)}`;
      buckets.set(key, (buckets.get(key) || 0) + 1);
    }

    const sorted = [...buckets.entries()]
      .map(([key, count]) => ({ rgb: key.split(',').map(Number), count }))
      .sort((a, b) => b.count - a.count);

    const picked: number[][] = [];
    for (const entry of sorted) {
      const tooClose = picked.some((p) => {
        const dr = p[0] - entry.rgb[0];
        const dg = p[1] - entry.rgb[1];
        const db = p[2] - entry.rgb[2];
        return Math.sqrt(dr * dr + dg * dg + db * db) < 42;
      });
      if (!tooClose) picked.push(entry.rgb);
      if (picked.length === 5) break;
    }

    if (picked.length < 2) return;
    const toHex = ([r, g, b]: number[]) =>
      '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

    paletteSwatches.innerHTML = picked
      .map((rgb) => {
        const hex = toHex(rgb);
        return `<button type="button" class="palette-chip" data-hex="${hex}" aria-label="Copy color ${hex}" title="Copy ${hex}"><span class="palette-dot" style="background:${hex}"></span><code>${hex}</code></button>`;
      })
      .join('');
    bindSwatchClicks();
    paletteEl.hidden = false;
  } catch {
    // Ignore CORS-tainted canvases.
  } finally {
    releaseCanvas(c);
  }
};

if (mainImg) {
  if (mainImg.complete) extractPalette();
  else mainImg.addEventListener('load', extractPalette, { once: true });
}

if (saveBtn) {
  const STORAGE_KEY = 'wh_saved_wallpapers_v1';
  const slug = saveBtn.getAttribute('data-slug');
  const labelEl = saveBtn.querySelector('.save-btn-label');

  const readSaved = (): string[] => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const syncSaveUi = () => {
    const isSaved = Boolean(slug && readSaved().includes(slug));
    saveBtn.classList.toggle('is-saved', isSaved);
    saveBtn.setAttribute('aria-pressed', String(isSaved));
    if (labelEl) labelEl.textContent = isSaved ? 'Saved' : 'Save';
  };

  saveBtn.addEventListener('click', () => {
    if (!slug) return;
    const list = readSaved();
    const wasSaved = list.includes(slug);
    const next = wasSaved ? list.filter((s) => s !== slug) : [slug, ...list];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      win.whToast?.('Could not update saved wallpapers');
      return;
    }
    syncSaveUi();
    if (!wasSaved) {
      trackHit(slug, 'save');
      if (pageTasteItem) trackLocalTaste(pageTasteItem, 'save');
    }
    window.dispatchEvent(new Event('wh-saved-updated'));
    win.whToast?.(wasSaved ? 'Removed from saved' : 'Saved to bookmarks');
  });

  syncSaveUi();
  window.addEventListener('wh-saved-updated', syncSaveUi);
  window.addEventListener('storage', syncSaveUi);
}

// After a download: one line on how to set the picture on this device (decided here, nothing is sent).
const setupHint = (): [string, string] | null => {
  const ua = navigator.userAgent;
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ipad || /iPhone|iPod/.test(ua)) {
    return [
      'The file is in Files › Downloads. Open it, tap Share › Save Image, then in Photos tap Share › Use as Wallpaper.',
      ipad ? '/guides/ipad/' : '/guides/iphone/',
    ];
  }
  if (/Android/.test(ua)) return ['Open it in your Gallery or Photos app and choose Set as wallpaper from the menu.', '/guides/android/'];
  if (document.querySelector('.dl-qr')) return ['This one is made for phones: scan the code above to get it on yours.', '/guides/lock-vs-home-screen/'];
  if (/Windows/.test(ua)) return ['In your Downloads folder, right-click the picture and choose Set as desktop background.', '/guides/windows-11/'];
  if (/Macintosh/.test(ua)) return ['In Finder, Control-click the file and choose Set Desktop Picture.', '/guides/macos/'];
  if (/CrOS/.test(ua)) return ['Chromebooks can use any picture from your Downloads folder.', '/guides/chromebook/'];
  return null;
};
const howto = document.getElementById('post-dl-howto');
const hint = howto && setupHint();
if (howto && hint) {
  const link = document.createElement('a');
  link.href = hint[1];
  link.textContent = 'Full steps';
  howto.append(`${hint[0]} `, link);
  howto.hidden = false;
}

// Post-download panel: setup line and "More like this"
const postDlPanel = document.getElementById('post-dl-panel');
const postDlClose = document.getElementById('post-dl-close');
document.querySelectorAll<HTMLElement>('[data-dl-trigger]').forEach((el) => {
  el.addEventListener('click', () => {
    if (el.dataset.mode === 'crop') return;
    if (postDlPanel) postDlPanel.hidden = false;
  });
});
postDlClose?.addEventListener('click', () => {
  if (postDlPanel) postDlPanel.hidden = true;
});

// Sticky mobile download bar: visible whenever the primary download button is outside the
// unobscured viewport (above the bottom mobile nav) and hidden while fullscreen lightbox is open.
const stickyBar = document.getElementById('sticky-mobile-dl');
const stickyTarget = dlPrimary || dlContainer;
if (stickyBar && stickyTarget && 'IntersectionObserver' in window) {
  let stickyTargetVisible = true;
  syncStickyBar = () => {
    stickyBar.hidden = stickyTargetVisible || Boolean(lightbox && !lightbox.hidden);
  };
  let io: IntersectionObserver | null = null;
  const observeSticky = () => {
    io?.disconnect();
    const bottomNav = document.querySelector<HTMLElement>('.mobile-tabbar');
    const navH = bottomNav ? Math.ceil(bottomNav.getBoundingClientRect().height) : 0;
    io = new IntersectionObserver(
      (entries) => {
        const e = entries[0];
        if (!e) return;
        stickyTargetVisible = e.isIntersecting;
        syncStickyBar();
      },
      { threshold: 0.1, rootMargin: navH > 0 ? `0px 0px -${navH}px 0px` : '0px' },
    );
    io.observe(stickyTarget);
  };
  observeSticky();
  window.addEventListener('orientationchange', observeSticky);
}

// Dim + Frost Blur sliders & styled JPG export
const syncStyledUi = () => {
  const { dimPct, blurPx } = getStyleEffects();
  if (dimVeil) dimVeil.style.opacity = String(dimPct / 100);
  if (dimOut) dimOut.textContent = `${dimPct}%`;
  if (mainImg) mainImg.style.filter = blurPx > 0 ? `blur(${blurPx}px)` : '';
  if (blurOut) blurOut.textContent = `${blurPx}px`;
  syncDownloadControls();
};
dimRange?.addEventListener('input', syncStyledUi);
blurRange?.addEventListener('input', syncStyledUi);
dimResetBtn?.addEventListener('click', () => {
  if (dimRange) dimRange.value = '0';
  if (blurRange) blurRange.value = '0';
  syncStyledUi();
});

zoomBtn?.addEventListener('click', () => {
  const full = zoomBtn.dataset.original;
  if (!full) return;
  openPixelPreview([{
    name: 'Original download',
    load: async () => {
      const response = await fetch(full);
      if (!response.ok) return null;
      return response.blob();
    },
  }]);
});

// Pin as site header backdrop
const pinBgBtn = document.getElementById('wp-pin-backdrop');
pinBgBtn?.addEventListener('click', () => {
  const thumb = pinBgBtn.getAttribute('data-thumb');
  const header = document.querySelector<HTMLElement>('.site-header');
  if (!header || !thumb) return;
  const active = pinBgBtn.getAttribute('aria-pressed') !== 'true';
  pinBgBtn.setAttribute('aria-pressed', String(active));
  pinBgBtn.classList.toggle('is-saved', active);
  header.classList.toggle('is-backdrop-pinned', active);
  if (active) header.style.setProperty('--header-backdrop', `url("${thumb}")`);
  else header.style.removeProperty('--header-backdrop');
  win.whToast?.(active ? 'Pinned as header backdrop' : 'Header backdrop cleared');
});

// AMOLED True Black % fallback (runs only when SSR amoled-scores.json had no entry)
const amoledEl = document.getElementById('wp-amoled-pct');
if (amoledEl && amoledEl.hidden && mainImg) {
  const measureBlack = () => {
    const c = document.createElement('canvas');
    try {
      c.width = 48;
      c.height = 48;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(mainImg, 0, 0, 48, 48);
      const data = ctx.getImageData(0, 0, 48, 48).data;
      let trueBlack = 0;
      const total = data.length / 4;
      const lumaLimit = 0.03 * 255;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if ((r === 0 && g === 0 && b === 0) || 0.2126 * r + 0.7152 * g + 0.0722 * b < lumaLimit) {
          trueBlack++;
        }
      }
      const tb = Math.round((trueBlack / total) * 100);
      if (tb < 20) return;
      const save = Math.min(60, Math.round(tb * 0.6));
      amoledEl.textContent = `${tb}% True Black · ~${save}% OLED battery saver`;
      amoledEl.hidden = false;
      if (amoledEl.previousElementSibling) (amoledEl.previousElementSibling as HTMLElement).hidden = false;
    } catch {
      // Stays hidden if image pixels cannot be read.
    } finally {
      releaseCanvas(c);
    }
  };
  if (mainImg.complete && mainImg.naturalWidth) measureBlack();
  else mainImg.addEventListener('load', measureBlack, { once: true });
}

// Keyboard shortcut D = Download recommended size
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    (e.target instanceof HTMLElement && e.target.isContentEditable) ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    hasOpenModal() ||
    (lightbox && !lightbox.hidden)
  ) return;
  if (e.key.toLowerCase() === 'd') {
    const primaryDl = document.getElementById('wp-dl-primary') as HTMLAnchorElement | null;
    if (primaryDl) {
      e.preventDefault();
      primaryDl.click();
    }
  }
});

const titleCaseCat = (s: string) => s.replace(/(^|[-\s])\w/g, (m) => m.toUpperCase()).replace(/-/g, ' ');

const renderCardHtml = (w: SearchIndexItem) => {
  const safeColor = safeHex(w.color);
  const pw = Math.min(600, w.width || 600);
  const ph = Math.max(1, Math.round((pw * (w.height || 400)) / Math.max(1, w.width || 600)));
  const rows = Math.ceil((200 * (w.height || 400)) / Math.max(1, w.width || 600));
  const tier = w.tier ? `<span class="card-badges" aria-hidden="true"><span class="badge badge-res">${escapeHtml(w.tier)}</span></span>` : '';
  const slugEnc = encodeURIComponent(w.slug);
  const safeThumb = sanitizeSafeUrl(w.thumb);
  const safeDl = w.dl ? (w.dl.includes('/') ? sanitizeSafeUrl(w.dl) : w.dl) : '';
  const dlAttr = safeDl ? ` data-qp-dl="${escapeHtml(safeDl)}" data-qp-dim="${escapeHtml(quickDownloadSize(w))}"` : '';
  return `<article class="card" style="background:${safeColor};--r:${rows}">
    <a class="card-link" href="/wallpaper/${slugEnc}/" aria-label="${escapeHtml(w.title)}">
      <img class="card-img is-loaded" src="${escapeHtml(safeThumb)}" alt="${escapeHtml(w.title)}" width="${pw}" height="${ph}" loading="lazy" decoding="async" />
      ${tier}
      <span class="card-overlay"><span class="card-title">${escapeHtml(w.title)}</span><span class="card-sub">${escapeHtml(titleCaseCat(w.category))} · ${w.width}×${w.height}</span></span>
    </a>
    <button type="button" class="card-preview-btn" data-quick-preview${dlAttr} aria-label="Quick preview" title="Quick preview"><svg width="15" height="15" aria-hidden="true"><use href="#ic-eye" /></svg></button>
    <button type="button" class="card-save-btn" data-quick-save="${escapeHtml(w.slug)}" aria-pressed="false" aria-label="Save wallpaper" title="Save to bookmarks"><svg width="15" height="15" fill="none" aria-hidden="true"><use href="#ic-bookmark" /></svg></button>
  </article>`;
};

// Smart Next -> anti-loop: swap Next link to the first unvisited similar wallpaper if #1 was recently viewed,
// while excluding the Previous link slug so Previous and Next never point to the same wallpaper.
const nextLinkEl = document.getElementById('wp-next-link') as HTMLAnchorElement | null;
if (nextLinkEl && currentSlug) {
  try {
    const prevLinkEl = document.getElementById('wp-prev-link') as HTMLAnchorElement | null;
    const prevHrefMatch = prevLinkEl?.getAttribute('href')?.match(/^\/wallpaper\/([^/?#]+)\/?$/);
    const prevSlug =
      prevLinkEl?.getAttribute('data-prev-slug') ||
      (prevHrefMatch ? decodeURIComponent(prevHrefMatch[1]) : null);
    const rawQueue = nextLinkEl.getAttribute('data-next-queue');
    const queue: NextQueueItem[] = rawQueue ? JSON.parse(rawQueue) : [];
    const recentRaw = JSON.parse(localStorage.getItem('wh_recent_wallpapers_v1') || '[]');
    const recentSlugs: string[] = Array.isArray(recentRaw) ? recentRaw.filter((s: unknown): s is string => typeof s === 'string') : [];
    const chosenSlug = pickUnvisitedNextSlug(
      queue.map((q) => q.slug),
      recentSlugs,
      currentSlug,
      prevSlug,
    );
    const chosen = chosenSlug ? queue.find((q) => q.slug === chosenSlug) : null;
    if (chosen) {
      const nextHref = `/wallpaper/${encodeURIComponent(chosen.slug)}/`;
      nextLinkEl.setAttribute('href', nextHref);
      const titleEl = nextLinkEl.querySelector('.wp-pager-title');
      if (titleEl) titleEl.textContent = chosen.title;
      const thumbEl = nextLinkEl.querySelector<HTMLImageElement>('.wp-pager-thumb');
      if (thumbEl) thumbEl.src = chosen.thumb;
      const postDlNext = document.getElementById('post-dl-next-link') as HTMLAnchorElement | null;
      if (postDlNext) postDlNext.setAttribute('href', nextHref);
    }
  } catch {}
}

// Keep exploring: contextual pills (Similar / Same palette / Context / Surprise me) + Load more similar
const exploreSec = document.getElementById('keep-exploring');
const exploreGrid = document.getElementById('wp-explore-grid');
const exploreMoreBtn = document.getElementById('wp-explore-more') as HTMLButtonElement | null;
const exploreCountEl = document.getElementById('wp-explore-count');
const surpriseBtn = document.getElementById('wp-surprise-btn') as HTMLButtonElement | null;

if (exploreSec && exploreGrid) {
  try {
    const cfg: ExploreConfig = JSON.parse(exploreSec.getAttribute('data-explore-config') || '{}');
    const initialHtml = exploreGrid.innerHTML;
    const initialMoreHidden = exploreMoreBtn ? exploreMoreBtn.hidden : true;
    const exploreTabs = Array.from(exploreSec.querySelectorAll<HTMLButtonElement>('[data-explore-tab]'));
    let activeTab: 'similar' | 'palette' | 'context' = 'similar';
    let exploreSeq = 0;
    const renderedSlugs = new Set<string>(cfg.initialSlugs || []);
    const rankedCache: Partial<Record<'similar' | 'palette' | 'context', SearchIndexItem[]>> = {};

    const syncCountAndBtn = (totalAvailable?: number) => {
      if (exploreCountEl) exploreCountEl.textContent = `${renderedSlugs.size} shown`;
      if (exploreMoreBtn) {
        exploreMoreBtn.textContent = activeTab === 'similar' ? 'Load more similar' : 'Load more';
        if (typeof totalAvailable === 'number') {
          exploreMoreBtn.hidden = renderedSlugs.size >= totalAvailable;
        }
      }
    };

    const getTabPool = async (tab: 'similar' | 'palette' | 'context'): Promise<SearchIndexItem[]> => {
      if (rankedCache[tab]) return rankedCache[tab]!;
      const all = await fetchSearchIndex();
      const exclude = [cfg.slug, ...(cfg.excludeQuick || [])];
      let list: SearchIndexItem[];
      if (tab === 'palette') {
        list = rankSamePaletteWallpapers(cfg, all, { excludeSlugs: exclude });
      } else if (tab === 'context') {
        const filtered = all.filter((cand) => matchesContextPill(cfg, cand, cfg.contextPill));
        list = rankSimilarWallpapers(cfg, filtered, { excludeSlugs: exclude });
      } else {
        list = rankSimilarWallpapers(cfg, all, { excludeSlugs: exclude });
      }
      if (all.length > 0) rankedCache[tab] = list;
      return list;
    };

    const appendNextBatch = async (tab: 'similar' | 'palette' | 'context', reset = false, seq = ++exploreSeq) => {
      if (exploreMoreBtn) {
        exploreMoreBtn.disabled = true;
        exploreMoreBtn.setAttribute('aria-busy', 'true');
      }
      try {
        const pool = await getTabPool(tab);
        if (seq !== exploreSeq || tab !== activeTab) return;
        if (reset) {
          renderedSlugs.clear();
          exploreGrid.innerHTML = '';
        }
        const nextBatch = pool.filter((w) => !renderedSlugs.has(w.slug)).slice(0, 12);
        if (nextBatch.length > 0) {
          exploreGrid.insertAdjacentHTML('beforeend', nextBatch.map(renderCardHtml).join(''));
          nextBatch.forEach((w) => renderedSlugs.add(w.slug));
          window.dispatchEvent(new Event('wh-saved-updated'));
        } else if (reset && renderedSlugs.size === 0) {
          exploreGrid.innerHTML = '<p class="muted">No matching wallpapers found for this view.</p>';
        }
        syncCountAndBtn(pool.length);
      } catch {
        if (seq !== exploreSeq || tab !== activeTab) return;
        win.whToast?.('Could not load more wallpapers. Please try again.');
      } finally {
        if (seq === exploreSeq && exploreMoreBtn) {
          exploreMoreBtn.disabled = false;
          exploreMoreBtn.removeAttribute('aria-busy');
        }
      }
    };

    exploreTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = (btn.getAttribute('data-explore-tab') || 'similar') as 'similar' | 'palette' | 'context';
        if (nextTab === activeTab) return;
        activeTab = nextTab;
        const seq = ++exploreSeq;
        exploreTabs.forEach((b) => {
          const on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', String(on));
        });
        if (nextTab === 'similar') {
          exploreGrid.innerHTML = initialHtml;
          renderedSlugs.clear();
          (cfg.initialSlugs || []).forEach((s) => renderedSlugs.add(s));
          if (exploreMoreBtn) {
            exploreMoreBtn.hidden = initialMoreHidden;
            exploreMoreBtn.disabled = false;
            exploreMoreBtn.removeAttribute('aria-busy');
          }
          syncCountAndBtn();
          window.dispatchEvent(new Event('wh-saved-updated'));
          return;
        }
        void appendNextBatch(nextTab, true, seq);
      });
    });

    exploreMoreBtn?.addEventListener('click', () => {
      if (exploreMoreBtn.disabled) return;
      void appendNextBatch(activeTab, false, ++exploreSeq);
    });

    surpriseBtn?.addEventListener('click', async () => {
      if (surpriseBtn.disabled) return;
      surpriseBtn.disabled = true;
      try {
        const all = await fetchSearchIndex();
        let recentSet = new Set<string>();
        try {
          const raw = JSON.parse(localStorage.getItem('wh_recent_wallpapers_v1') || '[]');
          if (Array.isArray(raw)) recentSet = new Set(raw.filter((s: unknown): s is string => typeof s === 'string'));
        } catch {}
        const cfgIsMangaInk = isMangaInkWallpaper(cfg);
        const cfgExcluded = isExcludedFromHome(cfg);
        const isolated = all.filter((w) => {
          if (w.slug === cfg.slug) return false;
          if (isMotivationItem(w) !== cfg.isMotivation) return false;
          if (cfgIsMangaInk) return true;
          if (isMangaInkWallpaper(w)) return false;
          if (!cfgExcluded && isExcludedFromHome(w)) return false;
          return true;
        });
        const mangaPeers = cfgIsMangaInk ? isolated.filter((w) => isMangaInkWallpaper(w)) : [];
        const nicheScoped = cfgIsMangaInk && mangaPeers.length >= 4 ? mangaPeers : isolated;
        const sameOrient = nicheScoped.filter((w) => w.orientation === cfg.orientation);
        const basePool = sameOrient.length >= 4 ? sameOrient : nicheScoped;
        const unseen = basePool.filter((w) => !recentSet.has(w.slug));
        const finalPool = unseen.length > 0 ? unseen : basePool;
        if (finalPool.length > 0) {
          const pick = finalPool[Math.floor(Math.random() * finalPool.length)];
          window.location.href = `/wallpaper/${encodeURIComponent(pick.slug)}/`;
          return;
        }
      } catch {
        win.whToast?.('Could not pick a wallpaper right now. Please try again.');
      }
      surpriseBtn.disabled = false;
    });
  } catch {}
}

// Recently viewed section (last 4 viewed wallpapers)
const recSec = document.getElementById('wp-recent-section');
const recGrid = document.getElementById('wp-recent-grid');
if (recSec && recGrid) {
  const curSlug = recGrid.getAttribute('data-current-slug') || '';
  try {
    const raw = JSON.parse(localStorage.getItem('wh_recent_wallpapers_v1') || '[]');
    const others: string[] = (Array.isArray(raw) ? raw : []).filter((s: unknown) => typeof s === 'string' && s && s !== curSlug).slice(0, 4);
    if (others.length > 0) {
      fetchSearchIndex()
        .then((all: SearchIndexItem[]) => {
          const bySlug = new Map(all.map((w) => [w.slug, w]));
          const items = others.map((s) => bySlug.get(s)).filter((w): w is SearchIndexItem => Boolean(w));
          if (!items.length) return;
          recGrid.innerHTML = items.map(renderCardHtml).join('');
          recSec.hidden = false;
          window.dispatchEvent(new Event('wh-saved-updated'));
        })
        .catch(() => {});
    }
  } catch {}
}

const setupEntry = document.querySelector('[data-setup-entry]');
setupEntry?.dispatchEvent(
  new CustomEvent('setup-source', {
    detail: {
      load: () => import('./live-setup'),
      read: () => ({
        image: mainImg,
        title: mainImg?.alt,
        mode: frame?.dataset.mode,
        os: frame?.dataset.desktopOs,
        w: origW,
        h: origH,
        aspect: frame?.style.getPropertyValue('--crop-ar'),
        position: mainImg?.style.objectPosition,
      }),
      allowed: () => false,
    },
  }),
);
