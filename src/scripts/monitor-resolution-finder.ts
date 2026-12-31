import {
  DISPLAY_PRESETS,
  analyzeDisplayMetrics,
  buildAutoSwitchGuideText,
  buildDayNightPairs,
  compareDualMonitorPpi,
  resolveDisplayPreset,
  type DayNightCandidate,
  type DayNightPair,
  type DisplayMetricsResult,
} from '../lib/monitor-ppi-math';
import {
  createRafScheduler,
  escapeHtml,
  readHashOrSearchParams,
  sanitizeSafeUrl,
  sanitizeSlugParam,
} from '../lib/tool-hardening';

interface WindowWithToast extends Window {
  whToast?: (msg: string) => void;
}

const win = window as WindowWithToast;
const root = document.getElementById('monitor-ppi-app');

if (root) {
  const pairPool: DayNightCandidate[] = JSON.parse(root.dataset.pairPool || '[]');

  const presetBar = document.getElementById('mrf-presets');
  const detectBtn = document.getElementById('mrf-detect-btn') as HTMLButtonElement | null;
  const copySpecsBtn = document.getElementById('mrf-copy-specs') as HTMLButtonElement | null;

  const diagInput = document.getElementById('mrf-diag') as HTMLInputElement | null;
  const widthInput = document.getElementById('mrf-width') as HTMLInputElement | null;
  const heightInput = document.getElementById('mrf-height') as HTMLInputElement | null;
  const scaleSelect = document.getElementById('mrf-scale') as HTMLSelectElement | null;
  const viewInput = document.getElementById('mrf-view-dist') as HTMLInputElement | null;
  const viewOut = document.getElementById('mrf-view-out');

  const ppiValEl = document.getElementById('mrf-ppi-val');
  const tierBadgeEl = document.getElementById('mrf-tier-badge');
  const aspectValEl = document.getElementById('mrf-aspect-val');
  const retinaValEl = document.getElementById('mrf-retina-val');
  const physicalValEl = document.getElementById('mrf-physical-val');
  const minResEl = document.getElementById('mrf-min-res');
  const idealResEl = document.getElementById('mrf-ideal-res');
  const idealNoteEl = document.getElementById('mrf-ideal-note');
  const hidpiAdviceEl = document.getElementById('mrf-hidpi-advice');
  const galleryCtaEl = document.getElementById('mrf-gallery-cta') as HTMLAnchorElement | null;
  const cropperCtaEl = document.getElementById('mrf-cropper-cta') as HTMLAnchorElement | null;
  const statusEl = document.getElementById('mrf-status');
  const errorEl = document.getElementById('mrf-error');

  // Dual-monitor PPI comparison controls
  const dualPresetSelect = document.getElementById('mrf-dual-select') as HTMLSelectElement | null;
  const dualResultEl = document.getElementById('mrf-dual-result');

  // Day/Night Pair Builder elements
  const pairCanvas = document.getElementById('mrf-pair-canvas') as HTMLCanvasElement | null;
  const splitSlider = document.getElementById('mrf-split-slider') as HTMLInputElement | null;
  const splitOut = document.getElementById('mrf-split-out');
  const pairListEl = document.getElementById('mrf-pair-list');
  const pairMetaEl = document.getElementById('mrf-pair-meta');
  const pairActionsEl = document.getElementById('mrf-pair-actions');
  const copyAutoSwitchWin = document.getElementById('mrf-copy-win') as HTMLButtonElement | null;
  const copyAutoSwitchMac = document.getElementById('mrf-copy-mac') as HTMLButtonElement | null;
  const copyAutoSwitchPhone = document.getElementById('mrf-copy-phone') as HTMLButtonElement | null;

  let activePresetId = '27-1440p';
  let activeLabel = '27" 1440p';
  let diagInches = 27;
  let widthPx = 2560;
  let heightPx = 1440;
  let scalePct = 100;
  let viewingInches = 26;
  let lastMetrics: DisplayMetricsResult | null = null;

  let currentPairs: DayNightPair[] = [];
  let activePairIdx = 0;
  let splitPct = 50;
  let dayImg: HTMLImageElement | null = null;
  let nightImg: HTMLImageElement | null = null;
  let imgLoadSeq = 0;

  const notify = (msg: string) => {
    if (statusEl) statusEl.textContent = msg;
    if (win.whToast) win.whToast(msg);
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`Copied ${label}`);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        notify(`Copied ${label}`);
      } catch {
        notify(`Could not copy ${label}`);
      } finally {
        ta.remove();
      }
    }
  };

  const syncInputs = () => {
    if (diagInput) diagInput.value = String(diagInches);
    if (widthInput) widthInput.value = String(widthPx);
    if (heightInput) heightInput.value = String(heightPx);
    if (scaleSelect) scaleSelect.value = String(scalePct);
    if (viewInput) viewInput.value = String(viewingInches);
    if (viewOut) viewOut.textContent = `${viewingInches}" (${Math.round(viewingInches * 2.54)} cm)`;
  };

  const updatePresetButtons = () => {
    if (!presetBar) return;
    for (const btn of presetBar.querySelectorAll<HTMLButtonElement>('[data-mrf-preset]')) {
      btn.setAttribute('aria-pressed', btn.dataset.mrfPreset === activePresetId ? 'true' : 'false');
    }
  };

  const drawCover = (
    ctx: CanvasRenderingContext2D,
    im: HTMLImageElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ) => {
    const iw = im.naturalWidth || im.width;
    const ih = im.naturalHeight || im.height;
    if (!iw || !ih) return;
    const scale = Math.max(dw / iw, dh / ih);
    const sw = dw / scale;
    const sh = dh / scale;
    const sx = (iw - sw) / 2;
    const sy = (ih - sh) / 2;
    ctx.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh);
  };

  const renderPairCanvas = () => {
    if (!pairCanvas) return;
    const ctx = pairCanvas.getContext('2d');
    if (!ctx) return;

    const W = pairCanvas.width;
    const H = pairCanvas.height;
    ctx.fillStyle = '#0B0D13';
    ctx.fillRect(0, 0, W, H);

    const pair = currentPairs[activePairIdx];
    const metrics = lastMetrics;
    const targetRatio = metrics ? metrics.width / Math.max(1, metrics.height) : 16 / 9;

    // Fit simulated screen inside canvas with clean padding
    const pad = 26;
    const maxW = W - pad * 2;
    const maxH = H - pad * 2;
    let drawW = maxW;
    let drawH = drawW / Math.max(0.35, Math.min(3.8, targetRatio));
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * Math.max(0.35, Math.min(3.8, targetRatio));
    }
    const drawX = Math.round((W - drawW) / 2);
    const drawY = Math.round((H - drawH) / 2);

    // Outer screen bezel
    ctx.save();
    ctx.fillStyle = '#07090D';
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(drawX - 6, drawY - 6, drawW + 12, drawH + 12, metrics?.kind === 'phone' ? 22 : 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const splitX = Math.round(drawX + (drawW * splitPct) / 100);

    // Left side: DAY wallpaper
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(drawX, drawY, drawW, drawH, metrics?.kind === 'phone' ? 16 : 6);
    ctx.clip();

    if (dayImg) {
      drawCover(ctx, dayImg, drawX, drawY, drawW, drawH);
    } else {
      ctx.fillStyle = pair?.day.color || '#DCE7F3';
      ctx.fillRect(drawX, drawY, drawW, drawH);
    }

    // Right side: NIGHT OLED wallpaper clipped from splitX -> right edge
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, drawY, drawX + drawW - splitX, drawH);
    ctx.clip();
    if (nightImg) {
      drawCover(ctx, nightImg, drawX, drawY, drawW, drawH);
    } else {
      ctx.fillStyle = pair?.night.color || '#0B0F18';
      ctx.fillRect(drawX, drawY, drawW, drawH);
    }
    ctx.restore();

    // Split curtain divider line & handle
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(splitX, drawY);
    ctx.lineTo(splitX, drawY + drawH);
    ctx.stroke();

    ctx.fillStyle = '#0B0D13';
    ctx.beginPath();
    ctx.arc(splitX, drawY + drawH / 2, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('↔', splitX, drawY + drawH / 2 + 0.5);

    // Day / Night corner badges inside simulated screen
    const drawPill = (text: string, x: number, y: number, alignRight = false) => {
      ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
      const tw = ctx.measureText(text).width + 18;
      const px = alignRight ? x - tw : x;
      ctx.fillStyle = 'rgba(9, 11, 16, 0.78)';
      ctx.beginPath();
      ctx.roundRect(px, y, tw, 22, 999);
      ctx.fill();
      ctx.fillStyle = '#F9FAFB';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, px + 9, y + 11.5);
    };

    if (splitPct > 12) drawPill('DAY · Daylight Focus', drawX + 10, drawY + 10, false);
    if (splitPct < 88) drawPill('NIGHT · OLED Low-Glare', drawX + drawW - 10, drawY + 10, true);

    ctx.restore();
  };

  const loadActivePairImages = () => {
    const pair = currentPairs[activePairIdx];
    if (!pair) {
      dayImg = null;
      nightImg = null;
      renderPairCanvas();
      return;
    }

    const seq = ++imgLoadSeq;
    dayImg = null;
    nightImg = null;
    renderPairCanvas();

    const loadOne = (url: string, fallback: string, onDone: (im: HTMLImageElement) => void) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => {
        if (seq !== imgLoadSeq) return;
        onDone(im);
        renderPairCanvas();
      };
      im.onerror = () => {
        if (seq !== imgLoadSeq) return;
        if (fallback && fallback !== url) loadOne(fallback, '', onDone);
      };
      im.src = url;
    };

    loadOne(pair.day.thumb, pair.day.full, (im) => {
      dayImg = im;
    });
    loadOne(pair.night.thumb, pair.night.full, (im) => {
      nightImg = im;
    });
  };

  const renderPairDetails = () => {
    const pair = currentPairs[activePairIdx];
    const metrics = lastMetrics;
    if (!pair || !metrics) return;

    if (pairMetaEl) {
      pairMetaEl.textContent = `${pair.vibeLabel} · Harmony ${pair.harmonyScore}% · ${pair.oledNightNote}`;
    }

    if (pairActionsEl) {
      const dayCrop = `/tools/multi-monitor-cropper/#w=${metrics.width}&h=${metrics.height}&label=${encodeURIComponent(activeLabel)}&kind=${metrics.kind}&slug=${encodeURIComponent(pair.day.slug)}`;
      const nightCrop = `/tools/multi-monitor-cropper/#w=${metrics.width}&h=${metrics.height}&label=${encodeURIComponent(activeLabel)}&kind=${metrics.kind}&slug=${encodeURIComponent(pair.night.slug)}`;
      const nightRgb = `/tools/desk-rgb-theme-matcher/#slug=${encodeURIComponent(pair.night.slug)}`;
      pairActionsEl.innerHTML = `
        <a class="split-pill" href="/wallpaper/${encodeURIComponent(pair.day.slug)}/">Day: ${escapeHtml(pair.day.title)}</a>
        <a class="split-pill" href="/wallpaper/${encodeURIComponent(pair.night.slug)}/">Night: ${escapeHtml(pair.night.title)}</a>
        <a class="split-pill mrf-bridge-pill" href="${dayCrop}">Crop Day (${metrics.width}×${metrics.height}) →</a>
        <a class="split-pill mrf-bridge-pill" href="${nightCrop}">Crop Night (${metrics.width}×${metrics.height}) →</a>
        <a class="split-pill" href="${nightRgb}">Match Night Desk RGB →</a>
      `;
    }

    if (pairListEl) {
      pairListEl.innerHTML = '';
      currentPairs.forEach((p, idx) => {
        const dayThumb = sanitizeSafeUrl(p.day.thumb);
        const nightThumb = sanitizeSafeUrl(p.night.thumb);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mrf-pair-card';
        btn.setAttribute('aria-pressed', idx === activePairIdx ? 'true' : 'false');
        btn.setAttribute('aria-label', `Select Day and Night pair: ${p.day.title} and ${p.night.title}`);
        btn.innerHTML = `
          <div class="mrf-pair-thumbs">
            <img src="${escapeHtml(dayThumb)}" alt="${escapeHtml(p.day.title)} day wallpaper" width="120" height="72" loading="lazy" decoding="async" />
            <img src="${escapeHtml(nightThumb)}" alt="${escapeHtml(p.night.title)} night OLED wallpaper" width="120" height="72" loading="lazy" decoding="async" />
          </div>
          <div class="mrf-pair-info">
            <span class="mrf-pair-score">${p.harmonyScore}% pair</span>
            <strong>${escapeHtml(p.day.title)}</strong>
            <span class="muted">+ ${escapeHtml(p.night.title)}</span>
          </div>
        `;
        btn.addEventListener('click', () => {
          activePairIdx = idx;
          renderPairDetails();
          loadActivePairImages();
        });
        pairListEl.appendChild(btn);
      });
    }
  };

  const pairDrawScheduler = createRafScheduler(renderPairCanvas);

  const updateDualComparison = () => {
    if (!dualPresetSelect || !dualResultEl) return;
    const second = resolveDisplayPreset(dualPresetSelect.value);
    const cmp = compareDualMonitorPpi(
      { width: widthPx, height: heightPx, diagonalInches: diagInches },
      { width: second.width, height: second.height, diagonalInches: second.diagonalInches },
    );
    const tone = cmp.matchedPhysically ? 'good' : 'warn';
    dualResultEl.innerHTML = `
      <div class="mrf-dual-summary" data-tone="${tone}">
        <strong>${cmp.ppiA} PPI vs ${cmp.ppiB} PPI (${cmp.ppiRatio}× ratio · ${cmp.percentDiff}% diff)</strong>
        <p>${escapeHtml(cmp.advice)}</p>
      </div>
    `;
  };

  const recompute = (rebuildPairs = true) => {
    const m = analyzeDisplayMetrics({
      width: widthPx,
      height: heightPx,
      diagonalInches: diagInches,
      scalePct,
      viewingInches,
      label: activeLabel,
    });
    lastMetrics = m;

    if (ppiValEl) ppiValEl.textContent = `${m.ppi} PPI`;
    if (tierBadgeEl) {
      tierBadgeEl.textContent = m.isRetinaAtViewingDistance
        ? `${m.sharpnessTier} · Retina-Sharp at ${m.viewingInches}"`
        : `${m.sharpnessTier} · Pixels visible < ${m.retinaDistanceInches}"`;
      tierBadgeEl.dataset.retina = m.isRetinaAtViewingDistance ? 'yes' : 'no';
    }
    if (aspectValEl) aspectValEl.textContent = `${m.aspectLabel} (${m.aspectDecimal}:1)`;
    if (retinaValEl) {
      retinaValEl.textContent = `${m.retinaDistanceInches}" (${m.retinaDistanceCm} cm) · Pitch ${m.pixelPitchMm} mm`;
    }
    if (physicalValEl) {
      physicalValEl.textContent = `${m.physicalWidthCm} × ${m.physicalHeightCm} cm (${m.physicalWidthIn}" × ${m.physicalHeightIn}") · ${m.totalMegapixels} MP`;
    }
    if (minResEl) minResEl.textContent = `${m.minWallpaperWidth} × ${m.minWallpaperHeight} px`;
    if (idealResEl) idealResEl.textContent = `${m.idealWallpaperWidth} × ${m.idealWallpaperHeight} px`;
    if (idealNoteEl) idealNoteEl.textContent = m.idealWallpaperNote;
    if (hidpiAdviceEl) hidpiAdviceEl.textContent = m.hidpiAdvice;

    if (galleryCtaEl) {
      galleryCtaEl.href = m.galleryHub.href;
      galleryCtaEl.textContent = `Browse ${m.galleryHub.label} →`;
    }
    if (cropperCtaEl) {
      cropperCtaEl.href = m.cropperHref;
      cropperCtaEl.textContent = `Open ${m.width}×${m.height} in Multi-Monitor Cropper →`;
    }

    updateDualComparison();

    if (rebuildPairs) {
      const nextPairs = buildDayNightPairs(pairPool, { width: m.width, height: m.height }, 4);
      const prevId = currentPairs[activePairIdx]?.id;
      currentPairs = nextPairs;
      const keepIdx = nextPairs.findIndex((p) => p.id === prevId);
      activePairIdx = keepIdx >= 0 ? keepIdx : 0;
      renderPairDetails();
      loadActivePairImages();
    } else {
      pairDrawScheduler.schedule();
    }
  };

  const clearValidationError = () => {
    diagInput?.removeAttribute('aria-invalid');
    widthInput?.removeAttribute('aria-invalid');
    heightInput?.removeAttribute('aria-invalid');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
  };

  // Wire preset selector
  presetBar?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-mrf-preset]');
    if (!btn) return;
    clearValidationError();
    const p = resolveDisplayPreset(btn.dataset.mrfPreset);
    activePresetId = p.id;
    activeLabel = p.shortLabel;
    diagInches = p.diagonalInches;
    widthPx = p.width;
    heightPx = p.height;
    scalePct = p.defaultScalePct;
    viewingInches = p.typicalViewingInches;
    updatePresetButtons();
    syncInputs();
    recompute(true);
    notify(`Loaded ${p.name} (${p.width}×${p.height} at ${p.diagonalInches}")`);
  });

  // Detect current device screen locally
  detectBtn?.addEventListener('click', () => {
    clearValidationError();
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    widthPx = Math.round(window.screen.width * dpr);
    heightPx = Math.round(window.screen.height * dpr);
    scalePct = Math.round(dpr * 100);
    // Estimate diagonal from orientation & resolution class
    diagInches = heightPx > widthPx ? 6.7 : widthPx >= 3400 && dpr >= 2 ? 15.6 : widthPx >= 3400 ? 27 : 24;
    activePresetId = 'custom';
    activeLabel = `My Screen ${widthPx}×${heightPx}`;
    updatePresetButtons();
    syncInputs();
    recompute(true);
    notify(`Detected ${widthPx}×${heightPx} px at ${scalePct}% scale (adjust diagonal inches if needed)`);
  });

  // Custom numeric inputs with explicit validation for empty, zero, negative, and out-of-range values
  let pairRebuildTimer = 0;
  const parsePositiveInRange = (
    input: HTMLInputElement | null,
    min: number,
    max: number,
    label: string,
  ): { ok: true; value: number } | { ok: false; message: string } => {
    const raw = (input?.value ?? '').trim();
    if (!raw) return { ok: false, message: `Enter a positive ${label} (${min}–${max}).` };
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) {
      return { ok: false, message: `${label} must be greater than 0 (${min}–${max}).` };
    }
    if (n < min || n > max) {
      return { ok: false, message: `${label} must be between ${min} and ${max}.` };
    }
    return { ok: true, value: n };
  };

  const onManualInput = (rebuildPairs: boolean, debouncePairs = false) => {
    const dRes = parsePositiveInRange(diagInput, 4, 98, 'Diagonal (inches)');
    const wRes = parsePositiveInRange(widthInput, 320, 15360, 'Width (px)');
    const hRes = parsePositiveInRange(heightInput, 320, 8640, 'Height (px)');

    diagInput?.setAttribute('aria-invalid', String(!dRes.ok));
    widthInput?.setAttribute('aria-invalid', String(!wRes.ok));
    heightInput?.setAttribute('aria-invalid', String(!hRes.ok));

    if (!dRes.ok || !wRes.ok || !hRes.ok) {
      const firstErr = !dRes.ok ? dRes.message : !wRes.ok ? wRes.message : !hRes.ok ? hRes.message : '';
      if (errorEl) {
        errorEl.textContent = firstErr;
        errorEl.hidden = false;
      }
      if (statusEl) statusEl.textContent = firstErr;
      return;
    }

    clearValidationError();
    activePresetId = 'custom';
    diagInches = Math.round(dRes.value * 10) / 10;
    widthPx = Math.round(wRes.value);
    heightPx = Math.round(hRes.value);
    scalePct = Number(scaleSelect?.value) || scalePct;
    viewingInches = Number(viewInput?.value) || viewingInches;
    activeLabel = `${diagInches}" ${widthPx}×${heightPx}`;
    updatePresetButtons();
    if (viewOut) viewOut.textContent = `${viewingInches}" (${Math.round(viewingInches * 2.54)} cm)`;

    if (pairRebuildTimer) {
      window.clearTimeout(pairRebuildTimer);
      pairRebuildTimer = 0;
    }
    if (rebuildPairs && debouncePairs) {
      recompute(false);
      pairRebuildTimer = window.setTimeout(() => {
        pairRebuildTimer = 0;
        recompute(true);
      }, 220);
    } else {
      recompute(rebuildPairs);
    }
  };

  diagInput?.addEventListener('input', () => onManualInput(false));
  widthInput?.addEventListener('input', () => onManualInput(true, true));
  widthInput?.addEventListener('change', () => onManualInput(true, false));
  heightInput?.addEventListener('input', () => onManualInput(true, true));
  heightInput?.addEventListener('change', () => onManualInput(true, false));
  scaleSelect?.addEventListener('change', () => onManualInput(false));
  viewInput?.addEventListener('input', () => onManualInput(false));
  dualPresetSelect?.addEventListener('change', updateDualComparison);

  // Split preview slider & quick mode buttons (coalesced via rAF)
  splitSlider?.addEventListener('input', () => {
    splitPct = Math.max(0, Math.min(100, Number(splitSlider.value) || 50));
    if (splitOut) splitOut.textContent = `${splitPct}% Day / ${100 - splitPct}% Night`;
    pairDrawScheduler.schedule();
  });

  root.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-mrf-split]');
    if (!btn) return;
    splitPct = Number(btn.dataset.mrfSplit) || 0;
    if (splitSlider) splitSlider.value = String(splitPct);
    if (splitOut) splitOut.textContent = `${splitPct}% Day / ${100 - splitPct}% Night`;
    pairDrawScheduler.schedule();
  });

  // Copy display specs & Day/Night Auto-Switch instructions
  copySpecsBtn?.addEventListener('click', () => {
    if (!lastMetrics) return;
    const text = [
      `Display: ${activeLabel} (${lastMetrics.diagonalInches}")`,
      `Physical Resolution: ${lastMetrics.width}×${lastMetrics.height} (${lastMetrics.aspectLabel})`,
      `Pixel Density: ${lastMetrics.ppi} PPI (Pitch ${lastMetrics.pixelPitchMm} mm · Retina >= ${lastMetrics.retinaDistanceInches}")`,
      `OS Scaling: ${lastMetrics.scalePct}% (Logical ${lastMetrics.logicalWidth}×${lastMetrics.logicalHeight})`,
      `Blur-Free Minimum Wallpaper: ${lastMetrics.minWallpaperWidth}×${lastMetrics.minWallpaperHeight}`,
      `Recommended HiDPI Master: ${lastMetrics.idealWallpaperWidth}×${lastMetrics.idealWallpaperHeight}`,
    ].join('\n');
    void copyText(text, 'display PPI & resolution specs');
  });

  const copyPairGuide = (os: 'windows' | 'macos' | 'phone', label: string) => {
    const pair = currentPairs[activePairIdx];
    if (!pair) return;
    void copyText(buildAutoSwitchGuideText(os, pair.day.title, pair.night.title), label);
  };
  copyAutoSwitchWin?.addEventListener('click', () => copyPairGuide('windows', 'Windows 11 Auto Day/Night guide'));
  copyAutoSwitchMac?.addEventListener('click', () => copyPairGuide('macos', 'macOS Auto Day/Night guide'));
  copyAutoSwitchPhone?.addEventListener('click', () => copyPairGuide('phone', 'Phone Focus Day/Night guide'));

  window.addEventListener('pagehide', () => {
    if (pairRebuildTimer) window.clearTimeout(pairRebuildTimer);
    pairDrawScheduler.cancel();
  });

  // Boot with default 27" 1440p preset (or sanitized #preset= / legacy ?preset= param)
  const presetParam = sanitizeSlugParam(readHashOrSearchParams(window.location).get('preset'));
  const startPreset = resolveDisplayPreset(presetParam || '27-1440p');
  activePresetId = startPreset.id;
  activeLabel = startPreset.shortLabel;
  diagInches = startPreset.diagonalInches;
  widthPx = startPreset.width;
  heightPx = startPreset.height;
  scalePct = startPreset.defaultScalePct;
  viewingInches = startPreset.typicalViewingInches;

  if (dualPresetSelect && !dualPresetSelect.value) {
    dualPresetSelect.value = DISPLAY_PRESETS.find((p) => p.id === '27-4k')?.id || DISPLAY_PRESETS[0].id;
  }

  updatePresetButtons();
  syncInputs();
  recompute(true);
}
