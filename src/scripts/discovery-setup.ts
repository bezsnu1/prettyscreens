import { getCanonicalToolName } from '../lib/tool-list.ts';
import {
  sanitizeDownloadFilename,
  sanitizeSafeUrl,
  triggerSafeBlobDownload,
  validateDecodedImageDimensions,
} from '../lib/tool-hardening.ts';
import { isMotivationItem } from '../lib/wallpaper-predicates.mjs';
import { trackHit } from './shared.ts';

export const DISCOVERY_COPY = {
  loading: 'Loading screen preview…',
  previewError: 'Couldn’t load the preview.',
  downloadError: 'Couldn’t download the wallpaper.',
  retry: 'Try again.',
  note: 'Preview adjustments won’t change the download.',
  fallbackDownload: 'Download wallpaper',
  detailsFallback: 'View wallpaper details',
} as const;

export interface DiscoveryToolTarget {
  route: string;
  name: string;
  label: string;
  href: string;
}

export type DiscoveryDownloadSpec =
  | {
      kind: 'download';
      url: string;
      label: string;
      variant: string;
      filename: string;
    }
  | {
      kind: 'details';
      url: string;
      label: typeof DISCOVERY_COPY.detailsFallback;
    };

const ALLOWED_MEDIA_HOSTS = new Set(['img.prettyscreens.com', 'prettyscreens.com', 'www.prettyscreens.com']);
const NON_DOWNLOAD_ASSET_RE = /(?:^|\/)(?:thumb|preview|detail-2400|hero-\d+)\.(?:webp|avif)$/i;
const DIALOG_FOCUSABLE_SEL =
  'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]):not([type="radio"]), input[type="radio"]:checked:not([disabled]), [tabindex]:not([tabindex="-1"])';
const BACKGROUND_SHORTCUT_RE = /^[pisdjkfr?\/]$/i;

export type ResolvedDiscoverMode = 'foryou' | 'latest' | 'portrait' | 'landscape';

function parseDiscoverModePart(params: URLSearchParams): ResolvedDiscoverMode | null {
  const orient = (params.get('orient') || '').toLowerCase().trim();
  if (orient === 'portrait' || orient === 'landscape') return orient;
  const modeParam = (params.get('mode') || '').toLowerCase().trim();
  if (modeParam === 'latest') return 'latest';
  return null;
}

/**
 * Resolve initial /discover/ feed mode (FIX-06B):
 * - Fragment (#hash) takes precedence over query (?search) for the orient / mode=latest pair.
 * - Within the same URL part, an explicit valid orientation (portrait/landscape) wins over mode=latest.
 */
export function resolveDiscoverMode(loc: Pick<URL, 'search' | 'hash'>): ResolvedDiscoverMode {
  const rawHash = loc.hash ? (loc.hash.startsWith('#') ? loc.hash.slice(1) : loc.hash) : '';
  if (rawHash && rawHash.includes('=')) {
    const hashMode = parseDiscoverModePart(new URLSearchParams(rawHash));
    if (hashMode) return hashMode;
  }
  const rawSearch = loc.search ? (loc.search.startsWith('?') ? loc.search.slice(1) : loc.search) : '';
  if (rawSearch) {
    const queryMode = parseDiscoverModePart(new URLSearchParams(rawSearch));
    if (queryMode) return queryMode;
  }
  return 'foryou';
}

/** Pick the matching editor/splitter tool from the original wallpaper's aspect ratio r = width / height. */
export function selectDiscoveryTool(width: number, height: number, slug: string): DiscoveryToolTarget {
  const safeSlug = encodeURIComponent(String(slug || '').trim());
  const ratio = Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0 ? width / height : 1;
  let route: string;
  if (ratio < 1) route = '/tools/lock-screen-preview/';
  else if (ratio >= 4.4) route = '/tools/triple-monitor-splitter/';
  else if (ratio >= 3) route = '/tools/dual-monitor-splitter/';
  else route = '/create/';
  const name = getCanonicalToolName(route);
  return {
    route,
    name,
    label: `Open in ${name}`,
    href: `${route}#bg=${safeSlug}`,
  };
}

export function isSafeDiscoveryItem(
  item: { category?: string; tags?: readonly string[] } | null | undefined,
): boolean {
  if (!item) return false;
  return !isMotivationItem(item);
}

function resolveBaseOrigin(baseHref?: string): string {
  if (baseHref) {
    try {
      return new URL(baseHref).origin;
    } catch {
      return 'https://prettyscreens.com';
    }
  }
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    return window.location.origin;
  }
  return 'https://prettyscreens.com';
}

export function isAllowedMediaUrl(rawUrl: string | undefined | null, baseHref?: string): boolean {
  const clean = sanitizeSafeUrl(rawUrl);
  if (!clean) return false;
  if (clean.startsWith('/')) return !clean.startsWith('//');
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (ALLOWED_MEDIA_HOSTS.has(parsed.hostname.toLowerCase())) return true;
    return parsed.origin === resolveBaseOrigin(baseHref);
  } catch {
    return false;
  }
}

export function resolveSafePreviewUrl(rawUrl: string | undefined | null, baseHref?: string): string {
  const clean = sanitizeSafeUrl(rawUrl);
  if (!clean || !isAllowedMediaUrl(clean, baseHref)) return '';
  return clean;
}

/** Validate a downloadable wallpaper URL; never permit thumbnails or preview assets as JPG substitutes. */
export function resolveSafeDownloadUrl(rawUrl: string | undefined | null, baseHref?: string): string {
  const clean = sanitizeSafeUrl(rawUrl);
  if (!clean || !isAllowedMediaUrl(clean, baseHref)) return '';
  try {
    const parsed = new URL(clean, resolveBaseOrigin(baseHref));
    if (NON_DOWNLOAD_ASSET_RE.test(parsed.pathname)) return '';
    return clean;
  } catch {
    return '';
  }
}

/** Resolve search-index item.dl relative to item.thumb without ever falling back to thumb.webp or preview.webp. */
export function resolveSearchDownloadUrl(
  thumb: string | undefined | null,
  dl: string | undefined | null,
  baseHref?: string,
): string {
  const rawDl = String(dl ?? '').trim();
  if (!rawDl) return '';
  if (rawDl.startsWith('/') || /^https?:\/\//i.test(rawDl)) {
    return resolveSafeDownloadUrl(rawDl, baseHref);
  }
  if (rawDl.includes('..') || rawDl.includes('\\') || /^[a-z]+:/i.test(rawDl)) return '';
  const safeThumb = resolveSafePreviewUrl(thumb, baseHref);
  if (!safeThumb) return '';
  try {
    if (safeThumb.startsWith('/')) {
      const base = resolveBaseOrigin(baseHref);
      const resolved = new URL(rawDl, new URL(safeThumb, base));
      if (resolved.origin !== base) return '';
      return resolveSafeDownloadUrl(resolved.pathname + resolved.search, baseHref);
    }
    const resolved = new URL(rawDl, safeThumb);
    return resolveSafeDownloadUrl(resolved.href, baseHref);
  } catch {
    return '';
  }
}

function deriveDownloadFilename(url: string, slug: string, baseHref?: string): string {
  try {
    const parsed = new URL(url, resolveBaseOrigin(baseHref));
    const rawName = parsed.pathname.split('/').pop() || '';
    const decoded = (() => {
      try {
        return decodeURIComponent(rawName);
      } catch {
        return rawName;
      }
    })();
    const cleaned = decoded.replace(/[\u0000-\u001F\u007F/\\]+/g, '-').trim();
    if (cleaned && /\.[a-z0-9]{2,5}$/i.test(cleaned)) return cleaned;
  } catch {}
  return `${sanitizeDownloadFilename(slug, 'wallpaper')}.jpg`;
}

export function buildDownloadSpec(opts: {
  slug: string;
  url: string | undefined | null;
  width?: number;
  height?: number;
  baseHref?: string;
}): DiscoveryDownloadSpec {
  const safeUrl = resolveSafeDownloadUrl(opts.url, opts.baseHref);
  if (!safeUrl) {
    return {
      kind: 'details',
      url: `/wallpaper/${encodeURIComponent(opts.slug)}/`,
      label: DISCOVERY_COPY.detailsFallback,
    };
  }
  const hasDims =
    typeof opts.width === 'number' &&
    typeof opts.height === 'number' &&
    Number.isFinite(opts.width) &&
    Number.isFinite(opts.height) &&
    opts.width > 0 &&
    opts.height > 0;
  const w = hasDims ? Math.round(opts.width!) : 0;
  const h = hasDims ? Math.round(opts.height!) : 0;
  return {
    kind: 'download',
    url: safeUrl,
    label: hasDims ? `Download ${w}×${h} px` : DISCOVERY_COPY.fallbackDownload,
    variant: hasDims ? `${w}x${h}` : 'original',
    filename: deriveDownloadFilename(safeUrl, opts.slug, opts.baseHref),
  };
}

export type DialogKeyAction = 'pass' | 'stop' | 'stop-and-prevent';

export function shouldBlockDialogKey(
  e: { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
  targetTag = '',
  targetType = '',
): DialogKeyAction {
  const k = e.key || '';
  if (k === 'Escape') return 'pass';
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'k') return 'stop-and-prevent';
  if (e.ctrlKey || e.metaKey || e.altKey) return 'pass';
  const tag = targetTag.toUpperCase();
  const type = targetType.toLowerCase();
  if (/^Arrow(Up|Down|Left|Right)$/.test(k)) {
    if (tag === 'SELECT' || (tag === 'INPUT' && (type === 'range' || type === 'radio'))) {
      return 'stop';
    }
    return 'stop';
  }
  if (k === 'PageUp' || k === 'PageDown') return 'stop';
  if (k === ' ') return 'stop';
  if (BACKGROUND_SHORTCUT_RE.test(k)) return 'stop-and-prevent';
  return 'pass';
}

export interface DiscoverySetupRequest {
  slug: string;
  title: string;
  category?: string;
  tags?: readonly string[];
  width: number;
  height: number;
  previewUrl: string;
  existingImage?: HTMLImageElement | null;
  downloadUrl?: string | null;
  downloadWidth?: number;
  downloadHeight?: number;
  trigger: HTMLButtonElement;
  onDownloadSuccess?: () => void;
}

export interface DiscoverySetupControllerOptions {
  statusHost: HTMLElement | null;
  onStateChange?: (active: boolean) => void;
  getFallbackFocus?: () => HTMLElement | null;
  loadLiveSetup?: () => Promise<typeof import('./live-setup')>;
  loadStyles?: () => Promise<string>;
}

const isVisibleFocusable = (el: HTMLElement): boolean => {
  if (el.closest('[hidden]')) return false;
  if (el.offsetWidth <= 0 || el.offsetHeight <= 0) return false;
  try {
    return getComputedStyle(el).visibility !== 'hidden';
  } catch {
    return true;
  }
};

async function loadPreviewImage(
  previewUrl: string,
  existingImage?: HTMLImageElement | null,
): Promise<HTMLImageElement> {
  if (
    existingImage &&
    existingImage.complete &&
    existingImage.naturalWidth > 0 &&
    existingImage.naturalHeight > 0 &&
    existingImage.crossOrigin === 'anonymous'
  ) {
    if (typeof existingImage.decode === 'function') {
      await existingImage.decode();
    }
    const check = validateDecodedImageDimensions(existingImage.naturalWidth, existingImage.naturalHeight);
    if (check.ok) return existingImage;
  }

  const safeUrl = resolveSafePreviewUrl(previewUrl);
  if (!safeUrl) throw new Error('Unsafe preview URL');

  const im = new Image();
  im.crossOrigin = 'anonymous';
  try {
    await new Promise<void>((resolve, reject) => {
      im.onload = () => resolve();
      im.onerror = () => reject(new Error('Preview image failed to load'));
      im.src = safeUrl;
    });
    if (typeof im.decode === 'function') {
      await im.decode();
    }
    const check = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
    if (!check.ok || im.naturalWidth <= 0 || im.naturalHeight <= 0) {
      throw new Error('Invalid preview dimensions');
    }
    return im;
  } finally {
    im.onload = null;
    im.onerror = null;
  }
}

function buildActionsMarkup(download: DiscoveryDownloadSpec, tool: DiscoveryToolTarget): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = 'ds-actions';
  wrap.setAttribute('data-ds-actions', '');

  const row = document.createElement('div');
  row.className = 'ds-actions-row';

  const primary = document.createElement('a');
  primary.className = 'ds-btn ds-btn-primary';
  primary.href = download.url;
  if (download.kind === 'download') {
    primary.setAttribute('download', download.filename);
    primary.setAttribute('data-ds-download', '');
    primary.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.5v10.5"/><path d="m7.75 11.25 4.25 4.25 4.25-4.25"/><path d="M5.5 19.5h13"/></svg>';
    const span = document.createElement('span');
    span.textContent = download.label;
    primary.append(span);
  } else {
    primary.setAttribute('data-ds-details', '');
    primary.textContent = download.label;
  }

  const secondary = document.createElement('a');
  secondary.className = 'ds-btn ds-btn-secondary';
  secondary.href = tool.href;
  secondary.setAttribute('data-ds-tool', '');
  secondary.textContent = tool.label;

  row.append(primary, secondary);

  const note = document.createElement('p');
  note.className = 'ds-note';
  note.textContent = DISCOVERY_COPY.note;

  const alertBox = document.createElement('div');
  alertBox.className = 'ds-alert';
  alertBox.setAttribute('data-ds-alert', '');
  alertBox.setAttribute('role', 'alert');
  alertBox.hidden = true;

  wrap.append(row, note, alertBox);
  return wrap;
}

export function createDiscoverySetupController(options: DiscoverySetupControllerOptions) {
  const { statusHost, onStateChange, getFallbackFocus } = options;
  const loadLiveSetup = options.loadLiveSetup ?? (() => import('./live-setup'));
  const loadStyles =
    options.loadStyles ?? (() => import('../styles/discovery-setup.css?inline').then((m) => m.default));

  let pendingSeq = 0;
  let pendingTrigger: HTMLButtonElement | null = null;
  let pendingTimer = 0;
  let pendingKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  let openDialog: HTMLDialogElement | null = null;

  const isActive = () => Boolean(pendingTrigger || (openDialog && openDialog.open && openDialog.isConnected));

  const notifyState = () => {
    onStateChange?.(isActive());
  };

  const clearStatus = () => {
    if (!statusHost) return;
    statusHost.hidden = true;
    statusHost.removeAttribute('role');
    statusHost.replaceChildren();
  };

  const showLoadingStatus = () => {
    if (!statusHost) return;
    statusHost.setAttribute('role', 'status');
    statusHost.setAttribute('aria-live', 'polite');
    statusHost.replaceChildren();
    const text = document.createElement('span');
    text.textContent = DISCOVERY_COPY.loading;
    statusHost.append(text);
    statusHost.hidden = false;
  };

  const showLoadAlert = (retryFn: () => void) => {
    if (!statusHost) return;
    statusHost.setAttribute('role', 'alert');
    statusHost.removeAttribute('aria-live');
    statusHost.replaceChildren();
    const text = document.createElement('span');
    text.textContent = DISCOVERY_COPY.previewError;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'ds-float-retry';
    retry.textContent = DISCOVERY_COPY.retry;
    retry.onclick = () => {
      clearStatus();
      retryFn();
    };
    statusHost.append(text, retry);
    statusHost.hidden = false;
  };

  const clearPendingState = (keepStatus = false) => {
    window.clearTimeout(pendingTimer);
    pendingTimer = 0;
    if (pendingKeyHandler) {
      window.removeEventListener('keydown', pendingKeyHandler, true);
      pendingKeyHandler = null;
    }
    if (pendingTrigger) {
      delete pendingTrigger.dataset.setupBusy;
      pendingTrigger.removeAttribute('aria-busy');
      pendingTrigger = null;
    }
    if (!keepStatus) clearStatus();
    notifyState();
  };

  const cancelPending = (restoreFocus = false) => {
    const prevTrigger = pendingTrigger;
    pendingSeq += 1;
    clearPendingState(false);
    if (restoreFocus && prevTrigger?.isConnected) {
      prevTrigger.focus({ preventScroll: true });
    }
  };

  const open = async (req: DiscoverySetupRequest) => {
    if (!isSafeDiscoveryItem(req) || !req.slug) return;
    if (pendingTrigger || openDialog?.open || document.querySelector('dialog[data-live-setup][open]')) return;

    const trigger = req.trigger;
    const seq = ++pendingSeq;
    pendingTrigger = trigger;
    trigger.dataset.setupBusy = '1';
    trigger.setAttribute('aria-busy', 'true');
    showLoadingStatus();
    notifyState();

    const onPendingKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        cancelPending(true);
        return;
      }
      const action = shouldBlockDialogKey(e);
      if (action === 'stop-and-prevent') {
        e.preventDefault();
        e.stopImmediatePropagation();
      } else if (action === 'stop') {
        e.stopImmediatePropagation();
      }
    };
    pendingKeyHandler = onPendingKeydown;
    window.addEventListener('keydown', onPendingKeydown, true);

    const fail = () => {
      if (seq !== pendingSeq) return;
      pendingSeq += 1;
      clearPendingState(true);
      showLoadAlert(() => {
        if (trigger.isConnected) void open(req);
      });
    };

    pendingTimer = window.setTimeout(fail, 15_000);

    try {
      const [mod, cssText, image] = await Promise.all([
        loadLiveSetup(),
        loadStyles(),
        loadPreviewImage(req.previewUrl, req.existingImage),
      ]);
      if (seq !== pendingSeq || !trigger.isConnected) return;

      clearPendingState(false);

      const dlSpec = buildDownloadSpec({
        slug: req.slug,
        url: req.downloadUrl,
        width: req.downloadWidth,
        height: req.downloadHeight,
      });
      const tool = selectDiscoveryTool(req.width, req.height, req.slug);

      let dlgRef: HTMLDialogElement | null = null;
      const dlAbort = new AbortController();

      const onDialogKeydown = (e: KeyboardEvent) => {
        const dlg = dlgRef;
        if (!dlg || !dlg.open || !dlg.isConnected) return;
        if (e.key === 'Escape') return;
        if (e.key === 'Tab') {
          e.stopImmediatePropagation();
          const all = Array.from(dlg.querySelectorAll<HTMLElement>(DIALOG_FOCUSABLE_SEL)).filter(isVisibleFocusable);
          if (!all.length) return;
          const active = document.activeElement as HTMLElement | null;
          if (!active || !dlg.contains(active)) {
            e.preventDefault();
            (e.shiftKey ? all[all.length - 1] : all[0]).focus();
          } else if (e.shiftKey && active === all[0]) {
            e.preventDefault();
            all[all.length - 1].focus();
          } else if (!e.shiftKey && active === all[all.length - 1]) {
            e.preventDefault();
            all[0].focus();
          }
          return;
        }
        const activeEl = document.activeElement as HTMLInputElement | null;
        const action = shouldBlockDialogKey(e, activeEl?.tagName || '', activeEl?.type || '');
        if (action === 'stop-and-prevent') {
          e.preventDefault();
          e.stopImmediatePropagation();
        } else if (action === 'stop') {
          e.stopImmediatePropagation();
        }
      };

      // Register BEFORE openSetup so Tab and shortcut guards run before live-setup.ts's listener.
      window.addEventListener('keydown', onDialogKeydown, true);

      try {
        mod.openSetup(
          {
            image,
            title: req.title,
            w: req.width,
            h: req.height,
          },
          trigger,
          null,
        );
      } catch (err) {
        window.removeEventListener('keydown', onDialogKeydown, true);
        throw err;
      }

      const dlg = document.querySelector<HTMLDialogElement>('dialog[data-live-setup][open]');
      if (!dlg) {
        window.removeEventListener('keydown', onDialogKeydown, true);
        return;
      }
      dlgRef = dlg;
      openDialog = dlg;
      notifyState();

      // Use addEventListener('close', ...) without touching dlg.onclose owned by live-setup.ts.
      dlg.addEventListener(
        'close',
        () => {
          dlAbort.abort();
          window.removeEventListener('keydown', onDialogKeydown, true);
          if (openDialog === dlg) openDialog = null;
          notifyState();
          if (!trigger.isConnected) {
            getFallbackFocus?.()?.focus({ preventScroll: true });
          }
        },
        { once: true },
      );

      const section = dlg.querySelector('section');
      const seam = dlg.querySelector('.ls-seam');
      const panel = dlg.querySelector('.ls-panel');
      if (!section || !seam || !panel) return;

      dlg.setAttribute('data-discovery-actions', '');
      const styleEl = document.createElement('style');
      styleEl.setAttribute('data-discovery-setup-style', '');
      styleEl.textContent = cssText;
      dlg.append(styleEl);

      const actionsWrap = buildActionsMarkup(dlSpec, tool);
      panel.before(actionsWrap);

      if (dlSpec.kind === 'download') {
        const dlLink = actionsWrap.querySelector<HTMLAnchorElement>('[data-ds-download]');
        const alertBox = actionsWrap.querySelector<HTMLElement>('[data-ds-alert]');

        const runDownload = async () => {
          if (!dlLink || dlLink.dataset.dlBusy === '1') return;
          dlLink.dataset.dlBusy = '1';
          dlLink.setAttribute('aria-busy', 'true');
          if (alertBox) {
            alertBox.hidden = true;
            alertBox.replaceChildren();
          }
          try {
            const res = await fetch(dlSpec.url, { mode: 'cors', signal: dlAbort.signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const blob = await res.blob();
            if (dlAbort.signal.aborted || !dlg.open) return;
            triggerSafeBlobDownload(blob, dlSpec.filename, 60_000);
            req.onDownloadSuccess?.();
            trackHit(req.slug, 'download', dlSpec.variant);
          } catch {
            if (dlAbort.signal.aborted || !dlg.open) return;
            if (alertBox) {
              alertBox.replaceChildren();
              const msg = document.createElement('span');
              msg.textContent = DISCOVERY_COPY.downloadError;
              const retryBtn = document.createElement('button');
              retryBtn.type = 'button';
              retryBtn.className = 'ds-retry';
              retryBtn.textContent = DISCOVERY_COPY.retry;
              retryBtn.onclick = () => {
                void runDownload();
              };
              alertBox.append(msg, retryBtn);
              alertBox.hidden = false;
              retryBtn.focus({ preventScroll: true });
            }
          } finally {
            delete dlLink.dataset.dlBusy;
            dlLink.removeAttribute('aria-busy');
          }
        };

        dlLink?.addEventListener('click', (e) => {
          e.preventDefault();
          void runDownload();
        });
      }
    } catch {
      fail();
    }
  };

  return {
    open,
    cancelPending,
    clearStatus,
    isActive,
  };
}
