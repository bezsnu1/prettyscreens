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
  computeScreenOverlays,
  resolveCropperPreset,
  type CropperLayoutResult,
  type CropperScreenInput,
  type ExportMimeFormat,
  type ScreenKind,
  type TaskbarOsMode,
  type VerticalAlignMode,
} from '../lib/custom-cropper-math';
import { buildHowToSetWallpaperTxt, buildZipArchive } from '../lib/tools-math';

interface GallerySample {
  slug: string;
  title: string;
  thumb: string;
  full: string;
  color: string;
  width: number;
  height: number;
}

interface SearchIndexItem {
  slug: string;
  title: string;
  category: string;
  tags: string[];
  thumb: string;
  dl: string;
  width: number;
  height: number;
  orientation: 'landscape' | 'portrait' | 'square';
  color: string;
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
  let currentSlug = initialSamples[0]?.slug || 'custom-wallpaper';
  let currentTitle = initialSamples[0]?.title || 'Wallpaper';
  let lastLayout: CropperLayoutResult | null = null;
  let lastPreviewScale = 1;
  let loadSeq = 0;
  let exporting = false;
  let fullCatalog: SearchIndexItem[] | null = null;
  let catalogLoading = false;
  const objectUrls: string[] = [];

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
          <input type="text" class="cc-input cc-name-in" value="${s.label.replace(/"/g, '&quot;')}" aria-label="Screen ${idx + 1} label" maxlength="28" />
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
        screens[idx].label = nameIn.value.trim() || `Screen ${idx + 1}`;
        renderCanvas();
      });
      kindIn?.addEventListener('change', () => {
        screens[idx].kind = kindIn.value === 'phone' ? 'phone' : 'desktop';
        renderCanvas();
      });
      wIn?.addEventListener('change', () => {
        screens[idx].width = clampScreenDim(Number(wIn.value), screens[idx].width);
        wIn.value = String(screens[idx].width);
        renderCanvas();
      });
      hIn?.addEventListener('change', () => {
        screens[idx].height = clampScreenDim(Number(hIn.value), screens[idx].height);
        hIn.value = String(screens[idx].height);
        renderCanvas();
      });
      oyIn?.addEventListener('change', () => {
        screens[idx].offsetY = clampOffsetY(Number(oyIn.value));
        oyIn.value = String(screens[idx].offsetY);
        renderCanvas();
      });
      bzIn?.addEventListener('change', () => {
        screens[idx].bezelRightPx = clampBezelPx(Number(bzIn.value));
        bzIn.value = String(screens[idx].bezelRightPx);
        renderCanvas();
      });
      rmBtn?.addEventListener('click', () => {
        if (screens.length <= 1) return;
        screens.splice(idx, 1);
        screens[screens.length - 1].bezelRightPx = 0;
        activePresetId = 'custom';
        updatePresetButtons();
        renderScreensEditor();
        renderCanvas();
      });

      screensEditor.appendChild(row);
    });

    if (addMonitorBtn) addMonitorBtn.disabled = screens.length >= MAX_SCREENS;
    if (addPhoneBtn) addPhoneBtn.disabled = screens.length >= MAX_SCREENS;
  };

  const updatePresetButtons = () => {
    if (!presetBar) return;
    for (const btn of presetBar.querySelectorAll<HTMLButtonElement>('[data-cc-preset]')) {
      btn.setAttribute('aria-pressed', btn.dataset.ccPreset === activePresetId ? 'true' : 'false');
    }
  };

  const renderDownloadButtons = (layout: CropperLayoutResult) => {
    if (!perScreenActions) return;
    perScreenActions.innerHTML = '';
    const ext = exportFormat.toUpperCase();
    for (const s of layout.screens) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'split-pill cc-screen-dl-btn';
      btn.textContent = `${s.index + 1}. ${s.label} (${s.width}×${s.height} ${ext})`;
      btn.addEventListener('click', () => exportSingleScreen(s.index));
      perScreenActions.appendChild(btn);
    }
    if (spanBtn) {
      spanBtn.textContent = `Download Single Span (${layout.spanExport.width}×${layout.spanExport.height} ${ext})`;
    }
    if (zipBtn) {
      zipBtn.hidden = layout.screens.length < 2;
      zipBtn.textContent = `Download All ${layout.screens.length} Screens (.ZIP)`;
    }
  };

  const drawCroppedImage = (
    ctx: CanvasRenderingContext2D,
    im: HTMLImageElement,
    src: { sx: number; sy: number; sw: number; sh: number },
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    isFlipped: boolean,
  ) => {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (isFlipped) {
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
    const imgW = im?.naturalWidth || 3840;
    const imgH = im?.naturalHeight || 2160;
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
    const stageWidth = Math.max(320, Math.min(1120, (stage?.clientWidth || 760) - 24));
    const padX = 24;
    const padY = 34;
    const availW = stageWidth - padX * 2;
    const maxStageH = 440;
    const scale = Math.min(availW / layout.virtualWidth, (maxStageH - padY * 2) / layout.virtualHeight);
    lastPreviewScale = 1 / Math.max(0.0001, scale);

    const drawW = Math.max(120, Math.round(layout.virtualWidth * scale));
    const drawH = Math.max(120, Math.round(layout.virtualHeight * scale));
    const cssW = drawW + padX * 2;
    const cssH = drawH + padY * 2 + 10;

    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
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
        drawCroppedImage(ctx, im, s.src, rx, ry, rw, rh, layout.flipH);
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

      // Screen dimension label above frame
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${s.label} (${s.width}×${s.height})`, rx + rw / 2, ry - 6);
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

  const canvasToBlob = (c: HTMLCanvasElement, format: ExportMimeFormat, qualityPct: number): Promise<Blob> =>
    new Promise((resolve, reject) => {
      const mime = format === 'webp' ? 'image/webp' : 'image/png';
      const q = format === 'webp' ? Math.max(0.5, Math.min(1, qualityPct / 100)) : undefined;
      c.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Failed to encode ${format.toUpperCase()} image`));
      }, mime, q);
    });

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const renderScreenToBlob = async (layout: CropperLayoutResult, screenIndex: number) => {
    const im = currentImg;
    if (!im) throw new Error('Image not loaded yet');
    const s = layout.screens[screenIndex];
    const off = document.createElement('canvas');
    off.width = s.width;
    off.height = s.height;
    const ctx = off.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    drawCroppedImage(ctx, im, s.src, 0, 0, s.width, s.height, layout.flipH);
    const blob = await canvasToBlob(off, exportFormat, webpQuality);
    const filename = buildScreenExportFilename(currentSlug, s.index, s.label, s.width, s.height, exportFormat);
    return { blob, filename };
  };

  const exportSingleScreen = async (screenIndex: number) => {
    if (exporting || !lastLayout || !currentImg) return;
    exporting = true;
    setStatus(`Rendering screen ${screenIndex + 1} (${exportFormat.toUpperCase()})…`);
    try {
      const { blob, filename } = await renderScreenToBlob(lastLayout, screenIndex);
      triggerDownload(blob, filename);
      notify(`Saved ${filename}`);
    } catch (err) {
      notify(`Export failed: ${(err as Error).message}`);
    } finally {
      exporting = false;
    }
  };

  const exportAllZip = async () => {
    if (exporting || !lastLayout || !currentImg) return;
    exporting = true;
    setStatus(`Packing ${lastLayout.screens.length} exact screen files into ZIP…`);
    try {
      const entries: { name: string; data: Uint8Array }[] = [];
      const fileNames: string[] = [];
      for (const s of lastLayout.screens) {
        const { blob, filename } = await renderScreenToBlob(lastLayout, s.index);
        entries.push({ name: filename, data: new Uint8Array(await blob.arrayBuffer()) });
        fileNames.push(filename);
      }
      const txt = buildHowToSetWallpaperTxt(fileNames);
      entries.push({ name: 'HOW-TO-SET.txt', data: new TextEncoder().encode(txt) });
      const zipBytes = buildZipArchive(entries);
      const zipName = `${currentSlug}-multi-monitor-pack.zip`;
      triggerDownload(new Blob([zipBytes as BlobPart], { type: 'application/zip' }), zipName);
      notify(`Saved ${zipName} (${fileNames.length} screens)`);
    } catch (err) {
      notify(`ZIP export failed: ${(err as Error).message}`);
    } finally {
      exporting = false;
    }
  };

  const exportWideSpan = async () => {
    if (exporting || !lastLayout || !currentImg) return;
    exporting = true;
    const { width, height } = lastLayout.spanExport;
    setStatus(`Rendering single wide span ${width}×${height} (${exportFormat.toUpperCase()})…`);
    try {
      const off = document.createElement('canvas');
      off.width = width;
      off.height = height;
      const ctx = off.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable');
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
      for (const s of lastLayout.screens) {
        drawCroppedImage(ctx, currentImg, s.src, s.spanDest.x, s.spanDest.y, s.spanDest.w, s.spanDest.h, lastLayout.flipH);
      }
      const blob = await canvasToBlob(off, exportFormat, webpQuality);
      const filename = buildSpanExportFilename(currentSlug, width, height, exportFormat);
      triggerDownload(blob, filename);
      notify(`Saved ${filename}`);
    } catch (err) {
      notify(`Span export failed: ${(err as Error).message}`);
    } finally {
      exporting = false;
    }
  };

  const updateRgbBridge = (isLocal: boolean) => {
    if (!rgbLink) return;
    if (!isLocal && currentSlug) {
      rgbLink.href = `/tools/desk-rgb-theme-matcher/?slug=${encodeURIComponent(currentSlug)}`;
      rgbLink.title = `Match Desk RGB LEDs & OS Theme to ${currentTitle}`;
    } else {
      rgbLink.href = '/tools/desk-rgb-theme-matcher/';
      rgbLink.title = 'Open Desk RGB & OS Theme Matcher';
    }
  };

  const loadImageSource = (
    srcUrl: string,
    slug: string,
    title: string,
    fallbackUrl?: string,
    isLocal = false,
  ) => {
    const seq = ++loadSeq;
    setStatus(`Loading ${title}…`);
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      if (seq !== loadSeq) return;
      currentImg = im;
      currentSlug = slug;
      currentTitle = title;
      updateRgbBridge(isLocal);
      renderCanvas();
      setStatus('Drag preview to pan · Scroll to zoom · Everything stays in your browser.');
    };
    im.onerror = () => {
      if (seq !== loadSeq) return;
      if (fallbackUrl && fallbackUrl !== srcUrl) {
        loadImageSource(fallbackUrl, slug, title, undefined, isLocal);
      } else {
        setStatus('Could not load that image (try another wallpaper or upload a local file).');
      }
    };
    im.src = srcUrl;
  };

  const handleLocalFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      notify('Please pick an image file (PNG, JPG, WebP, or AVIF).');
      return;
    }
    const url = URL.createObjectURL(file);
    objectUrls.push(url);
    const cleanName = file.name.replace(/\.[^.]+$/, '') || 'local-photo';
    loadImageSource(url, cleanName, file.name, undefined, true);
  };

  // Interactive Canvas Pointer Drag-Pan + Wheel Zoom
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
      renderCanvas();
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
      renderCanvas();
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const step = e.deltaY < 0 ? 10 : -10;
        zoom = clampZoom(zoom + step);
        syncControlReadouts();
        renderCanvas();
      },
      { passive: false },
    );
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

  resetBtn?.addEventListener('click', () => {
    const preset = resolveCropperPreset(activePresetId === 'custom' ? CROPPER_PRESETS[0].id : activePresetId);
    activePresetId = preset.id;
    screens = preset.screens.map((s) => ({ ...s }));
    align = preset.defaultAlign;
    globalBezelPx = preset.defaultBezelPx;
    compensateBezel = true;
    zoom = 100;
    panX = 0;
    panY = 0;
    flipH = false;
    updatePresetButtons();
    syncControlReadouts();
    renderScreensEditor();
    renderCanvas();
  });

  presetBar?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-cc-preset]');
    if (!btn) return;
    const preset = resolveCropperPreset(btn.dataset.ccPreset);
    activePresetId = preset.id;
    screens = preset.screens.map((s) => ({ ...s }));
    align = preset.defaultAlign;
    globalBezelPx = preset.defaultBezelPx;
    zoom = 100;
    panX = 0;
    panY = 0;
    updatePresetButtons();
    syncControlReadouts();
    renderScreensEditor();
    renderCanvas();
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
    activePresetId = 'custom';
    updatePresetButtons();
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
    activePresetId = 'custom';
    updatePresetButtons();
    renderScreensEditor();
    renderCanvas();
  });

  zoomInput?.addEventListener('input', () => {
    zoom = clampZoom(Number(zoomInput.value));
    syncControlReadouts();
    renderCanvas();
  });
  panXInput?.addEventListener('input', () => {
    panX = clampPan(Number(panXInput.value));
    syncControlReadouts();
    renderCanvas();
  });
  panYInput?.addEventListener('input', () => {
    panY = clampPan(Number(panYInput.value));
    syncControlReadouts();
    renderCanvas();
  });
  bezelInput?.addEventListener('input', () => {
    globalBezelPx = clampBezelPx(Number(bezelInput.value));
    for (let i = 0; i < screens.length - 1; i++) screens[i].bezelRightPx = globalBezelPx;
    syncControlReadouts();
    renderScreensEditor();
    renderCanvas();
  });
  bezelCalcBtn?.addEventListener('click', () => {
    const mm = Number(bezelMmInput?.value || 10);
    const diag = Number(bezelDiagInput?.value || 27);
    const refScreen = screens[0] || { width: 2560, height: 1440 };
    globalBezelPx = bezelMmToPixels(mm, refScreen.width, refScreen.height, diag);
    for (let i = 0; i < screens.length - 1; i++) screens[i].bezelRightPx = globalBezelPx;
    syncControlReadouts();
    renderScreensEditor();
    renderCanvas();
    notify(`Applied ${globalBezelPx}px bezel (${mm}mm on ${diag}" panel)`);
  });
  compensateCheck?.addEventListener('change', () => {
    compensateBezel = compensateCheck.checked;
    renderCanvas();
  });
  flipCheck?.addEventListener('change', () => {
    flipH = flipCheck.checked;
    renderCanvas();
  });
  alignSelect?.addEventListener('change', () => {
    const v = alignSelect.value;
    align = v === 'top' || v === 'bottom' ? v : 'center';
    renderCanvas();
  });

  ovClockCheck?.addEventListener('change', () => {
    showClock = ovClockCheck.checked;
    renderCanvas();
  });
  ovTaskbarCheck?.addEventListener('change', () => {
    showTaskbar = ovTaskbarCheck.checked;
    renderCanvas();
  });
  ovIconsCheck?.addEventListener('change', () => {
    showIcons = ovIconsCheck.checked;
    renderCanvas();
  });
  ovBezelCheck?.addEventListener('change', () => {
    showBezelGuides = ovBezelCheck.checked;
    renderCanvas();
  });
  osSelect?.addEventListener('change', () => {
    taskbarOs = osSelect.value === 'macos' ? 'macos' : 'windows';
    renderCanvas();
  });

  formatSelect?.addEventListener('change', () => {
    exportFormat = formatSelect.value === 'webp' ? 'webp' : 'png';
    syncControlReadouts();
    if (lastLayout) renderDownloadButtons(lastLayout);
  });
  qualityInput?.addEventListener('input', () => {
    webpQuality = Math.max(75, Math.min(100, Number(qualityInput.value) || 92));
    syncControlReadouts();
  });

  zipBtn?.addEventListener('click', exportAllZip);
  spanBtn?.addEventListener('click', exportWideSpan);

  // Full 786+ Gallery Search Picker via lazy /search-index.json
  const renderPickerCards = (items: GallerySample[], totalLabel: string) => {
    if (!pickerGrid) return;
    pickerGrid.innerHTML = '';
    if (pickerCountEl) pickerCountEl.textContent = totalLabel;
    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vb-pick';
      btn.title = `${item.title} (${item.width}×${item.height})`;
      btn.setAttribute('aria-label', `Load ${item.title} into Multi-Monitor Studio`);
      btn.setAttribute('aria-pressed', item.slug === currentSlug ? 'true' : 'false');
      btn.style.background = item.color || '#111827';
      btn.innerHTML = `<img src="${item.thumb}" alt="${item.title.replace(/"/g, '&quot;')}" width="160" height="110" loading="lazy" decoding="async" />`;
      btn.addEventListener('click', () => {
        for (const el of pickerGrid.querySelectorAll('.vb-pick')) el.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-pressed', 'true');
        loadImageSource(item.full, item.slug, item.title, item.thumb);
      });
      pickerGrid.appendChild(btn);
    }
  };

  const ensureCatalogLoaded = async () => {
    if (fullCatalog || catalogLoading) return;
    catalogLoading = true;
    try {
      const res = await fetch('/search-index.json');
      if (res.ok) fullCatalog = (await res.json()) as SearchIndexItem[];
    } catch {
      /* fall back to initialSamples */
    } finally {
      catalogLoading = false;
    }
  };

  const runGalleryFilter = async () => {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const filter = filterSelect?.value || 'all';
    if (q || filter !== 'all') {
      await ensureCatalogLoaded();
    }
    if (!fullCatalog) {
      renderPickerCards(initialSamples, `Showing ${initialSamples.length} curated picks — type to search all 786 wallpapers`);
      return;
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const matched = fullCatalog.filter((w) => {
      const ratio = w.width / Math.max(1, w.height);
      if (filter === 'dual' && ratio < 3.0) return false;
      if (filter === 'ultrawide' && (ratio < 2.0 || ratio >= 3.0)) return false;
      if (filter === '4k' && !(w.width >= 3840 && w.height >= 2160)) return false;
      if (filter === 'phone' && w.orientation !== 'portrait') return false;
      if (!tokens.length) return true;
      const hay = `${w.slug} ${w.title} ${w.category} ${(w.tags || []).join(' ')}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });

    const mapped: GallerySample[] = matched.slice(0, 24).map((w) => ({
      slug: w.slug,
      title: w.title,
      thumb: w.thumb,
      full: `${imageBase}/wallpapers/${w.slug}/${w.dl}`,
      color: w.color,
      width: w.width,
      height: w.height,
    }));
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

  window.addEventListener('resize', () => renderCanvas());
  window.addEventListener('beforeunload', () => {
    for (const u of objectUrls) URL.revokeObjectURL(u);
  });

  // Boot initial studio state (supporting deep-links: ?w=2560&h=1440&label=...&kind=... and ?slug=<wallpaper-slug>)
  const bootStudio = async () => {
    const params = new URLSearchParams(window.location.search);
    const paramW = Number(params.get('w'));
    const paramH = Number(params.get('h'));
    if (Number.isFinite(paramW) && Number.isFinite(paramH) && paramW >= 320 && paramH >= 320) {
      const w = clampScreenDim(paramW, 2560);
      const h = clampScreenDim(paramH, 1440);
      const kind: ScreenKind = params.get('kind') === 'phone' || (h > w && w <= 1600) ? 'phone' : 'desktop';
      const customLabel = (params.get('label') || `${w}×${h}`).trim().slice(0, 28) || `${w}×${h}`;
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

    updatePresetButtons();
    syncControlReadouts();
    renderScreensEditor();
    renderPickerCards(initialSamples, `Showing ${initialSamples.length} curated picks — type to search all 786 wallpapers`);

    const slugParam = params.get('slug')?.trim() || '';
    if (slugParam) {
      const direct = initialSamples.find((s) => s.slug === slugParam);
      if (direct) {
        loadImageSource(direct.full, direct.slug, direct.title, direct.thumb, false);
        return;
      }
      await ensureCatalogLoaded();
      const catalogMatch = fullCatalog?.find((w) => w.slug === slugParam);
      if (catalogMatch) {
        loadImageSource(
          `${imageBase}/wallpapers/${catalogMatch.slug}/${catalogMatch.dl}`,
          catalogMatch.slug,
          catalogMatch.title,
          catalogMatch.thumb,
          false,
        );
        return;
      }
    }

    if (initialSamples[0]) {
      loadImageSource(initialSamples[0].full, initialSamples[0].slug, initialSamples[0].title, initialSamples[0].thumb, false);
    } else {
      renderCanvas();
    }
  };

  void bootStudio();
}
