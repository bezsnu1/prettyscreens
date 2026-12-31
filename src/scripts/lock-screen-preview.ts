import { trackHit } from './shared';
import { setToolWallpaper } from './tool-wallpaper';
import {
  analyzeClockZoneLuminance,
  buildLockScreenHowToTxt,
  clampHomeBlurPx,
  clampHomeDimPct,
  clampLockZoomPct,
  clampTopDimmerPct,
  computeCoverCrop,
  panAfterDrag,
  zoomForDrag,
  getLockScreenPreset,
  resolveLockScreenBgFromIndex,
  type LockScreenBgIndexItem,
  type LockScreenPreset,
  type LockScreenPreviewMode,
} from '../lib/lock-screen-math';
import { buildZipParts } from '../lib/tools-math';
import { paintWithFilter } from '../lib/canvas-filter';
import {
  createObjectUrlManager,
  readHashOrSearchParams,
  releaseCanvas,
  sanitizeDownloadFilename,
  sanitizeSafeUrl,
  sanitizeSlugParam,
  triggerSafeBlobDownload,
  validateDecodedImageDimensions,
  validateLocalImageFile,
} from '../lib/tool-hardening';

interface GallerySample {
  slug: string;
  title: string;
  thumb: string;
  full: string;
  color: string;
}

interface WindowWithToast extends Window {
  whToast?: (msg: string) => void;
}

const win = window as WindowWithToast;
const root = document.getElementById('lock-preview-app');

if (root) {
  const samples: GallerySample[] = JSON.parse(root.dataset.samples || '[]');
  const fileInput = document.getElementById('ls-file') as HTMLInputElement | null;
  const uploadBtn = document.getElementById('ls-upload-btn') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('ls-reset-btn') as HTMLButtonElement | null;
  const stage = document.getElementById('ls-stage');
  const canvas = document.getElementById('ls-canvas') as HTMLCanvasElement | null;
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-preset]'));
  const modeBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-mode]'));
  const pickBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-pick]'));

  const zoomInput = document.getElementById('ls-zoom') as HTMLInputElement | null;
  const zoomOut = document.getElementById('ls-zoom-out');
  const dimmerInput = document.getElementById('ls-dimmer') as HTMLInputElement | null;
  const dimmerOut = document.getElementById('ls-dimmer-out');
  const dimmerAutoBtn = document.getElementById('ls-dimmer-auto') as HTMLButtonElement | null;
  const homeBlurInput = document.getElementById('ls-home-blur') as HTMLInputElement | null;
  const homeBlurOut = document.getElementById('ls-home-blur-out');
  const homeDimInput = document.getElementById('ls-home-dim') as HTMLInputElement | null;
  const homeDimOut = document.getElementById('ls-home-dim-out');

  const contrastBadge = document.getElementById('ls-contrast-badge');
  const sourceMetaEl = document.getElementById('ls-source-meta');
  const statusEl = document.getElementById('ls-status');
  const dlLockBtn = document.getElementById('ls-dl-lock') as HTMLButtonElement | null;
  const dlHomeBtn = document.getElementById('ls-dl-home') as HTMLButtonElement | null;
  const dlZipBtn = document.getElementById('ls-dl-zip') as HTMLButtonElement | null;

  let preset: LockScreenPreset = getLockScreenPreset('iphone-16-pro-max');
  let mode: LockScreenPreviewMode = 'lock';
  let zoomPct = 100;
  let panX = 0;
  let panY = 0;
  let topDimmerPct = 0;
  let homeBlurPx = 12;
  let homeDimPct = 15;

  let currentImage: HTMLImageElement | null = null;
  let currentName = 'lock-screen-wallpaper';
  let currentSlug = '';
  let currentIsLocal = false;
  let pendingImg: HTMLImageElement | null = null;
  let recommendedDimmerPct = 0;
  let exporting = false;
  let loadSeq = 0;
  let renderRaf = 0;
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragOrigPanX = 0;
  let dragOrigPanY = 0;
  const urlManager = createObjectUrlManager();

  const drawTopClockDimmer = (ctx: CanvasRenderingContext2D, w: number, h: number, pct: number) => {
    if (pct <= 0) return;
    const alpha = clampTopDimmerPct(pct) / 100;
    const grad = ctx.createLinearGradient(0, 0, 0, h * 0.48);
    grad.addColorStop(0, `rgba(0, 0, 0, ${(alpha * 0.96).toFixed(3)})`);
    grad.addColorStop(0.56, `rgba(0, 0, 0, ${(alpha * 0.62).toFixed(3)})`);
    grad.addColorStop(0.84, `rgba(0, 0, 0, ${(alpha * 0.18).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h * 0.5);
  };

  const drawWallpaperBase = (
    ctx: CanvasRenderingContext2D,
    im: HTMLImageElement,
    w: number,
    h: number,
    opts: {
      applyDimmer: boolean;
      blurPx: number;
      dimPct: number;
      zoom?: number;
      panX?: number;
      panY?: number;
      topDimmer?: number;
    },
  ) => {
    const crop = computeCoverCrop(
      im.naturalWidth,
      im.naturalHeight,
      w,
      h,
      opts.zoom ?? zoomPct,
      opts.panX ?? panX,
      opts.panY ?? panY,
    );
    ctx.save();
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, w, h);

    if (opts.blurPx > 0) {
      // Scale blur proportionally to output width (reference preview width = 440 px) and overscan to prevent edge halos.
      const scaledBlur = (opts.blurPx * w) / 440;
      const pad = Math.ceil(scaledBlur * 2.2);
      paintWithFilter(ctx, `blur(${scaledBlur.toFixed(1)}px)`, w, h, (p) =>
        p.drawImage(im, crop.sx, crop.sy, crop.sw, crop.sh, -pad, -pad, w + pad * 2, h + pad * 2),
      );
    } else {
      ctx.drawImage(im, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);
    }

    if (opts.dimPct > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${(clampHomeDimPct(opts.dimPct) / 100).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (opts.applyDimmer) {
      drawTopClockDimmer(ctx, w, h, opts.topDimmer ?? topDimmerPct);
    }
    ctx.restore();
  };

  const drawRoundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  };

  const drawCutoutAndStatus = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.save();
    // Cutout
    ctx.fillStyle = '#050507';
    if (preset.cutout === 'dynamic-island') {
      const iw = w * 0.295;
      const ih = h * 0.032;
      drawRoundRect(ctx, (w - iw) / 2, h * 0.014, iw, ih, ih / 2);
      ctx.fill();
    } else {
      const r = w * 0.022;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.026, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Status bar icons (signal + battery)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    const topY = h * 0.029;
    ctx.font = `600 ${Math.round(w * 0.031)}px -apple-system, BlinkMacSystemFont, "Inter Variable", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('5G', w * 0.075, topY);

    // Minimal battery outline
    const bw = w * 0.062;
    const bh = w * 0.03;
    const bx = w * 0.86;
    const by = topY - bh / 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(1.2, w * 0.003);
    drawRoundRect(ctx, bx, by, bw, bh, bh * 0.28);
    ctx.stroke();
    drawRoundRect(ctx, bx + bw * 0.1, by + bh * 0.18, bw * 0.72, bh * 0.64, bh * 0.14);
    ctx.fill();
    ctx.restore();
  };

  const drawLockScreenOverlay = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.save();
    drawCutoutAndStatus(ctx, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
    ctx.shadowBlur = w * 0.035;
    ctx.shadowOffsetY = w * 0.006;

    // Date line
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.font = `500 ${Math.round(w * 0.044)}px -apple-system, BlinkMacSystemFont, "Inter Variable", sans-serif`;
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    ctx.fillText(today, w / 2, h * 0.145);

    // Clock digits
    ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
    ctx.font = `700 ${Math.round(w * 0.215)}px -apple-system, BlinkMacSystemFont, "Inter Variable", sans-serif`;
    ctx.fillText('9:41', w / 2, h * 0.258);

    // Subtle widget pills
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const widgetY = h * 0.286;
    const widgetH = h * 0.048;
    const widgetGap = w * 0.03;
    const widgetW = (w * 0.74 - widgetGap * 2) / 3;
    const startX = (w - (widgetW * 3 + widgetGap * 2)) / 2;
    const widgetLabels = ['18° Clear', '82%', '10:30'];

    for (let i = 0; i < 3; i++) {
      const wx = startX + i * (widgetW + widgetGap);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.17)';
      drawRoundRect(ctx, wx, widgetY, widgetW, widgetH, widgetH * 0.34);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = Math.max(1, w * 0.0022);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.font = `600 ${Math.round(w * 0.03)}px -apple-system, BlinkMacSystemFont, "Inter Variable", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(widgetLabels[i], wx + widgetW / 2, widgetY + widgetH / 2);
    }

    // Bottom flashlight & camera buttons
    const btnR = w * 0.056;
    const btnY = h * 0.905;
    for (const bx of [w * 0.145, w * 0.855]) {
      ctx.fillStyle = 'rgba(18, 18, 22, 0.44)';
      ctx.beginPath();
      ctx.arc(bx, btnY, btnR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = Math.max(1, w * 0.0022);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = `600 ${Math.round(w * 0.036)}px -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', w * 0.145, btnY + 1);
    ctx.fillText('◎', w * 0.855, btnY + 1);

    // Home indicator bar
    const barW = w * 0.34;
    const barH = Math.max(4, h * 0.0055);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    drawRoundRect(ctx, (w - barW) / 2, h * 0.975, barW, barH, barH / 2);
    ctx.fill();
    ctx.restore();
  };

  const drawHomeScreenOverlay = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.save();
    drawCutoutAndStatus(ctx, w, h);

    const cols = 4;
    const rows = 5;
    const padX = w * 0.075;
    const gapX = w * 0.055;
    const iconSize = (w - padX * 2 - gapX * (cols - 1)) / cols;
    const startY = h * 0.1;
    const rowStep = iconSize + h * 0.044;
    const iconTints = [
      'rgba(255, 255, 255, 0.26)',
      'rgba(186, 214, 255, 0.26)',
      'rgba(196, 245, 220, 0.25)',
      'rgba(255, 224, 194, 0.25)',
    ];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ix = padX + c * (iconSize + gapX);
        const iy = startY + r * rowStep;
        ctx.fillStyle = iconTints[(r + c) % iconTints.length];
        drawRoundRect(ctx, ix, iy, iconSize, iconSize, iconSize * 0.24);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = Math.max(1, w * 0.0022);
        ctx.stroke();

        // App label pill
        const lw = iconSize * 0.68;
        const lh = Math.max(4, h * 0.006);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        drawRoundRect(ctx, ix + (iconSize - lw) / 2, iy + iconSize + h * 0.011, lw, lh, lh / 2);
        ctx.fill();
      }
    }

    // Bottom glass dock
    const dockPad = w * 0.042;
    const dockW = w - dockPad * 2;
    const dockH = iconSize + w * 0.072;
    const dockY = h - dockH - h * 0.032;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    drawRoundRect(ctx, dockPad, dockY, dockW, dockH, dockH * 0.34);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = Math.max(1, w * 0.0022);
    ctx.stroke();

    const dockInnerGap = (dockW - iconSize * 4) / 5;
    for (let c = 0; c < 4; c++) {
      const dx = dockPad + dockInnerGap + c * (iconSize + dockInnerGap);
      const dy = dockY + (dockH - iconSize) / 2;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      drawRoundRect(ctx, dx, dy, iconSize, iconSize, iconSize * 0.24);
      ctx.fill();
    }
    ctx.restore();
  };

  const syncControlReadouts = () => {
    if (zoomInput) zoomInput.value = String(zoomPct);
    if (zoomOut) zoomOut.textContent = `${zoomPct}%`;
    if (dimmerInput) dimmerInput.value = String(topDimmerPct);
    if (dimmerOut) dimmerOut.textContent = `${topDimmerPct}%`;
    if (homeBlurInput) homeBlurInput.value = String(homeBlurPx);
    if (homeBlurOut) homeBlurOut.textContent = `${homeBlurPx} px`;
    if (homeDimInput) homeDimInput.value = String(homeDimPct);
    if (homeDimOut) homeDimOut.textContent = `${homeDimPct}%`;
  };

  const approved = new Set(samples.map((s) => s.slug));
  const setupEntry = document.querySelector('[data-setup-entry]');
  setupEntry?.dispatchEvent(
    new CustomEvent('setup-source', {
      detail: {
        load: () => import('./live-setup'),
        read: () => ({
          image: pendingImg ? null : currentImage,
          kind: 'phone',
          w: preset.width,
          h: preset.height,
          title: currentName,
          x: (panX + 100) / 200,
          y: (panY + 100) / 200,
          zoom: zoomPct / 100,
          dim: topDimmerPct,
          dimmer: drawTopClockDimmer,
        }),
        allowed: (slug: string) => approved.has(slug),
      },
    }),
  );

  const renderPreview = () => {
    setupEntry?.dispatchEvent(new Event('setup-sync'));
    renderRaf = 0;
    if (!canvas || !currentImage) return;
    const prevW = 440;
    const prevH = Math.round((prevW * preset.height) / preset.width);
    canvas.width = prevW;
    canvas.height = prevH;
    canvas.style.aspectRatio = `${preset.width} / ${preset.height}`;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // 1. Always evaluate clock-zone contrast on the Lock Screen frame (with Top Clock Dimmer applied).
    drawWallpaperBase(ctx, currentImage, prevW, prevH, {
      applyDimmer: true,
      blurPx: 0,
      dimPct: 0,
    });
    const lockPixels = ctx.getImageData(0, 0, prevW, prevH).data;
    const contrast = analyzeClockZoneLuminance(lockPixels, prevW, prevH);
    recommendedDimmerPct = contrast.recommendedDimmerPct;

    if (contrastBadge) {
      contrastBadge.textContent = contrast.label;
      contrastBadge.classList.toggle('is-ready', contrast.level === 'crisp');
      contrastBadge.classList.toggle('is-warn', contrast.level === 'bright');
    }

    // 2. Render active preview mode.
    if (mode === 'home') {
      drawWallpaperBase(ctx, currentImage, prevW, prevH, {
        applyDimmer: false,
        blurPx: homeBlurPx,
        dimPct: homeDimPct,
      });
      drawHomeScreenOverlay(ctx, prevW, prevH);
    } else if (mode === 'lock') {
      drawLockScreenOverlay(ctx, prevW, prevH);
    }

    syncControlReadouts();
  };

  const scheduleRender = () => {
    if (!renderRaf) {
      renderRaf = window.requestAnimationFrame(renderPreview);
    }
  };

  interface ExportSnapshot {
    img: HTMLImageElement;
    preset: LockScreenPreset;
    name: string;
    zoom: number;
    panX: number;
    panY: number;
    topDimmer: number;
    homeBlur: number;
    homeDim: number;
  }

  const renderExportBlob = async (variant: 'lock' | 'home', snap: ExportSnapshot): Promise<Blob | null> => {
    const out = document.createElement('canvas');
    out.width = snap.preset.width;
    out.height = snap.preset.height;
    try {
      const ctx = out.getContext('2d');
      if (!ctx) return null;
      if (variant === 'lock') {
        drawWallpaperBase(ctx, snap.img, snap.preset.width, snap.preset.height, {
          applyDimmer: true,
          blurPx: 0,
          dimPct: 0,
          zoom: snap.zoom,
          panX: snap.panX,
          panY: snap.panY,
          topDimmer: snap.topDimmer,
        });
      } else {
        drawWallpaperBase(ctx, snap.img, snap.preset.width, snap.preset.height, {
          applyDimmer: false,
          blurPx: snap.homeBlur,
          dimPct: snap.homeDim,
          zoom: snap.zoom,
          panX: snap.panX,
          panY: snap.panY,
          topDimmer: snap.topDimmer,
        });
      }
      return await new Promise<Blob | null>((resolve) => out.toBlob(resolve, 'image/png'));
    } finally {
      releaseCanvas(out);
    }
  };

  const setExportBusy = (busy: boolean) => {
    exporting = busy;
    const disabled = busy || !currentImage || !currentImage.naturalWidth;
    if (dlLockBtn) dlLockBtn.disabled = disabled;
    if (dlHomeBtn) dlHomeBtn.disabled = disabled;
    if (dlZipBtn) dlZipBtn.disabled = disabled;
  };

  const snapshotExport = (): ExportSnapshot | null => {
    if (!currentImage || !currentImage.complete || !currentImage.naturalWidth) return null;
    return {
      img: currentImage,
      preset,
      name: currentName,
      zoom: zoomPct,
      panX,
      panY,
      topDimmer: topDimmerPct,
      homeBlur: homeBlurPx,
      homeDim: homeDimPct,
    };
  };

  const handleSingleExport = async (variant: 'lock' | 'home') => {
    if (exporting) return;
    const snap = snapshotExport();
    if (!snap) return;
    setExportBusy(true);
    const label = variant === 'lock' ? 'Lock Screen' : 'Blurred Home Screen';
    if (statusEl) statusEl.textContent = `Rendering native ${snap.preset.width}×${snap.preset.height} ${label} PNG…`;
    try {
      const blob = await renderExportBlob(variant, snap);
      if (!blob) throw new Error('Canvas export failed');
      const suffix = variant === 'lock' ? 'lock-screen' : 'home-screen-blur';
      const fileName = `${snap.name}-${snap.preset.id}-${suffix}.png`;
      triggerSafeBlobDownload(blob, fileName, 4000);
      trackHit('tool-lock-screen-preview', 'download', variant);
      if (statusEl) statusEl.textContent = `Downloaded ${fileName} (${snap.preset.width}×${snap.preset.height} PNG).`;
      win.whToast?.(`Saved ${label} PNG`);
    } catch {
      if (statusEl) statusEl.textContent = 'Export failed. Try a smaller image or reload.';
    } finally {
      setExportBusy(false);
    }
  };

  const handleZipExport = async () => {
    if (exporting) return;
    const snap = snapshotExport();
    if (!snap) return;
    setExportBusy(true);
    if (statusEl) statusEl.textContent = `Packaging Lock + Home Screen ZIP (${snap.preset.width}×${snap.preset.height})…`;
    try {
      const lockBlob = await renderExportBlob('lock', snap);
      const homeBlob = await renderExportBlob('home', snap);
      if (!lockBlob || !homeBlob) throw new Error('Canvas export failed');
      const lockBytes = new Uint8Array(await lockBlob.arrayBuffer());
      const homeBytes = new Uint8Array(await homeBlob.arrayBuffer());
      const howToBytes = new TextEncoder().encode(buildLockScreenHowToTxt(snap.preset));
      const zipParts = buildZipParts([
        { name: '01-lock-screen.png', data: lockBytes },
        { name: '02-home-screen-blur.png', data: homeBytes },
        { name: 'HOW-TO-SET.txt', data: howToBytes },
      ]);
      const zipBlob = new Blob(zipParts as BlobPart[], { type: 'application/zip' });
      const fileName = `${snap.name}-${snap.preset.id}-lock-home-pair.zip`;
      triggerSafeBlobDownload(zipBlob, fileName, 4000);
      trackHit('tool-lock-screen-preview', 'download', 'zip');
      if (statusEl) statusEl.textContent = `Downloaded ${fileName} (Lock + Home PNGs + guide).`;
      win.whToast?.('Saved Lock + Home Screen ZIP');
    } catch {
      if (statusEl) statusEl.textContent = 'ZIP export failed. Try downloading Lock or Home PNG individually.';
    } finally {
      setExportBusy(false);
    }
  };

  const syncPickButtons = (slug: string) => {
    pickBtns.forEach((b) => b.setAttribute('aria-pressed', String(!currentIsLocal && b.dataset.lsPick === slug)));
  };

  const cancelPendingImage = () => {
    if (!pendingImg) return;
    pendingImg.onload = null;
    pendingImg.onerror = null;
    pendingImg.src = '';
    pendingImg = null;
  };

  const loadSource = (src: string, label: string, slugName: string, isLocal = false) => {
    const safeSrc = sanitizeSafeUrl(src, { allowBlob: isLocal });
    if (!safeSrc) {
      if (isLocal && src) urlManager.discard(src, 'upload');
      syncPickButtons(currentSlug);
      if (statusEl) statusEl.textContent = 'Blocked invalid image URL.';
      return;
    }
    cancelPendingImage();
    const seq = ++loadSeq;
    if (statusEl) statusEl.textContent = `Loading “${label}”…`;
    const im = new Image();
    pendingImg = im;
      setupEntry?.dispatchEvent(new Event('setup-sync'));
    if (!isLocal) im.crossOrigin = 'anonymous';
    im.onload = () => {
      if (pendingImg === im) pendingImg = null;
      setupEntry?.dispatchEvent(new Event('setup-sync'));
      if (seq !== loadSeq) {
        if (isLocal) urlManager.discard(safeSrc, 'upload');
        return;
      }
      const dimCheck = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
      if (!dimCheck.ok) {
        if (isLocal) urlManager.discard(safeSrc, 'upload');
        syncPickButtons(currentSlug);
        if (statusEl) statusEl.textContent = dimCheck.reason;
        return;
      }
      if (isLocal) {
        urlManager.commit(safeSrc, 'upload');
      } else {
        urlManager.revokeSlot('upload');
      }
      currentImage = im;
      setupEntry?.dispatchEvent(new Event('setup-sync'));
      currentIsLocal = isLocal;
      currentSlug = isLocal ? '' : slugName;
      setToolWallpaper(isLocal ? undefined : slugName, im.naturalHeight > im.naturalWidth);
      currentName = sanitizeDownloadFilename(slugName, 'lock-screen-wallpaper');
      syncPickButtons(currentSlug);
      zoomPct = 100;
      panX = 0;
      panY = 0;
      if (sourceMetaEl) sourceMetaEl.textContent = `${label} · ${im.naturalWidth}×${im.naturalHeight} → ${preset.width}×${preset.height}`;
      if (statusEl) statusEl.textContent = 'Drag the preview to move the picture. Nothing is uploaded.';
      setExportBusy(exporting);
      renderPreview();
    };
    im.onerror = () => {
      if (pendingImg === im) pendingImg = null;
      setupEntry?.dispatchEvent(new Event('setup-sync'));
      if (isLocal) urlManager.discard(safeSrc, 'upload');
      if (seq !== loadSeq) return;
      syncPickButtons(currentSlug);
      setExportBusy(exporting);
      if (statusEl) statusEl.textContent = 'Could not load image. Try uploading a local PNG, JPG, or WebP.';
    };
    im.src = safeSrc;
  };

  const handleFile = (file: File) => {
    const check = validateLocalImageFile(file);
    if (!check.ok) {
      if (statusEl) statusEl.textContent = check.reason;
      return;
    }
    const url = urlManager.stage(file, 'upload');
    const cleanName = sanitizeDownloadFilename(check.safeName, 'lock-screen');
    loadSource(url, check.safeName, cleanName, true);
  };

  // Presets
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.lsPreset || '';
      preset = getLockScreenPreset(id);
      presetBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      if (currentImage && sourceMetaEl) {
        const prefix = sourceMetaEl.textContent?.split(' → ')[0] || `${currentImage.naturalWidth}×${currentImage.naturalHeight}`;
        sourceMetaEl.textContent = `${prefix} → ${preset.width}×${preset.height}`;
      }
      scheduleRender();
    });
  });

  // Preview modes
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.lsMode as LockScreenPreviewMode | undefined;
      if (next !== 'lock' && next !== 'home' && next !== 'clean') return;
      mode = next;
      modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      scheduleRender();
    });
  });

  // Sliders
  zoomInput?.addEventListener('input', () => {
    zoomPct = clampLockZoomPct(Number(zoomInput.value));
    scheduleRender();
  });
  dimmerInput?.addEventListener('input', () => {
    topDimmerPct = clampTopDimmerPct(Number(dimmerInput.value));
    scheduleRender();
  });
  dimmerAutoBtn?.addEventListener('click', () => {
    if (recommendedDimmerPct > 0) {
      topDimmerPct = clampTopDimmerPct(Math.max(topDimmerPct, recommendedDimmerPct));
    } else if (topDimmerPct === 0) {
      topDimmerPct = 20;
    }
    mode = 'lock';
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lsMode === 'lock')));
    scheduleRender();
  });
  homeBlurInput?.addEventListener('input', () => {
    homeBlurPx = clampHomeBlurPx(Number(homeBlurInput.value));
    if (mode !== 'home') {
      mode = 'home';
      modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lsMode === 'home')));
    }
    scheduleRender();
  });
  homeDimInput?.addEventListener('input', () => {
    homeDimPct = clampHomeDimPct(Number(homeDimInput.value));
    if (mode !== 'home') {
      mode = 'home';
      modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lsMode === 'home')));
    }
    scheduleRender();
  });

  resetBtn?.addEventListener('click', () => {
    zoomPct = 100;
    panX = 0;
    panY = 0;
    topDimmerPct = 0;
    homeBlurPx = 12;
    homeDimPct = 15;
    scheduleRender();
  });

  // Pointer drag-to-pan on canvas
  canvas?.addEventListener('pointerdown', (e) => {
    if (!currentImage) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragOrigPanX = panX;
    dragOrigPanY = panY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-dragging');
  });
  canvas?.addEventListener('pointermove', (e) => {
    if (!dragging || !canvas) return;
    const im = currentImage;
    if (!im) return;
    const rect = canvas.getBoundingClientRect();
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return;
    const axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    zoomPct = zoomForDrag(im.naturalWidth, im.naturalHeight, preset.width, preset.height, zoomPct, axis);
    const crop = computeCoverCrop(im.naturalWidth, im.naturalHeight, preset.width, preset.height, zoomPct);
    panX = panAfterDrag(dragOrigPanX, dx / Math.max(1, rect.width), im.naturalWidth, crop.sw);
    panY = panAfterDrag(dragOrigPanY, dy / Math.max(1, rect.height), im.naturalHeight, crop.sh);
    scheduleRender();
  });
  const endDrag = () => {
    dragging = false;
    canvas?.classList.remove('is-dragging');
  };
  canvas?.addEventListener('pointerup', endDrag);
  canvas?.addEventListener('pointercancel', endDrag);

  // Upload & dropzone
  uploadBtn?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) handleFile(f);
    fileInput.value = '';
  });
  stage?.addEventListener('dragover', (e) => {
    e.preventDefault();
    stage.classList.add('is-dragover');
  });
  stage?.addEventListener('dragleave', () => stage.classList.remove('is-dragover'));
  stage?.addEventListener('drop', (e) => {
    e.preventDefault();
    stage.classList.remove('is-dragover');
    const f = e.dataTransfer?.files?.[0];
    if (f) handleFile(f);
  });

  // Gallery picks
  pickBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.lsPick;
      const sample = samples.find((s) => s.slug === slug);
      if (!sample) return;
      pickBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      loadSource(sample.full, sample.title, sample.slug);
    });
  });

  // Exports
  dlLockBtn?.addEventListener('click', () => { void handleSingleExport('lock'); });
  dlHomeBtn?.addEventListener('click', () => { void handleSingleExport('home'); });
  dlZipBtn?.addEventListener('click', () => { void handleZipExport(); });

  window.addEventListener('pagehide', () => {
    if (renderRaf) cancelAnimationFrame(renderRaf);
    urlManager.revokeAll();
  });

  // Initial load: honor sanitized #bg=<slug> (or legacy ?bg=, validated against /motivation/), else load first curated portrait sample.
  const init = async () => {
    const bgParam = sanitizeSlugParam(readHashOrSearchParams(window.location).get('bg'));
    if (bgParam) {
      const localMatch = samples.find((s) => s.slug === bgParam);
      if (localMatch) {
        pickBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lsPick === localMatch.slug)));
        loadSource(localMatch.full, localMatch.title, localMatch.slug);
        return;
      }
      try {
        const idxUrl = document.documentElement.dataset.searchIndex || '/search-index.json';
        const res = await fetch(idxUrl);
        if (res.ok) {
          const items: LockScreenBgIndexItem[] = await res.json();
          const resolved = resolveLockScreenBgFromIndex(bgParam, items);
          if (resolved) {
            approved.add(resolved.slug);
            pickBtns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
            loadSource(resolved.full, resolved.title, resolved.slug);
            return;
          }
        }
      } catch {
        // Fallback to first curated sample
      }
    }
    if (samples[0]) {
      loadSource(samples[0].full, samples[0].title, samples[0].slug);
    }
  };
  void init();
}
