import { fetchSearchIndex, trackHit } from './shared';
import { resolveColorPaletteBgFromIndex } from '../lib/color-palette-math';
import { setToolWallpaper } from './tool-wallpaper';
import {
  applyTrueBlackThreshold,
  buildOffPixelsMask,
  clampBlackThreshold,
  type AmoledBlackMetrics,
} from '../lib/amoled-checker';
import {
  createObjectUrlManager,
  readHashOrSearchParams,
  releaseCanvas,
  revokePendingDownloadUrls,
  sanitizeDownloadFilename,
  sanitizeSafeUrl,
  sanitizeSlugParam,
  triggerSafeBlobDownload,
  validateDecodedImageDimensions,
  validateLocalImageFile,
  yieldToMain,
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

/** What the measured share of true black means, in plain words. */
const OLED_NOTES: Record<AmoledBlackMetrics['grade'], string> = {
  'True AMOLED': 'Great for OLED screens',
  'OLED Friendly': 'Good for OLED screens',
  Dark: 'Dark, with little true black',
  'Bright / Mixed': 'Not a true black picture',
};

const win = window as WindowWithToast;
const root = document.getElementById('amoled-checker-app');

if (root) {
  const samples: GallerySample[] = JSON.parse(root.dataset.samples || '[]');
  const fileInput = document.getElementById('am-file') as HTMLInputElement | null;
  const uploadBtn = document.getElementById('am-upload-btn') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('am-reset-btn') as HTMLButtonElement | null;
  const dropzone = document.getElementById('am-stage');
  const canvas = document.getElementById('am-canvas') as HTMLCanvasElement | null;
  const thresholdInput = document.getElementById('am-threshold') as HTMLInputElement | null;
  const thresholdOut = document.getElementById('am-threshold-out');
  const featherInput = document.getElementById('am-feather') as HTMLInputElement | null;
  const maskInput = document.getElementById('am-mask') as HTMLInputElement | null;
  const downloadBtn = document.getElementById('am-download-btn') as HTMLButtonElement | null;
  const scorecardBtn = document.getElementById('am-scorecard-btn') as HTMLButtonElement | null;
  const kpiTrueEl = document.getElementById('am-kpi-true');
  const kpiNearEl = document.getElementById('am-kpi-near');
  const kpiResEl = document.getElementById('am-kpi-res');
  const badgeEl = document.getElementById('am-grade-badge');
  const breakdownEl = document.getElementById('am-breakdown');
  const heroPctEl = document.getElementById('am-hero-pct');
  const barEl = document.getElementById('am-bar');
  const segPureEl = document.getElementById('am-seg-pure');
  const segNearEl = document.getElementById('am-seg-near');
  const segLitEl = document.getElementById('am-seg-lit');
  const legPureEl = document.getElementById('am-leg-pure');
  const legNearEl = document.getElementById('am-leg-near');
  const legLitEl = document.getElementById('am-leg-lit');
  const verdictEl = document.getElementById('am-verdict');
  const sourceMetaEl = document.getElementById('am-source-meta');
  const statusEl = document.getElementById('am-status');
  const pickBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-am-pick]'));

  let currentImage: HTMLImageElement | null = null;
  let currentName = 'amoled-wallpaper';
  let currentTitle = 'AMOLED Wallpaper';
  let currentSlug = '';
  let currentIsLocal = false;
  let activeImageLoad: HTMLImageElement | null = null;
  let lastMetrics: AmoledBlackMetrics | null = null;
  let previewSrcRgba: Uint8ClampedArray | null = null;
  let previewW = 0;
  let previewH = 0;
  let threshold = 0;
  let softFeather = true;
  let showMask = false;
  let exporting = false;
  let loadSeq = 0;
  let sliderRaf = 0;
  let measureTimer = 0;
  let idleHandle = 0;
  const urlManager = createObjectUrlManager();

  const syncPickerPressed = () => {
    pickBtns.forEach((b) =>
      b.setAttribute('aria-pressed', String(!currentIsLocal && Boolean(currentSlug) && b.dataset.amPick === currentSlug)),
    );
  };

  const cancelPendingImage = () => {
    if (!activeImageLoad) return;
    activeImageLoad.onload = null;
    activeImageLoad.onerror = null;
    activeImageLoad.src = '';
    activeImageLoad = null;
  };

  const computeSegments = (metrics: AmoledBlackMetrics) => {
    const purePct = Math.max(0, Math.min(100, metrics.trueBlackPct));
    const convertiblePct = Math.max(
      0,
      Math.min(100 - purePct, Number((metrics.nearBlackPct - metrics.trueBlackPct).toFixed(2))),
    );
    const litPct = Math.max(0, Number((100 - purePct - convertiblePct).toFixed(2)));
    return { purePct, convertiblePct, litPct };
  };

  const buildPowerVerdict = (metrics: AmoledBlackMetrics, convertiblePct: number) => {
    const estSave = Math.round(metrics.trueBlackPct * 0.58);
    const convHint =
      convertiblePct >= 4 && threshold === 0 ? ` · +${convertiblePct.toFixed(1)}% convertible near-black` : '';
    if (metrics.trueBlackPct >= 70) {
      return {
        tone: 'ready',
        text: `Ultra OLED efficiency: ~${estSave}% est. display power saved — most pixels stay off.`,
      };
    }
    if (metrics.trueBlackPct >= 45) {
      return {
        tone: 'ready',
        text: `True AMOLED ready: ~${estSave}% est. display power saved on OLED screens${convHint}.`,
      };
    }
    if (metrics.trueBlackPct >= 20) {
      return {
        tone: 'good',
        text: `OLED friendly: ~${estSave}% est. display power saved${convHint}.`,
      };
    }
    if (metrics.trueBlackPct >= 5) {
      return {
        tone: 'neutral',
        text: `Modest ~${estSave}% OLED savings${convHint || ' — try threshold 6–12 for deeper black'}.`,
      };
    }
    return {
      tone: 'neutral',
      text:
        convertiblePct >= 8
          ? `Mostly dark gray (~${estSave}% saved now) — slide threshold up to convert ${convertiblePct.toFixed(1)}% to #000000.`
          : `Mostly lit pixels (~${estSave}% OLED savings) — ideal for vibrant highlights over power savings.`,
    };
  };

  const setExportBusy = (busy: boolean) => {
    exporting = busy;
    if (downloadBtn) {
      downloadBtn.disabled = busy;
      downloadBtn.setAttribute('aria-busy', String(busy));
    }
    if (scorecardBtn) {
      scorecardBtn.disabled = busy;
      scorecardBtn.setAttribute('aria-busy', String(busy));
    }
  };

  const updateKpis = (metrics: AmoledBlackMetrics, origW: number, origH: number, exact: boolean) => {
    lastMetrics = metrics;
    const about = exact ? '' : '≈ ';
    const decimals = exact ? 2 : 1;
    const { purePct, convertiblePct, litPct } = computeSegments(metrics);
    const verdict = buildPowerVerdict(metrics, convertiblePct);

    if (kpiTrueEl) kpiTrueEl.textContent = `${about}${purePct.toFixed(exact ? 2 : 0)}%`;
    if (kpiNearEl) kpiNearEl.textContent = `${about}${metrics.nearBlackPct.toFixed(exact ? 2 : 0)}%`;
    if (kpiResEl) kpiResEl.textContent = `${origW}×${origH} px`;
    if (badgeEl) {
      badgeEl.textContent = metrics.amoledReady ? OLED_NOTES['True AMOLED'] : OLED_NOTES[metrics.grade];
      badgeEl.classList.toggle('is-ready', metrics.amoledReady);
    }

    if (breakdownEl) {
      breakdownEl.dataset.grade = metrics.amoledReady ? 'ready' : metrics.trueBlackPct >= 20 ? 'good' : 'dark';
    }
    if (heroPctEl) heroPctEl.textContent = `${about}${purePct.toFixed(decimals)}%`;
    if (barEl) {
      barEl.setAttribute(
        'aria-label',
        `OLED pixel breakdown: ${purePct.toFixed(decimals)}% pure black #000000, ${convertiblePct.toFixed(decimals)}% convertible near-black, ${litPct.toFixed(decimals)}% lit pixels`,
      );
    }
    const applySeg = (el: HTMLElement | null, pct: number) => {
      if (!el) return;
      el.dataset.empty = pct <= 0.05 ? 'true' : 'false';
      el.style.width = `${pct}%`;
    };
    applySeg(segPureEl, purePct);
    applySeg(segNearEl, convertiblePct);
    applySeg(segLitEl, litPct);

    if (legPureEl) legPureEl.textContent = `${about}${purePct.toFixed(decimals)}%`;
    if (legNearEl) legNearEl.textContent = `${about}${convertiblePct.toFixed(decimals)}%`;
    if (legLitEl) legLitEl.textContent = `${about}${litPct.toFixed(decimals)}%`;
    if (verdictEl) {
      verdictEl.dataset.tone = verdict.tone;
      verdictEl.textContent = verdict.text;
    }
  };

  // The preview is a smaller copy, and scaling blends neighboring pixels, so it only gives a rough share.
  // The exact numbers come from every pixel of the original once the slider stops, scheduled during idle time.
  const measureFullSize = () => {
    window.clearTimeout(measureTimer);
    if (idleHandle && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(idleHandle);
      idleHandle = 0;
    }
    const im = currentImage;
    // Above this size phones refuse the canvas, and the rough share stays on screen.
    if (!im || im.naturalWidth * im.naturalHeight > 16_777_216) return;
    const runExact = () => {
      idleHandle = 0;
      if (im !== currentImage || exporting) return;
      const w = im.naturalWidth;
      const h = im.naturalHeight;
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      try {
        const ctx = off.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(im, 0, 0);
        const { metrics } = applyTrueBlackThreshold(ctx.getImageData(0, 0, w, h).data, threshold, softFeather);
        updateKpis(metrics, w, h, true);
      } catch {
        /* not enough memory: keep the rough share */
      } finally {
        releaseCanvas(off);
      }
    };
    measureTimer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(runExact, { timeout: 600 });
      } else {
        runExact();
      }
    }, 220);
  };

  const renderPreview = () => {
    if (!canvas || !previewSrcRgba || !currentImage) return;
    const { outRgba, metrics } = applyTrueBlackThreshold(previewSrcRgba, threshold, softFeather);
    const displayRgba = showMask ? buildOffPixelsMask(outRgba) : outRgba;
    canvas.width = previewW;
    canvas.height = previewH;
    canvas.style.aspectRatio = `${previewW} / ${previewH}`;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.putImageData(new ImageData(new Uint8ClampedArray(displayRgba), previewW, previewH), 0, 0);
    }
    const { naturalWidth, naturalHeight } = currentImage;
    const isFullSize = previewW === naturalWidth && previewH === naturalHeight;
    updateKpis(metrics, naturalWidth, naturalHeight, isFullSize);
    if (!isFullSize) measureFullSize();
    if (thresholdOut) thresholdOut.textContent = `${threshold} / 255`;
  };

  const preparePreviewBuffer = (im: HTMLImageElement) => {
    const maxEdge = 1100;
    const scale = Math.min(1, maxEdge / Math.max(im.naturalWidth, im.naturalHeight));
    previewW = Math.max(1, Math.round(im.naturalWidth * scale));
    previewH = Math.max(1, Math.round(im.naturalHeight * scale));
    const off = document.createElement('canvas');
    off.width = previewW;
    off.height = previewH;
    try {
      const ctx = off.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(im, 0, 0, previewW, previewH);
      previewSrcRgba = new Uint8ClampedArray(ctx.getImageData(0, 0, previewW, previewH).data);
    } finally {
      releaseCanvas(off);
    }
  };

  const loadSource = (src: string, label: string, slugName: string, isLocal = false) => {
    const safeSrc = sanitizeSafeUrl(src, { allowBlob: isLocal });
    if (!safeSrc) {
      if (isLocal && src) urlManager.discard(src, 'upload');
      syncPickerPressed();
      if (statusEl) statusEl.textContent = 'Blocked invalid image URL.';
      return;
    }
    const seq = ++loadSeq;
    cancelPendingImage();
    if (statusEl) statusEl.textContent = `Loading “${label}”…`;
    const im = new Image();
    activeImageLoad = im;
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      if (activeImageLoad === im) activeImageLoad = null;
      if (seq !== loadSeq) {
        if (isLocal) urlManager.discard(safeSrc, 'upload');
        return;
      }
      const dimCheck = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
      if (!dimCheck.ok) {
        if (isLocal) urlManager.discard(safeSrc, 'upload');
        syncPickerPressed();
        if (statusEl) statusEl.textContent = dimCheck.reason;
        return;
      }
      currentImage = im;
      currentIsLocal = isLocal;
      currentSlug = isLocal ? '' : slugName;
      setToolWallpaper(isLocal ? undefined : slugName, im.naturalHeight > im.naturalWidth);
      currentTitle = label;
      currentName = sanitizeDownloadFilename(slugName, 'amoled-wallpaper');
      if (isLocal) urlManager.commit(safeSrc, 'upload');
      else urlManager.revokeSlot('upload');
      syncPickerPressed();
      preparePreviewBuffer(im);
      if (sourceMetaEl) sourceMetaEl.textContent = `${label} · ${im.naturalWidth}×${im.naturalHeight}`;
      if (statusEl) statusEl.textContent = 'Done. Move the slider to add more true black, or export a PNG.';
      renderPreview();
    };
    im.onerror = () => {
      if (activeImageLoad === im) activeImageLoad = null;
      if (isLocal) urlManager.discard(safeSrc, 'upload');
      if (seq !== loadSeq) return;
      syncPickerPressed();
      if (statusEl) statusEl.textContent = 'Could not load image. Try uploading a local PNG or JPG file.';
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
    const cleanName = sanitizeDownloadFilename(check.safeName, 'amoled-wallpaper');
    loadSource(url, check.safeName, cleanName, true);
  };

  const drawRoundedRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) => {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  };

  const drawWrappedText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxW: number,
    lineH: number,
    maxLines: number,
  ) => {
    const words = text.split(/\s+/);
    let line = '';
    let row = 0;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        if (row === maxLines - 1) {
          ctx.fillText(`${line.slice(0, Math.max(0, line.length - 1))}…`, x, y + row * lineH);
          return;
        }
        ctx.fillText(line, x, y + row * lineH);
        line = word;
        row++;
      } else {
        line = test;
      }
    }
    if (line && row < maxLines) ctx.fillText(line, x, y + row * lineH);
  };

  const exportScoreCard = async () => {
    if (exporting || !currentImage || !canvas || !lastMetrics) return;
    // Snapshot active image, preview pixels, and metrics before yielding so mid-export changes cannot mix states.
    const snapImage = currentImage;
    const snapMetrics: AmoledBlackMetrics = { ...lastMetrics };
    const snapTitle = currentTitle;
    const snapName = currentName;
    const snapThreshold = threshold;
    const previewSnap = document.createElement('canvas');
    previewSnap.width = Math.max(1, canvas.width);
    previewSnap.height = Math.max(1, canvas.height);
    const previewSnapCtx = previewSnap.getContext('2d');
    if (previewSnapCtx && canvas.width > 0 && canvas.height > 0) {
      previewSnapCtx.drawImage(canvas, 0, 0);
    }

    setExportBusy(true);
    if (statusEl) statusEl.textContent = 'Rendering 1200×630 Shareable OLED Score Card PNG…';
    await yieldToMain();

    const out = document.createElement('canvas');
    out.width = 1200;
    out.height = 630;
    try {
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      const metrics = snapMetrics;
      const { purePct, convertiblePct, litPct } = computeSegments(metrics);
      const verdict = buildPowerVerdict(metrics, convertiblePct);
      const w = snapImage.naturalWidth;
      const h = snapImage.naturalHeight;

      // Obsidian backdrop with subtle emerald/cyan ambient sheen
      ctx.fillStyle = '#06080d';
      ctx.fillRect(0, 0, 1200, 630);
      const glow = ctx.createRadialGradient(920, 140, 20, 900, 220, 440);
      glow.addColorStop(0, metrics.amoledReady ? 'rgba(16, 185, 129, 0.22)' : 'rgba(56, 189, 248, 0.16)');
      glow.addColorStop(0.6, 'rgba(6, 182, 212, 0.05)');
      glow.addColorStop(1, 'rgba(6, 8, 13, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 1200, 630);

      // Left column: live wallpaper preview frame
      const pvX = 36;
      const pvY = 36;
      const pvW = 476;
      const pvH = 514;
      ctx.save();
      drawRoundedRect(ctx, pvX, pvY, pvW, pvH, 18);
      ctx.fillStyle = '#000000';
      ctx.fill();
      ctx.clip();
      const scale = Math.max(pvW / Math.max(1, previewSnap.width), pvH / Math.max(1, previewSnap.height));
      const sw = pvW / scale;
      const sh = pvH / scale;
      ctx.drawImage(previewSnap, (previewSnap.width - sw) / 2, (previewSnap.height - sh) / 2, sw, sh, pvX, pvY, pvW, pvH);
      ctx.restore();

      drawRoundedRect(ctx, pvX, pvY, pvW, pvH, 18);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Top-left resolution pill on preview
      const resLabel = snapThreshold > 0 ? `${w}×${h} px · Thr ${snapThreshold}/255` : `${w}×${h} px`;
      ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      const pillW = Math.min(pvW - 28, Math.ceil(ctx.measureText(resLabel).width) + 26);
      drawRoundedRect(ctx, pvX + 14, pvY + 14, pillW, 30, 999);
      ctx.fillStyle = 'rgba(6, 8, 13, 0.84)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f3f4f6';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(resLabel, pvX + 27, pvY + 29.5);

      // Right column: OLED Score Card panel
      const rx = 548;
      const rw = 616;

      // Kicker + OLED Grade Badge
      ctx.fillStyle = '#9ca3af';
      ctx.font = '700 13px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('OLED TRUE BLACK SCORE CARD', rx, 56);

      const gradeTone = metrics.amoledReady
        ? { bg: 'rgba(16, 185, 129, 0.18)', border: '#10b981', ink: '#6ee7b7' }
        : metrics.trueBlackPct >= 20
          ? { bg: 'rgba(56, 189, 248, 0.16)', border: '#38bdf8', ink: '#bae6fd' }
          : { bg: 'rgba(245, 158, 11, 0.16)', border: '#f59e0b', ink: '#fde68a' };
      ctx.font = '700 14px ui-sans-serif, system-ui, sans-serif';
      const badgeW = Math.ceil(ctx.measureText(metrics.grade).width) + 28;
      drawRoundedRect(ctx, rx + rw - badgeW, 40, badgeW, 32, 999);
      ctx.fillStyle = gradeTone.bg;
      ctx.fill();
      ctx.strokeStyle = gradeTone.border;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.fillStyle = gradeTone.ink;
      ctx.textAlign = 'center';
      ctx.fillText(metrics.grade, rx + rw - badgeW / 2, 56.5);

      // Hero percentage readout
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = metrics.amoledReady ? '#34d399' : '#f8fafc';
      ctx.font = '800 78px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(`${purePct.toFixed(2)}%`, rx, 162);

      ctx.fillStyle = '#d1d5db';
      ctx.font = '600 18px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText('Pure Black #000000 (OLED Pixels Physically Off)', rx, 198);

      const cleanTitle = snapTitle.length > 52 ? `${snapTitle.slice(0, 51)}…` : snapTitle;
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 15px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(`${cleanTitle}  ·  ${w}×${h} px`, rx, 228);

      // 3-segment visual progress bar
      const barY = 262;
      const barH = 34;
      drawRoundedRect(ctx, rx, barY, rw, barH, 12);
      ctx.fillStyle = '#141925';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const innerX = rx + 4;
      const innerY = barY + 4;
      const innerW = rw - 8;
      const innerH = barH - 8;
      const segs = [
        { pct: purePct, fill: '#020406', stroke: '#10b981' },
        { pct: convertiblePct, fill: '#475569', stroke: '' },
        { pct: litPct, fill: '#636d99', stroke: '' },
      ].filter((s) => s.pct > 0.05);

      const gap = 4;
      const usableW = innerW - gap * Math.max(0, segs.length - 1);
      let cursorX = innerX;
      for (const s of segs) {
        const segW = Math.max(8, (s.pct / 100) * usableW);
        const clampedW = Math.min(segW, innerX + innerW - cursorX);
        if (clampedW > 0) {
          drawRoundedRect(ctx, cursorX, innerY, clampedW, innerH, 8);
          ctx.fillStyle = s.fill;
          ctx.fill();
          if (s.stroke) {
            ctx.strokeStyle = s.stroke;
            ctx.lineWidth = 2;
            ctx.stroke();
          }
          cursorX += clampedW + gap;
        }
      }

      // 3-column stat breakdown cards
      const cardY = 320;
      const cardH = 104;
      const cardGap = 14;
      const cardW = (rw - cardGap * 2) / 3;
      const cards = [
        { title: 'Pure Black', code: '#000000 Off', val: `${purePct.toFixed(2)}%`, dot: '#020406', ring: '#10b981' },
        { title: 'Near-Black', code: '#01–#0F Gray', val: `${convertiblePct.toFixed(2)}%`, dot: '#475569', ring: '#64748b' },
        { title: 'Lit Pixels', code: 'Active Emitters', val: `${litPct.toFixed(2)}%`, dot: '#636d99', ring: '#818cf8' },
      ];
      cards.forEach((c, idx) => {
        const cx = rx + idx * (cardW + cardGap);
        drawRoundedRect(ctx, cx, cardY, cardW, cardH, 12);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
        ctx.lineWidth = 1;
        ctx.stroke();

        drawRoundedRect(ctx, cx + 14, cardY + 16, 12, 12, 3);
        ctx.fillStyle = c.dot;
        ctx.fill();
        ctx.strokeStyle = c.ring;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#e5e7eb';
        ctx.font = '600 13px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(c.title, cx + 34, cardY + 27);

        ctx.fillStyle = '#9ca3af';
        ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(c.code, cx + 14, cardY + 50);

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(c.val, cx + 14, cardY + 86);
      });

      // Power-saving verdict box
      const vY = 446;
      const vH = 104;
      drawRoundedRect(ctx, rx, vY, rw, vH, 12);
      ctx.fillStyle = metrics.amoledReady ? 'rgba(16, 185, 129, 0.1)' : 'rgba(255, 255, 255, 0.04)';
      ctx.fill();
      ctx.strokeStyle = metrics.amoledReady ? 'rgba(16, 185, 129, 0.38)' : 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = metrics.amoledReady ? '#6ee7b7' : '#cbd5e1';
      ctx.font = '700 12px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText('ESTIMATED OLED POWER VERDICT', rx + 18, vY + 26);

      ctx.fillStyle = '#f3f4f6';
      ctx.font = '500 16px ui-sans-serif, system-ui, sans-serif';
      drawWrappedText(ctx, verdict.text, rx + 18, vY + 56, rw - 36, 24, 2);

      // Footer
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.beginPath();
      ctx.moveTo(36, 574);
      ctx.lineTo(1164, 574);
      ctx.stroke();

      ctx.fillStyle = '#d1d5db';
      ctx.font = '600 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('prettyscreens.com/tools/amoled-black-checker/', 36, 601);

      ctx.fillStyle = '#9ca3af';
      ctx.font = '500 13px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('100% Local Browser OLED Scan · Zero Uploads', 1164, 601);

      const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'));
      if (!blob) throw new Error('Score Card export failed');
      const stem = sanitizeDownloadFilename(snapName, 'amoled-wallpaper');
      triggerSafeBlobDownload(blob, `${stem}-oled-score-${Math.round(purePct)}pct.png`);
      trackHit('tool-amoled-checker', 'download', 'card');
      if (statusEl) {
        statusEl.textContent = `Downloaded 1200×630 Shareable OLED Score Card (${purePct.toFixed(2)}% true black).`;
      }
      win.whToast?.('OLED Score Card PNG downloaded');
    } catch {
      if (statusEl) statusEl.textContent = 'Could not export OLED Score Card PNG. Please try again.';
    } finally {
      releaseCanvas(previewSnap);
      releaseCanvas(out);
      setExportBusy(false);
    }
  };

  uploadBtn?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) handleFile(f);
    fileInput.value = '';
  });

  dropzone?.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });
  dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
  dropzone?.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
    const f = e.dataTransfer?.files?.[0];
    if (f) handleFile(f);
  });

  thresholdInput?.addEventListener('input', () => {
    threshold = clampBlackThreshold(Number(thresholdInput.value));
    if (thresholdOut) thresholdOut.textContent = `${threshold} / 255`;
    if (sliderRaf) return;
    sliderRaf = requestAnimationFrame(() => {
      sliderRaf = 0;
      renderPreview();
    });
  });

  featherInput?.addEventListener('change', () => {
    softFeather = featherInput.checked;
    renderPreview();
  });

  maskInput?.addEventListener('change', () => {
    showMask = maskInput.checked;
    renderPreview();
  });

  resetBtn?.addEventListener('click', () => {
    threshold = 0;
    softFeather = true;
    showMask = false;
    if (thresholdInput) thresholdInput.value = '0';
    if (featherInput) featherInput.checked = true;
    if (maskInput) maskInput.checked = false;
    renderPreview();
  });

  pickBtns.forEach((b) =>
    b.addEventListener('click', () => {
      const slug = b.dataset.amPick || '';
      const hit = samples.find((s) => s.slug === slug);
      if (!hit) return;
      pickBtns.forEach((other) => other.setAttribute('aria-pressed', String(other === b)));
      loadSource(hit.full, hit.title, hit.slug, false);
    }),
  );

  downloadBtn?.addEventListener('click', async () => {
    if (exporting || !currentImage) return;
    const snapImage = currentImage;
    const snapName = currentName;
    const snapThreshold = threshold;
    const snapSoftFeather = softFeather;
    setExportBusy(true);
    const w = snapImage.naturalWidth;
    const h = snapImage.naturalHeight;
    if (statusEl) statusEl.textContent = `Processing full ${w}×${h} lossless PNG…`;
    await yieldToMain();

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    try {
      const ctx = off.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(snapImage, 0, 0, w, h);
      const srcData = ctx.getImageData(0, 0, w, h);
      const { outRgba, metrics } = applyTrueBlackThreshold(srcData.data, snapThreshold, snapSoftFeather);
      srcData.data.set(outRgba);
      ctx.putImageData(srcData, 0, 0);
      const blob = await new Promise<Blob | null>((res) => off.toBlob(res, 'image/png'));
      if (!blob) throw new Error('Export failed');
      triggerSafeBlobDownload(blob, `${snapName}-true-black-${Math.round(metrics.trueBlackPct)}pct.png`);
      trackHit('tool-amoled-checker', 'download', `${w}x${h}`);
      if (currentImage === snapImage && threshold === snapThreshold && softFeather === snapSoftFeather) {
        updateKpis(metrics, w, h, true);
      }
      if (statusEl) {
        statusEl.textContent = `Downloaded ${w}×${h} lossless PNG (${metrics.trueBlackPct.toFixed(2)}% true #000000 black).`;
      }
      win.whToast?.('Pure black PNG downloaded');
    } catch {
      if (statusEl) statusEl.textContent = 'Could not export PNG. Try a smaller image or another browser tab.';
    } finally {
      releaseCanvas(off);
      setExportBusy(false);
    }
  });

  scorecardBtn?.addEventListener('click', () => {
    void exportScoreCard();
  });

  window.addEventListener('pagehide', () => {
    cancelPendingImage();
    window.clearTimeout(measureTimer);
    if (sliderRaf) cancelAnimationFrame(sliderRaf);
    if (idleHandle && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleHandle);
    urlManager.revokeAll();
    revokePendingDownloadUrls();
  });

  async function openInitialWallpaper() {
    const requested = sanitizeSlugParam(readHashOrSearchParams(window.location).get('bg'));
    let photo = samples.find(item => item.slug === requested);
    if (requested && !photo) {
      try {
        photo = resolveColorPaletteBgFromIndex(requested, await fetchSearchIndex()) ?? undefined;
      } catch {
        // The default sample still works without the catalog.
      }
    }
    // A user-selected file or sample takes priority over a slow catalog fetch.
    if (loadSeq !== 0) return;
    photo ??= samples[0];
    if (!photo) return;
    pickBtns.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.amPick === photo.slug)));
    loadSource(photo.full, photo.title, photo.slug, false);
  }
  void openInitialWallpaper();
}
