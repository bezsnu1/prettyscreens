import { fetchSearchIndex, type SearchIndexItem } from './shared';
import {
  computeMaxPrintSummary,
  evaluateAllPrintSizes,
  evaluateCustomPrintSize,
  isPrintPixelDimension,
  type PrintEvaluation,
  type PrintFitMode,
  type PrintOrientationPref,
  type PrintUnit,
} from '../lib/print-dpi-math';
import {
  createObjectUrlManager,
  createRafScheduler,
  escapeHtml,
  readHashOrSearchParams,
  sanitizePixelDimParam,
  sanitizeSafeUrl,
  sanitizeSlugParam,
  validateDecodedImageDimensions,
  validateLocalImageFile,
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

const root = document.getElementById('print-dpi-app');

if (root) {
  const imageBase = (root.dataset.imageBase || '').replace(/\/+$/, '');
  const initialSamples: GallerySample[] = JSON.parse(root.dataset.samples || '[]');

  const canvas = document.getElementById('pdc-canvas') as HTMLCanvasElement | null;
  const stage = document.getElementById('pdc-stage');
  const fileInput = document.getElementById('pdc-file') as HTMLInputElement | null;
  const uploadBtn = document.getElementById('pdc-upload-btn') as HTMLButtonElement | null;
  const sourceMetaEl = document.getElementById('pdc-source-meta');
  const statusEl = document.getElementById('pdc-status');

  const widthInEl = document.getElementById('pdc-img-w') as HTMLInputElement | null;
  const heightInEl = document.getElementById('pdc-img-h') as HTMLInputElement | null;
  const pixelError = document.getElementById('pdc-pixel-error');
  const resPresetGroup = document.getElementById('pdc-res-presets');
  const fitGroup = document.getElementById('pdc-fit-group');
  const orientGroup = document.getElementById('pdc-orient-group');

  const customWEl = document.getElementById('pdc-custom-w') as HTMLInputElement | null;
  const customHEl = document.getElementById('pdc-custom-h') as HTMLInputElement | null;
  const unitSelect = document.getElementById('pdc-unit') as HTMLSelectElement | null;
  const customApplyBtn = document.getElementById('pdc-custom-apply') as HTMLButtonElement | null;

  const summaryGridEl = document.getElementById('pdc-summary-grid');
  const tierNoteEl = document.getElementById('pdc-tier-note');
  const selectedDetailEl = document.getElementById('pdc-selected-detail');
  const matrixGridEl = document.getElementById('pdc-matrix-grid');
  const cropperLink = document.getElementById('pdc-cropper-link') as HTMLAnchorElement | null;

  const searchInput = document.getElementById('pdc-gallery-search') as HTMLInputElement | null;
  const filterSelect = document.getElementById('pdc-gallery-filter') as HTMLSelectElement | null;
  const pickerGrid = document.getElementById('pdc-picker-grid');
  const pickerCountEl = document.getElementById('pdc-picker-count');

  let imgW = initialSamples[0]?.width || 3840;
  let imgH = initialSamples[0]?.height || 2160;
  let currentImg: HTMLImageElement | null = null;
  let currentSlug = initialSamples[0]?.slug || '';
  let currentTitle = initialSamples[0]?.title || '4K Wallpaper';
  let isLocalUpload = false;
  let isCustomDimensionsOnly = false;

  let fitMode: PrintFitMode = 'cover';
  let orientationPref: PrintOrientationPref = 'auto';
  let selectedId = 'a3';
  let customUnit: PrintUnit = 'in';
  let customW = 24;
  let customH = 36;

  let loadSeq = 0;
  let filterSeq = 0;
  let activeImageLoad: HTMLImageElement | null = null;
  let fullCatalog: SearchIndexItem[] | null = null;
  const urlManager = createObjectUrlManager();

  const syncPickerPressed = () => {
    if (!pickerGrid) return;
    for (const el of pickerGrid.querySelectorAll<HTMLButtonElement>('.vb-pick')) {
      el.setAttribute(
        'aria-pressed',
        !isLocalUpload && !isCustomDimensionsOnly && Boolean(currentSlug) && el.dataset.slug === currentSlug
          ? 'true'
          : 'false',
      );
    }
  };

  const cancelPendingImage = () => {
    if (!activeImageLoad) return;
    activeImageLoad.onload = null;
    activeImageLoad.onerror = null;
    activeImageLoad.src = '';
    activeImageLoad = null;
  };

  const setStatus = (msg: string) => {
    if (statusEl) statusEl.textContent = msg;
  };

  const gradeBadgeTone = (grade: PrintEvaluation['grade']): string => {
    if (grade === 'gallery-300') return 'pass300';
    if (grade === 'crisp-200' || grade === 'poster-150') return 'pass150';
    return 'warn';
  };

  const getActiveEvaluation = (all: PrintEvaluation[]): PrintEvaluation => {
    if (selectedId === 'custom') {
      return evaluateCustomPrintSize(imgW, imgH, customW, customH, customUnit, { fitMode });
    }
    return all.find((e) => e.id === selectedId) || all[3] || all[0];
  };

  const updateCropperBridge = () => {
    if (!cropperLink) return;
    if (!isLocalUpload && !isCustomDimensionsOnly && currentSlug) {
      cropperLink.href = `/tools/multi-monitor-cropper/#slug=${encodeURIComponent(currentSlug)}`;
      cropperLink.title = `Open ${currentTitle} in Multi-Monitor Cropper`;
    } else {
      cropperLink.href = `/tools/multi-monitor-cropper/?w=${imgW}&h=${imgH}`;
      cropperLink.title = `Open ${imgW}×${imgH} setup in Multi-Monitor Cropper`;
    }
  };

  const drawPosterPreview = (ev: PrintEvaluation) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    // 1. Soft neutral gallery wall
    const wall = ctx.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, '#181c26');
    wall.addColorStop(1, '#10131a');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, W, H);

    // Subtle gallery overhead spotlight
    const spot = ctx.createRadialGradient(W * 0.5, 0, 20, W * 0.5, H * 0.4, W * 0.62);
    spot.addColorStop(0, 'rgba(255, 250, 240, 0.14)');
    spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, W, H);

    // 2. Compute proportional paper box inside stage with room for dimension callouts
    const maxBoxW = W - 120;
    const maxBoxH = H - 108;
    const paperRatio = ev.widthIn / Math.max(0.1, ev.heightIn);
    let paperW = maxBoxW;
    let paperH = paperW / paperRatio;
    if (paperH > maxBoxH) {
      paperH = maxBoxH;
      paperW = paperH * paperRatio;
    }
    paperW = Math.max(72, Math.round(paperW));
    paperH = Math.max(72, Math.round(paperH));
    const px = Math.round((W - paperW) / 2);
    const py = Math.round((H - paperH) / 2) + 8;

    // Frame shadow & slim dark gallery frame
    const framePad = 10;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = '#090b10';
    ctx.fillRect(px - framePad, py - framePad, paperW + framePad * 2, paperH + framePad * 2);
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px - framePad + 0.5, py - framePad + 0.5, paperW + framePad * 2 - 1, paperH + framePad * 2 - 1);

    // Paper sheet (white archival paper visible in Fit / mat mode)
    ctx.fillStyle = '#f8f7f4';
    ctx.fillRect(px, py, paperW, paperH);

    // Draw image inside paper bounds
    const imgRatio = imgW / Math.max(1, imgH);
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, paperW, paperH);
    ctx.clip();

    if (ev.fitMode === 'cover') {
      if (currentImg && !isCustomDimensionsOnly) {
        const iw = currentImg.naturalWidth || currentImg.width;
        const ih = currentImg.naturalHeight || currentImg.height;
        const scale = Math.max(paperW / iw, paperH / ih);
        const sw = paperW / scale;
        const sh = paperH / scale;
        ctx.drawImage(currentImg, (iw - sw) / 2, (ih - sh) / 2, sw, sh, px, py, paperW, paperH);
      } else {
        const g = ctx.createLinearGradient(px, py, px + paperW, py + paperH);
        g.addColorStop(0, '#1e293b');
        g.addColorStop(1, '#312e81');
        ctx.fillStyle = g;
        ctx.fillRect(px, py, paperW, paperH);
      }
    } else {
      // Fit with museum white mat border
      const matMargin = Math.max(8, Math.round(Math.min(paperW, paperH) * 0.06));
      const innerW = Math.max(24, paperW - matMargin * 2);
      const innerH = Math.max(24, paperH - matMargin * 2);
      let drawW = innerW;
      let drawH = drawW / imgRatio;
      if (drawH > innerH) {
        drawH = innerH;
        drawW = drawH * imgRatio;
      }
      const dx = Math.round(px + (paperW - drawW) / 2);
      const dy = Math.round(py + (paperH - drawH) / 2);
      if (currentImg && !isCustomDimensionsOnly) {
        ctx.drawImage(currentImg, dx, dy, drawW, drawH);
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(dx, dy, drawW, drawH);
      }
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dx + 0.5, dy + 0.5, drawW - 1, drawH - 1);
    }

    // Subtle visual pixelation grid indicator if < 100 DPI so users grasp why low-res blurs
    if (ev.effectiveDpi < 100) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.24)';
      ctx.lineWidth = 1;
      const step = 12;
      for (let gx = px + step; gx < px + paperW; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, py);
        ctx.lineTo(gx, py + paperH);
        ctx.stroke();
      }
      for (let gy = py + step; gy < py + paperH; gy += step) {
        ctx.beginPath();
        ctx.moveTo(px, gy);
        ctx.lineTo(px + paperW, gy);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 3. Top dimension ruler & live DPI pill
    const pillColor =
      ev.grade === 'gallery-300'
        ? '#10b981'
        : ev.grade === 'crisp-200' || ev.grade === 'poster-150'
          ? '#38bdf8'
          : '#f59e0b';

    ctx.save();
    ctx.font = '600 12px ui-sans-serif, system-ui, sans-serif';
    const topLabel = `${ev.label} · ${ev.widthIn}×${ev.heightIn}″ (${ev.widthCm}×${ev.heightCm} cm) · ${ev.effectiveDpi} DPI`;
    const pillW = Math.min(W - 24, Math.ceil(ctx.measureText(topLabel).width) + 34);
    const pillX = Math.round((W - pillW) / 2);
    ctx.fillStyle = 'rgba(10, 12, 18, 0.88)';
    ctx.beginPath();
    ctx.roundRect(pillX, 12, pillW, 26, 999);
    ctx.fill();
    ctx.strokeStyle = pillColor;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.fillStyle = pillColor;
    ctx.beginPath();
    ctx.arc(pillX + 14, 25, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f3f4f6';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(topLabel, pillX + 25, 25.5);
    ctx.restore();

    // Bottom caption inside canvas showing crop & viewing distance
    ctx.save();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const cropStr =
      ev.fitMode === 'cover'
        ? ev.cropLossPct > 0.4
          ? `Fill page (${ev.cropLossPct}% edge crop)`
          : 'Fill page (exact ratio match)'
        : 'White border (0% crop)';
    ctx.fillText(
      `${ev.gradeLabel} · Sharp past ${ev.minViewingDistanceIn}″ (${ev.minViewingDistanceCm} cm) · ${cropStr}`,
      W / 2,
      H - 10,
    );
    ctx.restore();
  };

  let invalidPixels = false;
  const setPixelValidity = (badWidth = false, badHeight = false) => {
    invalidPixels = badWidth || badHeight;
    widthInEl?.setAttribute('aria-invalid', String(badWidth));
    heightInEl?.setAttribute('aria-invalid', String(badHeight));
    const field = badWidth && badHeight ? 'width and height' : badWidth ? 'width' : 'height';
    const error = invalidPixels ? 'Enter ' + field + ' in whole pixels from 64 to 32,768.' : '';
    if (pixelError && pixelError.textContent !== error) pixelError.textContent = error;
    if (customApplyBtn) customApplyBtn.disabled = invalidPixels;
    if (canvas) canvas.setAttribute('aria-hidden', String(invalidPixels));
    if (!invalidPixels) return;

    scheduler.cancel();
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    if (sourceMetaEl) sourceMetaEl.textContent = 'Print preview unavailable';
    if (tierNoteEl) tierNoteEl.textContent = '';
    if (selectedDetailEl) selectedDetailEl.textContent = 'Correct the pixel dimensions to see print sizes and DPI.';
    summaryGridEl?.replaceChildren();
    matrixGridEl?.replaceChildren();
    cropperLink?.removeAttribute('href');
    cropperLink?.removeAttribute('title');
    setStatus('');
  };

  const renderAll = () => {
    if (invalidPixels) return;
    const summary = computeMaxPrintSummary(imgW, imgH, { fitMode, orientationPref });
    const all = evaluateAllPrintSizes(imgW, imgH, { fitMode, orientationPref });
    const active = getActiveEvaluation(all);

    if (sourceMetaEl) {
      const label = isCustomDimensionsOnly ? 'Custom Resolution' : currentTitle;
      sourceMetaEl.textContent = `${label} · ${summary.widthPx}×${summary.heightPx} px (${summary.megapixels} MP · ${summary.aspectLabel})`;
    }
    if (tierNoteEl) {
      tierNoteEl.textContent = summary.tierSummary;
    }

    if (summaryGridEl) {
      summaryGridEl.innerHTML = `
        <div class="pdc-stat-card">
          <span class="pdc-stat-k">Max 300 DPI (Gallery Sharp)</span>
          <strong class="pdc-stat-v">${summary.maxAt300.widthIn}×${summary.maxAt300.heightIn}″</strong>
          <span class="pdc-stat-sub">${summary.maxAt300.widthCm}×${summary.maxAt300.heightCm} cm${summary.best300Preset ? ` · Best: ${escapeHtml(summary.best300Preset.label)}` : ''}</span>
        </div>
        <div class="pdc-stat-card">
          <span class="pdc-stat-k">Max 150 DPI (Wall Poster)</span>
          <strong class="pdc-stat-v">${summary.maxAt150.widthIn}×${summary.maxAt150.heightIn}″</strong>
          <span class="pdc-stat-sub">${summary.maxAt150.widthCm}×${summary.maxAt150.heightCm} cm${summary.best150Preset ? ` · Best: ${escapeHtml(summary.best150Preset.label)}` : ''}</span>
        </div>
        <div class="pdc-stat-card">
          <span class="pdc-stat-k">Selected Print (${escapeHtml(active.label)})</span>
          <strong class="pdc-stat-v">${active.effectiveDpi} DPI</strong>
          <span class="pdc-stat-sub pdc-tone" data-tone="${gradeBadgeTone(active.grade)}">${escapeHtml(active.gradeLabel)}</span>
        </div>
      `;
    }

    if (selectedDetailEl) {
      const reqNote = active.passes300
        ? `Exceeds 300 DPI gallery print standard (${active.required300W}×${active.required300H} px needed).`
        : active.passes150
          ? `Crisp wall poster at ${active.minViewingDistanceIn}″+ (${active.minViewingDistanceCm} cm). For 300 DPI close-up printing, use a ${active.required300W}×${active.required300H} px (${active.upscaleTo300}×) master.`
          : `Below 150 DPI poster threshold (${active.required150W}×${active.required150H} px needed for 150 DPI / ${active.required300W}×${active.required300H} px for 300 DPI — ${active.upscaleTo150}× upscale needed).`;

      const cropWarn = active.heavyCrop
        ? ` Note: borderless cover mode trims ${active.cropLossPct}% off edges — switch to White border to keep the full scene.`
        : '';

      selectedDetailEl.innerHTML = `
        <div class="pdc-detail-head">
          <strong>${escapeHtml(active.label)}</strong>
          <span class="pdc-badge" data-tone="${gradeBadgeTone(active.grade)}">${active.effectiveDpi} DPI · ${escapeHtml(active.gradeLabel)}</span>
        </div>
        <p class="pdc-detail-copy">${escapeHtml(reqNote + cropWarn)}</p>
        <div class="pdc-detail-meta">
          <span>Physical: <strong>${active.widthIn}×${active.heightIn}″</strong> (${active.widthCm}×${active.heightCm} cm)</span>
          <span>Used Pixels: <strong>${active.usedPxW}×${active.usedPxH} px</strong></span>
          <span>Min Viewing Distance: <strong>${active.minViewingDistanceIn}″ (${active.minViewingDistanceCm} cm)</strong></span>
        </div>
      `;
    }

    if (matrixGridEl) {
      matrixGridEl.innerHTML = '';
      for (const item of all) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pdc-size-card';
        btn.dataset.sizeId = item.id;
        btn.setAttribute('aria-pressed', selectedId === item.id ? 'true' : 'false');
        btn.innerHTML = `
          <div class="pdc-size-top">
            <strong class="pdc-size-name">${escapeHtml(item.label)}</strong>
            <span class="pdc-badge" data-tone="${gradeBadgeTone(item.grade)}">${item.effectiveDpi} DPI</span>
          </div>
          <div class="pdc-size-dims">${item.widthIn}×${item.heightIn}″ · ${item.widthCm}×${item.heightCm} cm</div>
          <div class="pdc-size-foot">
            <span>${item.passes300 ? '300+ Gallery' : item.passes150 ? '150+ Poster' : 'Low DPI'}</span>
            <span>${item.fitMode === 'cover' && item.cropLossPct > 0.5 ? `${item.cropLossPct}% crop` : '0% crop'}</span>
          </div>
        `;
        btn.addEventListener('click', () => {
          selectedId = item.id;
          scheduler.schedule();
        });
        matrixGridEl.appendChild(btn);
      }
    }

    drawPosterPreview(active);
    updateCropperBridge();
  };

  const scheduler = createRafScheduler(renderAll);

  const useSource = (
    im: HTMLImageElement | null,
    file: { width: number; height: number },
    slug: string,
    title: string,
    localFile: boolean,
  ) => {
    currentImg = im;
    imgW = file.width;
    imgH = file.height;
    currentSlug = localFile ? '' : slug;
    currentTitle = title;
    isLocalUpload = localFile;
    isCustomDimensionsOnly = false;
    if (widthInEl) widthInEl.value = String(imgW);
    if (heightInEl) heightInEl.value = String(imgH);
    setPixelValidity();
  };

  const loadImageSource = (
    srcUrl: string,
    slug: string,
    title: string,
    fallbackUrl?: string,
    localFile = false,
    file?: { width: number; height: number },
  ) => {
    const safeSrc = sanitizeSafeUrl(srcUrl, { allowBlob: localFile });
    if (!safeSrc) {
      if (localFile && srcUrl) urlManager.discard(srcUrl, 'upload');
      syncPickerPressed();
      setStatus('Blocked invalid image URL.');
      return;
    }
    const seq = ++loadSeq;
    cancelPendingImage();
    setStatus(`Checking resolution of ${title}…`);
    const im = new Image();
    activeImageLoad = im;
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      if (activeImageLoad === im) activeImageLoad = null;
      if (seq !== loadSeq) {
        if (localFile) urlManager.discard(safeSrc, 'upload');
        return;
      }
      const dimCheck = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
      if (!dimCheck.ok) {
        if (localFile) urlManager.discard(safeSrc, 'upload');
        syncPickerPressed();
        setStatus(dimCheck.reason);
        return;
      }
      useSource(im, file ?? { width: im.naturalWidth, height: im.naturalHeight }, slug, title, localFile);
      if (localFile) urlManager.commit(safeSrc, 'upload');
      else urlManager.revokeSlot('upload');
      syncPickerPressed();
      setStatus('100% browser calculation · Click any poster card below to preview exact crop and DPI.');
      scheduler.schedule();
    };
    im.onerror = () => {
      if (activeImageLoad === im) activeImageLoad = null;
      if (seq !== loadSeq) {
        if (localFile) urlManager.discard(safeSrc, 'upload');
        return;
      }
      if (fallbackUrl && fallbackUrl !== srcUrl) {
        loadImageSource(fallbackUrl, slug, title, undefined, localFile, file);
      } else {
        if (localFile) urlManager.discard(safeSrc, 'upload');
        if (file) useSource(null, file, slug, title, false);
        syncPickerPressed();
        if (file) scheduler.schedule();
        setStatus(
          file
            ? 'The picture did not load, but the sizes and DPI here are right for this wallpaper.'
            : 'Could not load that image — pick another wallpaper or enter custom pixel dimensions.',
        );
      }
    };
    im.src = safeSrc;
  };

  // Print sizes depend only on the pixel size of the download, which the gallery already knows.
  // So the numbers show at once, and the small preview is enough for the 920 px wall picture.
  const loadGalleryItem = (item: Omit<GallerySample, 'color'>) => {
    const file = fileSize(item);
    if (!currentImg) {
      useSource(null, file, item.slug, item.title, false);
      renderAll();
    }
    const src = previewShowsWholeFile(item) ? previewUrl(item.thumb) : item.full;
    loadImageSource(src, item.slug, item.title, item.thumb, false, file);
  };

  const handleLocalFile = (file: File) => {
    const check = validateLocalImageFile(file);
    if (!check.ok) {
      setStatus(check.reason);
      return;
    }
    const url = urlManager.stage(file, 'upload');
    const baseName = check.safeName.replace(/\.[^.]+$/, '') || 'Local Image';
    loadImageSource(url, 'local-upload', baseName, undefined, true);
  };

  // Drag & drop local files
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

  uploadBtn?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) handleLocalFile(f);
    fileInput.value = '';
  });

  // Pixel input & 4K/5K/8K preset controls
  const applyManualPixels = () => {
    // Typing supersedes any pending photo, even when the field is temporarily empty.
    ++loadSeq;
    cancelPendingImage();
    const w = widthInEl?.valueAsNumber ?? NaN;
    const h = heightInEl?.valueAsNumber ?? NaN;
    setPixelValidity(!isPrintPixelDimension(w), !isPrintPixelDimension(h));
    if (invalidPixels) return;
    setStatus('Using custom pixel dimensions.');
    imgW = w;
    imgH = h;
    isCustomDimensionsOnly = true;
    currentSlug = '';
    currentTitle = `${w}×${h} px`;
    syncPickerPressed();
    scheduler.schedule();
  };
  widthInEl?.addEventListener('input', applyManualPixels);
  heightInEl?.addEventListener('input', applyManualPixels);

  resPresetGroup?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-pdc-w]');
    if (!btn) return;
    const w = sanitizePixelDimParam(btn.dataset.pdcW || '', 0, 64, 32768);
    const h = sanitizePixelDimParam(btn.dataset.pdcH || '', 0, 64, 32768);
    if (!w || !h) return;
    ++loadSeq;
    cancelPendingImage();
    setPixelValidity();
    imgW = w;
    imgH = h;
    isCustomDimensionsOnly = true;
    currentSlug = '';
    currentTitle = btn.textContent?.trim() || `${w}×${h}`;
    if (widthInEl) widthInEl.value = String(w);
    if (heightInEl) heightInEl.value = String(h);
    syncPickerPressed();
    setStatus(`Testing print DPI for ${currentTitle}.`);
    scheduler.schedule();
  });

  fitGroup?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-pdc-fit]');
    if (!btn) return;
    fitMode = btn.dataset.pdcFit === 'fit' ? 'fit' : 'cover';
    for (const el of fitGroup.querySelectorAll<HTMLButtonElement>('[data-pdc-fit]')) {
      el.setAttribute('aria-pressed', el.dataset.pdcFit === fitMode ? 'true' : 'false');
    }
    scheduler.schedule();
  });

  orientGroup?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-pdc-orient]');
    if (!btn) return;
    const o = btn.dataset.pdcOrient;
    orientationPref = o === 'landscape' || o === 'portrait' ? o : 'auto';
    for (const el of orientGroup.querySelectorAll<HTMLButtonElement>('[data-pdc-orient]')) {
      el.setAttribute('aria-pressed', el.dataset.pdcOrient === orientationPref ? 'true' : 'false');
    }
    scheduler.schedule();
  });

  const applyCustomFrame = () => {
    const w = Number(customWEl?.value);
    const h = Number(customHEl?.value);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
    customW = Math.max(1, Math.min(400, w));
    customH = Math.max(1, Math.min(400, h));
    customUnit = unitSelect?.value === 'cm' ? 'cm' : 'in';
    selectedId = 'custom';
    scheduler.schedule();
  };
  customApplyBtn?.addEventListener('click', applyCustomFrame);
  unitSelect?.addEventListener('change', () => {
    customUnit = unitSelect.value === 'cm' ? 'cm' : 'in';
    if (selectedId === 'custom') scheduler.schedule();
  });

  // Gallery picker with lazy /search-index.json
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
      const thumbUrl = sanitizeSafeUrl(item.thumb);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vb-pick';
      btn.dataset.slug = item.slug;
      btn.title = `${item.title} (${item.width}×${item.height})`;
      btn.setAttribute('aria-label', `Check print DPI for ${item.title}`);
      btn.setAttribute('aria-pressed', !isLocalUpload && !isCustomDimensionsOnly && item.slug === currentSlug ? 'true' : 'false');
      btn.style.background = item.color || '#111827';
      btn.innerHTML = `<img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(item.title)}" width="160" height="110" loading="lazy" decoding="async" />`;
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
      /* keep starter strip */
    }
    return fullCatalog;
  };

  const runGalleryFilter = async () => {
    const seq = ++filterSeq;
    const q = (searchInput?.value || '').trim().toLowerCase();
    const filter = filterSelect?.value || 'all';
    if (q || filter !== 'all') await ensureCatalogLoaded();
    if (seq !== filterSeq) return;
    if (!fullCatalog) {
      renderPickerCards(initialSamples, `Showing ${initialSamples.length} curated picks — type to search the full gallery`);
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
    const mapped: GallerySample[] = matched.slice(0, 24).map(toSample);
    renderPickerCards(mapped, `Showing ${mapped.length} of ${matched.length} matching gallery wallpapers`);
  };

  let searchTimer = 0;
  searchInput?.addEventListener('focus', () => void ensureCatalogLoaded());
  searchInput?.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => void runGalleryFilter(), 140);
  });
  filterSelect?.addEventListener('change', () => void runGalleryFilter());

  window.addEventListener('pagehide', () => {
    window.clearTimeout(searchTimer);
    cancelPendingImage();
    scheduler.cancel();
    urlManager.revokeAll();
  });
  window.addEventListener('beforeunload', () => {
    cancelPendingImage();
    urlManager.revokeAll();
  });

  // Boot with sanitized #slug= or #w=&h= (or legacy ?*) deep-links
  const boot = async () => {
    renderPickerCards(initialSamples, `Showing ${initialSamples.length} curated picks — type to search the full gallery`);
    const params = readHashOrSearchParams(window.location);
    const slugParam = sanitizeSlugParam(params.get('slug'));
    const wParam = sanitizePixelDimParam(params.get('w'), 0, 64, 32768);
    const hParam = sanitizePixelDimParam(params.get('h'), 0, 64, 32768);

    if (params.has('w') && params.has('h') && wParam && hParam && !slugParam) {
      imgW = wParam;
      imgH = hParam;
      isCustomDimensionsOnly = true;
      currentSlug = '';
      currentTitle = `${wParam}×${hParam} px`;
      if (widthInEl) widthInEl.value = String(imgW);
      if (heightInEl) heightInEl.value = String(imgH);
      syncPickerPressed();
      renderAll();
      return;
    }

    if (slugParam) {
      const direct = initialSamples.find((s) => s.slug === slugParam);
      if (direct) {
        loadGalleryItem(direct);
        return;
      }
      await ensureCatalogLoaded();
      if (loadSeq !== 0 || isCustomDimensionsOnly) return;
      const catalogMatch = fullCatalog?.find((w) => w.slug === slugParam);
      if (catalogMatch) {
        loadGalleryItem(toSample(catalogMatch));
        return;
      }
    }

    if (loadSeq !== 0 || isCustomDimensionsOnly) return;
    if (initialSamples[0]) {
      loadGalleryItem(initialSamples[0]);
    } else {
      renderAll();
    }
  };

  void boot();
}
