import {
  applyTrueBlackThreshold,
  buildOffPixelsMask,
  clampBlackThreshold,
  type AmoledBlackMetrics,
} from '../lib/amoled-checker';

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
  const kpiTrueEl = document.getElementById('am-kpi-true');
  const kpiNearEl = document.getElementById('am-kpi-near');
  const kpiResEl = document.getElementById('am-kpi-res');
  const badgeEl = document.getElementById('am-grade-badge');
  const sourceMetaEl = document.getElementById('am-source-meta');
  const statusEl = document.getElementById('am-status');
  const pickBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-am-pick]'));

  let currentImage: HTMLImageElement | null = null;
  let currentName = 'amoled-wallpaper';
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
  const objectUrls: string[] = [];

  const updateKpis = (metrics: AmoledBlackMetrics, origW: number, origH: number, exact: boolean) => {
    const about = exact ? '' : '≈ ';
    if (kpiTrueEl) kpiTrueEl.textContent = `${about}${metrics.trueBlackPct.toFixed(exact ? 2 : 0)}%`;
    if (kpiNearEl) kpiNearEl.textContent = `${about}${metrics.nearBlackPct.toFixed(exact ? 2 : 0)}%`;
    if (kpiResEl) kpiResEl.textContent = `${origW}×${origH} px`;
    if (badgeEl) {
      badgeEl.textContent = metrics.amoledReady ? OLED_NOTES['True AMOLED'] : OLED_NOTES[metrics.grade];
      badgeEl.classList.toggle('is-ready', metrics.amoledReady);
    }
  };

  // The preview is a smaller copy, and scaling blends neighboring pixels, so it only gives a rough share.
  // The exact numbers come from every pixel of the original, once the slider has stopped.
  const measureFullSize = () => {
    window.clearTimeout(measureTimer);
    const im = currentImage;
    // Above this size phones refuse the canvas, and the rough share stays on screen.
    if (!im || im.naturalWidth * im.naturalHeight > 16_777_216) return;
    measureTimer = window.setTimeout(() => {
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
        off.width = off.height = 0;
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
    const ctx = off.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(im, 0, 0, previewW, previewH);
    previewSrcRgba = new Uint8ClampedArray(ctx.getImageData(0, 0, previewW, previewH).data);
    off.width = 0;
    off.height = 0;
  };

  const loadSource = (src: string, label: string, slugName: string) => {
    const seq = ++loadSeq;
    if (statusEl) statusEl.textContent = `Loading “${label}”…`;
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      if (seq !== loadSeq) return;
      currentImage = im;
      currentName = slugName;
      preparePreviewBuffer(im);
      if (sourceMetaEl) sourceMetaEl.textContent = `${label} · ${im.naturalWidth}×${im.naturalHeight}`;
      if (statusEl) statusEl.textContent = 'Done. Move the slider to add more true black, or download the PNG.';
      renderPreview();
    };
    im.onerror = () => {
      if (seq !== loadSeq) return;
      if (statusEl) statusEl.textContent = 'Could not load image. Try uploading a local PNG or JPG file.';
    };
    im.src = src;
  };

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      if (statusEl) statusEl.textContent = 'Please drop a PNG, JPG, or WebP image.';
      return;
    }
    const url = URL.createObjectURL(file);
    objectUrls.push(url);
    pickBtns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    const cleanName = file.name.replace(/\.[^.]+$/, '') || 'amoled-wallpaper';
    loadSource(url, file.name, cleanName);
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
      loadSource(hit.full, hit.title, hit.slug);
    }),
  );

  downloadBtn?.addEventListener('click', async () => {
    if (exporting || !currentImage) return;
    exporting = true;
    downloadBtn.disabled = true;
    const w = currentImage.naturalWidth;
    const h = currentImage.naturalHeight;
    if (statusEl) statusEl.textContent = `Processing full ${w}×${h} lossless PNG…`;

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    try {
      const ctx = off.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(currentImage, 0, 0, w, h);
      const srcData = ctx.getImageData(0, 0, w, h);
      const { outRgba, metrics } = applyTrueBlackThreshold(srcData.data, threshold, softFeather);
      srcData.data.set(outRgba);
      ctx.putImageData(srcData, 0, 0);
      const blob = await new Promise<Blob | null>((res) => off.toBlob(res, 'image/png'));
      if (!blob) throw new Error('Export failed');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${currentName}-true-black-${Math.round(metrics.trueBlackPct)}pct.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      updateKpis(metrics, w, h, true);
      if (statusEl) {
        statusEl.textContent = `Downloaded ${w}×${h} lossless PNG (${metrics.trueBlackPct.toFixed(2)}% true #000000 black).`;
      }
      win.whToast?.('Pure black PNG downloaded');
    } catch {
      if (statusEl) statusEl.textContent = 'Could not export PNG. Try a smaller image or another browser tab.';
    } finally {
      off.width = 0;
      off.height = 0;
      exporting = false;
      downloadBtn.disabled = false;
    }
  });

  window.addEventListener('pagehide', () => {
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
  });

  if (samples[0]) {
    loadSource(samples[0].full, samples[0].title, samples[0].slug);
  }
}
