import {
  analyzeScreenMetrics,
  buildHowToSetWallpaperTxt,
  buildZipArchive,
  clampBezelGap,
  clampDiagonalIn,
  clampDimPct,
  clampMonitorOffset,
  clampPanPct,
  clampToolDim,
  clampZoomPct,
  computeMultiSplitLayout,
  parseSplitterState,
  resolveSplitterPreset,
  serializeSplitterState,
  type MonitorSpec,
  type SplitArrangement,
  type VerticalAlign,
} from '../lib/tools-math';
import { escHtml, getSearchIndexUrl, type SearchIndexItem } from './shared';

interface ScreenDetailedLike {
  left: number;
  top: number;
  width: number;
  height: number;
  devicePixelRatio?: number;
  label?: string;
}

interface WindowWithExtras extends Window {
  whToast?: (msg: string) => void;
  getScreenDetails?: () => Promise<{ screens: ScreenDetailedLike[] }>;
}

const win = window as WindowWithExtras;
const root = document.getElementById('dual-splitter-app');

if (root) {
  const fileInput = document.getElementById('split-file') as HTMLInputElement | null;
  const dropzone = document.getElementById('split-dropzone');
  const canvas = document.getElementById('split-preview-canvas') as HTMLCanvasElement | null;
  const detectBtn = document.getElementById('split-detect-btn') as HTMLButtonElement | null;
  const shareBtn = document.getElementById('split-share-btn') as HTMLButtonElement | null;
  const swapBtn = document.getElementById('split-swap-btn') as HTMLButtonElement | null;
  const ppiToggle = document.getElementById('split-ppi-toggle') as HTMLInputElement | null;
  const bezelInput = document.getElementById('split-bezel') as HTMLInputElement | null;
  const bezelOut = document.getElementById('split-bezel-out');
  const zoomInput = document.getElementById('split-zoom') as HTMLInputElement | null;
  const zoomOut = document.getElementById('split-zoom-out');
  const panXInput = document.getElementById('split-panx') as HTMLInputElement | null;
  const panXOut = document.getElementById('split-panx-out');
  const panYInput = document.getElementById('split-pany') as HTMLInputElement | null;
  const panYOut = document.getElementById('split-pany-out');
  const dimInput = document.getElementById('split-dim') as HTMLInputElement | null;
  const dimOut = document.getElementById('split-dim-out');
  const flipBtn = document.getElementById('split-flip-btn') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('split-reset-btn') as HTMLButtonElement | null;
  const dlZipBtn = document.getElementById('split-dl-zip') as HTMLButtonElement | null;
  const dlSpanBtn = document.getElementById('split-dl-span') as HTMLButtonElement | null;
  const indivBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-dl-monitor]'));
  const statusEl = document.getElementById('split-status');
  const sourceMetaEl = document.getElementById('split-source-meta');
  const sharpnessEl = document.getElementById('split-sharpness');
  const outputMetaEl = document.getElementById('split-output-meta');
  const pickerGrid = document.getElementById('split-picker-grid');
  const layoutBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-layout]'));
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-preset]'));
  const alignBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-align]'));
  const fmtBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-fmt]'));
  const pickerCatBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-picker-cat]'));

  const monCards = [0, 1, 2].map((idx) => ({
    card: root.querySelector<HTMLElement>(`[data-monitor-card="${idx}"]`),
    title: root.querySelector<HTMLElement>(`[data-mon-title="${idx}"]`),
    rotate: root.querySelector<HTMLButtonElement>(`[data-mon-rotate="${idx}"]`),
    w: document.getElementById(`split-m${idx}-w`) as HTMLInputElement | null,
    h: document.getElementById(`split-m${idx}-h`) as HTMLInputElement | null,
    diag: document.getElementById(`split-m${idx}-in`) as HTMLInputElement | null,
    off: document.getElementById(`split-m${idx}-off`) as HTMLInputElement | null,
    offOut: document.getElementById(`split-m${idx}-off-out`),
    offLabel: root.querySelector<HTMLElement>(`[data-mon-off-label="${idx}"]`),
  }));

  const defaultPresetId = root.getAttribute('data-default-preset') || 'dual-1440p';
  const defaultBezelVal = clampBezelGap(Number(root.getAttribute('data-default-bezel') || '40'));

  let currentImg: HTMLImageElement | null = null;
  let currentSlug = 'dual-monitor';
  let currentUrl: string | null = null;
  let currentIsCatalog = true;
  let activePresetId = defaultPresetId;
  let arrangement: SplitArrangement = 'horizontal';
  let monitorCount: 2 | 3 = 2;
  let align: VerticalAlign = 'center';
  let flipH = false;
  let format: 'png' | 'jpg' = 'png';
  let exporting = false;
  let loadSeq = 0;
  let catalogCache: SearchIndexItem[] | null = null;
  let catalogPromise: Promise<SearchIndexItem[]> | null = null;

  const setStatus = (msg: string) => {
    if (statusEl) statusEl.textContent = msg;
  };

  const getMonitorLabel = (idx: number, count: number, arr: SplitArrangement): string => {
    if (arr === 'stacked') {
      if (count === 2) return idx === 0 ? 'Top' : 'Bottom';
      return idx === 0 ? 'Top' : idx === 1 ? 'Middle' : 'Bottom';
    }
    if (count === 3) return idx === 0 ? 'Left' : idx === 1 ? 'Center' : 'Right';
    return idx === 0 ? 'Left' : 'Right';
  };

  const getMonitors = (): MonitorSpec[] =>
    monCards.slice(0, monitorCount).map((m, idx) => ({
      id: `m${idx + 1}`,
      label: getMonitorLabel(idx, monitorCount, arrangement),
      width: clampToolDim(Number(m.w?.value), 2560),
      height: clampToolDim(Number(m.h?.value), 1440),
      diagonalIn: clampDiagonalIn(Number(m.diag?.value)),
      offsetY: clampMonitorOffset(Number(m.off?.value)),
    }));

  const getControlState = () => ({
    arrangement,
    monitors: getMonitors(),
    bezelGap: clampBezelGap(Number(bezelInput?.value)),
    zoom: clampZoomPct(Number(zoomInput?.value)),
    panX: clampPanPct(Number(panXInput?.value)),
    panY: clampPanPct(Number(panYInput?.value)),
    dimPct: clampDimPct(Number(dimInput?.value)),
    usePhysicalScale: Boolean(ppiToggle?.checked),
    align,
    flipH,
  });

  const syncLayoutButtons = () => {
    const mode = arrangement === 'stacked' ? 'stacked' : monitorCount === 3 ? 'triple' : 'dual';
    layoutBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-split-layout') === mode)));
    monCards.forEach((m, idx) => {
      if (m.card) m.card.hidden = idx >= monitorCount;
      if (m.title) m.title.textContent = `${getMonitorLabel(idx, monitorCount, arrangement)} Monitor`;
      if (m.offLabel) m.offLabel.textContent = arrangement === 'stacked' ? 'Horizontal offset' : 'Vertical offset';
      if (m.offOut && m.off) m.offOut.textContent = `${clampMonitorOffset(Number(m.off.value))} px`;
    });
    indivBtns.forEach((btn) => {
      const idx = Number(btn.getAttribute('data-dl-monitor'));
      btn.hidden = idx >= monitorCount;
    });
  };

  const syncPresetButtons = (id: string) => {
    activePresetId = id;
    presetBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-split-preset') === id)));
  };

  const applyPreset = (id: string, overrideBezel?: number) => {
    const preset = resolveSplitterPreset(id);
    arrangement = preset.arrangement;
    monitorCount = preset.monitors.length >= 3 ? 3 : 2;
    if (ppiToggle) ppiToggle.checked = preset.usePhysicalScale;
    preset.monitors.forEach((pm, idx) => {
      const card = monCards[idx];
      if (!card) return;
      if (card.w) card.w.value = String(pm.width);
      if (card.h) card.h.value = String(pm.height);
      if (card.diag) card.diag.value = String(pm.diagonalIn);
      if (card.off) card.off.value = String(pm.offsetY ?? 0);
    });
    if (bezelInput) {
      bezelInput.value = String(clampBezelGap(overrideBezel ?? preset.bezelGap ?? defaultBezelVal));
    }
    syncLayoutButtons();
    syncPresetButtons(preset.id);
  };

  let lastDrawScale = 1;
  let lastCanvasSize = { cw: 900, ch: 320 };

  const syncLabels = (layout: ReturnType<typeof computeMultiSplitLayout>) => {
    if (bezelOut) bezelOut.textContent = `${layout.bezelGap} px`;
    if (zoomOut) zoomOut.textContent = `${layout.zoom}%`;
    if (panXOut) panXOut.textContent = `${layout.panX > 0 ? '+' : ''}${layout.panX}%`;
    if (panYOut) panYOut.textContent = `${layout.panY > 0 ? '+' : ''}${layout.panY}%`;
    if (dimOut) dimOut.textContent = `${layout.dimPct}%`;
    if (flipBtn) flipBtn.setAttribute('aria-pressed', String(flipH));
    monCards.forEach((m, idx) => {
      if (m.offOut && m.off) m.offOut.textContent = `${clampMonitorOffset(Number(m.off.value))} px`;
      if (m.title && layout.monitors[idx]) {
        const mon = layout.monitors[idx];
        m.title.textContent =
          layout.usePhysicalScale && mon.ppi > 0
            ? `${mon.label} Monitor (${Math.round(mon.ppi)} PPI)`
            : `${mon.label} Monitor`;
      }
    });

    indivBtns.forEach((btn) => {
      const idx = Number(btn.getAttribute('data-dl-monitor'));
      const mon = layout.monitors[idx];
      if (!mon) {
        btn.hidden = true;
        return;
      }
      btn.hidden = false;
      btn.textContent = `${mon.label} (${mon.width}×${mon.height})`;
    });

    if (dlZipBtn) {
      dlZipBtn.textContent = `Download All (.ZIP · ${layout.monitors.length} screens)`;
    }
    if (outputMetaEl) {
      const summary = layout.monitors.map((m) => `${m.label} ${m.width}×${m.height}`).join(' · ');
      outputMetaEl.textContent = `${summary}${layout.bezelGap ? ` · Bezel ${layout.bezelGap}px` : ''}`;
    }
    if (sharpnessEl) {
      sharpnessEl.textContent = layout.sharpness.label;
      sharpnessEl.setAttribute('data-level', layout.sharpness.level);
    }
  };

  const drawCroppedImage = (
    ctx: CanvasRenderingContext2D,
    imgEl: HTMLImageElement,
    drawSx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    flipped: boolean,
    dimPct: number,
  ) => {
    ctx.save();
    if (flipped) {
      ctx.translate(dx + dw, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(imgEl, drawSx, sy, sw, sh, 0, 0, dw, dh);
    } else {
      ctx.drawImage(imgEl, drawSx, sy, sw, sh, dx, dy, dw, dh);
    }
    ctx.restore();
    if (dimPct > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${(dimPct / 100).toFixed(2)})`;
      ctx.fillRect(dx, dy, dw, dh);
    }
  };

  const renderPreview = () => {
    const state = getControlState();
    const imgW = currentImg?.naturalWidth || 5120;
    const imgH = currentImg?.naturalHeight || 1440;
    const layout = computeMultiSplitLayout({ imgW, imgH, ...state });
    syncLabels(layout);

    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const maxPreviewW = 920;
    const maxPreviewH = arrangement === 'stacked' ? 480 : 420;
    const padX = 24;
    const padTop = 22;
    const padBottom = 34;

    const drawScale = Math.min(
      (maxPreviewW - padX * 2) / Math.max(1, layout.totalW),
      (maxPreviewH - padTop - padBottom) / Math.max(1, layout.totalH),
    );
    lastDrawScale = drawScale;

    const contentW = Math.max(220, Math.round(layout.totalW * drawScale));
    const contentH = Math.max(110, Math.round(layout.totalH * drawScale));
    const cw = contentW + padX * 2;
    const ch = contentH + padTop + padBottom;
    lastCanvasSize = { cw, ch };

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

    for (const mon of layout.monitors) {
      const x = padX + Math.round(mon.virt.x * drawScale);
      const y = padTop + Math.round(mon.virt.y * drawScale);
      const w = Math.max(28, Math.round(mon.virt.w * drawScale));
      const h = Math.max(28, Math.round(mon.virt.h * drawScale));

      ctx.fillStyle = '#19191f';
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x - 3, y - 3, w + 6, h + 6, 7);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.clip();
      if (currentImg && currentImg.naturalWidth) {
        drawCroppedImage(
          ctx,
          currentImg,
          mon.drawSx,
          mon.src.sy,
          mon.src.sw,
          mon.src.sh,
          x,
          y,
          w,
          h,
          layout.flipH,
          layout.dimPct,
        );
      } else {
        ctx.fillStyle = '#181820';
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
    }

    // Labels in a second pass so a monitor stacked below never paints over them.
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    const rects = layout.monitors.map((mon) => ({
      x: padX + Math.round(mon.virt.x * drawScale),
      y: padTop + Math.round(mon.virt.y * drawScale),
      w: Math.max(28, Math.round(mon.virt.w * drawScale)),
      h: Math.max(28, Math.round(mon.virt.h * drawScale)),
    }));
    layout.monitors.forEach((mon, i) => {
      const r = rects[i];
      const text = `${mon.label} (${mon.width}×${mon.height})`;
      const covered = rects.some(
        (o, j) => j !== i && o.y < r.y + r.h + 22 && o.y + o.h > r.y + r.h + 4 && o.x < r.x + r.w && o.x + o.w > r.x,
      );
      if (covered) {
        const tw = Math.ceil(ctx.measureText(text).width) + 14;
        ctx.fillStyle = 'rgba(10,10,12,0.72)';
        ctx.beginPath();
        ctx.roundRect(r.x + r.w / 2 - tw / 2, r.y + r.h - 25, tw, 18, 9);
        ctx.fill();
        ctx.fillStyle = 'rgba(245,245,247,0.95)';
        ctx.fillText(text, r.x + r.w / 2, r.y + r.h - 12);
      } else {
        ctx.fillStyle = 'rgba(245,245,247,0.84)';
        ctx.fillText(text, r.x + r.w / 2, r.y + r.h + 18);
      }
    });

    // Subtle bezel seam indicators
    if (layout.bezelGap > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.24)';
      ctx.setLineDash([4, 4]);
      for (let i = 0; i < layout.monitors.length - 1; i++) {
        const a = layout.monitors[i].virt;
        const b = layout.monitors[i + 1].virt;
        ctx.beginPath();
        if (layout.arrangement === 'horizontal') {
          const midX = padX + ((a.x + a.w + b.x) / 2) * drawScale;
          ctx.moveTo(midX, padTop);
          ctx.lineTo(midX, padTop + contentH);
        } else {
          const midY = padTop + ((a.y + a.h + b.y) / 2) * drawScale;
          ctx.moveTo(padX, midY);
          ctx.lineTo(padX + contentW, midY);
        }
        ctx.stroke();
      }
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
      currentIsCatalog = !isObjectUrl;
      currentSlug = slug.replace(/[^a-z0-9-]+/gi, '-').replace(/(^-|-$)/g, '') || 'dual-monitor';
      if (sourceMetaEl) {
        sourceMetaEl.textContent = `Source: ${im.naturalWidth}×${im.naturalHeight} px`;
      }
      setStatus('Ready. Drag the preview to pan, adjust bezel gap, or download ZIP.');
      renderPreview();
    };
    im.onerror = () => {
      if (seq !== loadSeq) return;
      setStatus('Could not load that image. Try another panorama or drop a local file.');
    };
    im.src = src;
  };

  // ---- Direct canvas drag-to-pan + wheel zoom ----------------------------------------------
  if (canvas) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startPanX = 0;
    let startPanY = 0;

    canvas.addEventListener('pointerdown', (e) => {
      if (!currentImg) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      startPanX = Number(panXInput?.value || 0);
      startPanY = Number(panYInput?.value || 0);
      canvas.classList.add('is-dragging');
      canvas.setPointerCapture?.(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!dragging || !currentImg) return;
      const rect = canvas.getBoundingClientRect();
      const cssToLogical = lastCanvasSize.cw / Math.max(1, rect.width);
      const dx = (e.clientX - startX) * cssToLogical;
      const dy = (e.clientY - startY) * cssToLogical;
      // Moving mouse right pulls image right -> view window moves left (-panX).
      const sens = Math.max(120, lastCanvasSize.cw * 0.45);
      const nextX = clampPanPct(startPanX - (dx / sens) * 140);
      const nextY = clampPanPct(startPanY - (dy / sens) * 140);
      if (panXInput) panXInput.value = String(nextX);
      if (panYInput) panYInput.value = String(nextY);
      renderPreview();
    });

    const endDrag = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      canvas.classList.remove('is-dragging');
      try {
        canvas.releasePointerCapture?.(e.pointerId);
      } catch {}
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!currentImg || !zoomInput) return;
        const cur = clampZoomPct(Number(zoomInput.value));
        const delta = e.deltaY < 0 ? 6 : -6;
        const next = clampZoomPct(cur + delta);
        // Only prevent scroll if zoom actually changed so scrolling down at 100% never traps the page.
        if (next === cur) return;
        e.preventDefault();
        zoomInput.value = String(next);
        renderPreview();
      },
      { passive: false },
    );
  }

  // ---- File upload & dropzone --------------------------------------------------------------
  const handleFile = (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatus('Please choose an image file (PNG, JPG, WebP, or AVIF).');
      return;
    }
    pickerGrid?.querySelectorAll('[data-split-pick]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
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

  // ---- Layout, presets, rotate, swap, detect, share ---------------------------------------
  layoutBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-split-layout');
      if (mode === 'triple') {
        arrangement = 'horizontal';
        monitorCount = 3;
      } else if (mode === 'stacked') {
        arrangement = 'stacked';
        monitorCount = 2;
      } else {
        arrangement = 'horizontal';
        monitorCount = 2;
      }
      syncLayoutButtons();
      syncPresetButtons('custom');
      renderPreview();
    });
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-split-preset') || 'dual-1440p';
      applyPreset(id);
      renderPreview();
    });
  });

  monCards.forEach((m, idx) => {
    m.rotate?.addEventListener('click', () => {
      if (!m.w || !m.h) return;
      const oldW = m.w.value;
      m.w.value = m.h.value;
      m.h.value = oldW;
      syncPresetButtons('custom');
      renderPreview();
      setStatus(`Rotated monitor ${idx + 1} to ${m.w.value}×${m.h.value}.`);
    });

    [m.w, m.h, m.diag, m.off].forEach((inp) => {
      inp?.addEventListener('input', () => {
        syncPresetButtons('custom');
        renderPreview();
      });
    });
    [m.w, m.h].forEach((inp) => {
      inp?.addEventListener('change', () => {
        if (inp) inp.value = String(clampToolDim(Number(inp.value), 1920));
        renderPreview();
      });
    });
  });

  swapBtn?.addEventListener('click', () => {
    const a = monCards[0];
    const b = monCards[monitorCount - 1];
    if (!a || !b) return;
    const swapVal = (x: HTMLInputElement | null, y: HTMLInputElement | null) => {
      if (!x || !y) return;
      const tmp = x.value;
      x.value = y.value;
      y.value = tmp;
    };
    swapVal(a.w, b.w);
    swapVal(a.h, b.h);
    swapVal(a.diag, b.diag);
    swapVal(a.off, b.off);
    syncPresetButtons('custom');
    renderPreview();
    setStatus('Swapped monitor order.');
  });

  ppiToggle?.addEventListener('change', renderPreview);
  [bezelInput, zoomInput, panXInput, panYInput, dimInput].forEach((inp) => {
    inp?.addEventListener('input', renderPreview);
  });

  alignBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      align = (btn.getAttribute('data-split-align') as VerticalAlign) || 'center';
      alignBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      renderPreview();
    });
  });

  flipBtn?.addEventListener('click', () => {
    flipH = !flipH;
    renderPreview();
  });

  fmtBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      format = btn.getAttribute('data-split-fmt') === 'jpg' ? 'jpg' : 'png';
      fmtBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    });
  });

  resetBtn?.addEventListener('click', () => {
    if (bezelInput) bezelInput.value = String(defaultBezelVal);
    if (zoomInput) zoomInput.value = '100';
    if (panXInput) panXInput.value = '0';
    if (panYInput) panYInput.value = '0';
    if (dimInput) dimInput.value = '0';
    monCards.forEach((m) => {
      if (m.off) m.off.value = '0';
    });
    flipH = false;
    align = 'center';
    alignBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-split-align') === 'center')));
    renderPreview();
    setStatus('Reset framing to defaults.');
  });

  detectBtn?.addEventListener('click', async () => {
    if (typeof win.getScreenDetails === 'function') {
      try {
        const details = await win.getScreenDetails();
        if (details?.screens?.length >= 2) {
          const ordered = [...details.screens].sort((a, b) => a.left - b.left || a.top - b.top).slice(0, 3);
          const xs = ordered.map((s) => s.left);
          const ys = ordered.map((s) => s.top);
          const spreadX = Math.max(...xs) - Math.min(...xs);
          const spreadY = Math.max(...ys) - Math.min(...ys);
          arrangement = spreadY > spreadX && ordered.length === 2 ? 'stacked' : 'horizontal';
          monitorCount = ordered.length >= 3 ? 3 : 2;
          ordered.forEach((s, idx) => {
            const dpr = Math.max(1, Math.min(4, s.devicePixelRatio || 1));
            const m = monCards[idx];
            if (!m) return;
            if (m.w) m.w.value = String(clampToolDim(Math.round(s.width * dpr), 2560));
            if (m.h) m.h.value = String(clampToolDim(Math.round(s.height * dpr), 1440));
          });
          syncLayoutButtons();
          syncPresetButtons('custom');
          renderPreview();
          const msg = `Detected ${ordered.length} connected monitors automatically.`;
          setStatus(msg);
          win.whToast?.(msg);
          return;
        }
      } catch {
        // User declined permission or browser restricted multi-screen API; fall back cleanly.
      }
    }

    const m = analyzeScreenMetrics({
      screenWidth: window.screen?.width || window.innerWidth,
      screenHeight: window.screen?.height || window.innerHeight,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      dpr: window.devicePixelRatio || 1,
    });
    if (monCards[0].w) monCards[0].w.value = String(clampToolDim(m.physicalW, 1920));
    if (monCards[0].h) monCards[0].h.value = String(clampToolDim(m.physicalH, 1080));
    syncPresetButtons('custom');
    renderPreview();
    const msg = `Applied your current screen (${m.physicalW}×${m.physicalH}, ${m.aspectRatio}) to Monitor 1.`;
    setStatus(msg);
    win.whToast?.(msg);
  });

  shareBtn?.addEventListener('click', async () => {
    const st = getControlState();
    const qs = serializeSplitterState({
      preset: activePresetId,
      bg: currentIsCatalog ? currentSlug : undefined,
      arrangement: st.arrangement,
      bezelGap: st.bezelGap,
      zoom: st.zoom,
      panX: st.panX,
      panY: st.panY,
      align: st.align,
      usePhysicalScale: st.usePhysicalScale,
      flipH: st.flipH,
      dimPct: st.dimPct,
      monitors: st.monitors.map((m) => ({
        width: m.width,
        height: m.height,
        diagonalIn: m.diagonalIn,
        offsetY: m.offsetY,
      })),
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}${qs ? `?${qs}` : ''}`;
    history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setStatus('Copied shareable setup link to clipboard.');
      win.whToast?.('Copied setup link');
    } catch {
      setStatus(`Setup URL updated in address bar: ${shareUrl}`);
    }
  });

  // ---- Exports (ZIP, Single Span, Individual) ----------------------------------------------
  const renderMonitorBlob = async (
    mon: ReturnType<typeof computeMultiSplitLayout>['monitors'][number],
    imgEl: HTMLImageElement,
    flipped: boolean,
    dimPct: number,
    fmt: 'png' | 'jpg',
  ): Promise<Blob | null> => {
    const off = document.createElement('canvas');
    off.width = mon.width;
    off.height = mon.height;
    try {
      const ctx = off.getContext('2d');
      if (!ctx) return null;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      drawCroppedImage(ctx, imgEl, mon.drawSx, mon.src.sy, mon.src.sw, mon.src.sh, 0, 0, mon.width, mon.height, flipped, dimPct);
      const mime = fmt === 'jpg' ? 'image/jpeg' : 'image/png';
      const quality = fmt === 'jpg' ? 0.95 : undefined;
      return await new Promise<Blob | null>((res) => off.toBlob(res, mime, quality));
    } finally {
      off.width = 0;
      off.height = 0;
    }
  };

  const triggerDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const setExportBusy = (busy: boolean) => {
    exporting = busy;
    [dlZipBtn, dlSpanBtn, ...indivBtns, ...fmtBtns].forEach((b) => {
      if (b) b.disabled = busy;
    });
  };

  const fileNameForMonitor = (idx: number, mon: { label: string; width: number; height: number }, slug: string, fmt: string) => {
    const tag = mon.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `screen-${idx + 1}`;
    return `0${idx + 1}-${tag}-${slug}-${mon.width}x${mon.height}.${fmt}`;
  };

  dlZipBtn?.addEventListener('click', async () => {
    if (exporting) return;
    if (!currentImg || !currentImg.naturalWidth) {
      setStatus('Pick a panorama or drop an image first.');
      return;
    }
    const fmt = format;
    const slug = currentSlug;
    const st = getControlState();
    const layout = computeMultiSplitLayout({ imgW: currentImg.naturalWidth, imgH: currentImg.naturalHeight, ...st });
    setExportBusy(true);
    setStatus(`Packing ${layout.monitors.length} monitors into ZIP…`);
    try {
      const entries: { name: string; data: Uint8Array }[] = [];
      const imgNames: string[] = [];
      for (let i = 0; i < layout.monitors.length; i++) {
        const mon = layout.monitors[i];
        const blob = await renderMonitorBlob(mon, currentImg, layout.flipH, layout.dimPct, fmt);
        if (!blob) throw new Error('Canvas export failed');
        const buf = new Uint8Array(await blob.arrayBuffer());
        const name = fileNameForMonitor(i, mon, slug, fmt);
        imgNames.push(name);
        entries.push({ name, data: buf });
      }
      const readme = new TextEncoder().encode(buildHowToSetWallpaperTxt(imgNames));
      entries.push({ name: 'how-to-set-wallpaper.txt', data: readme });
      const zipBytes = buildZipArchive(entries);
      const zipBlob = new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/zip' });
      triggerDownload(zipBlob, `${slug}-${layout.monitors.length}x-monitors.zip`);
      setStatus(`Downloaded ZIP pack (${layout.monitors.length} screens + setup guide).`);
      win.whToast?.('Downloaded multi-monitor ZIP pack');
    } catch {
      setStatus('Could not build ZIP pack. Try exporting individual monitors below.');
    } finally {
      setExportBusy(false);
    }
  });

  dlSpanBtn?.addEventListener('click', async () => {
    if (exporting) return;
    if (!currentImg || !currentImg.naturalWidth) {
      setStatus('Pick a panorama or drop an image first.');
      return;
    }
    const fmt = format;
    const slug = currentSlug;
    const st = getControlState();
    const layout = computeMultiSplitLayout({ imgW: currentImg.naturalWidth, imgH: currentImg.naturalHeight, ...st });
    setExportBusy(true);
    setStatus('Rendering single combined span image…');
    const off = document.createElement('canvas');
    try {
      // Combine actual monitor pixel sizes side-by-side or stacked (respecting max canvas dim 11520).
      let outW =
        layout.arrangement === 'horizontal'
          ? layout.monitors.reduce((s, m) => s + m.width, 0)
          : Math.max(...layout.monitors.map((m) => m.width));
      let outH =
        layout.arrangement === 'horizontal'
          ? Math.max(...layout.monitors.map((m) => m.height))
          : layout.monitors.reduce((s, m) => s + m.height, 0);
      const down = Math.min(1, 11520 / Math.max(outW, outH));
      outW = Math.round(outW * down);
      outH = Math.round(outH * down);

      off.width = outW;
      off.height = outH;
      const ctx = off.getContext('2d');
      if (!ctx) throw new Error('Canvas context unavailable');
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, outW, outH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      let cursor = 0;
      for (const mon of layout.monitors) {
        const mw = Math.round(mon.width * down);
        const mh = Math.round(mon.height * down);
        let dx = 0;
        let dy = 0;
        if (layout.arrangement === 'horizontal') {
          dx = cursor;
          dy = layout.align === 'top' ? 0 : layout.align === 'bottom' ? outH - mh : Math.round((outH - mh) / 2);
          cursor += mw;
        } else {
          dy = cursor;
          dx = layout.align === 'top' ? 0 : layout.align === 'bottom' ? outW - mw : Math.round((outW - mw) / 2);
          cursor += mh;
        }
        drawCroppedImage(ctx, currentImg, mon.drawSx, mon.src.sy, mon.src.sw, mon.src.sh, dx, dy, mw, mh, layout.flipH, layout.dimPct);
      }

      const mime = fmt === 'jpg' ? 'image/jpeg' : 'image/png';
      const quality = fmt === 'jpg' ? 0.95 : undefined;
      const blob = await new Promise<Blob | null>((res) => off.toBlob(res, mime, quality));
      if (!blob) throw new Error('Span export failed');
      triggerDownload(blob, `${slug}-span-${outW}x${outH}.${fmt}`);
      setStatus(`Downloaded single span file (${outW}×${outH}).`);
      win.whToast?.(`Downloaded single span (${outW}×${outH})`);
    } catch {
      setStatus('Could not render single span image. Try JPG or ZIP export.');
    } finally {
      off.width = 0;
      off.height = 0;
      setExportBusy(false);
    }
  });

  indivBtns.forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (exporting) return;
      if (!currentImg || !currentImg.naturalWidth) {
        setStatus('Pick a panorama or drop an image first.');
        return;
      }
      const idx = Number(btn.getAttribute('data-dl-monitor'));
      const fmt = format;
      const slug = currentSlug;
      const st = getControlState();
      const layout = computeMultiSplitLayout({ imgW: currentImg.naturalWidth, imgH: currentImg.naturalHeight, ...st });
      const mon = layout.monitors[idx];
      if (!mon) return;
      setExportBusy(true);
      setStatus(`Rendering ${mon.label} monitor (${mon.width}×${mon.height})…`);
      try {
        const blob = await renderMonitorBlob(mon, currentImg, layout.flipH, layout.dimPct, fmt);
        if (!blob) throw new Error('Render failed');
        triggerDownload(blob, fileNameForMonitor(idx, mon, slug, fmt));
        setStatus(`Downloaded ${mon.label} monitor wallpaper (${mon.width}×${mon.height}).`);
        win.whToast?.(`Downloaded ${mon.label} wallpaper`);
      } catch {
        setStatus(`Could not export ${mon.label} monitor wallpaper.`);
      } finally {
        setExportBusy(false);
      }
    });
  });

  // ---- Catalog picker & ?bg=<slug> loader --------------------------------------------------
  const loadCatalog = (): Promise<SearchIndexItem[]> => {
    if (catalogCache) return Promise.resolve(catalogCache);
    catalogPromise ??= fetch(getSearchIndexUrl())
      .then((r) => (r.ok ? (r.json() as Promise<SearchIndexItem[]>) : []))
      .then((raw) => {
        // Strict /motivation/ isolation + landscape only.
        catalogCache = (Array.isArray(raw) ? raw : []).filter(
          (w) =>
            w.orientation === 'landscape' &&
            w.category !== 'motivation' &&
            !(w.tags || []).includes('motivation') &&
            Boolean(w.dl),
        );
        return catalogCache;
      })
      .catch(() => []);
    return catalogPromise;
  };

  const fullUrlOf = (item: SearchIndexItem): string => item.thumb.replace(/\/[^/]+$/, `/${item.dl || '4k.jpg'}`);

  const bindPickerButtons = () => {
    if (!pickerGrid) return;
    const btns = Array.from(pickerGrid.querySelectorAll<HTMLButtonElement>('[data-split-pick]'));
    btns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = btn.getAttribute('data-src') || '';
        const slug = btn.getAttribute('data-slug') || 'panorama';
        const title = btn.getAttribute('data-title') || slug;
        if (!src) return;
        btns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        loadImageSource(src, slug, title, false);
      });
    });
  };
  bindPickerButtons();

  pickerCatBtns.forEach((catBtn) => {
    catBtn.addEventListener('click', async () => {
      const cat = catBtn.getAttribute('data-picker-cat') || '32-9';
      pickerCatBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === catBtn)));
      const list = await loadCatalog();
      if (!pickerGrid || !list.length) return;

      const filteredRaw = list.filter((w) => {
        const r = w.width / Math.max(1, w.height);
        const tags = (w.tags || []).map((t) => t.toLowerCase());
        const hay = `${w.slug} ${w.title} ${tags.join(' ')}`.toLowerCase();
        if (cat === '32-9') return r >= 2.8;
        if (cat === '4k') return r < 2.8 && ((r >= 2.0 && w.width >= 3440) || w.width >= 3840);
        if (cat === 'dark') return w.category === 'dark' || tags.includes('amoled') || tags.includes('oled');
        if (cat === 'cars') return w.category === 'cars' || /\b(car|cars|automotive|coupe|gt|roadster|fastback)\b/.test(hay);
        return w.category === cat;
      });

      const filtered =
        cat === '4k'
          ? (() => {
              const ultrawide = filteredRaw.filter((w) => w.width / Math.max(1, w.height) >= 2.0);
              const standard4k = filteredRaw.filter((w) => w.width / Math.max(1, w.height) < 2.0);
              const mix: SearchIndexItem[] = [];
              const maxLen = Math.max(ultrawide.length, standard4k.length);
              for (let i = 0; i < maxLen && mix.length < 20; i++) {
                if (ultrawide[i]) mix.push(ultrawide[i]);
                if (mix.length < 20 && standard4k[i]) mix.push(standard4k[i]);
              }
              return mix;
            })()
          : filteredRaw
              .sort((a, b) => {
                // Prefer 32:9 panoramas first in thematic tabs, then sharp 21:9/4K.
                const ra = a.width / Math.max(1, a.height) >= 2.8 ? 1 : 0;
                const rb = b.width / Math.max(1, b.height) >= 2.8 ? 1 : 0;
                return rb - ra || b.width - a.width;
              })
              .slice(0, 20);

      pickerGrid.innerHTML = filtered
        .map((w) => {
          const full = fullUrlOf(w);
          const active = w.slug === currentSlug ? 'true' : 'false';
          return `<button type="button" class="split-pick" data-split-pick data-src="${escHtml(full)}" data-slug="${escHtml(w.slug)}" data-title="${escHtml(w.title)}" aria-pressed="${active}" aria-label="Load ${escHtml(w.title)} (${w.width}×${w.height}) into splitter" title="${escHtml(w.title)} (${w.width}×${w.height})"><img src="${escHtml(w.thumb)}" alt="${escHtml(w.title)}" width="320" height="110" loading="lazy" decoding="async" /></button>`;
        })
        .join('');
      bindPickerButtons();
    });
  });

  // ---- Initial state from preset + URL params (?bg=<slug>, ?preset=..., ?m=...) ------------
  const urlState = parseSplitterState(window.location.search);
  applyPreset(urlState.preset || defaultPresetId, urlState.bezelGap ?? defaultBezelVal);

  if (urlState.arrangement) arrangement = urlState.arrangement;
  if (urlState.monitors && urlState.monitors.length >= 2) {
    monitorCount = urlState.monitors.length >= 3 ? 3 : 2;
    urlState.monitors.forEach((um, idx) => {
      const card = monCards[idx];
      if (!card) return;
      if (card.w) card.w.value = String(um.width);
      if (card.h) card.h.value = String(um.height);
      if (card.diag && um.diagonalIn) card.diag.value = String(um.diagonalIn);
      if (card.off && um.offsetY !== undefined) card.off.value = String(um.offsetY);
    });
    syncPresetButtons('custom');
  }
  if (urlState.usePhysicalScale !== undefined && ppiToggle) ppiToggle.checked = urlState.usePhysicalScale;
  if (urlState.zoom !== undefined && zoomInput) zoomInput.value = String(urlState.zoom);
  if (urlState.panX !== undefined && panXInput) panXInput.value = String(urlState.panX);
  if (urlState.panY !== undefined && panYInput) panYInput.value = String(urlState.panY);
  if (urlState.align) {
    align = urlState.align;
    alignBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-split-align') === align)));
  }
  if (urlState.flipH !== undefined) flipH = urlState.flipH;
  if (urlState.dimPct !== undefined && dimInput) dimInput.value = String(urlState.dimPct);
  syncLayoutButtons();

  const initImage = async () => {
    if (urlState.bg) {
      const existing = pickerGrid?.querySelector<HTMLButtonElement>(`[data-split-pick][data-slug="${CSS.escape(urlState.bg)}"]`);
      if (existing) {
        existing.setAttribute('aria-pressed', 'true');
        loadImageSource(existing.getAttribute('data-src') || '', urlState.bg, existing.getAttribute('data-title') || urlState.bg, false);
        return;
      }
      const list = await loadCatalog();
      const match = list.find((w) => w.slug === urlState.bg);
      if (match) {
        loadImageSource(fullUrlOf(match), match.slug, match.title, false);
        return;
      }
    }
    const firstPick = pickerGrid?.querySelector<HTMLButtonElement>('[data-split-pick]');
    if (firstPick) {
      firstPick.setAttribute('aria-pressed', 'true');
      loadImageSource(
        firstPick.getAttribute('data-src') || '',
        firstPick.getAttribute('data-slug') || 'dual-monitor',
        firstPick.getAttribute('data-title') || 'panorama',
        false,
      );
    } else {
      renderPreview();
    }
  };

  void initImage();
}
