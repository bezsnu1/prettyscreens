import {
  buildResizerFilenames,
  checkZipCompressedBudget,
  clampBlurPct,
  clampDimPct,
  clampFrameMarginPct,
  clampPosPct,
  clampScalePct,
  computeBoundedDimensions,
  computeExportDecodeDimensions,
  computeMoveBelowClock,
  computeResizerLayout,
  estimateExportMemoryBytes,
  findResizerPreset,
  inspectImageBlobHeader,
  RESIZER_FALLBACK_NO_RESIZE_MAX_PIXELS,
  resolveDetectedScreen,
  stripBgParamsFromUrl,
  validateCustomDimensions,
  validateResizerFileMeta,
  assessResizerSharpness,
  type ResizerFillMode,
  type ResizerFormat,
  type ResizerFrameOpening,
  type ResizerGuideMode,
  type ResizerLayoutSuccess,
  type ResizerMatColor,
} from '../lib/wallpaper-resizer-math.ts';
import type {
  DrawableSource,
  SourceAnalysis,
} from './wallpaper-resizer-render.ts';
type RenderModule = typeof import('./wallpaper-resizer-render.ts');
import { resolveLockScreenBgFromIndex } from '../lib/lock-screen-math.ts';
import {
  createObjectUrlManager,
  createRafScheduler,
  readHashOrSearchParams,
  releaseCanvas,
  sanitizeSafeUrl,
  sanitizeSlugParam,
  triggerSafeBlobDownload,
  yieldToMain,
} from '../lib/tool-hardening.ts';
import { fileSize, previewShowsWholeFile, previewUrl } from '../lib/tool-preview.ts';
import { buildZipParts, formatAspectRatio } from '../lib/tools-math.ts';
import { fetchSearchIndex, trackHit } from './shared.ts';
import { setToolWallpaper } from './tool-wallpaper.ts';

interface CatalogSample {
  slug: string;
  title: string;
  thumb: string;
  full: string;
  color: string;
  width: number;
  height: number;
  /** The preview image has the same shape as the file, so it can stand in for it on screen. */
  previewOk: boolean;
}

interface ActiveSource {
  kind: 'sample' | 'catalog' | 'local';
  approvedSlug?: string;
  title?: string;
  blob: Blob | null;
  url?: string;
  orientedW: number;
  orientedH: number;
  orientation: number;
  previewBitmap: DrawableSource;
  closePreview: () => void;
  analysis: SourceAnalysis;
  usedCatalogPreviewFallback?: boolean;
}

type OpState = 'empty' | 'loading' | 'ready' | 'exporting' | 'error';

const TRUSTED_IMAGE_ORIGINS = new Set(['https://img.prettyscreens.com']);

function isTrustedCatalogImageUrl(raw: string): boolean {
  const safe = sanitizeSafeUrl(raw);
  if (!safe) return false;
  if (safe.startsWith('/')) return true;
  try {
    const parsed = new URL(safe);
    if (TRUSTED_IMAGE_ORIGINS.has(parsed.origin)) return true;
    if (typeof location !== 'undefined' && parsed.origin === location.origin) return true;
  } catch {
    return false;
  }
  return false;
}

function applyExifTransform(
  ctx: CanvasRenderingContext2D,
  orientation: number,
  w: number,
  h: number,
): void {
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, w, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, w, h);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, h);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, h, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, h, w);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, w);
      break;
    default:
      break;
  }
}

async function decodeBlobToBoundedDrawable(
  blob: Blob,
  orientedW: number,
  orientedH: number,
  orientation: number,
  targetW: number,
  targetH: number,
  urlManager: ReturnType<typeof createObjectUrlManager>,
  slot: string,
): Promise<{ drawable: DrawableSource; close: () => void }> {
  const wantW = Math.max(1, Math.min(orientedW, Math.round(targetW)));
  const wantH = Math.max(1, Math.min(orientedH, Math.round(targetH)));
  const needsDownscale = wantW < orientedW || wantH < orientedH;

  if (typeof createImageBitmap === 'function') {
    try {
      const opts: ImageBitmapOptions = needsDownscale
        ? {
            imageOrientation: 'from-image',
            resizeWidth: wantW,
            resizeHeight: wantH,
            resizeQuality: 'high',
          }
        : {
            imageOrientation: 'from-image',
          };
      const bmp = await createImageBitmap(blob, opts);
      // Verify browser respected resize when downscaling large images
      if (!needsDownscale || (bmp.width <= wantW + 2 && bmp.height <= wantH + 2)) {
        return { drawable: bmp, close: () => bmp.close() };
      }
      // Browser ignored resize options: scale down onto bounded canvas and immediately close full bitmap
      const c = document.createElement('canvas');
      c.width = wantW;
      c.height = wantH;
      const cx = c.getContext('2d');
      if (!cx) {
        bmp.close();
        releaseCanvas(c);
        throw new Error('MEMORY');
      }
      cx.imageSmoothingEnabled = true;
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(bmp, 0, 0, wantW, wantH);
      bmp.close();
      return { drawable: c, close: () => releaseCanvas(c) };
    } catch {
      // Fall through to guarded HTMLImageElement path if within fallback limit
    }
  }

  // Fallback without reduced-size decoding: refuse > 12 MP before full decode (spec §6 #6)
  if (orientedW * orientedH > RESIZER_FALLBACK_NO_RESIZE_MAX_PIXELS) {
    throw new Error('MEMORY_SOURCE');
  }

  const objUrl = urlManager.stage(blob, slot);
  const img = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('CORRUPT'));
      img.src = objUrl;
    });
    if (typeof img.decode === 'function') {
      await img.decode().catch(() => {});
    }
    if (!img.naturalWidth || !img.naturalHeight) {
      throw new Error('CORRUPT');
    }

    const c = document.createElement('canvas');
    c.width = wantW;
    c.height = wantH;
    const cx = c.getContext('2d');
    if (!cx) {
      releaseCanvas(c);
      throw new Error('MEMORY_SOURCE');
    }
    cx.imageSmoothingEnabled = true;
    cx.imageSmoothingQuality = 'high';

    // Check if engine already auto-rotated EXIF; only apply manual transform if raw dimensions did not swap
    const swap = orientation >= 5 && orientation <= 8;
    const alreadyRotated = !swap || (img.naturalWidth === orientedW && img.naturalHeight === orientedH);
    if (!alreadyRotated && orientation > 1) {
      const tmp = document.createElement('canvas');
      tmp.width = orientedW;
      tmp.height = orientedH;
      const tctx = tmp.getContext('2d');
      if (tctx) {
        applyExifTransform(tctx, orientation, img.naturalWidth, img.naturalHeight);
        tctx.drawImage(img, 0, 0);
        cx.drawImage(tmp, 0, 0, wantW, wantH);
        releaseCanvas(tmp);
      } else {
        cx.drawImage(img, 0, 0, wantW, wantH);
      }
    } else {
      cx.drawImage(img, 0, 0, wantW, wantH);
    }

    urlManager.discard(objUrl, slot);
    return { drawable: c, close: () => releaseCanvas(c) };
  } catch (err) {
    urlManager.discard(objUrl, slot);
    throw err;
  } finally {
    img.onload = img.onerror = null;
    img.src = '';
  }
}

async function fetchCatalogImageAsBlob(url: string, signal: AbortSignal): Promise<Blob> {
  if (!isTrustedCatalogImageUrl(url)) {
    throw new Error('UNTRUSTED_URL');
  }
  const resp = await fetch(url, { mode: 'cors', credentials: 'omit', signal });
  if (!resp.ok) throw new Error('CATALOG_HTTP');
  const blob = await resp.blob();
  if (!blob || blob.size <= 0) throw new Error('CATALOG_EMPTY');
  return blob;
}

function loadCorsImageElement(url: string, signal: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (!isTrustedCatalogImageUrl(url)) {
      reject(new Error('UNTRUSTED_URL'));
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const onAbort = () => {
      img.onload = img.onerror = null;
      img.src = '';
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });
    img.onload = async () => {
      signal.removeEventListener('abort', onAbort);
      try {
        if (typeof img.decode === 'function') await img.decode().catch(() => {});
      } catch {}
      if (img.naturalWidth > 0 && img.naturalHeight > 0) resolve(img);
      else reject(new Error('CATALOG_DECODE'));
    };
    img.onerror = () => {
      signal.removeEventListener('abort', onAbort);
      reject(new Error('CATALOG_DECODE'));
    };
    img.src = url;
  });
}

function buildGuideSvg(mode: ResizerGuideMode, targetW: number, targetH: number): string {
  if (mode === 'off') return '';
  const w = Math.max(100, targetW);
  const h = Math.max(100, targetH);
  const sw = Math.max(2, Math.round(Math.min(w, h) * 0.0035));
  const darkStroke = 'rgba(0,0,0,0.72)';
  const lightStroke = 'rgba(255,255,255,0.92)';

  const dualRect = (x: number, y: number, rw: number, rh: number, rx = 0, fill = 'rgba(0,0,0,0.16)') =>
    `<rect x="${x}" y="${y}" width="${rw}" height="${rh}" rx="${rx}" fill="${fill}" stroke="${darkStroke}" stroke-width="${sw * 2.2}"/>` +
    `<rect x="${x}" y="${y}" width="${rw}" height="${rh}" rx="${rx}" fill="none" stroke="${lightStroke}" stroke-width="${sw}" stroke-dasharray="${sw * 4} ${sw * 3}"/>`;

  if (mode === 'lock') {
    const topH = Math.round(h * 0.3);
    const botY = Math.round(h * 0.9);
    const botH = h - botY;
    const clockSize = Math.round(Math.min(w * 0.24, topH * 0.44));
    const clockY = Math.round(topH * 0.68);
    const btnR = Math.round(Math.min(w, h) * 0.032);
    const btnY = Math.round(h * 0.945);
    return (
      `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">` +
      dualRect(0, 0, w, topH) +
      `<text x="${w / 2}" y="${clockY}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="700" font-size="${clockSize}" fill="#ffffff" stroke="${darkStroke}" stroke-width="${Math.max(2, Math.round(clockSize * 0.06))}" paint-order="stroke">9:41</text>` +
      dualRect(0, botY, w, botH) +
      `<circle cx="${Math.round(w * 0.16)}" cy="${btnY}" r="${btnR}" fill="rgba(0,0,0,0.38)" stroke="${lightStroke}" stroke-width="${sw}"/>` +
      `<circle cx="${Math.round(w * 0.84)}" cy="${btnY}" r="${btnR}" fill="rgba(0,0,0,0.38)" stroke="${lightStroke}" stroke-width="${sw}"/>` +
      `</svg>`
    );
  }

  if (mode === 'home') {
    const parts: string[] = [`<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">`];
    const x0 = w * 0.08;
    const xSpan = w * 0.84;
    const y0 = h * 0.1;
    const ySpan = h * 0.7;
    const cols = 4;
    const rows = 5;
    const cellW = xSpan / cols;
    const cellH = ySpan / rows;
    const iconSize = Math.round(Math.min(cellW * 0.52, cellH * 0.48));
    const rx = Math.round(iconSize * 0.22);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = Math.round(x0 + c * cellW + (cellW - iconSize) / 2);
        const cy = Math.round(y0 + r * cellH + (cellH - iconSize) / 2);
        parts.push(dualRect(cx, cy, iconSize, iconSize, rx, 'rgba(0,0,0,0.18)'));
      }
    }
    const dockX = Math.round(w * 0.06);
    const dockW = Math.round(w * 0.88);
    const dockY = Math.round(h * 0.86);
    const dockH = Math.round(h * 0.11);
    parts.push(dualRect(dockX, dockY, dockW, dockH, Math.round(dockH * 0.28), 'rgba(0,0,0,0.24)'));
    parts.push('</svg>');
    return parts.join('');
  }

  // desktop
  const iconColW = Math.round(w * 0.12);
  const barH = Math.round(h * 0.07);
  const barY = h - barH;
  return (
    `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">` +
    dualRect(0, 0, iconColW, barY) +
    dualRect(0, barY, w, barH) +
    `</svg>`
  );
}

const FILL_LABELS: Record<ResizerFillMode, string> = {
  'edge-gradient': 'Smart Edge Gradient',
  'blur-backdrop': 'Blurred Photo Backdrop',
  'solid-color': 'Solid Color',
  'gallery-frame': 'Clean Gallery Frame',
};

const GUIDE_LABELS: Record<ResizerGuideMode, string> = {
  off: 'No guides',
  lock: 'Lock Screen guides (top 30% clock zone, bottom 10% shortcuts)',
  home: 'Home Screen guides (4 by 5 app icon grid and bottom dock)',
  desktop: 'Desktop guides (left 12% icon area and bottom 7% taskbar)',
};

function initWallpaperResizer(): void {
  const root = document.querySelector<HTMLElement>('[data-wallpaper-resizer]');
  if (!root) return;

  let renderMod: RenderModule | null = null;
  let renderModPromise: Promise<RenderModule> | null = null;
  const loadRenderMod = (): Promise<RenderModule> => {
    if (renderMod) return Promise.resolve(renderMod);
    if (!renderModPromise) {
      renderModPromise = import('./wallpaper-resizer-render.ts')
        .then((mod) => {
          renderMod = mod;
          return mod;
        })
        .catch((err) => {
          renderModPromise = null;
          throw err;
        });
    }
    return renderModPromise;
  };
  void loadRenderMod().catch(() => {});

  // Verify Canvas 2D support upfront
  const probeCanvas = document.createElement('canvas');
  const hasCanvas2d = Boolean(probeCanvas.getContext && probeCanvas.getContext('2d'));
  releaseCanvas(probeCanvas);

  let samples: CatalogSample[] = [];
  try {
    const raw = root.dataset.samples;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) samples = parsed;
    }
  } catch {
    samples = [];
  }

  // DOM references
  const fileInput = root.querySelector<HTMLInputElement>('#wr-file')!;
  const chooseBtn = root.querySelector<HTMLButtonElement>('#wr-choose-btn')!;
  const samplesToggleBtn = root.querySelector<HTMLButtonElement>('#wr-samples-toggle')!;
  const samplesDrawer = root.querySelector<HTMLElement>('#wr-samples-drawer')!;
  const removeBtn = root.querySelector<HTMLButtonElement>('#wr-remove-btn')!;
  const browseLink = root.querySelector<HTMLAnchorElement>('#wr-browse-link')!;
  const sourceMetaEl = root.querySelector<HTMLElement>('#wr-source-meta')!;
  const privacyLineEl = root.querySelector<HTMLElement>('#wr-privacy-line')!;
  const sourceAlertEl = root.querySelector<HTMLElement>('#wr-source-alert')!;

  const gridEl = root.querySelector<HTMLElement>('.wr-grid')!;
  const stageWrap = root.querySelector<HTMLElement>('#wr-stage-wrap')!;
  const figureEl = root.querySelector<HTMLElement>('#wr-figure')!;
  const stageEl = root.querySelector<HTMLElement>('#wr-stage')!;
  const stageInner = root.querySelector<HTMLElement>('#wr-stage-inner')!;
  const outputBox = root.querySelector<HTMLElement>('#wr-output-box')!;
  const ssrImg = root.querySelector<HTMLImageElement>('#wr-ssr-img');
  const skeletonEl = root.querySelector<HTMLElement>('#wr-skeleton')!;
  const emptyCopyEl = root.querySelector<HTMLElement>('#wr-empty-copy')!;
  const stageBadgeEl = root.querySelector<HTMLElement>('#wr-stage-badge')!;
  const previewCanvas = root.querySelector<HTMLCanvasElement>('#wr-canvas')!;
  const guideOverlayEl = root.querySelector<HTMLElement>('#wr-guide-overlay')!;
  const figcaptionEl = root.querySelector<HTMLElement>('#wr-figcaption')!;
  const largerPreviewBtn = root.querySelector<HTMLButtonElement>('#wr-larger-preview')!;
  const settingsJumpBtn = root.querySelector<HTMLButtonElement>('#wr-settings-jump')!;
  const backToPreviewBtn = root.querySelector<HTMLButtonElement>('#wr-back-preview')!;
  const guideRadios = Array.from(root.querySelectorAll<HTMLInputElement>('input[name="wr-guide"]'));

  const screenSelect = root.querySelector<HTMLSelectElement>('#wr-screen-select')!;
  const detectedOption = root.querySelector<HTMLOptionElement>('#wr-opt-detected')!;
  const detectAgainBtn = root.querySelector<HTMLButtonElement>('#wr-detect-again')!;
  const screenNoteEl = root.querySelector<HTMLElement>('#wr-screen-note')!;
  const customFieldsWrap = root.querySelector<HTMLElement>('#wr-custom-fields')!;
  const customWInput = root.querySelector<HTMLInputElement>('#wr-custom-w')!;
  const customHInput = root.querySelector<HTMLInputElement>('#wr-custom-h')!;
  const swapDimsBtn = root.querySelector<HTMLButtonElement>('#wr-swap-dims')!;
  const customAlertEl = root.querySelector<HTMLElement>('#wr-custom-alert')!;
  const outputSummaryEl = root.querySelector<HTMLElement>('#wr-output-summary')!;

  const formatRadios = Array.from(root.querySelectorAll<HTMLInputElement>('input[name="wr-format"]'));
  const downloadBtn = root.querySelector<HTMLButtonElement>('#wr-download-btn')!;
  const downloadLabelEl = root.querySelector<HTMLElement>('#wr-download-label')!;
  const sharpnessMsgEl = root.querySelector<HTMLElement>('#wr-sharpness-msg')!;
  const sharpnessLinkEl = root.querySelector<HTMLAnchorElement>('#wr-sharpness-link')!;
  const statusEl = root.querySelector<HTMLElement>('#wr-status')!;

  const fillPanelEl = root.querySelector<HTMLElement>('#wr-fill-panel')!;
  const fillRadios = Array.from(root.querySelectorAll<HTMLInputElement>('input[name="wr-fill"]'));
  const noGapNoteEl = root.querySelector<HTMLElement>('#wr-no-gap-note')!;
  const alphaNoteEl = root.querySelector<HTMLElement>('#wr-alpha-note')!;
  const blurControlsEl = root.querySelector<HTMLElement>('#wr-blur-controls')!;
  const blurRange = root.querySelector<HTMLInputElement>('#wr-blur-range')!;
  const blurOut = root.querySelector<HTMLOutputElement>('#wr-blur-out')!;
  const dimRange = root.querySelector<HTMLInputElement>('#wr-dim-range')!;
  const dimOut = root.querySelector<HTMLOutputElement>('#wr-dim-out')!;
  const solidControlsEl = root.querySelector<HTMLElement>('#wr-solid-controls')!;
  const swatchesWrap = root.querySelector<HTMLElement>('#wr-swatches')!;
  const frameControlsEl = root.querySelector<HTMLElement>('#wr-frame-controls')!;
  const marginRange = root.querySelector<HTMLInputElement>('#wr-margin-range')!;
  const marginOut = root.querySelector<HTMLOutputElement>('#wr-margin-out')!;
  const openingSelect = root.querySelector<HTMLSelectElement>('#wr-opening-select')!;
  const matRadios = Array.from(root.querySelectorAll<HTMLInputElement>('input[name="wr-mat"]'));

  const scaleRange = root.querySelector<HTMLInputElement>('#wr-scale-range')!;
  const scaleOut = root.querySelector<HTMLOutputElement>('#wr-scale-out')!;
  const posXRange = root.querySelector<HTMLInputElement>('#wr-posx-range')!;
  const posXOut = root.querySelector<HTMLOutputElement>('#wr-posx-out')!;
  const posYRange = root.querySelector<HTMLInputElement>('#wr-posy-range')!;
  const posYOut = root.querySelector<HTMLOutputElement>('#wr-posy-out')!;
  const posHintEl = root.querySelector<HTMLElement>('#wr-pos-hint')!;
  const centerBtn = root.querySelector<HTMLButtonElement>('#wr-center-btn')!;
  const resetLayoutBtn = root.querySelector<HTMLButtonElement>('#wr-reset-layout-btn')!;
  const moveClockWrap = root.querySelector<HTMLElement>('#wr-clock-actions')!;
  const moveClockBtn = root.querySelector<HTMLButtonElement>('#wr-move-clock-btn')!;
  const undoClockBtn = root.querySelector<HTMLButtonElement>('#wr-undo-clock-btn')!;
  const placementAlertEl = root.querySelector<HTMLElement>('#wr-placement-alert')!;

  const pairToggleBtn = root.querySelector<HTMLButtonElement>('#wr-pair-toggle')!;
  const pairPreviewWrap = root.querySelector<HTMLElement>('#wr-pair-preview-wrap')!;
  const pairCanvas = root.querySelector<HTMLCanvasElement>('#wr-pair-canvas')!;
  const pairZipBtn = root.querySelector<HTMLButtonElement>('#wr-pair-zip-btn')!;
  const pairDescEl = root.querySelector<HTMLElement>('#wr-pair-desc')!;

  const sampleButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-wr-sample]'));

  const urlManager = createObjectUrlManager();
  let abortCtrl: AbortController | null = null;
  let revision = 0;

  // Session state strictly in RAM
  let source: ActiveSource | null = null;
  let opState: OpState = 'loading';
  let targetId = 'detected';
  let targetW = 1920;
  let targetH = 1080;
  let customInvalid = false;
  let detectedInfo = resolveDetectedScreen({
    screenWidth: window.screen?.width,
    screenHeight: window.screen?.height,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    dpr: window.devicePixelRatio,
  });

  let fillMode: ResizerFillMode = 'edge-gradient';
  let blurPct = 3;
  let dimPct = 25;
  let solidColor = '#000000';
  let frameMarginPct = 6;
  let frameOpening: ResizerFrameOpening = 'auto';
  let matColor: ResizerMatColor = '#F7F6F2';

  let scalePct = 100;
  let posXPct = 50;
  let posYPct = 50;
  let guideMode: ResizerGuideMode = 'off';
  let format: ResizerFormat = 'png';
  let pairPreview = false;
  let largerPreview = false;
  let initialSampleBoot = false;
  let undoSnapshot: { scalePct: number; posXPct: number; posYPct: number } | null = null;
  let lastValidLayout: ResizerLayoutSuccess | null = null;

  function setStatus(msg: string): void {
    statusEl.textContent = msg;
  }

  function setSourceAlert(msg: string): void {
    sourceAlertEl.textContent = msg;
  }

  function setCustomAlert(msg: string): void {
    customAlertEl.textContent = msg;
  }

  function setPlacementAlert(msg: string): void {
    placementAlertEl.textContent = msg;
  }

  function clearAllAlerts(): void {
    setSourceAlert('');
    setCustomAlert('');
    setPlacementAlert('');
  }

  function applyDetectedTarget(announce = false): void {
    detectedInfo = resolveDetectedScreen({
      screenWidth: window.screen?.width,
      screenHeight: window.screen?.height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      dpr: window.devicePixelRatio,
    });
    if (detectedInfo.detected) {
      detectedOption.textContent = `This screen (estimated · ${detectedInfo.width}×${detectedInfo.height})`;
      detectedOption.disabled = false;
      targetId = 'detected';
      screenSelect.value = 'detected';
    } else {
      detectedOption.textContent = 'This screen (unavailable)';
      detectedOption.disabled = true;
      targetId = detectedInfo.presetId;
      screenSelect.value = targetId;
    }
    targetW = detectedInfo.width;
    targetH = detectedInfo.height;
    customWInput.value = String(targetW);
    customHInput.value = String(targetH);
    customInvalid = false;
    customFieldsWrap.hidden = true;
    customWInput.removeAttribute('aria-invalid');
    customHInput.removeAttribute('aria-invalid');
    setCustomAlert('');
    screenNoteEl.textContent = detectedInfo.note;
    if (announce) setStatus(`Screen size set to ${targetW} × ${targetH} px.`);
  }

  function syncBrowseLink(): void {
    const isPortraitTarget = targetH > targetW;
    browseLink.href = isPortraitTarget ? '/phone/' : '/4k/';
  }

  function syncStickySafety(): void {
    const tooTall = stageWrap.offsetHeight > window.innerHeight - 76;
    stageWrap.classList.toggle('is-unstick', tooTall);
  }

  function syncExpandedClasses(): void {
    gridEl.classList.toggle('is-stage-expanded', largerPreview);
    stageWrap.classList.toggle('is-expanded', largerPreview);
    stageEl.classList.toggle('is-expanded', largerPreview);
  }

  function syncStageInnerBox(): void {
    if (!source) {
      outputBox.hidden = true;
      outputBox.style.width = '';
      outputBox.style.height = '';
      return;
    }
    const availW = Math.max(40, stageInner.clientWidth || stageEl.clientWidth - 20);
    const availH = Math.max(40, stageInner.clientHeight || stageEl.clientHeight - 20);
    const ratio = targetW / targetH;
    let boxW = availW;
    let boxH = boxW / ratio;
    if (boxH > availH) {
      boxH = availH;
      boxW = boxH * ratio;
    }
    outputBox.style.width = `${Math.max(1, Math.floor(boxW))}px`;
    outputBox.style.height = `${Math.max(1, Math.floor(boxH))}px`;
  }

  function renderSwatches(): void {
    const colors = source?.analysis.palette ?? [];
    swatchesWrap.innerHTML = '';

    const makeSwatch = (hex: string, labelText: string, ariaLabel: string) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wr-swatch';
      btn.dataset.wrColor = hex;
      btn.setAttribute('aria-pressed', solidColor.toUpperCase() === hex.toUpperCase() ? 'true' : 'false');
      btn.setAttribute('aria-label', ariaLabel);

      const dot = document.createElement('span');
      dot.className = 'wr-swatch-dot';
      dot.style.backgroundColor = hex;
      dot.setAttribute('aria-hidden', 'true');

      const txt = document.createElement('span');
      txt.textContent = labelText;

      btn.append(dot, txt);
      btn.addEventListener('click', () => {
        if (opState === 'exporting') return;
        solidColor = hex;
        renderSwatches();
        scheduleRender();
      });
      swatchesWrap.appendChild(btn);
    };

    makeSwatch('#000000', 'True Black AMOLED · #000000', 'Use #000000 True Black AMOLED');
    for (const hex of colors) {
      makeSwatch(hex, hex, `Use ${hex}`);
    }
  }

  function syncUiState(): void {
    const busy = opState === 'exporting';
    const hasSource = Boolean(source);
    const canExport = hasSource && !customInvalid && Boolean(lastValidLayout) && opState === 'ready' && hasCanvas2d;

    stageWrap.setAttribute('aria-busy', opState === 'loading' || busy ? 'true' : 'false');

    // Source meta & privacy (keep SSR sample copy steady during initial cold boot to guarantee CLS = 0)
    if (!source) {
      if (initialSampleBoot && opState === 'loading' && samples.length > 0) {
        sourceMetaEl.textContent = `Sample photo · ${samples[0].width} × ${samples[0].height} px`;
        privacyLineEl.textContent = 'Sample photos load from PrettyScreens.';
        stageBadgeEl.textContent = 'Sample photo';
        stageBadgeEl.hidden = false;
      } else {
        sourceMetaEl.textContent = opState === 'loading' ? 'Loading photo…' : 'Choose a photo or try a sample.';
        privacyLineEl.textContent = 'Your photo stays in this browser. We never upload it.';
        stageBadgeEl.hidden = true;
      }
      removeBtn.disabled = true;
    } else if (source.kind === 'local') {
      sourceMetaEl.textContent = `Your photo · ${source.orientedW} × ${source.orientedH} px`;
      privacyLineEl.textContent = 'Your photo stays in this browser. We never upload it.';
      stageBadgeEl.hidden = true;
      removeBtn.disabled = busy;
    } else if (source.kind === 'sample') {
      sourceMetaEl.textContent = `Sample photo · ${source.orientedW} × ${source.orientedH} px`;
      privacyLineEl.textContent = 'Sample photos load from PrettyScreens.';
      stageBadgeEl.textContent = 'Sample photo';
      stageBadgeEl.hidden = false;
      removeBtn.disabled = busy;
    } else {
      sourceMetaEl.textContent = `${source.title || 'Catalog wallpaper'} · ${source.orientedW} × ${source.orientedH} px`;
      privacyLineEl.textContent = source.usedCatalogPreviewFallback
        ? 'Using the catalog preview. Check its size before downloading.'
        : 'Sample photos load from PrettyScreens.';
      stageBadgeEl.hidden = true;
      removeBtn.disabled = busy;
    }

    // Active sample highlight
    for (const btn of sampleButtons) {
      const active = Boolean(source?.approvedSlug && btn.dataset.wrSample === source.approvedSlug);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.disabled = busy;
    }

    chooseBtn.disabled = busy;
    samplesToggleBtn.disabled = busy;
    screenSelect.disabled = busy;
    detectAgainBtn.disabled = busy;
    customWInput.disabled = busy;
    customHInput.disabled = busy;
    swapDimsBtn.disabled = busy;

    // Output readout (single text node in block element -> zero horizontal sibling shift, CLS = 0)
    outputSummaryEl.textContent = `Output · ${targetW} × ${targetH} px · ${formatAspectRatio(targetW, targetH)}${customInvalid ? ' · Preview shows the last valid size.' : ''}`;
    syncBrowseLink();

    // Larger preview toggle (especially helpful for ultrawide/32:9, available whenever ratio >= 2.0)
    const isWideOutput = targetW / targetH >= 2.0;
    largerPreviewBtn.hidden = !isWideOutput;
    if (!isWideOutput && largerPreview) {
      largerPreview = false;
      syncExpandedClasses();
    }
    largerPreviewBtn.textContent = largerPreview ? 'Standard preview' : 'Larger preview';
    largerPreviewBtn.setAttribute('aria-pressed', largerPreview ? 'true' : 'false');

    // Format & CTA
    const fmtUpper = format === 'jpg' ? 'JPG' : 'PNG';
    for (const r of formatRadios) {
      r.checked = r.value === format;
      r.disabled = busy;
    }
    if (!busy) {
      downloadLabelEl.textContent = `Download ${fmtUpper}`;
    }
    downloadBtn.setAttribute('aria-disabled', canExport ? 'false' : 'true');
    downloadBtn.disabled = !canExport && !busy;

    // PairPanel
    pairDescEl.textContent = `Two ${fmtUpper} files at ${targetW} × ${targetH} px. The Home image is blurred across the whole screen.`;
    pairToggleBtn.textContent = pairPreview ? 'Show original' : 'Preview blurred Home';
    pairToggleBtn.setAttribute('aria-pressed', pairPreview ? 'true' : 'false');
    pairToggleBtn.disabled = !canExport;
    pairZipBtn.disabled = !canExport;
    pairPreviewWrap.hidden = !pairPreview || !hasSource;

    // Fill panels
    for (const r of fillRadios) {
      r.checked = r.value === fillMode;
      r.disabled = busy;
    }
    blurControlsEl.hidden = fillMode !== 'blur-backdrop';
    solidControlsEl.hidden = fillMode !== 'solid-color';
    frameControlsEl.hidden = fillMode !== 'gallery-frame';

    blurRange.value = String(blurPct);
    blurRange.setAttribute('aria-valuetext', `${blurPct}% blur`);
    blurRange.disabled = busy;
    blurOut.textContent = `${blurPct}%`;

    dimRange.value = String(dimPct);
    dimRange.setAttribute('aria-valuetext', `${dimPct}% darken`);
    dimRange.disabled = busy;
    dimOut.textContent = `${dimPct}%`;

    marginRange.value = String(frameMarginPct);
    marginRange.setAttribute('aria-valuetext', `${frameMarginPct}% frame margin`);
    marginRange.disabled = busy;
    marginOut.textContent = `${frameMarginPct}%`;

    openingSelect.value = frameOpening;
    openingSelect.disabled = busy;
    for (const r of matRadios) {
      r.checked = r.value === matColor;
      r.disabled = busy;
    }

    alphaNoteEl.hidden = !source?.analysis.hasTransparency;

    // Placement & slack
    scaleRange.value = String(scalePct);
    scaleRange.setAttribute('aria-valuetext', `${scalePct}%`);
    scaleRange.disabled = busy || !hasSource;
    scaleOut.textContent = `${scalePct}%`;

    const hasHSlack = Boolean(lastValidLayout?.hasHorizontalSlack);
    const hasVSlack = Boolean(lastValidLayout?.hasVerticalSlack);
    posXRange.value = String(posXPct);
    posXRange.setAttribute('aria-valuetext', `${posXPct}% horizontal`);
    posXRange.disabled = busy || !hasSource || !hasHSlack;
    posXOut.textContent = `${posXPct}%`;

    posYRange.value = String(posYPct);
    posYRange.setAttribute('aria-valuetext', `${posYPct}% vertical`);
    posYRange.disabled = busy || !hasSource || !hasVSlack;
    posYOut.textContent = `${posYPct}%`;

    posHintEl.hidden = !hasSource || (hasHSlack && hasVSlack);
    noGapNoteEl.hidden = !hasSource || Boolean(lastValidLayout?.hasAnyGap);

    centerBtn.disabled = busy || !hasSource || (posXPct === 50 && posYPct === 50);
    resetLayoutBtn.disabled = busy || !hasSource;

    // Guides & Move below clock
    for (const r of guideRadios) {
      r.checked = r.value === guideMode;
      r.disabled = busy;
    }
    moveClockWrap.hidden = guideMode !== 'lock';
    moveClockBtn.disabled = busy || !hasSource || !lastValidLayout;
    undoClockBtn.hidden = !undoSnapshot;
    undoClockBtn.disabled = busy || !undoSnapshot;

    // Sharpness notice
    if (source && lastValidLayout) {
      const sharp = assessResizerSharpness(
        source.orientedW,
        source.orientedH,
        lastValidLayout.frame.w,
        lastValidLayout.frame.h,
        targetW,
        targetH,
      );
      sharpnessMsgEl.textContent = sharp.message;
      if (sharp.linkHref && sharp.linkLabel) {
        sharpnessLinkEl.href = sharp.linkHref;
        sharpnessLinkEl.textContent = sharp.linkLabel;
        sharpnessLinkEl.hidden = false;
      } else {
        sharpnessLinkEl.hidden = true;
      }
    } else {
      sharpnessMsgEl.textContent = 'No enlargement needed.';
      sharpnessLinkEl.hidden = true;
    }

    // Accessible figure caption (preserve 2-line SSR sample caption during initial cold boot for CLS = 0)
    if (source && lastValidLayout) {
      figcaptionEl.textContent = `${source.orientedW} × ${source.orientedH} photo on a ${targetW} × ${targetH} screen. ${FILL_LABELS[fillMode]}. ${GUIDE_LABELS[guideMode]}.`;
    } else if (initialSampleBoot && opState === 'loading' && samples.length > 0) {
      figcaptionEl.textContent = `${samples[0].width} × ${samples[0].height} photo on a ${targetW} × ${targetH} screen. ${FILL_LABELS[fillMode]}. ${GUIDE_LABELS[guideMode]}.`;
    } else {
      figcaptionEl.textContent = opState === 'loading' ? 'Loading wallpaper preview.' : 'No photo loaded.';
    }

    // Guide overlay SVG
    if (source && guideMode !== 'off') {
      guideOverlayEl.innerHTML = buildGuideSvg(guideMode, targetW, targetH);
      guideOverlayEl.hidden = false;
    } else {
      guideOverlayEl.innerHTML = '';
      guideOverlayEl.hidden = true;
    }

    syncStickySafety();
  }

  function renderPreviewNow(): void {
    if (!hasCanvas2d) {
      setSourceAlert('This browser can’t create the image. Try another browser.');
      opState = 'error';
      syncUiState();
      return;
    }

    if (!source) {
      if (ssrImg) ssrImg.hidden = true;
      outputBox.hidden = true;
      skeletonEl.hidden = opState !== 'loading';
      emptyCopyEl.hidden = opState === 'loading';
      lastValidLayout = null;
      syncStageInnerBox();
      syncUiState();
      return;
    }

    const layoutRes = computeResizerLayout({
      sourceW: source.orientedW,
      sourceH: source.orientedH,
      targetW,
      targetH,
      scalePct,
      posXPct,
      posYPct,
      fillMode,
      frameMarginPct,
      frameOpening,
    });

    if (!layoutRes.ok) {
      setPlacementAlert(layoutRes.error);
      lastValidLayout = null;
      syncUiState();
      return;
    }

    setPlacementAlert('');
    lastValidLayout = layoutRes;

    syncStageInnerBox();

    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const cssW = Math.max(60, Math.round(parseFloat(outputBox.style.width) || stageInner.clientWidth || 320));
    const cssH = Math.max(60, Math.round(parseFloat(outputBox.style.height) || stageInner.clientHeight || 240));
    const bounded = computeBoundedDimensions(Math.floor(cssW * dpr), Math.floor(cssH * dpr));

    const rm = renderMod;
    if (!rm) {
      void loadRenderMod()
        .then(() => renderPreviewNow())
        .catch(() => {
          setSourceAlert('This browser couldn’t render that size. Try a smaller screen size.');
        });
      return;
    }

    try {
      rm.renderResizerComposition({
        canvas: previewCanvas,
        renderW: bounded.width,
        renderH: bounded.height,
        layout: layoutRes,
        photoSource: source.previewBitmap,
        backdropSource: source.previewBitmap,
        analysis: source.analysis,
        fill: { mode: fillMode, blurPct, dimPct, solidColor, matColor },
      });

      // Reveal outputBox only AFTER its exact dimensions & pixels are ready (zero layout shift vs SSR img)
      if (ssrImg) ssrImg.hidden = true;
      skeletonEl.hidden = true;
      emptyCopyEl.hidden = true;
      outputBox.hidden = false;

      if (pairPreview) {
        const pairDims = computeBoundedDimensions(targetW, targetH, 320, 120_000);
        pairCanvas.width = pairDims.width;
        pairCanvas.height = pairDims.height;
        rm.renderBlurredHomeFromCanvas(previewCanvas, pairCanvas);
      }
    } catch {
      setSourceAlert('This browser couldn’t render that size. Try a smaller screen size.');
    }

    syncUiState();
  }

  const rafRender = createRafScheduler(renderPreviewNow);
  function scheduleRender(): void {
    rafRender.schedule();
  }

  function resetLayoutForNewSource(): void {
    fillMode = 'edge-gradient';
    blurPct = 3;
    dimPct = 25;
    solidColor = '#000000';
    frameMarginPct = 6;
    frameOpening = 'auto';
    matColor = '#F7F6F2';
    scalePct = 100;
    posXPct = 50;
    posYPct = 50;
    pairPreview = false;
    undoSnapshot = null;
  }

  function replaceActiveSource(next: ActiveSource | null): void {
    initialSampleBoot = false;
    const prev = source;
    source = next;
    if (prev) {
      try {
        prev.closePreview();
      } catch {}
    }
    if (next) {
      resetLayoutForNewSource();
      opState = 'ready';
      renderSwatches();
      if (next.kind === 'local') {
        setToolWallpaper();
        const cleaned = stripBgParamsFromUrl(location.href);
        if (cleaned !== `${location.pathname}${location.search}${location.hash}`) {
          history.replaceState(null, '', cleaned);
        }
      } else if (next.approvedSlug) {
        setToolWallpaper(next.approvedSlug, next.orientedH > next.orientedW);
      }
    } else {
      opState = 'empty';
      lastValidLayout = null;
      undoSnapshot = null;
      pairPreview = false;
      setToolWallpaper();
      const cleaned = stripBgParamsFromUrl(location.href);
      if (cleaned !== `${location.pathname}${location.search}${location.hash}`) {
        history.replaceState(null, '', cleaned);
      }
    }
    renderPreviewNow();
  }

  function reportSourceError(message: string): void {
    initialSampleBoot = false;
    const suffix = source ? ' Still showing the previous photo.' : '';
    setSourceAlert(`${message}${suffix}`);
    opState = source ? 'ready' : 'empty';
    syncUiState();
  }

  function beginNewLoad(): { myRev: number; signal: AbortSignal } {
    revision++;
    if (abortCtrl) abortCtrl.abort();
    abortCtrl = new AbortController();
    return { myRev: revision, signal: abortCtrl.signal };
  }

  async function handleLocalFile(file: File): Promise<void> {
    if (opState === 'exporting') return;
    clearAllAlerts();

    const metaCheck = validateResizerFileMeta(file);
    if (!metaCheck.ok) {
      reportSourceError(metaCheck.error);
      return;
    }

    const { myRev } = beginNewLoad();
    initialSampleBoot = false;
    opState = 'loading';
    syncUiState();

    try {
      // Check format and dimensions from the header before full decode
      const header = await inspectImageBlobHeader(file);
      if (myRev !== revision) return;

      if (!header.ok) {
        reportSourceError(header.error);
        return;
      }

      const previewDims = computeBoundedDimensions(header.orientedWidth, header.orientedHeight);
      const decoded = await decodeBlobToBoundedDrawable(
        file,
        header.orientedWidth,
        header.orientedHeight,
        header.orientation,
        previewDims.width,
        previewDims.height,
        urlManager,
        'local-preview',
      );
      if (myRev !== revision) {
        decoded.close();
        return;
      }

      const rm = await loadRenderMod();
      if (myRev !== revision) {
        decoded.close();
        return;
      }

      const analysis = rm.analyzeSourceForResizer(decoded.drawable);
      replaceActiveSource({
        kind: 'local',
        blob: file,
        orientedW: header.orientedWidth,
        orientedH: header.orientedHeight,
        orientation: header.orientation,
        previewBitmap: decoded.drawable,
        closePreview: decoded.close,
        analysis,
      });
      setStatus(`Loaded your photo (${header.orientedWidth} × ${header.orientedHeight} px).`);
    } catch (err) {
      if (myRev !== revision) return;
      const msg = err instanceof Error && err.message === 'MEMORY_SOURCE'
        ? 'This browser can’t open a photo this large. Choose a smaller copy.'
        : 'We couldn’t read this photo. Try saving a new copy as JPG or PNG.';
      reportSourceError(msg);
    }
  }

  async function loadCatalogEntry(
    entry: {
      slug: string;
      title: string;
      url: string;
      kind: 'sample' | 'catalog';
      usedPreviewFallback?: boolean;
      /** Small picture to work with. The file at `url`, `width` × `height` px, is then fetched for the export. */
      preview?: { url: string; width: number; height: number };
    },
    isStartupBg = false,
    isInitialDefaultSample = false,
  ): Promise<void> {
    if (opState === 'exporting') return;
    clearAllAlerts();

    const { myRev, signal } = beginNewLoad();
    initialSampleBoot = isInitialDefaultSample;
    opState = 'loading';
    if (isStartupBg && ssrImg) ssrImg.hidden = true;
    skeletonEl.hidden = isInitialDefaultSample || (!isStartupBg && Boolean(source));
    syncUiState();

    try {
      let blob: Blob | null = null;
      let orientedW = 0;
      let orientedH = 0;
      let orientation = 1;
      let drawable: DrawableSource;
      let closeDrawable: () => void;

      try {
        let preview = entry.preview;
        if (preview) {
          blob = await fetchCatalogImageAsBlob(preview.url, signal).catch((err) => {
            if (err instanceof DOMException && err.name === 'AbortError') throw err;
            return null;
          });
          if (!blob) preview = undefined;
        }
        blob ??= await fetchCatalogImageAsBlob(entry.url, signal);
        if (myRev !== revision) return;
        const header = await inspectImageBlobHeader(blob);
        if (header.ok) {
          orientedW = header.orientedWidth;
          orientedH = header.orientedHeight;
          orientation = header.orientation;
          const prevDims = computeBoundedDimensions(orientedW, orientedH);
          const dec = await decodeBlobToBoundedDrawable(
            blob,
            orientedW,
            orientedH,
            orientation,
            prevDims.width,
            prevDims.height,
            urlManager,
            'catalog-preview',
          );
          drawable = dec.drawable;
          closeDrawable = dec.close;
          if (preview) {
            orientedW = preview.width;
            orientedH = preview.height;
            blob = null;
          }
        } else {
          // Fallback for catalog images (e.g. AVIF preview fallback) via CORS Image element
          const im = await loadCorsImageElement(entry.url, signal);
          orientedW = im.naturalWidth;
          orientedH = im.naturalHeight;
          const prevDims = computeBoundedDimensions(orientedW, orientedH);
          const c = document.createElement('canvas');
          c.width = prevDims.width;
          c.height = prevDims.height;
          const cx = c.getContext('2d');
          if (!cx) {
            releaseCanvas(c);
            throw new Error('CATALOG_DECODE');
          }
          cx.imageSmoothingEnabled = true;
          cx.imageSmoothingQuality = 'high';
          cx.drawImage(im, 0, 0, prevDims.width, prevDims.height);
          blob = null;
          drawable = c;
          closeDrawable = () => releaseCanvas(c);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        throw err;
      }

      if (myRev !== revision) {
        closeDrawable();
        return;
      }

      const rm = await loadRenderMod();
      if (myRev !== revision) {
        closeDrawable();
        return;
      }

      const analysis = rm.analyzeSourceForResizer(drawable);
      replaceActiveSource({
        kind: entry.kind,
        approvedSlug: entry.slug,
        title: entry.title,
        blob,
        url: entry.url,
        orientedW,
        orientedH,
        orientation,
        previewBitmap: drawable,
        closePreview: closeDrawable,
        analysis,
        usedCatalogPreviewFallback: entry.usedPreviewFallback,
      });
      setStatus(
        entry.kind === 'sample'
          ? `Loaded sample photo (${orientedW} × ${orientedH} px).`
          : `Loaded ${entry.title} (${orientedW} × ${orientedH} px).`,
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (myRev !== revision) return;
      const msg = isStartupBg
        ? 'That wallpaper isn’t available. Choose a photo or try a sample.'
        : 'We couldn’t open this wallpaper for editing. Choose another one or use a local photo.';
      reportSourceError(msg);
    }
  }

  const sampleEntry = (s: CatalogSample, kind: 'sample' | 'catalog') => ({
    slug: s.slug,
    title: s.title,
    url: s.full,
    kind,
    preview: s.previewOk ? { url: previewUrl(s.thumb), width: s.width, height: s.height } : undefined,
  });

  async function resolveAndLoadBgSlug(rawSlug: string): Promise<void> {
    const slug = sanitizeSlugParam(rawSlug);
    if (!slug) {
      reportSourceError('That wallpaper isn’t available. Choose a photo or try a sample.');
      return;
    }

    const matchedSample = samples.find((s) => s.slug === slug);
    if (matchedSample) {
      await loadCatalogEntry(
        sampleEntry(matchedSample, 'catalog'),
        true,
      );
      return;
    }

    const { myRev } = beginNewLoad();
    initialSampleBoot = false;
    opState = 'loading';
    if (ssrImg) ssrImg.hidden = true;
    skeletonEl.hidden = false;
    syncUiState();

    try {
      const items = await fetchSearchIndex();
      if (myRev !== revision) return;
      const resolved = resolveLockScreenBgFromIndex(slug, items);
      if (!resolved || !isTrustedCatalogImageUrl(resolved.full)) {
        reportSourceError('That wallpaper isn’t available. Choose a photo or try a sample.');
        return;
      }
      const matchedItem = items.find((i) => i.slug === slug);
      const usedPreviewFallback = !matchedItem?.dl;
      await loadCatalogEntry(
        {
          slug: resolved.slug,
          title: resolved.title,
          url: resolved.full,
          kind: 'catalog',
          usedPreviewFallback,
          preview:
            matchedItem?.dl && previewShowsWholeFile(matchedItem)
              ? { url: previewUrl(resolved.thumb), ...fileSize(matchedItem) }
              : undefined,
        },
        true,
      );
    } catch {
      if (myRev !== revision) return;
      reportSourceError('That wallpaper isn’t available. Choose a photo or try a sample.');
    }
  }

  async function acquireExportSource(
    src: ActiveSource,
    layout: ResizerLayoutSuccess,
  ): Promise<{ drawable: DrawableSource; close: () => void }> {
    const decodeDims = computeExportDecodeDimensions(src.orientedW, src.orientedH, layout.frame.w, layout.frame.h);

    // Check controlled buffer budget <= 128 MiB before allocating
    const budget = estimateExportMemoryBytes({
      previewW: previewCanvas.width,
      previewH: previewCanvas.height,
      sourceThumbW: src.previewBitmap.width,
      sourceThumbH: src.previewBitmap.height,
      scratchW: Math.min(960, layout.targetW),
      scratchH: Math.min(960, layout.targetH),
      exportSourceW: decodeDims.width,
      exportSourceH: decodeDims.height,
      targetW: layout.targetW,
      targetH: layout.targetH,
    });
    if (!budget.ok) {
      throw new Error('MEMORY_OUTPUT');
    }

    if (!src.blob && src.url && isTrustedCatalogImageUrl(src.url)) {
      setStatus('Loading the full-size photo…');
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 120_000);
      try {
        const blob = await fetchCatalogImageAsBlob(src.url, ctrl.signal);
        const header = await inspectImageBlobHeader(blob);
        if (header.ok) {
          src.blob = blob;
          src.orientation = header.orientation;
        }
      } catch {
        throw new Error('CATALOG_NETWORK');
      } finally {
        window.clearTimeout(timer);
      }
    }

    if (src.blob) {
      return decodeBlobToBoundedDrawable(
        src.blob,
        src.orientedW,
        src.orientedH,
        src.orientation,
        decodeDims.width,
        decodeDims.height,
        urlManager,
        'export-src',
      );
    }

    if (src.url && isTrustedCatalogImageUrl(src.url)) {
      const ctrl = new AbortController();
      const im = await loadCorsImageElement(src.url, ctrl.signal);
      return {
        drawable: im,
        close: () => {
          im.src = '';
        },
      };
    }

    return { drawable: src.previewBitmap, close: () => {} };
  }

  async function runSingleExport(): Promise<void> {
    if (opState !== 'ready' || !source || customInvalid || !lastValidLayout || !hasCanvas2d) return;

    const snapSource = source;
    const snapLayout = lastValidLayout;
    const snapFormat = format;
    const snapFill = { mode: fillMode, blurPct, dimPct, solidColor, matColor };
    const snapRev = revision;
    const fmtUpper = snapFormat === 'jpg' ? 'JPG' : 'PNG';

    opState = 'exporting';
    clearAllAlerts();
    downloadLabelEl.textContent = 'Preparing image…';
    setStatus('Preparing image…');
    syncUiState();

    let exportSource: { drawable: DrawableSource; close: () => void } | null = null;
    const outCanvas = document.createElement('canvas');

    try {
      await yieldToMain();
      if (snapRev !== revision) return;

      exportSource = await acquireExportSource(snapSource, snapLayout);
      if (snapRev !== revision) return;

      downloadLabelEl.textContent = `Rendering ${snapLayout.targetW} × ${snapLayout.targetH} px…`;
      setStatus(`Rendering ${snapLayout.targetW} × ${snapLayout.targetH} px…`);
      await yieldToMain();

      const rm = await loadRenderMod();
      if (snapRev !== revision) return;

      rm.renderResizerComposition({
        canvas: outCanvas,
        renderW: snapLayout.targetW,
        renderH: snapLayout.targetH,
        layout: snapLayout,
        photoSource: exportSource.drawable,
        backdropSource: snapSource.previewBitmap,
        analysis: snapSource.analysis,
        fill: snapFill,
      });

      // Free export source before encoding
      exportSource.close();
      exportSource = null;

      downloadLabelEl.textContent = `Encoding ${fmtUpper}…`;
      setStatus(`Encoding ${fmtUpper}…`);
      await yieldToMain();

      const blob = await rm.encodeVerifiedCanvasBlob(outCanvas, snapFormat);
      const names = buildResizerFilenames(snapLayout.targetW, snapLayout.targetH, snapFormat);

      try {
        triggerSafeBlobDownload(blob, names.single);
      } catch {
        throw new Error('DOWNLOAD_FAIL');
      }

      trackHit('tool-wallpaper-resizer', 'download', snapFormat);
      setStatus('Download started.');
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'CATALOG_NETWORK') {
        setSourceAlert('We couldn’t load the full-size photo. Check your connection and try again.');
      } else if (code === 'MEMORY_SOURCE') {
        setSourceAlert('This browser can’t open a photo this large. Choose a smaller copy.');
      } else if (code === 'MEMORY_OUTPUT') {
        setSourceAlert('This browser couldn’t render that size. Try a smaller screen size.');
      } else if (code === 'DOWNLOAD_FAIL') {
        setSourceAlert('The download couldn’t start. Try again or switch formats.');
      } else {
        setSourceAlert('This browser couldn’t render that size. Try a smaller screen size.');
      }
      setStatus('');
    } finally {
      if (exportSource) exportSource.close();
      releaseCanvas(outCanvas);
      opState = source ? 'ready' : 'empty';
      downloadLabelEl.textContent = `Download ${format === 'jpg' ? 'JPG' : 'PNG'}`;
      syncUiState();
      downloadBtn.focus();
    }
  }

  async function runPairZipExport(): Promise<void> {
    if (opState !== 'ready' || !source || customInvalid || !lastValidLayout || !hasCanvas2d) return;

    const snapSource = source;
    const snapLayout = lastValidLayout;
    const snapFormat = format;
    const snapFill = { mode: fillMode, blurPct, dimPct, solidColor, matColor };
    const snapRev = revision;

    opState = 'exporting';
    clearAllAlerts();
    setStatus('Preparing Lock image (1 of 2)…');
    syncUiState();

    let exportSource: { drawable: DrawableSource; close: () => void } | null = null;
    const sharedCanvas = document.createElement('canvas');

    try {
      await yieldToMain();
      if (snapRev !== revision) return;

      exportSource = await acquireExportSource(snapSource, snapLayout);
      if (snapRev !== revision) return;

      const rm = await loadRenderMod();
      if (snapRev !== revision) return;

      // 1. Sharp Lock Screen
      rm.renderResizerComposition({
        canvas: sharedCanvas,
        renderW: snapLayout.targetW,
        renderH: snapLayout.targetH,
        layout: snapLayout,
        photoSource: exportSource.drawable,
        backdropSource: snapSource.previewBitmap,
        analysis: snapSource.analysis,
        fill: snapFill,
      });

      // Release export source immediately before encoding/blurring
      exportSource.close();
      exportSource = null;

      const lockBlob = await rm.encodeVerifiedCanvasBlob(sharedCanvas, snapFormat);
      const lockBytes = new Uint8Array(await lockBlob.arrayBuffer());

      // 2. Blurred Home Screen built from sharp Lock canvas (never re-blurring compressed JPG), reusing sharedCanvas
      setStatus('Preparing Home image (2 of 2)…');
      await yieldToMain();
      if (snapRev !== revision) return;

      rm.renderBlurredHomeFromCanvas(sharedCanvas, sharedCanvas);
      const homeBlob = await rm.encodeVerifiedCanvasBlob(sharedCanvas, snapFormat);
      const homeBytes = new Uint8Array(await homeBlob.arrayBuffer());

      // Release large WxH canvas BEFORE packing ZIP (spec §6 #6)
      releaseCanvas(sharedCanvas);

      const zipBudget = checkZipCompressedBudget(lockBytes.byteLength, homeBytes.byteLength);
      if (!zipBudget.ok) {
        throw new Error('ZIP_BUDGET');
      }

      setStatus('Packing ZIP…');
      await yieldToMain();
      if (snapRev !== revision) return;

      const names = buildResizerFilenames(snapLayout.targetW, snapLayout.targetH, snapFormat);
      const parts = buildZipParts([
        { name: names.lock, data: lockBytes },
        { name: names.home, data: homeBytes },
      ]);
      const zipBlob = new Blob(parts as BlobPart[], { type: 'application/zip' });

      try {
        triggerSafeBlobDownload(zipBlob, names.zip);
      } catch {
        throw new Error('DOWNLOAD_FAIL');
      }

      trackHit('tool-wallpaper-resizer', 'download', 'zip');
      setStatus('Download started.');
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'CATALOG_NETWORK') {
        setSourceAlert('We couldn’t load the full-size photo. Check your connection and try again.');
      } else if (code === 'ZIP_BUDGET') {
        setSourceAlert('We couldn’t create the pair. Try JPG or download a single image.');
      } else if (code === 'DOWNLOAD_FAIL') {
        setSourceAlert('The download couldn’t start. Try again or switch formats.');
      } else {
        setSourceAlert('We couldn’t create the pair. Try JPG or download a single image.');
      }
      setStatus('');
    } finally {
      if (exportSource) exportSource.close();
      releaseCanvas(sharedCanvas);
      opState = source ? 'ready' : 'empty';
      syncUiState();
      pairZipBtn.focus();
    }
  }

  function handleIncomingFileList(files: FileList | File[] | null | undefined, fromDrop = false): void {
    if (opState === 'exporting') return;
    if (!files || files.length === 0) {
      if (fromDrop) reportSourceError('Drop a JPG, PNG, or WebP image here.');
      return;
    }
    if (files.length > 1) {
      reportSourceError('Choose one photo at a time.');
      return;
    }
    const f = files[0];
    if (fromDrop && f.type && !f.type.startsWith('image/')) {
      reportSourceError('Drop a JPG, PNG, or WebP image here.');
      return;
    }
    void handleLocalFile(f);
  }

  function validateAndApplyCustomInputs(focusOnError = false): void {
    const res = validateCustomDimensions(customWInput.value, customHInput.value);
    if (!res.ok || !res.width || !res.height) {
      customInvalid = true;
      setCustomAlert(res.error || 'Enter whole numbers from 320 to 8,192 pixels.');
      customWInput.setAttribute('aria-invalid', 'true');
      customHInput.setAttribute('aria-invalid', 'true');
      if (focusOnError) customWInput.focus();
      syncUiState();
      return;
    }
    customInvalid = false;
    setCustomAlert('');
    customWInput.removeAttribute('aria-invalid');
    customHInput.removeAttribute('aria-invalid');
    targetW = res.width;
    targetH = res.height;
    undoSnapshot = null;
    renderPreviewNow();
    setStatus(`Custom screen size set to ${targetW} × ${targetH} px.`);
  }

  // ---- Event listeners ----------------------------------------------------------------------

  chooseBtn.addEventListener('click', () => {
    if (opState === 'exporting') return;
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    const files = fileInput.files;
    // Canceling native picker is not an error
    if (files && files.length > 0) {
      handleIncomingFileList(files, false);
    }
    // Reset input value so re-selecting the identical file triggers change
    fileInput.value = '';
    chooseBtn.focus();
  });

  samplesToggleBtn.addEventListener('click', () => {
    const open = samplesDrawer.hidden;
    samplesDrawer.hidden = !open;
    samplesToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    samplesToggleBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
  });

  samplesDrawer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      samplesDrawer.hidden = true;
      samplesToggleBtn.setAttribute('aria-expanded', 'false');
      samplesToggleBtn.setAttribute('aria-pressed', 'false');
      samplesToggleBtn.focus();
    }
  });

  for (const btn of sampleButtons) {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.wrSample;
      const item = samples.find((s) => s.slug === slug);
      if (!item) return;
      void loadCatalogEntry(sampleEntry(item, 'sample'), false);
    });
  }

  removeBtn.addEventListener('click', () => {
    if (opState === 'exporting') return;
    beginNewLoad();
    clearAllAlerts();
    replaceActiveSource(null);
    setStatus('Photo removed. Choose a photo or try a sample.');
  });

  // Drag & Drop onto preview stage
  stageEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (opState === 'exporting') return;
    stageEl.classList.add('is-dragover');
  });
  stageEl.addEventListener('dragleave', () => {
    stageEl.classList.remove('is-dragover');
  });
  stageEl.addEventListener('drop', (e) => {
    e.preventDefault();
    stageEl.classList.remove('is-dragover');
    if (opState === 'exporting') return;
    const dt = e.dataTransfer;
    if (!dt || !dt.files || dt.files.length === 0) {
      reportSourceError('Drop a JPG, PNG, or WebP image here.');
      return;
    }
    handleIncomingFileList(dt.files, true);
  });

  // Paste image files only (never text/HTML/URL, never inside editable inputs)
  window.addEventListener('paste', (e) => {
    if (opState === 'exporting') return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length === 0) return; // Ignore plain text/URL/HTML paste completely
    e.preventDefault();
    handleIncomingFileList(files, false);
  });

  // Screen selector & custom inputs
  screenSelect.addEventListener('change', () => {
    if (opState === 'exporting') return;
    const val = screenSelect.value;
    targetId = val;
    customInvalid = false;
    setCustomAlert('');
    customWInput.removeAttribute('aria-invalid');
    customHInput.removeAttribute('aria-invalid');
    undoSnapshot = null;

    if (val === 'detected') {
      if (detectedInfo.detected) {
        targetW = detectedInfo.width;
        targetH = detectedInfo.height;
        screenNoteEl.textContent = detectedInfo.note;
      }
      customFieldsWrap.hidden = true;
    } else if (val === 'custom') {
      customWInput.value = String(targetW);
      customHInput.value = String(targetH);
      customFieldsWrap.hidden = false;
      screenNoteEl.textContent = 'Whole numbers from 320 to 8,192 px, up to 12 megapixels.';
    } else {
      const preset = findResizerPreset(val);
      if (preset) {
        targetW = preset.width;
        targetH = preset.height;
        screenNoteEl.textContent = `${preset.label}.`;
      }
      customFieldsWrap.hidden = true;
    }
    renderPreviewNow();
    setStatus(`Screen size set to ${targetW} × ${targetH} px.`);
  });

  detectAgainBtn.addEventListener('click', () => {
    if (opState === 'exporting') return;
    undoSnapshot = null;
    applyDetectedTarget(true);
    renderPreviewNow();
  });

  const onCustomKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      validateAndApplyCustomInputs(true);
    }
  };
  customWInput.addEventListener('blur', () => validateAndApplyCustomInputs(false));
  customHInput.addEventListener('blur', () => validateAndApplyCustomInputs(false));
  customWInput.addEventListener('keydown', onCustomKey);
  customHInput.addEventListener('keydown', onCustomKey);

  swapDimsBtn.addEventListener('click', () => {
    if (opState === 'exporting') return;
    const prevW = customWInput.value || String(targetW);
    const prevH = customHInput.value || String(targetH);
    customWInput.value = prevH;
    customHInput.value = prevW;
    targetId = 'custom';
    screenSelect.value = 'custom';
    customFieldsWrap.hidden = false;
    screenNoteEl.textContent = 'Whole numbers from 320 to 8,192 px, up to 12 megapixels.';
    validateAndApplyCustomInputs(true);
  });

  // Guides
  for (const r of guideRadios) {
    r.addEventListener('change', () => {
      if (!r.checked) return;
      guideMode = r.value as ResizerGuideMode;
      setPlacementAlert('');
      syncUiState();
    });
  }

  largerPreviewBtn.addEventListener('click', () => {
    largerPreview = !largerPreview;
    syncExpandedClasses();
    renderPreviewNow();
  });

  settingsJumpBtn.addEventListener('click', () => {
    fillPanelEl.scrollIntoView({ behavior: 'auto', block: 'start' });
    const firstRadio = fillPanelEl.querySelector<HTMLElement>('input[type="radio"]:checked') ?? fillPanelEl;
    firstRadio.focus();
  });

  backToPreviewBtn.addEventListener('click', () => {
    figureEl.focus();
    figureEl.scrollIntoView({ behavior: 'auto', block: 'start' });
  });

  // Format
  for (const r of formatRadios) {
    r.addEventListener('change', () => {
      if (!r.checked) return;
      format = r.value === 'jpg' ? 'jpg' : 'png';
      syncUiState();
    });
  }

  // Fill mode & mode settings
  for (const r of fillRadios) {
    r.addEventListener('change', () => {
      if (!r.checked) return;
      fillMode = r.value as ResizerFillMode;
      undoSnapshot = null;
      scheduleRender();
    });
  }

  blurRange.addEventListener('input', () => {
    blurPct = clampBlurPct(Number(blurRange.value));
    blurOut.textContent = `${blurPct}%`;
    scheduleRender();
  });
  dimRange.addEventListener('input', () => {
    dimPct = clampDimPct(Number(dimRange.value));
    dimOut.textContent = `${dimPct}%`;
    scheduleRender();
  });
  marginRange.addEventListener('input', () => {
    frameMarginPct = clampFrameMarginPct(Number(marginRange.value));
    marginOut.textContent = `${frameMarginPct}%`;
    undoSnapshot = null;
    scheduleRender();
  });
  openingSelect.addEventListener('change', () => {
    frameOpening = openingSelect.value as ResizerFrameOpening;
    undoSnapshot = null;
    scheduleRender();
  });
  for (const r of matRadios) {
    r.addEventListener('change', () => {
      if (!r.checked) return;
      matColor = r.value === '#171717' ? '#171717' : '#F7F6F2';
      scheduleRender();
    });
  }

  // Placement controls
  scaleRange.addEventListener('input', () => {
    scalePct = clampScalePct(Number(scaleRange.value));
    scaleOut.textContent = `${scalePct}%`;
    undoSnapshot = null;
    scheduleRender();
  });
  posXRange.addEventListener('input', () => {
    posXPct = clampPosPct(Number(posXRange.value));
    posXOut.textContent = `${posXPct}%`;
    undoSnapshot = null;
    scheduleRender();
  });
  posYRange.addEventListener('input', () => {
    posYPct = clampPosPct(Number(posYRange.value));
    posYOut.textContent = `${posYPct}%`;
    undoSnapshot = null;
    scheduleRender();
  });

  centerBtn.addEventListener('click', () => {
    if (opState === 'exporting' || !source) return;
    posXPct = 50;
    posYPct = 50;
    undoSnapshot = null;
    renderPreviewNow();
    setStatus('Photo centered.');
  });

  resetLayoutBtn.addEventListener('click', () => {
    if (opState === 'exporting' || !source) return;
    resetLayoutForNewSource();
    renderSwatches();
    renderPreviewNow();
    setStatus('Layout reset.');
  });

  moveClockBtn.addEventListener('click', () => {
    if (opState === 'exporting' || !source) return;
    const result = computeMoveBelowClock({
      sourceW: source.orientedW,
      sourceH: source.orientedH,
      targetW,
      targetH,
      scalePct,
      posXPct,
      posYPct,
      fillMode,
      frameMarginPct,
      frameOpening,
    });
    if (!result.ok) {
      setPlacementAlert(result.error || 'There isn’t enough room below the clock. Try a taller screen or a smaller frame margin.');
      return;
    }
    setPlacementAlert('');
    if (!result.changed) {
      setStatus('Photo is already below the clock.');
      return;
    }
    undoSnapshot = { scalePct, posXPct, posYPct };
    scalePct = result.scalePct;
    posYPct = result.posYPct;
    renderPreviewNow();
    setStatus('Moved photo below the clock.');
  });

  undoClockBtn.addEventListener('click', () => {
    if (opState === 'exporting' || !undoSnapshot) return;
    scalePct = undoSnapshot.scalePct;
    posXPct = undoSnapshot.posXPct;
    posYPct = undoSnapshot.posYPct;
    undoSnapshot = null;
    setPlacementAlert('');
    renderPreviewNow();
    setStatus('Undid move below clock.');
  });

  // Exports & Pair preview
  downloadBtn.addEventListener('click', () => {
    if (customInvalid) {
      validateAndApplyCustomInputs(true);
      return;
    }
    void runSingleExport();
  });

  pairToggleBtn.addEventListener('click', () => {
    if (opState === 'exporting' || !source) return;
    pairPreview = !pairPreview;
    renderPreviewNow();
  });

  pairZipBtn.addEventListener('click', () => {
    if (customInvalid) {
      validateAndApplyCustomInputs(true);
      return;
    }
    void runPairZipExport();
  });

  // Hashchange (#bg switching) & responsive stage box updates (never overwrites user's target choice)
  window.addEventListener('hashchange', () => {
    const bg = readHashOrSearchParams(location).get('bg');
    if (bg) {
      void resolveAndLoadBgSlug(bg);
    }
  });

  const resizeObserver = typeof ResizeObserver === 'function'
    ? new ResizeObserver(() => {
        if (source) scheduleRender();
        else syncStickySafety();
      })
    : null;
  resizeObserver?.observe(stageEl);
  window.addEventListener('resize', () => syncStickySafety(), { passive: true });

  window.addEventListener('pagehide', (event) => {
    // "Back" can bring this same page to life again, so keep the photo and preview it still needs.
    if (event.persisted) return;
    rafRender.cancel();
    if (abortCtrl) abortCtrl.abort();
    resizeObserver?.disconnect();
    if (source) {
      try {
        source.closePreview();
      } catch {}
    }
    releaseCanvas(previewCanvas);
    releaseCanvas(pairCanvas);
    urlManager.revokeAll();
  });

  // ---- Initial boot -------------------------------------------------------------------------
  applyDetectedTarget(false);
  renderSwatches();

  if (!hasCanvas2d) {
    setSourceAlert('This browser can’t create the image. Try another browser.');
    opState = 'error';
    syncUiState();
    return;
  }

  const initialBg = readHashOrSearchParams(location).get('bg');
  if (initialBg) {
    void resolveAndLoadBgSlug(initialBg);
  } else if (samples.length > 0) {
    void loadCatalogEntry(
      sampleEntry(samples[0], 'sample'),
      false,
      true,
    );
  } else {
    opState = 'empty';
    renderPreviewNow();
  }
}

const bootWallpaperResizer = (): void => {
  queueMicrotask(() => initWallpaperResizer());
};
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootWallpaperResizer, { once: true });
} else {
  bootWallpaperResizer();
}
