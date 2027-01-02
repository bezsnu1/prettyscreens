import { fetchSearchIndex, trackHit, type SearchIndexItem } from './shared';
import { setToolWallpaper } from './tool-wallpaper';
import {
  CROPPER_PRESETS,
  MAX_SCREENS,
  applyDragDeltaToPan,
  bezelMmToPixels,
  buildScreenExportFilename,
  buildSpanExportFilename,
  clampBezelPx,
  clampOffsetY,
  clampPan,
  clampScreenDim,
  clampZoom,
  computeMultiScreenCropLayout,
  computeSafeSpanCanvasSize,
  computeScreenOverlays,
  fitCanvasScreenLabel,
  isKnownCropperPreset,
  resolveCropperPreset,
  type CropperLayoutResult,
  type CropperScreenInput,
  type ExportMimeFormat,
  type ScreenKind,
  type TaskbarOsMode,
  type VerticalAlignMode,
} from '../lib/custom-cropper-math';
import { buildHowToSetWallpaperTxt, buildZipParts } from '../lib/tools-math';
import {
  createObjectUrlManager,
  createRafScheduler,
  escapeHtml,
  readHashOrSearchParams,
  releaseCanvas,
  revokePendingDownloadUrls,
  sanitizeDownloadFilename,
  sanitizeLabelParam,
  sanitizePixelDimParam,
  sanitizeSafeUrl,
  sanitizeSlugParam,
  triggerSafeBlobDownload,
  validateDecodedImageDimensions,
  validateLocalImageFile,
  yieldToMain,
} from '../lib/tool-hardening';
import { fileSize, previewShowsWholeFile, previewUrl } from '../lib/tool-preview';

interface GallerySample {
  slug: string;
  title: string;
  thumb: string;
  full: string;
  color: string;
  width: number;
  height: number;
  dlSize?: [number, number];
}

interface WindowWithToast extends Window {
  whToast?: (msg: string) => void;
}

const win = window as WindowWithToast;
const root = document.getElementById('custom-cropper-app');

if (root) {
  const imageBase = (root.dataset.imageBase || '').replace(/\/+$/, '');
  const initialSamples: GallerySample[] = JSON.parse(root.dataset.samples || '[]');

  const canvas = document.getElementById('cc-canvas') as HTMLCanvasElement | null;
  const stage = document.getElementById('cc-stage');
  const fileInput = document.getElementById('cc-file') as HTMLInputElement | null;
  const uploadBtn = document.getElementById('cc-upload-btn') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('cc-reset-btn') as HTMLButtonElement | null;
  const rgbLink = document.getElementById('cc-rgb-link') as HTMLAnchorElement | null;
  const presetBar = document.getElementById('cc-presets');
  const presetSummaryEl = document.getElementById('cc-preset-summary');
  const screensEditor = document.getElementById('cc-screens-editor');
  const addMonitorBtn = document.getElementById('cc-add-monitor') as HTMLButtonElement | null;
  const addPhoneBtn = document.getElementById('cc-add-phone') as HTMLButtonElement | null;

  const zoomInput = document.getElementById('cc-zoom') as HTMLInputElement | null;
  const zoomOut = document.getElementById('cc-zoom-out');
  const panXInput = document.getElementById('cc-pan-x') as HTMLInputElement | null;
  const panXOut = document.getElementById('cc-pan-x-out');
  const panYInput = document.getElementById('cc-pan-y') as HTMLInputElement | null;
  const panYOut = document.getElementById('cc-pan-y-out');
  const bezelInput = document.getElementById('cc-bezel') as HTMLInputElement | null;
  const bezelOut = document.getElementById('cc-bezel-out');
  const compensateCheck = document.getElementById('cc-compensate-bezel') as HTMLInputElement | null;
  const flipCheck = document.getElementById('cc-flip-h') as HTMLInputElement | null;
  const alignSelect = document.getElementById('cc-align') as HTMLSelectElement | null;

  const bezelMmInput = document.getElementById('cc-bezel-mm') as HTMLInputElement | null;
  const bezelDiagInput = document.getElementById('cc-bezel-diag') as HTMLInputElement | null;
  const bezelCalcBtn = document.getElementById('cc-bezel-calc') as HTMLButtonElement | null;

  const ovClockCheck = document.getElementById('cc-ov-clock') as HTMLInputElement | null;
  const ovTaskbarCheck = document.getElementById('cc-ov-taskbar') as HTMLInputElement | null;
  const ovIconsCheck = document.getElementById('cc-ov-icons') as HTMLInputElement | null;
  const ovBezelCheck = document.getElementById('cc-ov-bezel') as HTMLInputElement | null;
  const osSelect = document.getElementById('cc-os-select') as HTMLSelectElement | null;

  const formatSelect = document.getElementById('cc-format') as HTMLSelectElement | null;
  const qualityWrap = document.getElementById('cc-quality-wrap');
  const qualityInput = document.getElementById('cc-quality') as HTMLInputElement | null;
  const qualityOut = document.getElementById('cc-quality-out');

  const perScreenActions = document.getElementById('cc-screen-downloads');
  const zipBtn = document.getElementById('cc-download-zip') as HTMLButtonElement | null;
  const spanBtn = document.getElementById('cc-download-span') as HTMLButtonElement | null;
  const sharpnessBadge = document.getElementById('cc-sharpness-badge');
  const sourceMetaEl = document.getElementById('cc-source-meta');
  const spanMetaEl = document.getElementById('cc-span-meta');
  const statusEl = document.getElementById('cc-status');

  const searchInput = document.getElementById('cc-gallery-search') as HTMLInputElement | null;
  const filterSelect = document.getElementById('cc-gallery-filter') as HTMLSelectElement | null;
  const pickerGrid = document.getElementById('cc-picker-grid');
  const pickerCountEl = document.getElementById('cc-picker-count');

  const firstPreset = CROPPER_PRESETS[0];
  let activePresetId = firstPreset.id;
  let screens: CropperScreenInput[] = firstPreset.screens.map((s) => ({ ...s }));
  let align: VerticalAlignMode = firstPreset.defaultAlign;
  let globalBezelPx = firstPreset.defaultBezelPx;
  let compensateBezel = true;
  let zoom = 100;
  let panX = 0;
  let panY = 0;
  let flipH = false;

  let showClock = true;
  let showTaskbar = true;
  let showIcons = false;
  let showBezelGuides = true;
  let taskbarOs: TaskbarOsMode = 'windows';

  let exportFormat: ExportMimeFormat = 'png';
  let webpQuality = 92;

  let currentImg: HTMLImageElement | null = null;
  /** Pixel size of the file being cropped. The picture on screen may be its smaller preview. */
  let currentW = 0;
  let currentH = 0;
  /** Set while only the preview is loaded: where the full file is, and its download once started. */
  let fullFile: { url: string; loading?: Promise<HTMLImageElement>; failed?: boolean } | null = null;
  let currentSlug = initialSamples[0]?.slug || 'custom-wallpaper';
  let currentTitle = initialSamples[0]?.title || 'Wallpaper';
  let currentIsLocal = false;
  let pendingImg: HTMLImageElement | null = null;
  let lastLayout: CropperLayoutResult | null = null;
  let lastPreviewScale = 1;
  let loadSeq = 0;
  let filterSeq = 0;
  let exporting = false;
  let fullCatalog: SearchIndexItem[] | null = null;
  let lastDlSignature = '';
  const urlManager = createObjectUrlManager();

  const setStatus = (msg: string) => {
    if (statusEl) statusEl.textContent = msg;
  };

  const notify = (msg: string) => {
    setStatus(msg);
    if (win.whToast) win.whToast(msg);
  };

  const syncControlReadouts = () => {
    if (zoomInput) zoomInput.value = String(zoom);
    if (zoomOut) zoomOut.textContent = `${zoom}%`;
    if (panXInput) panXInput.value = String(panX);
    if (panXOut) panXOut.textContent = `${panX > 0 ? '+' : ''}${Math.round(panX)}%`;
    if (panYInput) panYInput.value = String(panY);
    if (panYOut) panYOut.textContent = `${panY > 0 ? '+' : ''}${Math.round(panY)}%`;
    if (bezelInput) bezelInput.value = String(globalBezelPx);
    if (bezelOut) bezelOut.textContent = `${globalBezelPx} px`;
    if (compensateCheck) compensateCheck.checked = compensateBezel;
    if (flipCheck) flipCheck.checked = flipH;
    if (alignSelect) alignSelect.value = align;
    if (qualityOut) qualityOut.textContent = `${webpQuality}%`;
    if (qualityWrap) qualityWrap.hidden = exportFormat !== 'webp';
  };

  const renderScreensEditor = () => {
    if (!screensEditor) return;
    screensEditor.innerHTML = '';
    screens.forEach((s, idx) => {
      const row = document.createElement('div');
      row.className = 'cc-screen-row';
      const isLast = idx === screens.length - 1;
      row.innerHTML = `
        <div class="cc-screen-row-head">
          <input type="text" class="cc-input cc-name-in" value="${escapeHtml(s.label)}" aria-label="Screen ${idx + 1} label" maxlength="28" />
          <select class="cc-select cc-kind-in" aria-label="Screen ${idx + 1} type">
            <option value="desktop"${s.kind !== 'phone' ? ' selected' : ''}>Monitor</option>
            <option value="phone"${s.kind === 'phone' ? ' selected' : ''}>Phone</option>
          </select>
          ${screens.length > 1 ? `<button type="button" class="cc-rm-btn" aria-label="Remove screen ${idx + 1}" title="Remove screen">×</button>` : ''}
        </div>
        <div class="cc-screen-dims">
          <label><span>W (px)</span><input type="number" class="cc-input cc-w-in" min="320" max="11520" step="10" value="${s.width}" /></label>
          <label><span>H (px)</span><input type="number" class="cc-input cc-h-in" min="320" max="11520" step="10" value="${s.height}" /></label>
          <label><span>Offset Y</span><input type="number" class="cc-input cc-oy-in" min="-2400" max="2400" step="20" value="${s.offsetY ?? 0}" /></label>
          ${!isLast ? `<label><span>Bezel →</span><input type="number" class="cc-input cc-bz-in" min="0" max="300" step="2" value="${s.bezelRightPx ?? globalBezelPx}" /></label>` : '<div class="cc-end-note">Right edge</div>'}
        </div>
      `;

      const nameIn = row.querySelector<HTMLInputElement>('.cc-name-in');
      const kindIn = row.querySelector<HTMLSelectElement>('.cc-kind-in');
      const wIn = row.querySelector<HTMLInputElement>('.cc-w-in');
      const hIn = row.querySelector<HTMLInputElement>('.cc-h-in');
      const oyIn = row.querySelector<HTMLInputElement>('.cc-oy-in');
      const bzIn = row.querySelector<HTMLInputElement>('.cc-bz-in');
      const rmBtn = row.querySelector<HTMLButtonElement>('.cc-rm-btn');

      nameIn?.addEventListener('input', () => {
        screens[idx].label = sanitizeLabelParam(nameIn.value, 28, `Screen ${idx + 1}`);
        scheduleCanvasRender();
      });
      kindIn?.addEventListener('change', () => {
        screens[idx].kind = kindIn.value === 'phone' ? 'phone' : 'desktop';
        markCustomPreset();
        scheduleCanvasRender();
      });
      wIn?.addEventListener('change', () => {
        screens[idx].width = clampScreenDim(Number(wIn.value), screens[idx].width);
        wIn.value = String(screens[idx].width);
        markCustomPreset();
        scheduleCanvasRender();
      });
      hIn?.addEventListener('change', () => {
        screens[idx].height = clampScreenDim(Number(hIn.value), screens[idx].height);
        hIn.value = String(screens[idx].height);
        markCustomPreset();
        scheduleCanvasRender();
      });
      oyIn?.addEventListener('change', () => {
        screens[idx].offsetY = clampOffsetY(Number(oyIn.value));
        oyIn.value = String(screens[idx].offsetY);
        scheduleCanvasRender();
      });
      bzIn?.addEventListener('change', () => {
        screens[idx].bezelRightPx = clampBezelPx(Number(bzIn.value));
        bzIn.value = String(screens[idx].bezelRightPx);
        scheduleCanvasRender();
      });
      rmBtn?.addEventListener('click', () => {
        if (screens.length <= 1) return;
        screens.splice(idx, 1);
        screens[screens.length - 1].bezelRightPx = 0;
        markCustomPreset();
        renderScreensEditor();
        scheduleCanvasRender();
      });

      screensEditor.appendChild(row);
    });

    if (addMonitorBtn) addMonitorBtn.disabled = screens.length >= MAX_SCREENS;
    if (addPhoneBtn) addPhoneBtn.disabled = screens.length >= MAX_SCREENS;
  };

  const updatePresetSummary = () => {
    if (!presetSummaryEl) return;
    if (activePresetId === 'custom') {
      const count = screens.length;
      presetSummaryEl.textContent = `Custom layout (${count} ${count === 1 ? 'screen' : 'screens'}) — adjust exact pixel sizes, offsets, and bezel cuts below.`;
      return;
    }
    presetSummaryEl.textContent = resolveCropperPreset(activePresetId).summary;
  };

  const updatePresetButtons = () => {
    if (presetBar) {
      for (const btn of presetBar.querySelectorAll<HTMLButtonElement>('[data-cc-preset]')) {
        btn.setAttribute('aria-pressed', btn.dataset.ccPreset === activePresetId ? 'true' : 'false');
      }
    }
    updatePresetSummary();
  };

  const markCustomPreset = () => {
    activePresetId = 'custom';
    updatePresetButtons();
  };

  const syncExportButtons = () => {
    const unavailable = exporting || !currentImg || !currentImg.naturalWidth;
    if (zipBtn) {
      zipBtn.disabled = unavailable;
      zipBtn.setAttribute('aria-busy', String(exporting));
    }
    if (spanBtn) {
      spanBtn.disabled = unavailable;
      spanBtn.setAttribute('aria-busy', String(exporting));
    }
    if (formatSelect) formatSelect.disabled = exporting;
    perScreenActions?.querySelectorAll<HTMLButtonElement>('.cc-screen-dl-btn').forEach((b) => {
      b.disabled = unavailable;
    });
  };

  const renderDownloadButtons = (layout: CropperLayoutResult, force = false) => {
    if (!perScreenActions) return;
    const ext = exportFormat.toUpperCase();
    const safeSpan = computeSafeSpanCanvasSize(layout.spanExport.width, layout.spanExport.height);
    const sig = `${ext}|${safeSpan.width}x${safeSpan.height}|${layout.screens.map((s) => `${s.label}:${s.width}x${s.height}`).join(',')}`;
    if (!force && sig === lastDlSignature) {
      syncExportButtons();
      return;
    }
    lastDlSignature = sig;

    perScreenActions.innerHTML = '';
    for (const s of layout.screens) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'split-pill cc-screen-dl-btn';
      btn.textContent = `${s.index + 1}. ${s.label} (${s.width}×${s.height} ${ext})`;
      btn.addEventListener('click', () => exportSingleScreen(s.index));
      perScreenActions.appendChild(btn);
    }
    if (spanBtn) {
      spanBtn.textContent = `Download Single Span (${safeSpan.width}×${safeSpan.height} ${ext})`;
    }
    if (zipBtn) {
      zipBtn.hidden = layout.screens.length < 2;
      zipBtn.textContent = `Download All ${layout.screens.length} Screens (.ZIP)`;
    }
    syncExportButtons();
  };

  const drawCroppedImage = (
    ctx: CanvasRenderingContext2D,
    im: HTMLImageElement,
    layout: CropperLayoutResult,
    crop: { sx: number; sy: number; sw: number; sh: number },
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ) => {
    // Crops are in pixels of the full file, also when the smaller preview is being drawn.
    const fx = im.naturalWidth / layout.imgW;
    const fy = im.naturalHeight / layout.imgH;
    const src = { sx: crop.sx * fx, sy: crop.sy * fy, sw: crop.sw * fx, sh: crop.sh * fy };
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (layout.flipH) {
      ctx.translate(dx + dw, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(im, src.sx, src.sy, src.sw, src.sh, 0, 0, dw, dh);
    } else {
      ctx.drawImage(im, src.sx, src.sy, src.sw, src.sh, dx, dy, dw, dh);
    }
    ctx.restore();
  };

  const renderCanvas = () => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const im = currentImg;
    const imgW = currentW || 3840;
    const imgH = currentH || 2160;
    const layout = computeMultiScreenCropLayout({
      imgW,
      imgH,
      screens,
      globalBezelPx,
      compensateBezel,
      align,
      zoom,
      panX,
      panY,
      flipH,
    });
    lastLayout = layout;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const stageWidth = Math.max(280, Math.min(1120, (stage?.clientWidth || 760) - 16));
    const padX = stageWidth < 460 ? 12 : 24;
    const availW = stageWidth - padX * 2;
    const maxStageH = 440;
    const preliminaryScale = Math.min(availW / layout.virtualWidth, (maxStageH - 76) / layout.virtualHeight);
    const measureLabel = (text: string, fontSize: number) => {
      ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
      return ctx.measureText(text).width;
    };
    const labelLayouts = layout.screens.map((s) => {
      const rw = Math.max(4, s.virtual.w * preliminaryScale);
      const maxLabelW = Math.max(36, rw - 10);
      return { maxLabelW, ...fitCanvasScreenLabel(s.label, s.width, s.height, maxLabelW, measureLabel) };
    });
    const hasStackedLabel = labelLayouts.some((l) => l.lines.length > 1);
    const padY = hasStackedLabel ? 40 : 34;
    const scale = Math.min(availW / layout.virtualWidth, (maxStageH - padY * 2) / layout.virtualHeight);
    lastPreviewScale = 1 / Math.max(0.0001, scale);

    const drawW = Math.max(120, Math.round(layout.virtualWidth * scale));
    const drawH = Math.max(120, Math.round(layout.virtualHeight * scale));
    const cssW = drawW + padX * 2;
    const cssH = drawH + padY * 2 + 10;

    canvas.style.width = `${cssW}px`;
    canvas.style.maxWidth = '100%';
    canvas.style.height = 'auto';
    canvas.style.aspectRatio = `${cssW} / ${cssH}`;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Studio backdrop
    ctx.fillStyle = '#0c0e13';
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle desk grid dots
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let gx = 16; gx < cssW; gx += 20) {
      for (let gy = 16; gy < cssH; gy += 20) {
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }

    const ox = padX;
    const oy = padY;

    // 1. Draw each screen crop + subtle bezel border + UI overlays
    for (const s of layout.screens) {
      const rx = ox + s.virtual.x * scale;
      const ry = oy + s.virtual.y * scale;
      const rw = Math.max(4, s.virtual.w * scale);
      const rh = Math.max(4, s.virtual.h * scale);

      ctx.save();
      const radius = s.kind === 'phone' ? Math.max(6, Math.min(18, rw * 0.12)) : 5;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, radius);
      ctx.clip();

      if (im && im.complete && im.naturalWidth > 0) {
        drawCroppedImage(ctx, im, layout, s.src, rx, ry, rw, rh);
        // Zoomed in so far that the preview looks soft: swap in the full file.
        const previewPx = (s.src.sw / layout.imgW) * im.naturalWidth;
        if (fullFile && !fullFile.failed && rw * dpr > previewPx * 1.5) loadFullImage().catch(() => {});
      } else {
        ctx.fillStyle = '#1b202b';
        ctx.fillRect(rx, ry, rw, rh);
      }

      // Live UI safe-zone overlays (preview only — NEVER exported)
      const zones = computeScreenOverlays(s, {
        showClock,
        showTaskbar,
        showIcons,
        taskbarOs,
      });
      for (const z of zones) {
        const zx = rx + z.x * rw;
        const zy = ry + z.y * rh;
        const zw = z.w * rw;
        const zh = z.h * rh;
        if (z.kind === 'notch') {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
          ctx.beginPath();
          ctx.roundRect(zx, zy, zw, zh, zh / 2);
          ctx.fill();
        } else if (z.kind === 'clock') {
          ctx.fillStyle = 'rgba(12, 16, 24, 0.28)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
          ctx.setLineDash([4, 3]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(zx, zy, zw, zh, 6);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          // Minimalist simulated lock-screen clock typography
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const clockSize = Math.max(10, Math.min(34, zw * 0.34));
          ctx.font = `600 ${clockSize}px system-ui, -apple-system, sans-serif`;
          ctx.fillText('09:41', zx + zw / 2, zy + zh * 0.56);
          if (clockSize >= 14) {
            ctx.font = `500 ${Math.max(7, Math.round(clockSize * 0.28))}px system-ui, -apple-system, sans-serif`;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
            ctx.fillText('Friday, Dec 25', zx + zw / 2, zy + zh * 0.22);
          }
        } else if (z.kind === 'taskbar') {
          ctx.fillStyle = 'rgba(15, 20, 30, 0.62)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(zx, zy, zw, zh, taskbarOs === 'macos' ? 6 : 0);
          ctx.fill();
          ctx.stroke();
          // Tiny centered taskbar icon dots
          const dots = 6;
          const dotSize = Math.max(2.5, Math.min(6, zh * 0.44));
          const gap = dotSize * 1.7;
          const startX = zx + zw / 2 - ((dots - 1) * gap) / 2;
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          for (let d = 0; d < dots; d++) {
            ctx.beginPath();
            ctx.roundRect(startX + d * gap - dotSize / 2, zy + zh / 2 - dotSize / 2, dotSize, dotSize, 1.5);
            ctx.fill();
          }
        } else if (z.kind === 'menubar') {
          ctx.fillStyle = 'rgba(15, 20, 30, 0.55)';
          ctx.fillRect(zx, zy, zw, zh);
        } else if (z.kind === 'icons') {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1;
          ctx.strokeRect(zx, zy, zw, zh);
          ctx.fillRect(zx, zy, zw, zh);
          ctx.setLineDash([]);
        }
      }
      ctx.restore();

      // Physical bezel outline around screen
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, radius);
      ctx.stroke();

      // Screen dimension label above frame (never collides across adjacent monitors on 375px)
      const lbl = labelLayouts[s.index];
      const maxLabelW = Math.max(36, rw - 10);
      ctx.fillStyle = '#e5e7eb';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      if (lbl && lbl.lines.length > 1) {
        ctx.font = `600 ${lbl.fontSize}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(lbl.lines[0], rx + rw / 2, ry - 18, maxLabelW);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = `500 ${Math.max(9, lbl.fontSize - 0.5)}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(lbl.lines[1], rx + rw / 2, ry - 6, maxLabelW);
      } else {
        ctx.font = `600 ${lbl?.fontSize ?? 11}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(lbl?.lines[0] ?? `${s.label} (${s.width}×${s.height})`, rx + rw / 2, ry - 6, maxLabelW);
      }
    }

    // 2. Draw physical bezel cut guides between monitors
    if (showBezelGuides && layout.bezelGaps.length > 0) {
      for (const gap of layout.bezelGaps) {
        const gx = ox + gap.virtual.x * scale;
        const gy = oy + gap.virtual.y * scale;
        const gw = Math.max(3, gap.virtual.w * scale);
        const gh = gap.virtual.h * scale;
        ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
        ctx.fillRect(gx, gy, gw, gh);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(gx, gy, gw, gh);
        ctx.setLineDash([]);
        ctx.fillStyle = '#fde68a';
        ctx.font = '600 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(`${gap.bezelPx}px`, gx + gw / 2, gy + gh + 5);
      }
    }

    // Update live HUD metrics
    if (sharpnessBadge) {
      sharpnessBadge.textContent = layout.overallSharpness.label;
      sharpnessBadge.dataset.level = layout.overallSharpness.level;
    }
    if (sourceMetaEl) {
      sourceMetaEl.textContent = `${currentTitle} · Source ${imgW}×${imgH} px`;
    }
    if (spanMetaEl) {
      const bzNote =
        layout.spanExport.totalBezelTrimmedPx > 0
          ? ` · ${layout.spanExport.totalBezelTrimmedPx}px bezel trimmed`
          : '';
      spanMetaEl.textContent = `Total Span ${layout.spanExport.width}×${layout.spanExport.height} px${bzNote}`;
    }

    renderDownloadButtons(layout);
  };

  const renderScheduler = createRafScheduler(renderCanvas);
  const scheduleCanvasRender = () => renderScheduler.schedule();

  const canvasToBlob = (c: HTMLCanvasElement, format: ExportMimeFormat, qualityPct: number): Promise<Blob> =>
    new Promise((resolve, reject) => {
      const mime = format === 'webp' ? 'image/webp' : 'image/png';
      const q = format === 'webp' ? Math.max(0.5, Math.min(1, qualityPct / 100)) : undefined;
      c.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Failed to encode ${format.toUpperCase()} image`));
      }, mime, q);
    });

  const renderScreenToBlob = async (
    sourceImg: HTMLImageElement,
    layout: CropperLayoutResult,
    screenIndex: number,
    fmt: ExportMimeFormat,
    qualityPct: number,
    slug: string,
  ) => {
    const s = layout.screens[screenIndex];
    if (!s) throw new Error('Screen no longer available');
    const off = document.createElement('canvas');
    off.width = s.width;
    off.height = s.height;
    try {
      const ctx = off.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable');
      drawCroppedImage(ctx, sourceImg, layout, s.src, 0, 0, s.width, s.height);
      const blob = await canvasToBlob(off, fmt, qualityPct);
      const filename = buildScreenExportFilename(
        sanitizeDownloadFilename(slug, 'wallpaper'),
        s.index,
        s.label,
        s.width,
        s.height,
        fmt,
      );
      return { blob, filename };
    } finally {
      releaseCanvas(off);
    }
  };

  /** The picture at full size. Downloads it when only the preview has been loaded so far. */
  const loadFullImage = (forExport = false): Promise<HTMLImageElement> => {
    const file = fullFile;
    if (!file) return Promise.resolve(currentImg!);
    if (forExport) setStatus('Loading the full-size wallpaper…');
    file.loading ??= new Promise<HTMLImageElement>((resolve, reject) => {
      const im = new Image();
      const fail = () => {
        window.clearTimeout(timer);
        im.onload = im.onerror = null;
        im.src = '';
        file.loading = undefined;
        file.failed = true;
        reject(new Error('the full-size wallpaper did not load. Check your connection and try again.'));
      };
      const timer = window.setTimeout(fail, 120_000);
      im.crossOrigin = 'anonymous';
      im.onerror = fail;
      im.onload = () => {
        if (!validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight).ok) return fail();
        window.clearTimeout(timer);
        if (fullFile === file) {
          fullFile = null;
          currentImg = im;
          renderCanvas();
        }
        resolve(im);
      };
      im.src = file.url;
    });
    return file.loading;
  };

  const setExportBusy = (busy: boolean) => {
    exporting = busy;
    syncExportButtons();
  };

  const exportSingleScreen = async (screenIndex: number) => {
    if (exporting) return;
    const layout = lastLayout;
    if (!currentImg || !currentImg.complete || !currentImg.naturalWidth || !layout) {
      setStatus('Load a wallpaper or drop a local photo before exporting.');
      return;
    }
    const fmt = exportFormat;
    const qualityPct = webpQuality;
    const slug = currentSlug;
    setExportBusy(true);
    try {
      const sourceImg = await loadFullImage(true);
      setStatus(`Rendering screen ${screenIndex + 1} (${fmt.toUpperCase()})…`);
      await yieldToMain();
      const { blob, filename } = await renderScreenToBlob(sourceImg, layout, screenIndex, fmt, qualityPct, slug);
      triggerSafeBlobDownload(blob, filename);
      trackHit('tool-custom-cropper', 'download', `single-${fmt}`);
      notify(`Saved ${filename}`);
    } catch (err) {
      notify(`Export failed: ${(err as Error).message}`);
    } finally {
      setExportBusy(false);
    }
  };

  const exportAllZip = async () => {
    if (exporting) return;
    const layout = lastLayout;
    if (!currentImg || !currentImg.complete || !currentImg.naturalWidth || !layout) {
      setStatus('Load a wallpaper or drop a local photo before exporting.');
      return;
    }
    const fmt = exportFormat;
    const qualityPct = webpQuality;
    const slug = currentSlug;
    setExportBusy(true);
    try {
      const sourceImg = await loadFullImage(true);
      setStatus(`Packing ${layout.screens.length} exact screen files into ZIP…`);
      await yieldToMain();
      const entries: { name: string; data: Uint8Array }[] = [];
      const fileNames: string[] = [];
      for (const s of layout.screens) {
        const { blob, filename } = await renderScreenToBlob(sourceImg, layout, s.index, fmt, qualityPct, slug);
        entries.push({ name: filename, data: new Uint8Array(await blob.arrayBuffer()) });
        fileNames.push(filename);
      }
      const txt = buildHowToSetWallpaperTxt(fileNames);
      entries.push({ name: 'HOW-TO-SET.txt', data: new TextEncoder().encode(txt) });
      const zipParts = buildZipParts(entries);
      const zipName = `${sanitizeDownloadFilename(slug, 'wallpaper')}-multi-monitor-pack.zip`;
      const zipBlob = new Blob(zipParts as BlobPart[], { type: 'application/zip' });
      entries.length = 0;
      triggerSafeBlobDownload(zipBlob, zipName);
      trackHit('tool-custom-cropper', 'download', `zip-${fileNames.length}x`);
      notify(`Saved ${zipName} (${fileNames.length} screens)`);
    } catch (err) {
      notify(`ZIP export failed: ${(err as Error).message}`);
    } finally {
      setExportBusy(false);
    }
  };

  const exportWideSpan = async () => {
    if (exporting) return;
    const layout = lastLayout;
    if (!currentImg || !currentImg.complete || !currentImg.naturalWidth || !layout) {
      setStatus('Load a wallpaper or drop a local photo before exporting.');
      return;
    }
    const fmt = exportFormat;
    const qualityPct = webpQuality;
    const slug = currentSlug;
    const safeSpan = computeSafeSpanCanvasSize(layout.spanExport.width, layout.spanExport.height);
    setExportBusy(true);
    const off = document.createElement('canvas');
    off.width = safeSpan.width;
    off.height = safeSpan.height;
    try {
      const sourceImg = await loadFullImage(true);
      setStatus(`Rendering single wide span ${safeSpan.width}×${safeSpan.height} (${fmt.toUpperCase()})…`);
      await yieldToMain();
      const ctx = off.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable');
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, safeSpan.width, safeSpan.height);
      for (const s of layout.screens) {
        drawCroppedImage(
          ctx,
          sourceImg,
          layout,
          s.src,
          Math.round(s.spanDest.x * safeSpan.scale),
          Math.round(s.spanDest.y * safeSpan.scale),
          Math.max(1, Math.round(s.spanDest.w * safeSpan.scale)),
          Math.max(1, Math.round(s.spanDest.h * safeSpan.scale)),
        );
      }
      const blob = await canvasToBlob(off, fmt, qualityPct);
      const filename = buildSpanExportFilename(sanitizeDownloadFilename(slug, 'wallpaper'), safeSpan.width, safeSpan.height, fmt);
      triggerSafeBlobDownload(blob, filename);
      trackHit('tool-custom-cropper', 'download', `span-${safeSpan.width}x${safeSpan.height}`);
      notify(safeSpan.capped ? `Saved ${filename} (scaled to browser Canvas limit)` : `Saved ${filename}`);
    } catch (err) {
      notify(`Span export failed: ${(err as Error).message}`);
    } finally {
      releaseCanvas(off);
      setExportBusy(false);
    }
  };

  const syncGalleryPressed = (activeSlug: string) => {
    if (!pickerGrid) return;
    for (const el of pickerGrid.querySelectorAll<HTMLButtonElement>('.vb-pick')) {
      el.setAttribute('aria-pressed', el.dataset.slug === activeSlug ? 'true' : 'false');
    }
  };

  const cancelPendingImage = () => {
    if (!pendingImg) return;
    pendingImg.onload = null;
    pendingImg.onerror = null;
    pendingImg.src = '';
    pendingImg = null;
  };

  const updateRgbBridge = (isLocal: boolean) => {
    if (!rgbLink) return;
    if (!isLocal && currentSlug) {
      rgbLink.href = `/tools/desk-rgb-theme-matcher/#slug=${encodeURIComponent(currentSlug)}`;
      rgbLink.title = `Match Desk RGB LEDs & OS Theme to ${currentTitle}`;
    } else {
      rgbLink.href = '/tools/desk-rgb-theme-matcher/';
      rgbLink.title = 'Open Desk RGB Matcher';
    }
  };

  const loadImageSource = (
    srcUrl: string,
    slug: string,
    title: string,
    fallbackUrl?: string,
    isLocal = false,
    isFallbackAttempt = false,
    preview?: { fullUrl: string; width: number; height: number },
  ) => {
    const safeSrc = sanitizeSafeUrl(srcUrl, { allowBlob: isLocal });
    if (!safeSrc) {
      if (isLocal && srcUrl) urlManager.discard(srcUrl, 'upload');
      syncGalleryPressed(currentIsLocal ? '' : currentSlug);
      setStatus('Blocked invalid image URL.');
      return;
    }
    cancelPendingImage();
    const seq = ++loadSeq;
    setStatus(`Loading ${title}…`);
    const im = new Image();
    pendingImg = im;
    if (!isLocal) im.crossOrigin = 'anonymous';
    im.onload = () => {
      if (pendingImg === im) pendingImg = null;
      if (seq !== loadSeq) {
        if (isLocal) urlManager.discard(safeSrc, 'upload');
        return;
      }
      const dimCheck = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
      if (!dimCheck.ok) {
        if (isLocal) urlManager.discard(safeSrc, 'upload');
        syncGalleryPressed(currentIsLocal ? '' : currentSlug);
        notify(dimCheck.reason);
        return;
      }
      if (isLocal) {
        urlManager.commit(safeSrc, 'upload');
      } else {
        urlManager.revokeSlot('upload');
      }
      currentImg = im;
      currentW = preview?.width ?? im.naturalWidth;
      currentH = preview?.height ?? im.naturalHeight;
      fullFile = preview ? { url: preview.fullUrl } : null;
      currentIsLocal = isLocal;
      setToolWallpaper(isLocal ? undefined : slug, im.naturalHeight > im.naturalWidth);
      currentSlug = slug;
      currentTitle = title;
      syncGalleryPressed(isLocal ? '' : slug);
      updateRgbBridge(isLocal);
      renderCanvas();
      syncExportButtons();
      setStatus(
        isFallbackAttempt
          ? `Full-resolution source unavailable; loaded ${im.naturalWidth}×${im.naturalHeight} preview instead.`
          : 'Drag or use arrow keys to pan · Scroll or +/- to zoom · Everything stays in your browser.',
      );
    };
    im.onerror = () => {
      if (pendingImg === im) pendingImg = null;
      if (isLocal) urlManager.discard(safeSrc, 'upload');
      if (seq !== loadSeq) return;
      if (preview) {
        loadImageSource(preview.fullUrl, slug, title, fallbackUrl, isLocal);
      } else if (fallbackUrl && fallbackUrl !== srcUrl) {
        loadImageSource(fallbackUrl, slug, title, undefined, isLocal, true);
      } else {
        syncGalleryPressed(currentIsLocal ? '' : currentSlug);
        syncExportButtons();
        setStatus('Could not load that image (try another wallpaper or upload a local file).');
      }
    };
    im.src = safeSrc;
  };

  // Arranging screens only needs the small preview. The full file is fetched for the export.
  const loadGalleryItem = (item: Omit<GallerySample, 'color'>) => {
    const fullUrl = sanitizeSafeUrl(item.full);
    if (fullUrl && previewShowsWholeFile(item)) {
      loadImageSource(previewUrl(item.thumb), item.slug, item.title, item.thumb, false, false, { fullUrl, ...fileSize(item) });
    } else {
      loadImageSource(item.full, item.slug, item.title, item.thumb);
    }
  };

  const handleLocalFile = (file: File) => {
    const check = validateLocalImageFile(file);
    if (!check.ok) {
      notify(check.reason);
      return;
    }
    const url = urlManager.stage(file, 'upload');
    const cleanName = sanitizeDownloadFilename(check.safeName, 'local-photo');
    loadImageSource(url, cleanName, check.safeName, undefined, true);
  };

  // Interactive Canvas Pointer Drag-Pan + Wheel Zoom + Keyboard Accessibility (WCAG 2.1.1)
  if (canvas) {
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('is-dragging');
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging || !lastLayout) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const next = applyDragDeltaToPan(lastLayout, dx, dy, lastPreviewScale);
      panX = next.panX;
      panY = next.panY;
      syncControlReadouts();
      scheduleCanvasRender();
    });
    const endDrag = () => {
      dragging = false;
      canvas.classList.remove('is-dragging');
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('dblclick', () => {
      zoom = 100;
      panX = 0;
      panY = 0;
      syncControlReadouts();
      scheduleCanvasRender();
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const step = e.deltaY < 0 ? 10 : -10;
        zoom = clampZoom(zoom + step);
        syncControlReadouts();
        scheduleCanvasRender();
      },
      { passive: false },
    );
    canvas.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 15 : 5;
      if (e.key === 'ArrowLeft') panX = clampPan(panX - step);
      else if (e.key === 'ArrowRight') panX = clampPan(panX + step);
      else if (e.key === 'ArrowUp') panY = clampPan(panY - step);
      else if (e.key === 'ArrowDown') panY = clampPan(panY + step);
      else if (e.key === '+' || e.key === '=') zoom = clampZoom(zoom + 10);
      else if (e.key === '-' || e.key === '_') zoom = clampZoom(zoom - 10);
      else if (e.key === '0') {
        zoom = 100;
        panX = 0;
        panY = 0;
      } else {
        return;
      }
      e.preventDefault();
      syncControlReadouts();
      scheduleCanvasRender();
    });
  }

  // Drag & Drop local files onto stage
  if (stage) {
    stage.addEventListener('dragover', (e) => {
      e.preventDefault();
      stage.classList.add('is-drop-over');
    });
    stage.addEventListener('dragleave', () => stage.classList.remove('is-drop-over'));
    stage.addEventListener('drop', (e) => {
      e.preventDefault();
      stage.classList.remove('is-drop-over');
      const file = e.dataTransfer?.files?.[0];
      if (file) handleLocalFile(file);
    });
  }

  // Wire controls
  uploadBtn?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) handleLocalFile(f);
    fileInput.value = '';
  });

  const applyPreset = (presetId: string, resetFlip = false) => {
    const preset = resolveCropperPreset(presetId);
    activePresetId = preset.id;
    screens = preset.screens.map((s) => ({ ...s }));
    align = preset.defaultAlign;
    globalBezelPx = preset.defaultBezelPx;
    compensateBezel = true;
    zoom = 100;
    panX = 0;
    panY = 0;
    if (resetFlip) flipH = false;
    updatePresetButtons();
    syncControlReadouts();
    renderScreensEditor();
    renderCanvas();
  };

  resetBtn?.addEventListener('click', () => {
    applyPreset(activePresetId === 'custom' ? CROPPER_PRESETS[0].id : activePresetId, true);
  });

  presetBar?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-cc-preset]');
    if (!btn) return;
    applyPreset(btn.dataset.ccPreset || CROPPER_PRESETS[0].id);
  });

  addMonitorBtn?.addEventListener('click', () => {
    if (screens.length >= MAX_SCREENS) return;
    if (screens.length > 0) screens[screens.length - 1].bezelRightPx = globalBezelPx || 40;
    screens.push({
      id: `s${screens.length + 1}`,
      label: `Monitor ${screens.length + 1}`,
      width: 2560,
      height: 1440,
      kind: 'desktop',
      bezelRightPx: 0,
      offsetY: 0,
    });
    markCustomPreset();
    renderScreensEditor();
    renderCanvas();
  });

  addPhoneBtn?.addEventListener('click', () => {
    if (screens.length >= MAX_SCREENS) return;
    if (screens.length > 0) screens[screens.length - 1].bezelRightPx = globalBezelPx || 32;
    screens.push({
      id: `s${screens.length + 1}`,
      label: 'Phone Lock Screen',
      width: 1320,
      height: 2868,
      kind: 'phone',
      bezelRightPx: 0,
      offsetY: 0,
    });
    markCustomPreset();
    renderScreensEditor();
    renderCanvas();
  });

  zoomInput?.addEventListener('input', () => {
    zoom = clampZoom(Number(zoomInput.value));
    syncControlReadouts();
    scheduleCanvasRender();
  });
  panXInput?.addEventListener('input', () => {
    panX = clampPan(Number(panXInput.value));
    syncControlReadouts();
    scheduleCanvasRender();
  });
  panYInput?.addEventListener('input', () => {
    panY = clampPan(Number(panYInput.value));
    syncControlReadouts();
    scheduleCanvasRender();
  });
  bezelInput?.addEventListener('input', () => {
    globalBezelPx = clampBezelPx(Number(bezelInput.value));
    for (let i = 0; i < screens.length - 1; i++) screens[i].bezelRightPx = globalBezelPx;
    syncControlReadouts();
    renderScreensEditor();
    scheduleCanvasRender();
  });
  bezelCalcBtn?.addEventListener('click', () => {
    const mm = Number(bezelMmInput?.value || 10);
    const diag = Number(bezelDiagInput?.value || 27);
    const refScreen = screens[0] || { width: 2560, height: 1440 };
    globalBezelPx = bezelMmToPixels(mm, refScreen.width, refScreen.height, diag);
    for (let i = 0; i < screens.length - 1; i++) screens[i].bezelRightPx = globalBezelPx;
    syncControlReadouts();
    renderScreensEditor();
    scheduleCanvasRender();
    notify(`Applied ${globalBezelPx}px bezel (${mm}mm on ${diag}" panel)`);
  });
  compensateCheck?.addEventListener('change', () => {
    compensateBezel = compensateCheck.checked;
    scheduleCanvasRender();
  });
  flipCheck?.addEventListener('change', () => {
    flipH = flipCheck.checked;
    scheduleCanvasRender();
  });
  alignSelect?.addEventListener('change', () => {
    const v = alignSelect.value;
    align = v === 'top' || v === 'bottom' ? v : 'center';
    scheduleCanvasRender();
  });

  ovClockCheck?.addEventListener('change', () => {
    showClock = ovClockCheck.checked;
    scheduleCanvasRender();
  });
  ovTaskbarCheck?.addEventListener('change', () => {
    showTaskbar = ovTaskbarCheck.checked;
    scheduleCanvasRender();
  });
  ovIconsCheck?.addEventListener('change', () => {
    showIcons = ovIconsCheck.checked;
    scheduleCanvasRender();
  });
  ovBezelCheck?.addEventListener('change', () => {
    showBezelGuides = ovBezelCheck.checked;
    scheduleCanvasRender();
  });
  osSelect?.addEventListener('change', () => {
    taskbarOs = osSelect.value === 'macos' ? 'macos' : 'windows';
    scheduleCanvasRender();
  });

  formatSelect?.addEventListener('change', () => {
    exportFormat = formatSelect.value === 'webp' ? 'webp' : 'png';
    syncControlReadouts();
    if (lastLayout) renderDownloadButtons(lastLayout, true);
  });
  qualityInput?.addEventListener('input', () => {
    webpQuality = Math.max(75, Math.min(100, Number(qualityInput.value) || 92));
    syncControlReadouts();
  });

  zipBtn?.addEventListener('click', exportAllZip);
  spanBtn?.addEventListener('click', exportWideSpan);

  // Full Gallery Search Picker via lazy /search-index.json
  const initialPickerLabel =
    pickerCountEl?.textContent?.trim() ||
    `Showing ${initialSamples.length} curated picks — type to search all gallery wallpapers`;
  const toSample = (w: SearchIndexItem): GallerySample => ({
    slug: w.slug,
    title: w.title,
    thumb: w.thumb,
    full: w.dl ? `${imageBase}/wallpapers/${w.slug}/${w.dl}` : w.thumb,
    color: w.color,
    width: w.width,
    height: w.height,
    dlSize: w.dlSize,
  });
  const renderPickerCards = (items: GallerySample[], totalLabel: string) => {
    if (!pickerGrid) return;
    pickerGrid.innerHTML = '';
    if (pickerCountEl) pickerCountEl.textContent = totalLabel;
    for (const item of items) {
      const safeThumb = sanitizeSafeUrl(item.thumb);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vb-pick';
      btn.dataset.slug = item.slug;
      btn.title = `${item.title} (${item.width}×${item.height})`;
      btn.setAttribute('aria-label', `Load ${item.title} into Multi-Monitor Cropper`);
      btn.setAttribute('aria-pressed', !currentIsLocal && item.slug === currentSlug ? 'true' : 'false');
      btn.style.background = item.color || '#111827';
      btn.innerHTML = `<img src="${escapeHtml(safeThumb)}" alt="${escapeHtml(item.title)}" width="160" height="110" loading="lazy" decoding="async" />`;
      btn.addEventListener('click', () => {
        for (const el of pickerGrid.querySelectorAll('.vb-pick')) el.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-pressed', 'true');
        loadGalleryItem(item);
      });
      pickerGrid.appendChild(btn);
    }
  };

  const ensureCatalogLoaded = async () => {
    if (fullCatalog) return fullCatalog;
    try {
      fullCatalog = await fetchSearchIndex();
    } catch {
      /* fall back to initialSamples */
    }
    return fullCatalog;
  };

  const runGalleryFilter = async () => {
    const seq = ++filterSeq;
    const q = (searchInput?.value || '').trim().toLowerCase();
    const filter = filterSelect?.value || 'all';
    if (q || filter !== 'all') {
      await ensureCatalogLoaded();
    }
    if (seq !== filterSeq) return;
    if (!fullCatalog) {
      renderPickerCards(initialSamples, initialPickerLabel);
      return;
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const matched = fullCatalog.filter((w) => {
      const ratio = w.width / Math.max(1, w.height);
      if (filter === 'triple' && ratio < 4.5) return false;
      if (filter === 'dual' && (ratio < 2.85 || ratio >= 4.5)) return false;
      if (filter === 'ultrawide' && (ratio < 2.0 || ratio >= 2.85)) return false;
      if (filter === '4k' && !(w.width >= 3840 && w.height >= 2160)) return false;
      if (filter === 'phone' && w.orientation !== 'portrait') return false;
      if (!tokens.length) return true;
      const hay = `${w.slug} ${w.title} ${w.category} ${(w.tags || []).join(' ')}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });

    const mapped: GallerySample[] = matched.slice(0, 24).map(toSample);
    renderPickerCards(mapped, `Showing ${mapped.length} of ${matched.length} matching gallery wallpapers`);
  };

  let searchTimer = 0;
  searchInput?.addEventListener('focus', () => {
    void ensureCatalogLoaded();
  });
  searchInput?.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => void runGalleryFilter(), 140);
  });
  filterSelect?.addEventListener('change', () => void runGalleryFilter());

  window.addEventListener('resize', scheduleCanvasRender);
  window.addEventListener('pagehide', () => {
    window.clearTimeout(searchTimer);
    cancelPendingImage();
    renderScheduler.cancel();
    urlManager.revokeAll();
    revokePendingDownloadUrls();
  });
  window.addEventListener('beforeunload', () => {
    cancelPendingImage();
    renderScheduler.cancel();
    urlManager.revokeAll();
    revokePendingDownloadUrls();
  });

  // Boot initial studio state (supporting strictly sanitized deep-links: #preset=...&w=2560&h=1440&label=...&kind=...&slug=... or legacy ?*)
  const bootStudio = async () => {
    const params = readHashOrSearchParams(window.location);
    const presetParam = sanitizeSlugParam(params.get('preset'));
    if (presetParam && isKnownCropperPreset(presetParam)) {
      const preset = resolveCropperPreset(presetParam);
      activePresetId = preset.id;
      screens = preset.screens.map((s) => ({ ...s }));
      align = preset.defaultAlign;
      globalBezelPx = preset.defaultBezelPx;
    }
    const rawW = params.get('w');
    const rawH = params.get('h');
    if (rawW && rawH) {
      const w = sanitizePixelDimParam(rawW, 0, 320, 11520);
      const h = sanitizePixelDimParam(rawH, 0, 320, 11520);
      if (w >= 320 && h >= 320) {
        const kind: ScreenKind = params.get('kind') === 'phone' || (h > w && w <= 1600) ? 'phone' : 'desktop';
        const customLabel = sanitizeLabelParam(params.get('label'), 28, `${w}×${h}`);
        activePresetId = 'custom';
        screens = [
          {
            id: 's1',
            label: customLabel,
            width: w,
            height: h,
            kind,
            bezelRightPx: 0,
            offsetY: 0,
          },
        ];
        globalBezelPx = 0;
      }
    }

    updatePresetButtons();
    syncControlReadouts();
    renderScreensEditor();
    renderPickerCards(initialSamples, initialPickerLabel);

    const slugParam = sanitizeSlugParam(params.get('slug'));
    if (slugParam) {
      const direct = initialSamples.find((s) => s.slug === slugParam);
      if (direct) {
        loadGalleryItem(direct);
        return;
      }
      await ensureCatalogLoaded();
      if (loadSeq !== 0) return;
      const catalogMatch = fullCatalog?.find((w) => w.slug === slugParam);
      if (catalogMatch) {
        loadGalleryItem(toSample(catalogMatch));
        return;
      }
    }

    if (loadSeq !== 0) return;
    if (initialSamples[0]) {
      loadGalleryItem(initialSamples[0]);
    } else {
      renderCanvas();
    }
  };

  void bootStudio();
}
