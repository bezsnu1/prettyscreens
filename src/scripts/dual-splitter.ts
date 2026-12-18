import {
  clampBezelGap,
  clampPanPct,
  clampToolDim,
  clampZoomPct,
  computeDualSplitLayout,
  type VerticalAlign,
} from '../lib/tools-math';

interface WindowWithToast extends Window {
  whToast?: (msg: string) => void;
}

const win = window as WindowWithToast;
const root = document.getElementById('dual-splitter-app');

if (root) {
  const fileInput = document.getElementById('split-file') as HTMLInputElement | null;
  const dropzone = document.getElementById('split-dropzone');
  const canvas = document.getElementById('split-preview-canvas') as HTMLCanvasElement | null;
  const leftWInput = document.getElementById('split-lw') as HTMLInputElement | null;
  const leftHInput = document.getElementById('split-lh') as HTMLInputElement | null;
  const rightWInput = document.getElementById('split-rw') as HTMLInputElement | null;
  const rightHInput = document.getElementById('split-rh') as HTMLInputElement | null;
  const bezelInput = document.getElementById('split-bezel') as HTMLInputElement | null;
  const bezelOut = document.getElementById('split-bezel-out');
  const zoomInput = document.getElementById('split-zoom') as HTMLInputElement | null;
  const zoomOut = document.getElementById('split-zoom-out');
  const panXInput = document.getElementById('split-panx') as HTMLInputElement | null;
  const panXOut = document.getElementById('split-panx-out');
  const panYInput = document.getElementById('split-pany') as HTMLInputElement | null;
  const panYOut = document.getElementById('split-pany-out');
  const resetBtn = document.getElementById('split-reset-btn');
  const dlLeftBtn = document.getElementById('split-dl-left') as HTMLButtonElement | null;
  const dlRightBtn = document.getElementById('split-dl-right') as HTMLButtonElement | null;
  const dlBothBtn = document.getElementById('split-dl-both') as HTMLButtonElement | null;
  const statusEl = document.getElementById('split-status');
  const sourceMetaEl = document.getElementById('split-source-meta');
  const outputMetaEl = document.getElementById('split-output-meta');
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-preset]'));
  const alignBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-align]'));
  const fmtBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-fmt]'));
  const pickBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-pick]'));

  let currentImg: HTMLImageElement | null = null;
  let currentSlug = 'dual-monitor';
  let currentUrl: string | null = null;
  let align: VerticalAlign = 'center';
  let format: 'png' | 'jpg' = 'png';
  let exporting = false;
  let loadSeq = 0;

  const setStatus = (msg: string) => {
    if (statusEl) statusEl.textContent = msg;
  };

  const getDims = () => ({
    leftW: clampToolDim(Number(leftWInput?.value), 2560),
    leftH: clampToolDim(Number(leftHInput?.value), 1440),
    rightW: clampToolDim(Number(rightWInput?.value), 2560),
    rightH: clampToolDim(Number(rightHInput?.value), 1440),
    bezelGap: clampBezelGap(Number(bezelInput?.value)),
    zoom: clampZoomPct(Number(zoomInput?.value)),
    panX: clampPanPct(Number(panXInput?.value)),
    panY: clampPanPct(Number(panYInput?.value)),
  });

  const syncLabels = () => {
    const d = getDims();
    if (bezelOut) bezelOut.textContent = `${d.bezelGap} px`;
    if (zoomOut) zoomOut.textContent = `${d.zoom}%`;
    if (panXOut) panXOut.textContent = `${d.panX > 0 ? '+' : ''}${d.panX}%`;
    if (panYOut) panYOut.textContent = `${d.panY > 0 ? '+' : ''}${d.panY}%`;
    if (dlLeftBtn) dlLeftBtn.textContent = `Download Left (${d.leftW}×${d.leftH})`;
    if (dlRightBtn) dlRightBtn.textContent = `Download Right (${d.rightW}×${d.rightH})`;
    if (outputMetaEl) {
      outputMetaEl.textContent = `Left ${d.leftW}×${d.leftH} · Right ${d.rightW}×${d.rightH}${d.bezelGap ? ` · Bezel ${d.bezelGap}px` : ''}`;
    }
  };

  const renderPreview = () => {
    syncLabels();
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const d = getDims();
    const imgW = currentImg?.naturalWidth || 5120;
    const imgH = currentImg?.naturalHeight || 1440;
    const layout = computeDualSplitLayout({ imgW, imgH, ...d, align });

    const maxPreviewW = 920;
    const maxPreviewH = 420;
    const padX = 28;
    const padTop = 26;
    const padBottom = 38;
    const visualGap = Math.max(12, Math.round((layout.bezelGap / Math.max(1, layout.totalW)) * maxPreviewW) + 10);

    const drawScale = Math.min(
      (maxPreviewW - padX * 2 - visualGap) / (d.leftW + d.rightW),
      (maxPreviewH - padTop - padBottom) / layout.totalH,
    );

    const lwPx = Math.max(60, Math.round(d.leftW * drawScale));
    const lhPx = Math.max(40, Math.round(d.leftH * drawScale));
    const rwPx = Math.max(60, Math.round(d.rightW * drawScale));
    const rhPx = Math.max(40, Math.round(d.rightH * drawScale));
    const totalHpx = Math.max(lhPx, rhPx);

    const cw = lwPx + visualGap + rwPx + padX * 2;
    const ch = totalHpx + padTop + padBottom;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.width = '100%';
    canvas.style.maxWidth = `${cw}px`;
    canvas.style.height = 'auto';
    canvas.style.aspectRatio = `${cw} / ${ch}`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#0a0a0c';
    ctx.fillRect(0, 0, cw, ch);

    const ly = padTop + Math.round(layout.leftVirt.y * drawScale);
    const ry = padTop + Math.round(layout.rightVirt.y * drawScale);
    const lx = padX;
    const rx = padX + lwPx + visualGap;

    const drawMonitor = (
      x: number,
      y: number,
      w: number,
      h: number,
      src: { sx: number; sy: number; sw: number; sh: number },
      caption: string,
    ) => {
      // Subtle display bezel
      ctx.fillStyle = '#19191f';
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 8);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.clip();
      if (currentImg && currentImg.naturalWidth) {
        ctx.drawImage(currentImg, src.sx, src.sy, src.sw, src.sh, x, y, w, h);
      } else {
        ctx.fillStyle = '#181820';
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();

      ctx.fillStyle = 'rgba(245,245,247,0.82)';
      ctx.font = '600 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(caption, x + w / 2, y + h + 22);
    };

    drawMonitor(lx, ly, lwPx, lhPx, layout.leftSrc, `Left Monitor (${d.leftW}×${d.leftH})`);
    drawMonitor(rx, ry, rwPx, rhPx, layout.rightSrc, `Right Monitor (${d.rightW}×${d.rightH})`);

    if (d.bezelGap > 0) {
      const gapMid = lx + lwPx + visualGap / 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(gapMid, padTop);
      ctx.lineTo(gapMid, padTop + totalHpx);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };

  const loadImageSource = (src: string, slug: string, label: string, isObjectUrl = false) => {
    const seq = ++loadSeq;
    setStatus(`Loading ${label}…`);
    const im = new Image();
    if (!isObjectUrl) im.crossOrigin = 'anonymous';
    im.onload = () => {
      if (seq !== loadSeq) return;
      if (currentUrl && currentUrl !== src) {
        URL.revokeObjectURL(currentUrl);
        currentUrl = null;
      }
      if (isObjectUrl) currentUrl = src;
      currentImg = im;
      currentSlug = slug.replace(/[^a-z0-9-]+/gi, '-').replace(/(^-|-$)/g, '') || 'dual-monitor';
      if (sourceMetaEl) {
        sourceMetaEl.textContent = `Source: ${im.naturalWidth}×${im.naturalHeight} px`;
      }
      setStatus('Ready. Adjust monitors or bezel gap, then download.');
      renderPreview();
    };
    im.onerror = () => {
      if (seq !== loadSeq) return;
      setStatus('Could not load that image. Try another panorama or local file.');
    };
    im.src = src;
  };

  const handleFile = (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatus('Please choose an image file (PNG, JPG, WebP, or AVIF).');
      return;
    }
    pickBtns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'custom-wallpaper';
    const url = URL.createObjectURL(file);
    loadImageSource(url, baseName, file.name, true);
  };

  fileInput?.addEventListener('change', () => {
    handleFile(fileInput.files?.[0]);
    fileInput.value = '';
  });

  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('is-drag');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-drag'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-drag');
      handleFile(e.dataTransfer?.files?.[0]);
    });
  }

  pickBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const src = btn.getAttribute('data-src') || '';
      const slug = btn.getAttribute('data-slug') || 'panorama';
      const title = btn.getAttribute('data-title') || slug;
      if (!src) return;
      pickBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      loadImageSource(src, slug, title, false);
    });
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      presetBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      const preset = btn.getAttribute('data-split-preset') || '';
      if (preset === 'custom') {
        leftWInput?.focus();
        return;
      }
      const [lw, lh, rw, rh] = preset.split(',').map(Number);
      if (lw && lh && rw && rh) {
        if (leftWInput) leftWInput.value = String(lw);
        if (leftHInput) leftHInput.value = String(lh);
        if (rightWInput) rightWInput.value = String(rw);
        if (rightHInput) rightHInput.value = String(rh);
        renderPreview();
      }
    });
  });

  [leftWInput, leftHInput, rightWInput, rightHInput].forEach((inp) => {
    inp?.addEventListener('input', () => {
      presetBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-split-preset') === 'custom')));
      renderPreview();
    });
    inp?.addEventListener('change', () => {
      if (inp) inp.value = String(clampToolDim(Number(inp.value), 1920));
      renderPreview();
    });
  });

  [bezelInput, zoomInput, panXInput, panYInput].forEach((inp) => {
    inp?.addEventListener('input', renderPreview);
  });

  alignBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      align = (btn.getAttribute('data-split-align') as VerticalAlign) || 'center';
      alignBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      renderPreview();
    });
  });

  fmtBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      format = btn.getAttribute('data-split-fmt') === 'jpg' ? 'jpg' : 'png';
      fmtBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    });
  });

  resetBtn?.addEventListener('click', () => {
    if (bezelInput) bezelInput.value = '0';
    if (zoomInput) zoomInput.value = '100';
    if (panXInput) panXInput.value = '0';
    if (panYInput) panYInput.value = '0';
    align = 'center';
    alignBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-split-align') === 'center')));
    renderPreview();
  });

  const exportSide = async (side: 'left' | 'right', forcedFormat?: 'png' | 'jpg'): Promise<boolean> => {
    if (!currentImg || !currentImg.naturalWidth) {
      setStatus('Pick a panorama or upload an image first.');
      return false;
    }
    const fmt = forcedFormat ?? format;
    const slug = currentSlug;
    const d = getDims();
    const layout = computeDualSplitLayout({
      imgW: currentImg.naturalWidth,
      imgH: currentImg.naturalHeight,
      ...d,
      align,
    });
    const w = side === 'left' ? d.leftW : d.rightW;
    const h = side === 'left' ? d.leftH : d.rightH;
    const crop = side === 'left' ? layout.leftSrc : layout.rightSrc;

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    try {
      const ctx = off.getContext('2d');
      if (!ctx) return false;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(currentImg, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);
      const mime = fmt === 'jpg' ? 'image/jpeg' : 'image/png';
      const quality = fmt === 'jpg' ? 0.95 : undefined;
      const blob = await new Promise<Blob | null>((res) => off.toBlob(res, mime, quality));
      if (!blob) return false;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-${side}-${w}x${h}.${fmt}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return true;
    } finally {
      off.width = 0;
      off.height = 0;
    }
  };

  const setExportBusy = (busy: boolean) => {
    exporting = busy;
    [dlLeftBtn, dlRightBtn, dlBothBtn, ...fmtBtns].forEach((b) => {
      if (b) b.disabled = busy;
    });
  };

  dlLeftBtn?.addEventListener('click', async () => {
    if (exporting) return;
    setExportBusy(true);
    setStatus('Rendering left monitor file…');
    try {
      const ok = await exportSide('left');
      if (ok) {
        setStatus('Downloaded left monitor wallpaper.');
        win.whToast?.('Downloaded left monitor wallpaper');
      } else {
        setStatus('Could not render left monitor wallpaper.');
      }
    } finally {
      setExportBusy(false);
    }
  });

  dlRightBtn?.addEventListener('click', async () => {
    if (exporting) return;
    setExportBusy(true);
    setStatus('Rendering right monitor file…');
    try {
      const ok = await exportSide('right');
      if (ok) {
        setStatus('Downloaded right monitor wallpaper.');
        win.whToast?.('Downloaded right monitor wallpaper');
      } else {
        setStatus('Could not render right monitor wallpaper.');
      }
    } finally {
      setExportBusy(false);
    }
  });

  dlBothBtn?.addEventListener('click', async () => {
    if (exporting) return;
    const fmt = format;
    setExportBusy(true);
    setStatus('Rendering left and right monitor files…');
    try {
      const okL = await exportSide('left', fmt);
      await new Promise((r) => setTimeout(r, 250));
      const okR = await exportSide('right', fmt);
      if (okL && okR) {
        setStatus('Downloaded both monitor files (left + right).');
        win.whToast?.('Downloaded both monitor wallpapers');
      } else {
        setStatus('Could not export both files. Try downloading Left and Right separately.');
      }
    } finally {
      setExportBusy(false);
    }
  });

  // Load the first 32:9 panorama immediately so the live dual-screen preview is ready on open.
  const firstPick = pickBtns[0];
  if (firstPick) {
    firstPick.setAttribute('aria-pressed', 'true');
    const src = firstPick.getAttribute('data-src') || '';
    const slug = firstPick.getAttribute('data-slug') || 'dual-monitor';
    const title = firstPick.getAttribute('data-title') || slug;
    if (src) loadImageSource(src, slug, title, false);
  } else {
    renderPreview();
  }
}
