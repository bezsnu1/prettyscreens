import { matching } from '../lib/split-matching';
import { previewFrame, drawDesktop, drawStand } from '../lib/split-preview';
import { trackHit } from './shared';
import { setToolWallpaper } from './tool-wallpaper';
import {
  buildHowToSetWallpaperTxt,
  buildZipParts,
  clampBezelGap,
  clampDiagonalIn,
  clampDimPct,
  clampMonitorOffset,
  clampPanPct,
  clampToolDim,
  clampZoomPct,
  computeMultiSplitLayout,
  parseSplitterState,
  resolveMonitorDrag2D,
  resolveSplitterPreset,
  type MonitorSpec,
  type Rect,
  type SnapGuide,
  type SplitArrangement,
  type VerticalAlign,
} from '../lib/tools-math';
import { zoomForDrag } from '../lib/lock-screen-math';
import {
  describeSplitterEnlargement,
  drawFromShuffleDeck,
  getSplitterFormatBadge,
  resolveSplitterPool, classicOrder, previewName, pickerSrcSet,
  shuffleList,
  stepInPool,
  type SplitterPickerCategory,
  type SplitterSetupTarget,
} from '../lib/splitter-pool';
import type { SplitterBgGuard } from '../lib/splitter-bg';
import { escHtml, getSearchIndexUrl, type SearchIndexItem } from './shared';
import {
  createObjectUrlManager,
  loadVerifiedImage,
  releaseCanvas,
  sanitizeDownloadFilename,
  sanitizeSafeUrl,
  triggerSafeBlobDownload,
  validateDecodedImageDimensions,
  validateLocalImageFile,
} from '../lib/tool-hardening';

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
  const prevBtn = document.getElementById('split-prev-btn') as HTMLButtonElement | null;
  const randomBtn = document.getElementById('split-random-btn') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('split-next-btn') as HTMLButtonElement | null;
  const qZoomOutBtn = document.getElementById('split-qzoom-out') as HTMLButtonElement | null;
  const qZoomValBtn = document.getElementById('split-qzoom-val') as HTMLButtonElement | null;
  const qZoomInBtn = document.getElementById('split-qzoom-in') as HTMLButtonElement | null;
  const qBezelBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-qbezel]'));
  const pickerSearchInput = document.getElementById('split-picker-search') as HTMLInputElement | null;
  const pickerShuffleBtn = document.getElementById('split-picker-shuffle') as HTMLButtonElement | null;
  const pickerCountEl = document.getElementById('split-picker-count');
  const sharpOnlyBtn = document.getElementById('split-sharp-only') as HTMLButtonElement | null;
  const pickerNoticeEl = document.getElementById('split-picker-notice');
  const dlZipBtn = document.getElementById('split-dl-zip') as HTMLButtonElement | null;
  const dlZipTitle = document.getElementById('split-dl-zip-title');
  const dlSpanBtn = document.getElementById('split-dl-span') as HTMLButtonElement | null;
  const dlSpanTitle = document.getElementById('split-dl-span-title');
  const spanNoteEl = document.getElementById('split-span-note');
  const sumBezelEl = document.getElementById('split-sum-bezel');
  const sumZoomEl = document.getElementById('split-sum-zoom');
  const sumFmtEl = document.getElementById('split-sum-fmt');
  const stageTipEl = document.getElementById('split-stage-tip');
  const indivBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-dl-monitor]'));
  const statusEl = document.getElementById('split-status');
  const sourceMetaEl = document.getElementById('split-source-meta');
  const inspect = document.getElementById('split-inspect') as HTMLButtonElement;
  const sharpnessEl = document.getElementById('split-sharpness');
  const outputMetaEl = document.getElementById('split-output-meta');
  const outputEnlargeEl = document.getElementById('split-output-enlarge');
  const pickerGrid = document.getElementById('split-picker-grid');
  const stageModeBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-stage-mode]'));
  const dockTabBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-dock-tab]'));
  const dockPanels = Array.from(root.querySelectorAll<HTMLElement>('[data-dock-panel]'));
  const layoutBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-layout]'));
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-preset]'));
  const alignBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-align]'));
  const fmtBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-split-fmt]'));
  const categorySelect = document.getElementById('split-category') as HTMLSelectElement;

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
  const defaultPickerCat = (root.getAttribute('data-default-picker') || 'all') as SplitterPickerCategory;
  const defaultStageMode: 'frame' | 'arrange' =
    root.getAttribute('data-default-stage-mode') === 'arrange' ? 'arrange' : 'frame';

  let currentImg: HTMLImageElement | null = null;
  let currentFullSrc = '';
  let currentOrigW = 0;
  let currentOrigH = 0;
  let currentIsPreviewOnly = false;
  let originalUnavailable = false;
  let currentSlug = 'dual-monitor';
  let currentIsCatalog = true;
  let loadState: 'loading' | 'ready' | 'error' = 'loading';
  let pendingImg: HTMLImageElement | null = null;
  const urlManager = createObjectUrlManager();
  let activePresetId = defaultPresetId;
  let arrangement: SplitArrangement = 'horizontal';
  let monitorCount: 2 | 3 = 2;
  let align: VerticalAlign = 'center';
  let flipH = false;
  let format: 'png' | 'jpg' = 'png';
  let stageMode: 'frame' | 'arrange' = defaultStageMode;
  let customPositions: Array<{ x: number; y: number }> | null = null;
  let selectedMonitorIdx = 0;
  let activeGuides: SnapGuide[] = [];
  let exporting = false;
  let loadSeq = 0;
  let activeBgGuard: SplitterBgGuard | null = null;
  const abortBgLookup = () => activeBgGuard?.abort();
  let splitterBgPromise: Promise<typeof import('../lib/splitter-bg')> | null = null;
  const loadSplitterBg = () => (splitterBgPromise ??= import('../lib/splitter-bg'));
  const hasExplicitBgParam = (search: string, hash: string) =>
    /(?:^|[?&#])bg(?:=|&|$)/i.test(`${search || ''}&${hash || ''}`);
  const BG_IMAGE_ERR = 'Could not load the requested wallpaper image. Try again, upload your own photo, or load the default panorama.';
  let rawIndexCache: SearchIndexItem[] | null = null;
  let catalogCache: SearchIndexItem[] | null = null;
  let catalogPromise: Promise<SearchIndexItem[]> | null = null;
  let lastBgRetryAction: (() => void) | null = null;

  let iconsOn = false;
  let isClassicLayout = false;
  const exportDialog = document.getElementById('split-output') as HTMLDialogElement;
  const exportOpen = document.getElementById('split-export-open') as HTMLButtonElement;
  const message = document.getElementById('split-message')!;
  const bgAlertEl = document.getElementById('split-bg-alert');
  const bgAlertTextEl = document.getElementById('split-bg-alert-text');
  const bgRetryBtn = document.getElementById('split-bg-retry') as HTMLButtonElement | null;
  const bgUploadBtn = document.getElementById('split-bg-upload') as HTMLButtonElement | null;
  const bgDefaultBtn = document.getElementById('split-bg-default') as HTMLButtonElement | null;
  const screenName = document.getElementById('split-screen-name')!;
  const iconToggle = document.getElementById('split-icons')!;
  exportOpen.disabled = true;
  const setStatus = (msg: string) => {
    const alertOpen = Boolean(bgAlertEl && !bgAlertEl.hidden);
    message.hidden = alertOpen || exportDialog.open || msg === 'Ready to export' || msg.startsWith('Loading ') || msg === 'Default screens and framing restored.';
    message.textContent = msg;
    if (statusEl) statusEl.textContent = msg;
  };
  const clearBgAlert = () => {
    lastBgRetryAction = null;
    if (bgAlertEl) bgAlertEl.hidden = true;
    if (bgAlertTextEl) bgAlertTextEl.textContent = '';
    if (bgRetryBtn) bgRetryBtn.hidden = true;
  };
  const clearLoadedSource = () => {
    currentImg = null;
    currentFullSrc = '';
    currentOrigW = 0;
    currentOrigH = 0;
    currentIsPreviewOnly = false;
    originalUnavailable = false;
    setToolWallpaper(undefined);
    if (exportDialog.open) exportDialog.close();
  };
  const showBgError = (reason: string, retryAction: (() => void) | null) => {
    cancelPendingImage();
    clearLoadedSource();
    loadState = 'error';
    currentIsCatalog = false;
    currentSlug = 'dual-monitor';
    highlightPickerSlug('');
    if (sourceMetaEl) sourceMetaEl.textContent = 'Source: unavailable';
    lastBgRetryAction = retryAction;
    if (bgAlertTextEl) bgAlertTextEl.textContent = reason;
    if (bgRetryBtn) bgRetryBtn.hidden = !retryAction;
    if (bgAlertEl) bgAlertEl.hidden = false;
    syncExportButtons();
    renderPreview();
    setStatus(reason);
  };

  const setStageMode = (next: 'frame' | 'arrange') => {
    stageMode = next;
    stageModeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-stage-mode') === next)));
    dropzone?.setAttribute('data-mode', next);
    if (stageTipEl) {
      stageTipEl.textContent =
        next === 'arrange'
          ? 'Drag any monitor to arrange · Edges snap automatically'
          : 'Drag to move the picture · Zoom with + and − or the mouse wheel';
    }
    renderPreview();
  };

  const setDockTab = (tab: 'layout' | 'framing') => {
    dockTabBtns.forEach((b) => b.setAttribute('aria-selected', String(b.getAttribute('data-dock-tab') === tab)));
    dockPanels.forEach((p) => {
      p.hidden = p.getAttribute('data-dock-panel') !== tab;
    });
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
      ...(customPositions && customPositions.length === monitorCount
        ? { posX: customPositions[idx].x, posY: customPositions[idx].y }
        : {}),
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
    // Filter presets to only show those matching the chosen screen count / layout
    presetBtns.forEach((b) => {
      const grp = b.getAttribute('data-preset-group') || 'dual';
      b.hidden = grp !== mode;
    });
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
    customPositions = null;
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

  // A panorama that already fits the screens has no spare edge: zoom in a little so it can move.
  const makeRoom = (axis: 'x' | 'y') => {
    if (!currentImg || !zoomInput) return;
    const state = getControlState();
    const { naturalWidth: imgW, naturalHeight: imgH } = currentImg;
    const { totalW, totalH } = computeMultiSplitLayout({ imgW, imgH, ...state });
    const next = zoomForDrag(imgW, imgH, totalW, totalH, state.zoom, axis);
    if (next > state.zoom) zoomInput.value = String(next);
  };

  let lastDrawGeom = {
    padX: 28,
    padTop: 28,
    drawScale: 1,
    cw: 920,
    ch: 360,
    rects: [] as Array<{ idx: number; x: number; y: number; w: number; h: number; virt: Rect }>,
  };

  const syncLabels = (layout: ReturnType<typeof computeMultiSplitLayout>, monitors: readonly MonitorSpec[]) => {
    if (bezelOut) bezelOut.textContent = `${layout.bezelGap} px`;
    if (zoomOut) zoomOut.textContent = `${layout.zoom}%`;
    if (panXOut) panXOut.textContent = `${layout.panX > 0 ? '+' : ''}${layout.panX}%`;
    if (panYOut) panYOut.textContent = `${layout.panY > 0 ? '+' : ''}${layout.panY}%`;
    if (dimOut) dimOut.textContent = `${layout.dimPct}%`;
    if (sumBezelEl) sumBezelEl.textContent = `${layout.bezelGap}px`;
    if (sumZoomEl) sumZoomEl.textContent = `${layout.zoom}%`;
    if (sumFmtEl) sumFmtEl.textContent = format.toUpperCase();
    if (qZoomValBtn) qZoomValBtn.textContent = `${layout.zoom}%`;
    qBezelBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-qbezel')) === layout.bezelGap));
    });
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

    if (dlZipTitle) {
      dlZipTitle.textContent = `Download All (.ZIP · ${layout.monitors.length} files)`;
    }

    const spanW =
      layout.arrangement === 'horizontal'
        ? layout.monitors.reduce((s, m) => s + m.width, 0)
        : Math.max(...layout.monitors.map((m) => m.width));
    const spanH =
      layout.arrangement === 'horizontal'
        ? Math.max(...layout.monitors.map((m) => m.height))
        : layout.monitors.reduce((s, m) => s + m.height, 0);
    if (dlSpanTitle) {
      dlSpanTitle.textContent = `Single Span Image (${spanW}×${spanH})`;
    }

    const isMixedOr2D =
      Boolean(customPositions) ||
      layout.monitors.some((m) => m.width !== layout.monitors[0].width || m.height !== layout.monitors[0].height);
    if (spanNoteEl) {
      spanNoteEl.hidden = !isMixedOr2D;
    }

    const preset = resolveSplitterPreset(activePresetId);
    const matches = !customPositions && preset.arrangement === layout.arrangement && layout.monitors.length === preset.monitors.length &&
      layout.monitors.every((m,i) => m.width === preset.monitors[i].width && m.height === preset.monitors[i].height);
    isClassicLayout = matches && activePresetId === 'dual-1440p';
    screenName.textContent = matches && preset.label.length <= 18 ? preset.label : layout.monitors.length + ' screens';
    screenName.parentElement!.setAttribute('aria-label', 'Screen settings · ' + screenName.textContent);
    screenName.parentElement!.title = layout.monitors.map(m => m.width+'×'+m.height).join(' · ');
    if (outputMetaEl) {
      outputMetaEl.textContent = layout.monitors.map((m) => `${m.label} ${m.width}×${m.height}`).join(' · ');
    }
    if (sharpnessEl) {
      if (originalUnavailable) {
        sharpnessEl.textContent = 'Preview only';
        sharpnessEl.setAttribute('data-level', 'soft');
        if (outputEnlargeEl) {
          outputEnlargeEl.hidden = false;
          outputEnlargeEl.textContent = 'Full resolution unavailable. Try again or choose another image.';
          outputEnlargeEl.setAttribute('data-level', 'soft');
        }
      } else if (!currentImg) {
        sharpnessEl.textContent = loadState === 'error' ? 'No image loaded' : 'Loading…';
        sharpnessEl.setAttribute('data-level', loadState === 'error' ? 'soft' : 'sharp');
        if (outputEnlargeEl) {
          outputEnlargeEl.hidden = true;
          outputEnlargeEl.textContent = '';
          outputEnlargeEl.removeAttribute('data-level');
        }
      } else {
        const evalW = currentOrigW || currentImg.naturalWidth;
        const evalH = currentOrigH || currentImg.naturalHeight;
        const evalLayout =
          evalW !== currentImg.naturalWidth || evalH !== currentImg.naturalHeight
            ? computeMultiSplitLayout({ imgW: evalW, imgH: evalH, ...getControlState() })
            : layout;
        const info = describeSplitterEnlargement({
          imgW: evalW,
          imgH: evalH,
          layout: evalLayout,
          monitors,
        });
        sharpnessEl.textContent = info.stageText;
        sharpnessEl.setAttribute('data-level', info.level);
        if (outputEnlargeEl) {
          outputEnlargeEl.hidden = !info.enlarged;
          outputEnlargeEl.textContent = info.dialogText;
          if (info.enlarged) outputEnlargeEl.setAttribute('data-level', info.level);
          else outputEnlargeEl.removeAttribute('data-level');
        }
      }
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

  const approved = new Set(
    Array.from(document.querySelectorAll<HTMLElement>('[data-split-pick]'), (b) => b.dataset.slug),
  );
  const readSetup = () => {
    const image = loadState === 'ready' ? currentImg : null;
    const layout = computeMultiSplitLayout({
      imgW: image?.naturalWidth || 5120,
      imgH: image?.naturalHeight || 1440,
      ...getControlState(),
    });
    const valid = matching(layout);
    return {
      image,
      layout,
      kind: 'split',
      title: currentSlug,
      reason: valid ? '' : 'Available for two matching displays side by side.',
    };
  };
  const setupEntry = document.querySelector('[data-setup-entry]');
  setupEntry?.dispatchEvent(
    new CustomEvent('setup-source', {
      detail: {
        load: () => import('./live-setup'),
        read: readSetup,
        allowed: (slug: string) => approved.has(slug),
      },
    }),
  );

  const renderPreview = () => {
    setupEntry?.dispatchEvent(new Event('setup-sync'));
    const state = getControlState();
    const imgW = currentImg?.naturalWidth || 5120;
    const imgH = currentImg?.naturalHeight || 1440;
    const layout = computeMultiSplitLayout({ imgW, imgH, ...state });
    syncLabels(layout, state.monitors);

    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tall = arrangement === 'stacked' || !!customPositions;
    const stands = !tall && stageMode === 'frame';
    const {cw, ch, padX, padTop, drawScale} = previewFrame(layout.totalW, layout.totalH, tall, stageMode === 'arrange');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.width = '100%';
    canvas.style.maxWidth = `${cw}px`;
    canvas.style.height = 'auto';
    canvas.style.aspectRatio = `${cw} / ${ch}`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const light = document.documentElement.dataset.theme === 'light';

    // Subtle dotted workspace grid in Arrange Screens mode
    if (stageMode === 'arrange') {
      ctx.fillStyle = light ? '#19191f24' : '#ffffff22';
      const step = 18;
      for (let gx = 12; gx < cw; gx += step) {
        for (let gy = 12; gy < ch; gy += step) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }
    }

    const drawnRects: typeof lastDrawGeom.rects = [];

    layout.monitors.forEach((mon, idx) => {
      const x = padX + Math.round(mon.virt.x * drawScale);
      const y = padTop + Math.round(mon.virt.y * drawScale);
      const w = Math.max(28, Math.round(mon.virt.w * drawScale));
      const h = Math.max(28, Math.round(mon.virt.h * drawScale));
      drawnRects.push({ idx, x, y, w, h, virt: mon.virt });

      const isSelected = stageMode === 'arrange' && idx === selectedMonitorIdx;
      if (stands) drawStand(ctx, x+w/2, y+h, w);
      ctx.fillStyle = '#101013';
      ctx.strokeStyle = isSelected ? '#2997ff' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = isSelected ? 2.2 : 1.5;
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
      if (iconsOn && stageMode === 'frame') drawDesktop(ctx, x, y, w, h);
      ctx.restore();
      ctx.strokeStyle = isSelected ? '#3090ef' : '#121214';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.stroke();

      // Subtle top drag handle (grip) in Arrange Screens mode
      if (stageMode === 'arrange') {
        const gripW = Math.min(34, Math.max(18, Math.round(w * 0.22)));
        const gx = x + Math.round((w - gripW) / 2);
        const gy = y + 6;
        ctx.fillStyle = isSelected ? 'rgba(41, 151, 255, 0.92)' : 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.roundRect(gx, gy, gripW, 4, 2);
        ctx.fill();
      }

      if (stands) return;
      ctx.fillStyle = light ? '#35353a' : '#efeff4';
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${mon.label} (${mon.width}×${mon.height})`, x + w / 2, y + h + 18);
    });

    lastDrawGeom = { padX, padTop, drawScale, cw, ch, rects: drawnRects };

    // Magnetic snap guides during Arrange Screens drag
    if (stageMode === 'arrange' && activeGuides.length) {
      ctx.save();
      ctx.strokeStyle = 'rgba(41, 151, 255, 0.88)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      for (const g of activeGuides) {
        ctx.beginPath();
        if (g.axis === 'x') {
          const lx = padX + g.pos * drawScale;
          ctx.moveTo(lx, 8);
          ctx.lineTo(lx, ch - 8);
        } else {
          const ly = padTop + g.pos * drawScale;
          ctx.moveTo(8, ly);
          ctx.lineTo(cw - 8, ly);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (layout.bezelGap > 0 && !customPositions) {
      // Subtle bezel seam indicators for standard layouts
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.setLineDash([4, 4]);
      for (let i = 0; i < layout.monitors.length - 1; i++) {
        const a = layout.monitors[i].virt;
        const b = layout.monitors[i + 1].virt;
        ctx.beginPath();
        if (layout.arrangement === 'horizontal') {
          const midX = padX + ((a.x + a.w + b.x) / 2) * drawScale;
          ctx.moveTo(midX, padTop);
          ctx.lineTo(midX, padTop + layout.totalH * drawScale);
        } else {
          const midY = padTop + ((a.y + a.h + b.y) / 2) * drawScale;
          ctx.moveTo(padX, midY);
          ctx.lineTo(padX + layout.totalW * drawScale, midY);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
  };

  const cancelPendingImage = () => {
    if (!pendingImg) return;
    pendingImg.onload = null;
    pendingImg.onerror = null;
    pendingImg.src = '';
    pendingImg = null;
  };

  const syncExportButtons = () => {
    const unavailable = exporting || loadState !== 'ready' || !currentImg?.naturalWidth;
    inspect.disabled = exportOpen.disabled = unavailable;
    [dlZipBtn, dlSpanBtn, ...indivBtns].forEach((b) => {
      if (b) {
        b.disabled = unavailable;
        b.setAttribute('aria-busy', String(exporting));
      }
    });
    fmtBtns.forEach((b) => {
      if (b) b.disabled = exporting;
    });
  };

  const restoreSourceAfterFailure = (reason: string) => {
    if (currentImg && currentImg.naturalWidth) {
      loadState = 'ready';
      highlightPickerSlug(currentIsCatalog ? currentSlug : '');
    } else {
      loadState = 'error';
      highlightPickerSlug('');
      if (sourceMetaEl) sourceMetaEl.textContent = 'Source: unavailable';
      renderPreview();
    }
    syncExportButtons();
    setStatus(reason);
  };

  const loadImageSource = (
    src: string,
    slug: string,
    label: string,
    isObjectUrl = false,
    previewSrc = '',
    origW = 0,
    origH = 0,
    opts: { isBgRequest?: boolean; retryAction?: (() => void) | null; keepBgGuard?: boolean } = {},
  ) => {
    if (!opts.keepBgGuard) abortBgLookup();
    clearBgAlert();
    cancelPendingImage();
    const seq = ++loadSeq;
    exporting = false;
    if (opts.isBgRequest) clearLoadedSource();
    const safePreview = !isObjectUrl && previewSrc ? sanitizeSafeUrl(previewSrc) : '';
    const srcUrl = sanitizeSafeUrl(src, { allowBlob: isObjectUrl });
    const safeSrc = srcUrl === safePreview ? '' : srcUrl;
    const loadUrl = safePreview || safeSrc;
    const failBgOrRestore = (fallbackMsg: string) => {
      if (opts.isBgRequest) {
        const retry =
          opts.retryAction ??
          (() => loadImageSource(src, slug, label, false, previewSrc, origW, origH, { isBgRequest: true }));
        showBgError(BG_IMAGE_ERR, retry);
        return;
      }
      restoreSourceAfterFailure(fallbackMsg);
    };
    if (!loadUrl) {
      if (isObjectUrl && src) urlManager.discard(src, 'upload');
      failBgOrRestore('Image unavailable. Choose another image or try again.');
      return;
    }
    const isPreviewLoad = Boolean(safePreview);
    loadState = 'loading';
      setupEntry?.dispatchEvent(new Event('setup-sync'));
    syncExportButtons();
    setStatus(`Loading ${label}…`);
    const im = new Image();
    pendingImg = im;
    if (!isObjectUrl) im.crossOrigin = 'anonymous';
    im.onload = async () => {
      try {
        await im.decode();
      } catch {
        if (seq === loadSeq) im.onerror?.(new Event('error'));
        return;
      }
      if (pendingImg === im) pendingImg = null;
      if (seq !== loadSeq) {
        if (isObjectUrl) urlManager.discard(safeSrc, 'upload');
        return;
      }
      const dimCheck = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
      if (!dimCheck.ok) {
        if (isObjectUrl) urlManager.discard(safeSrc, 'upload');
        failBgOrRestore(dimCheck.reason);
        return;
      }
      if (!isObjectUrl && !isPreviewLoad && (im.naturalWidth !== origW || im.naturalHeight !== origH)) {
        failBgOrRestore('Unexpected image size. Choose another image or try again.');
        return;
      }
      if (isObjectUrl) {
        urlManager.commit(safeSrc, 'upload');
      } else {
        urlManager.revokeSlot('upload');
      }
      // Derive a faint ambient tint from the decoded photo only once per selection.
      const sample = document.createElement('canvas');
      sample.width = sample.height = 1;
      try {
        const tint = sample.getContext('2d');
        if (tint) {
          tint.drawImage(im, 0, 0, 1, 1);
          const [r, g, b] = tint.getImageData(0, 0, 1, 1).data;
          dropzone?.style.setProperty('--photo-tint', 'rgba(' + [r, g, b, .36].join(',') + ')');
        }
      } catch {
        /* ignore tainted canvas readback on tint sampling */
      } finally {
        releaseCanvas(sample);
      }
      currentImg = im;
      currentFullSrc = isObjectUrl ? '' : safeSrc;
      currentOrigW = isObjectUrl ? im.naturalWidth : origW;
      currentOrigH = isObjectUrl ? im.naturalHeight : origH;
      currentIsPreviewOnly = isPreviewLoad;
      originalUnavailable = isPreviewLoad && (!safeSrc || !validateDecodedImageDimensions(origW, origH).ok);
      loadState = 'ready';
      currentIsCatalog = !isObjectUrl;
      setToolWallpaper(isObjectUrl ? undefined : slug, currentOrigH > currentOrigW);
      currentSlug = sanitizeDownloadFilename(slug, 'dual-monitor');
      highlightPickerSlug(currentIsCatalog ? currentSlug : '');
      if (sourceMetaEl) {
        sourceMetaEl.textContent = originalUnavailable ? 'Preview only' : `Source: ${currentOrigW}×${currentOrigH} px`;
      }
      syncExportButtons();
      setStatus(originalUnavailable ? 'Full-resolution image missing. Choose another image or try again.' : 'Ready to export');
      renderPreview();
    };
    im.onerror = () => {
      if (pendingImg === im) pendingImg = null;
      if (seq !== loadSeq) {
        if (isObjectUrl) urlManager.discard(safeSrc, 'upload');
        return;
      }
      if (isPreviewLoad && safeSrc) {
        loadImageSource(safeSrc, slug, label, false, '', origW, origH, {
          isBgRequest: opts.isBgRequest,
          retryAction: opts.retryAction,
          keepBgGuard: opts.keepBgGuard,
        });
        return;
      }
      if (isObjectUrl) urlManager.discard(safeSrc, 'upload');
      failBgOrRestore('Could not load that image. Try another panorama or drop a local file.');
    };
    im.src = loadUrl;
  };

  // A new selection invalidates both the network response and any canvas work in flight.
  const resolveExportImage = async (seq: number): Promise<HTMLImageElement | null> => {
    if (loadState !== 'ready' || !currentImg?.complete || !currentImg.naturalWidth) return null;
    if (!currentIsPreviewOnly) return currentImg; // decoded upload or previously verified original
    const full = await loadVerifiedImage(currentFullSrc, currentOrigW, currentOrigH);
    if (seq !== loadSeq) return null;
    originalUnavailable = !full;
    if (!full) {
      setStatus('Could not load the full-resolution image. Try again or choose another image.');
    } else {
      currentImg = full;
      currentIsPreviewOnly = false;
    }
    renderPreview();
    return full;
  };

  // ---- Interactive canvas: Frame Photo (pan + zoom) & Arrange Screens (2D drag + snap) ----
  if (canvas) {
    type CanvasDrag =
      | { mode: 'frame'; startX: number; startY: number; startPanX: number; startPanY: number }
      | { mode: 'arrange'; idx: number; startX: number; startY: number; origRects: Rect[]; virtPerCssPx: number };
    let activeDrag: CanvasDrag | null = null;

    const toLogical = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / Math.max(1, r.width)) * lastDrawGeom.cw,
        y: ((e.clientY - r.top) / Math.max(1, r.height)) * lastDrawGeom.ch,
      };
    };

    const hitMonitor = (lx: number, ly: number): number => {
      for (let i = lastDrawGeom.rects.length - 1; i >= 0; i--) {
        const m = lastDrawGeom.rects[i];
        if (lx >= m.x - 6 && lx <= m.x + m.w + 6 && ly >= m.y - 6 && ly <= m.y + m.h + 6) {
          return m.idx;
        }
      }
      return -1;
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (!currentImg) return;
      const pt = toLogical(e);

      if (stageMode === 'arrange') {
        const hit = hitMonitor(pt.x, pt.y);
        if (hit < 0) return; // Allow page scroll on touch when tapping outside monitor frames
        selectedMonitorIdx = hit;
        const origRects = lastDrawGeom.rects.map((r) => ({ ...r.virt }));
        // Each move redraws the stage at a new zoom. Keep the scale from the moment of the grab, or
        // the same pointer position would mean a bigger distance every time and the monitor runs away.
        const virtPerCssPx =
          lastDrawGeom.cw / Math.max(1, canvas.getBoundingClientRect().width) / Math.max(0.01, lastDrawGeom.drawScale);
        activeDrag = { mode: 'arrange', idx: hit, startX: e.clientX, startY: e.clientY, origRects, virtPerCssPx };
        canvas.classList.add('is-dragging');
        canvas.setPointerCapture?.(e.pointerId);
        renderPreview();
        return;
      }

      if (e.pointerType === 'touch') {
        // On touch in Frame mode, capture drag only when touching inside a monitor frame
        if (hitMonitor(pt.x, pt.y) < 0) return;
      }
      activeDrag = {
        mode: 'frame',
        startX: e.clientX,
        startY: e.clientY,
        startPanX: Number(panXInput?.value || 0),
        startPanY: Number(panYInput?.value || 0),
      };
      canvas.classList.add('is-dragging');
      canvas.setPointerCapture?.(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!activeDrag || !currentImg) return;
      if (activeDrag.mode === 'arrange') {
        const dragIdx = activeDrag.idx;
        const orig = activeDrag.origRects[dragIdx];
        const proposedX = orig.x + (e.clientX - activeDrag.startX) * activeDrag.virtPerCssPx;
        const proposedY = orig.y + (e.clientY - activeDrag.startY) * activeDrag.virtPerCssPx;
        const bezel = clampBezelGap(Number(bezelInput?.value));
        const resolved = resolveMonitorDrag2D(activeDrag.origRects, dragIdx, proposedX, proposedY, bezel);
        activeGuides = resolved.guides;
        const nextPositions = activeDrag.origRects.map((rect, i) =>
          i === dragIdx ? { x: resolved.x, y: resolved.y } : { x: rect.x, y: rect.y },
        );
        customPositions = nextPositions;
        syncPresetButtons('custom');
        renderPreview();
        return;
      }

      const r = canvas.getBoundingClientRect();
      const cssToLogical = lastDrawGeom.cw / Math.max(1, r.width);
      const dx = (e.clientX - activeDrag.startX) * cssToLogical;
      const dy = (e.clientY - activeDrag.startY) * cssToLogical;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return;
      makeRoom(Math.abs(dx) > Math.abs(dy) ? 'x' : 'y');
      const sens = Math.max(120, lastDrawGeom.cw * 0.45);
      const nextX = clampPanPct(activeDrag.startPanX - (dx / sens) * 140);
      const nextY = clampPanPct(activeDrag.startPanY - (dy / sens) * 140);
      if (panXInput) panXInput.value = String(nextX);
      if (panYInput) panYInput.value = String(nextY);
      renderPreview();
    });

    const endDrag = (e: PointerEvent) => {
      if (!activeDrag) return;
      const wasArrange = activeDrag.mode === 'arrange';
      activeDrag = null;
      activeGuides = [];
      canvas.classList.remove('is-dragging');
      try {
        canvas.releasePointerCapture?.(e.pointerId);
      } catch {}
      if (wasArrange) {
        renderPreview();
        syncPoolForSetupChange();
        setStatus('Updated 2D screen arrangement.');
      }
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!currentImg || !zoomInput || stageMode !== 'frame') return;
        const cur = clampZoomPct(Number(zoomInput.value));
        const delta = e.deltaY < 0 ? 6 : -6;
        const next = clampZoomPct(cur + delta);
        if (next === cur) return;
        e.preventDefault();
        zoomInput.value = String(next);
        renderPreview();
      },
      { passive: false },
    );
  }

  // ---- File upload & full-stage drag-and-drop ----------------------------------------------
  const handleFile = (file: File | null | undefined) => {
    if (!file) return;
    const check = validateLocalImageFile(file);
    if (!check.ok) {
      setStatus(check.reason);
      return;
    }
    const baseName = sanitizeDownloadFilename(check.safeName, 'custom-wallpaper');
    const url = urlManager.stage(file, 'upload');
    loadImageSource(url, baseName, check.safeName, true);
  };

  window.addEventListener('pagehide', () => {
    abortBgLookup();
    ++loadSeq;
    exporting = false;
    syncExportButtons();
    cancelPendingImage();
    urlManager.revokeAll();
  });

  fileInput?.addEventListener('change', () => {
    handleFile(fileInput.files?.[0]);
    fileInput.value = '';
  });

  if (dropzone) {
    let dragDepth = 0;
    dropzone.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragDepth += 1;
      dropzone.classList.add('is-drag');
    });
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    dropzone.addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) dropzone.classList.remove('is-drag');
    });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dragDepth = 0;
      dropzone.classList.remove('is-drag');
      handleFile(e.dataTransfer?.files?.[0]);
    });
  }

  // ---- Stage mode, dock tabs, layout, presets, rotate, swap, detect, share -----------------
  stageModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.getAttribute('data-stage-mode') === 'arrange' ? 'arrange' : 'frame';
      setStageMode(m);
    });
  });

  dockTabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-dock-tab') === 'framing' ? 'framing' : 'layout';
      options.open = true;
      setDockTab(tab);
    });
  });

  layoutBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-split-layout');
      customPositions = null;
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
      syncPoolForSetupChange();
    });
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-split-preset') || 'dual-1440p';
      applyPreset(id);
      renderPreview();
      syncPoolForSetupChange();
    });
  });

  monCards.forEach((m, idx) => {
    m.rotate?.addEventListener('click', () => {
      if (!m.w || !m.h) return;
      const oldW = m.w.value;
      m.w.value = m.h.value;
      m.h.value = oldW;
      customPositions = null;
      syncPresetButtons('custom');
      renderPreview();
      syncPoolForSetupChange();
      setStatus(`Rotated monitor ${idx + 1} to ${m.w.value}×${m.h.value}.`);
    });

    [m.w, m.h, m.diag, m.off].forEach((inp) => {
      inp?.addEventListener('input', () => {
        customPositions = null;
        syncPresetButtons('custom');
        renderPreview();
        syncPoolForSetupChange();
      });
    });
    [m.w, m.h].forEach((inp) => {
      inp?.addEventListener('change', () => {
        if (inp) inp.value = String(clampToolDim(Number(inp.value), 1920));
        renderPreview();
        syncPoolForSetupChange();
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
    customPositions = null;
    syncPresetButtons('custom');
    renderPreview();
    syncPoolForSetupChange();
    setStatus('Swapped monitor order.');
  });

  ppiToggle?.addEventListener('change', () => {
    customPositions = null;
    renderPreview();
    syncPoolForSetupChange();
  });
  bezelInput?.addEventListener('input', () => {
    renderPreview();
    syncPoolForSetupChange();
  });
  [zoomInput, dimInput].forEach((inp) => {
    inp?.addEventListener('input', renderPreview);
  });
  panXInput?.addEventListener('input', () => {
    makeRoom('x');
    renderPreview();
  });
  panYInput?.addEventListener('input', () => {
    makeRoom('y');
    renderPreview();
  });

  // Quick 1-click Zoom (- / 100% / +) & Bezel (0 / 40 / 80 px) bar below canvas
  const stepQuickZoom = (delta: number) => {
    if (!zoomInput) return;
    const next = clampZoomPct(Number(zoomInput.value) + delta);
    zoomInput.value = String(next);
    renderPreview();
  };
  qZoomOutBtn?.addEventListener('click', () => stepQuickZoom(-10));
  qZoomInBtn?.addEventListener('click', () => stepQuickZoom(10));
  qZoomValBtn?.addEventListener('click', () => {
    if (!zoomInput) return;
    zoomInput.value = '100';
    renderPreview();
  });
  qBezelBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!bezelInput) return;
      bezelInput.value = String(clampBezelGap(Number(btn.getAttribute('data-qbezel') || '0')));
      renderPreview();
      syncPoolForSetupChange();
    });
  });

  alignBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      align = (btn.getAttribute('data-split-align') as VerticalAlign) || 'center';
      customPositions = null;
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
      if (sumFmtEl) sumFmtEl.textContent = format.toUpperCase();
    });
  });

  let detectionId = 0;
  const result = document.getElementById('split-detection-result')!;
  const actions = document.getElementById('split-apply')!;
  const detection = document.getElementById('split-detection')!;
  const options = document.getElementById('split-options') as HTMLDetailsElement;
  const screens = document.getElementById('split-screens')!;
  const crop = document.getElementById('split-crop')!;
  const filters = document.getElementById('split-filters')!;
  const reveal = (button: HTMLElement, open: boolean) => {
    const target = document.getElementById(button.getAttribute('aria-controls')!)!;
    target.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  };
  filters.onclick = () => {
    const opening = filters.getAttribute('aria-expanded') !== 'true';
    reveal(filters, opening);
    if (opening) document.getElementById('split-picker-search')?.focus({preventScroll:true});
  };
  for (const button of [screens, crop]) {
    button.onclick = () => {
      const open = button.getAttribute('aria-expanded') !== 'true';
      reveal(screens, button === screens && open);
      reveal(crop, button === crop && open);
      options.hidden = !open;
      options.open = open && button === screens;
      if (button === crop || !open) cancelDetection();
      setDockTab(button === screens ? 'layout' : 'framing');
      if (button === crop || !open) setStageMode('frame');
    };
  }
  iconToggle.onclick = () => {
    iconsOn = !iconsOn;
    iconToggle.setAttribute('aria-pressed', String(iconsOn));
    iconToggle.querySelector('span')!.textContent = iconsOn ? 'Hide icons' : 'Show icons';
    setStageMode('frame');
  };
  exportOpen.onclick = () => {
    if (exporting || loadState !== 'ready' || !currentImg?.naturalWidth) return;
    exportDialog.showModal();
    exportDialog.scrollTop = 0;
  };
  document.getElementById('split-close')!.onclick = () => exportDialog.close();
  exportDialog.onclick = e => { if (e.target === exportDialog) exportDialog.close(); };
  new MutationObserver(() => renderPreview()).observe(document.documentElement, {attributes:true,attributeFilter:['data-theme']});
  const report = (message: string) => {
    detection.hidden = false;
    result.textContent = message;
    actions.replaceChildren();
  };
  const cancelDetection = () => {
    detectionId++;
    if (detectBtn) detectBtn.disabled = false;
    detection.hidden = true;
    actions.replaceChildren();
  };
  options.addEventListener('input', cancelDetection);
  options.addEventListener('click', e => {
    if ((e.target as Element).closest('button')) cancelDetection();
  });
  document.getElementById('split-manual')?.addEventListener('click', () => {
    cancelDetection();
    options.open = true;
    setDockTab('layout');
    const advanced = options.querySelector<HTMLDetailsElement>('[data-dock-panel="layout"] details');
    if (advanced) advanced.open = true;
    monCards[0].w?.focus();
    options.scrollIntoView({ block: 'center' });
  });
  resetBtn?.addEventListener('click', () => {
    cancelDetection();
    options.querySelectorAll('details').forEach(el => {el.open = false});
    applyPreset(defaultPresetId, defaultBezelVal);
    activeGuides = [];
    selectedMonitorIdx = 0;
    setStageMode(defaultStageMode);
    setDockTab('layout');
    customPositions = null;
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
    syncPoolForSetupChange();
    setStatus('Default screens and framing restored.');
    report('Default screens and framing restored.');
  });

  detectBtn?.addEventListener('click', async () => {
    const id = ++detectionId;
    const { runDetectScreens } = await import('./splitter-actions');
    if (id !== detectionId) return;
    await runDetectScreens({
      win,
      detectBtn,
      actions,
      isCurrent: () => id === detectionId,
      report,
      getArrangement: () => arrangement,
      getMonitorCount: () => monitorCount,
      writeMonitor: (idx, w, h) => {
        const card = monCards[idx];
        if (card.w) card.w.value = String(w);
        if (card.h) card.h.value = String(h);
      },
      applyDetected: (nextArr, nextCount, applySizes) => {
        if (nextArr) arrangement = nextArr;
        if (nextCount) monitorCount = nextCount;
        applySizes();
        customPositions = null;
        if (ppiToggle) ppiToggle.checked = false;
        monCards.forEach((m) => { if (m.off) m.off.value = '0'; });
        syncLayoutButtons();
        syncPresetButtons('custom');
        renderPreview();
        syncPoolForSetupChange();
      },
    });
  });

  shareBtn?.addEventListener('click', async () => {
    const st = getControlState();
    const { copySplitterSetupLink } = await import('./splitter-actions');
    await copySplitterSetupLink(
      {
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
        monitors: st.monitors,
        customPositions,
      },
      setStatus,
      win.whToast,
    );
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

  inspect.addEventListener('click', async () => {
    if (exporting || !currentImg || loadState !== 'ready') return;
    const seq = loadSeq;
    setExportBusy(true);
    setStatus('Loading full-resolution image for 100% preview…');
    const source = await resolveExportImage(seq);
    if (seq !== loadSeq) return;
    setExportBusy(false);
    if (!source) return;
    setStatus('Ready to export');
    const fmt = format;
    const layout = computeMultiSplitLayout({
      imgW: source.naturalWidth, imgH: source.naturalHeight, ...getControlState(),
    });
    const { openPixelPreview } = await import('./pixel-preview');
    if (seq !== loadSeq) return;
    openPixelPreview(layout.monitors.map(mon => ({
      name: mon.label + ' · ' + fmt.toUpperCase(),
      load: () => renderMonitorBlob(mon, source, layout.flipH, layout.dimPct, fmt),
    })));
  });

  const setExportBusy = (busy: boolean) => {
    exporting = busy;
    syncExportButtons();
  };

  const fileNameForMonitor = (idx: number, mon: { label: string; width: number; height: number }, slug: string, fmt: string) => {
    const tag = mon.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `screen-${idx + 1}`;
    return `0${idx + 1}-${tag}-${slug}-${mon.width}x${mon.height}.${fmt}`;
  };

  dlZipBtn?.addEventListener('click', async () => {
    if (exporting || loadState !== 'ready') return;
    if (!currentImg || !currentImg.complete || !currentImg.naturalWidth) {
      setStatus('Pick a panorama or drop an image first.');
      return;
    }
    const fmt = format;
    const slug = currentSlug;
    const seq = loadSeq;
    const st = getControlState();
    setExportBusy(true);
    setStatus(currentIsPreviewOnly ? 'Fetching full-resolution master…' : `Packing ${st.monitors.length} monitors into ZIP…`);
    try {
      const sourceImg = await resolveExportImage(seq);
      if (!sourceImg || seq !== loadSeq) return;
      const layout = computeMultiSplitLayout({ imgW: sourceImg.naturalWidth, imgH: sourceImg.naturalHeight, ...st });
      setStatus(`Packing ${layout.monitors.length} monitors into ZIP…`);
      const entries: { name: string; data: Uint8Array }[] = [];
      const imgNames: string[] = [];
      for (let i = 0; i < layout.monitors.length; i++) {
        const mon = layout.monitors[i];
        const blob = await renderMonitorBlob(mon, sourceImg, layout.flipH, layout.dimPct, fmt);
        if (!blob) throw new Error('Canvas export failed');
        const buf = new Uint8Array(await blob.arrayBuffer());
        if (seq !== loadSeq) return;
        const name = fileNameForMonitor(i, mon, slug, fmt);
        imgNames.push(name);
        entries.push({ name, data: buf });
      }
      const readme = new TextEncoder().encode(buildHowToSetWallpaperTxt(imgNames));
      entries.push({ name: 'how-to-set-wallpaper.txt', data: readme });
      const zipParts = buildZipParts(entries);
      const zipBlob = new Blob(zipParts as BlobPart[], { type: 'application/zip' });
      entries.length = 0;
      triggerSafeBlobDownload(zipBlob, `${slug}-${layout.monitors.length}x-monitors.zip`);
      trackHit('tool-dual-splitter', 'download', `zip-${layout.monitors.length}x`);
      setStatus(`Downloaded ZIP pack (${layout.monitors.length} screens + setup guide).`);
      win.whToast?.('Downloaded multi-monitor ZIP pack');
    } catch {
      if (seq === loadSeq) setStatus('Could not build ZIP pack. Try exporting individual monitors below.');
    } finally {
      if (seq === loadSeq) setExportBusy(false);
    }
  });

  dlSpanBtn?.addEventListener('click', async () => {
    if (exporting || loadState !== 'ready') return;
    if (!currentImg || !currentImg.complete || !currentImg.naturalWidth) {
      setStatus('Pick a panorama or drop an image first.');
      return;
    }
    const fmt = format;
    const slug = currentSlug;
    const seq = loadSeq;
    const st = getControlState();
    setExportBusy(true);
    setStatus(currentIsPreviewOnly ? 'Fetching full-resolution master…' : 'Rendering single combined span image…');
    const off = document.createElement('canvas');
    try {
      const sourceImg = await resolveExportImage(seq);
      if (!sourceImg || seq !== loadSeq) return;
      const layout = computeMultiSplitLayout({ imgW: sourceImg.naturalWidth, imgH: sourceImg.naturalHeight, ...st });
      setStatus('Rendering single combined span image…');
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
        drawCroppedImage(ctx, sourceImg, mon.drawSx, mon.src.sy, mon.src.sw, mon.src.sh, dx, dy, mw, mh, layout.flipH, layout.dimPct);
      }

      const mime = fmt === 'jpg' ? 'image/jpeg' : 'image/png';
      const quality = fmt === 'jpg' ? 0.95 : undefined;
      const blob = await new Promise<Blob | null>((res) => off.toBlob(res, mime, quality));
      if (!blob) throw new Error('Span export failed');
      if (seq !== loadSeq) return;
      triggerSafeBlobDownload(blob, `${slug}-span-${outW}x${outH}.${fmt}`);
      trackHit('tool-dual-splitter', 'download', `span-${outW}x${outH}`);
      setStatus(`Downloaded single span file (${outW}×${outH}).`);
      win.whToast?.(`Downloaded single span (${outW}×${outH})`);
    } catch {
      if (seq === loadSeq) setStatus('Could not render single span image. Try JPG or ZIP export.');
    } finally {
      releaseCanvas(off);
      if (seq === loadSeq) setExportBusy(false);
    }
  });

  indivBtns.forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (exporting || loadState !== 'ready') return;
      if (!currentImg || !currentImg.complete || !currentImg.naturalWidth) {
        setStatus('Pick a panorama or drop an image first.');
        return;
      }
      const idx = Number(btn.getAttribute('data-dl-monitor'));
      const fmt = format;
      const slug = currentSlug;
      const seq = loadSeq;
      const st = getControlState();
      setExportBusy(true);
      setStatus(currentIsPreviewOnly ? 'Fetching full-resolution master…' : 'Rendering monitor wallpaper…');
      try {
        const sourceImg = await resolveExportImage(seq);
        if (!sourceImg || seq !== loadSeq) return;
        const layout = computeMultiSplitLayout({ imgW: sourceImg.naturalWidth, imgH: sourceImg.naturalHeight, ...st });
        const mon = layout.monitors[idx];
        if (!mon) return;
        setStatus(`Rendering ${mon.label} monitor (${mon.width}×${mon.height})…`);
        const blob = await renderMonitorBlob(mon, sourceImg, layout.flipH, layout.dimPct, fmt);
        if (!blob) throw new Error('Render failed');
        if (seq !== loadSeq) return;
        triggerSafeBlobDownload(blob, fileNameForMonitor(idx, mon, slug, fmt));
        trackHit('tool-dual-splitter', 'download', `${mon.width}x${mon.height}`);
        setStatus(`Downloaded ${mon.label} monitor wallpaper (${mon.width}×${mon.height}).`);
        win.whToast?.(`Downloaded ${mon.label} wallpaper`);
      } catch {
        if (seq === loadSeq) setStatus('Could not export monitor wallpaper.');
      } finally {
        if (seq === loadSeq) setExportBusy(false);
      }
    });
  });

  // ---- Catalog picker & #bg / ?bg loader ---------------------------------------------------
  const fetchRawCatalogIndex = async (signal?: AbortSignal): Promise<SearchIndexItem[]> => {
    if (rawIndexCache) return rawIndexCache;
    const res = await fetch(getSearchIndexUrl(), signal ? { signal } : undefined);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = (await res.json()) as unknown;
    if (!Array.isArray(raw)) throw new Error('Invalid catalog index');
    rawIndexCache = raw as SearchIndexItem[];
    return rawIndexCache;
  };

  const loadCatalog = (): Promise<SearchIndexItem[]> => {
    if (catalogCache) return Promise.resolve(catalogCache);
    catalogPromise ??= fetchRawCatalogIndex()
      .then((raw) => {
        catalogCache = raw
          .filter(
            (w) =>
              w.orientation === 'landscape' &&
              !w.code &&
              w.category !== 'motivation' &&
              !(w.tags || []).includes('motivation') &&
              Boolean(w.dl),
          )
          .map((w) => (w.dlSize ? { ...w, width: w.dlSize[0], height: w.dlSize[1] } : w));
        return catalogCache;
      })
      .catch(() => {
        catalogPromise = null;
        return [];
      });
    return catalogPromise;
  };

  const fullUrlOf = (item: SearchIndexItem): string => item.dl ? item.thumb.replace(/\/[^/]+$/, `/${item.dl}`) : '';
  const previewUrlOf = (item: SearchIndexItem): string => item.thumb.replace(/\/[^/]+$/, '/preview.avif');

  const bindPickerButtons = () => {
    if (!pickerGrid) return;
    const btns = Array.from(pickerGrid.querySelectorAll<HTMLButtonElement>('[data-split-pick]'));
    btns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = btn.getAttribute('data-src') || '';
        const preview = btn.getAttribute('data-preview') || '';
        const origW = Number(btn.getAttribute('data-orig-w') || '0');
        const origH = Number(btn.getAttribute('data-orig-h') || '0');
        const slug = btn.getAttribute('data-slug') || 'panorama';
        const title = btn.getAttribute('data-title') || slug;
        btns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        loadImageSource(src, slug, title, false, preview, origW, origH);
      });
    });
  };
  bindPickerButtons();

  const pickerMoreBtn = document.getElementById('split-picker-more') as HTMLButtonElement | null;
  const PICKER_PAGE_SIZE = 8;
  let activeCategory: SplitterPickerCategory = defaultPickerCat;
  let activeQuery = '';
  let sharpOnly = sharpOnlyBtn?.getAttribute('aria-pressed') !== 'false';
  let activeCatItems: SearchIndexItem[] = [];
  let activeFallbackNotice: string | null = null;
  let activeCatShown = PICKER_PAGE_SIZE;
  let shuffleDeckQueue: string[] = [];
  let lastSetupKey = '';

  const isTallPreferred = (): boolean =>
    arrangement === 'stacked' || getMonitors().some((m) => m.height > m.width);

  const getCurrentSetupTarget = (): SplitterSetupTarget => ({
    monitors: getMonitors(),
    arrangement,
    bezelGap: clampBezelGap(Number(bezelInput?.value)),
    usePhysicalScale: Boolean(ppiToggle?.checked),
    align,
  });

  const computeSetupKey = (): string => {
    const s = getCurrentSetupTarget();
    const mons = s.monitors
      .map((m) => `${m.width}x${m.height}x${m.diagonalIn || 0}o${m.offsetY || 0}@${m.posX ?? ''},${m.posY ?? ''}`)
      .join('|');
    return `${s.arrangement}:${s.bezelGap}:${s.usePhysicalScale ? 1 : 0}:${mons}`;
  };

  const syncSharpOnlyUI = () => {
    if (sharpOnlyBtn) {
      sharpOnlyBtn.setAttribute('aria-pressed', String(sharpOnly));
    }
    const all = categorySelect.querySelector('option[value="all"]');
    if (all) all.textContent = sharpOnly ? 'Best fit' : 'All wide';
  };

  const highlightPickerSlug = (slug: string) => {
    if (!pickerGrid) return;
    pickerGrid.querySelectorAll<HTMLButtonElement>('[data-split-pick]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-slug') === slug));
    });
  };

  const updatePickerCount = (count: number) => {
    if (pickerCountEl) {
      pickerCountEl.textContent = `${count} ${count === 1 ? 'wallpaper' : 'wallpapers'}`;
    }
  };

  const renderPickerSlice = () => {
    if (!pickerGrid) return;
    updatePickerCount(activeCatItems.length);
    if (pickerNoticeEl) {
      pickerNoticeEl.textContent = activeFallbackNotice || '';
      pickerNoticeEl.hidden = !activeFallbackNotice;
    }
    if (!activeCatItems.length) {
      const qLabel = activeQuery.trim();
      pickerGrid.innerHTML = `<p class="split-picker-empty">${
        qLabel
          ? `No wallpapers match “${escHtml(qLabel)}”. Try another keyword or switch to ${sharpOnly ? 'Best fit' : 'All Wide'}.`
          : sharpOnly && activeCategory !== 'all'
            ? 'No wallpapers in this tab fit on your current monitors. Switch to Best fit or turn off Size match.'
            : 'No wallpapers in this category yet.'
      }</p>`;
      if (pickerMoreBtn) pickerMoreBtn.hidden = true;
      return;
    }

    const slice = activeCatItems.slice(0, activeCatShown);
    pickerGrid.innerHTML = slice
      .map((w) => {
        const full = fullUrlOf(w);
        const preview = previewUrlOf(w);
        const webpSrcset = pickerSrcSet(w);
        const avifSrcset = webpSrcset ? webpSrcset.replace(/\.webp/g, '.avif') : w.thumb.replace(/\.webp$/, '.avif');
        const active = w.slug === currentSlug ? 'true' : 'false';
        const fmtBadge = getSplitterFormatBadge(w.width, w.height);
        return `<button type="button" class="split-pick" data-split-pick data-src="${escHtml(full)}" data-preview="${escHtml(preview)}" data-orig-w="${w.width}" data-orig-h="${w.height}" data-slug="${escHtml(w.slug)}" data-title="${escHtml(w.title)}" data-format-badge="${escHtml(fmtBadge)}" aria-pressed="${active}" aria-label="Load ${escHtml(w.title)} (${escHtml(fmtBadge)}, ${w.width}×${w.height}) into splitter" title="${escHtml(w.title)} (${escHtml(fmtBadge)} · ${w.width}×${w.height})"><picture style="display:contents"><source type="image/avif" srcset="${escHtml(avifSrcset)}" /><img src="${escHtml(w.thumb)}" srcset="${escHtml(webpSrcset)}" alt="${escHtml(w.title)}" width="320" height="110" loading="lazy" decoding="async" /></picture><span class="split-pick-badge" data-format="${escHtml(fmtBadge)}" aria-hidden="true">${escHtml(fmtBadge)}</span><span class="split-pick-name">${escHtml(previewName(w))}</span></button>`;
      })
      .join('');
    bindPickerButtons();
    if (pickerMoreBtn) {
      const remaining = activeCatItems.length - slice.length;
      pickerMoreBtn.hidden = remaining <= 0;
      if (remaining > 0) {
        pickerMoreBtn.textContent = `Show more (${remaining} left)`;
      }
    }
  };

  const rebuildActivePool = async (render = true): Promise<SearchIndexItem[]> => {
    const list = await loadCatalog();
    lastSetupKey = computeSetupKey();
    const res = resolveSplitterPool(list, {
      category: activeCategory,
      query: activeQuery,
      preferTall: isTallPreferred(),
      sharpOnly,
      setup: getCurrentSetupTarget(),
    });
    activeCatItems = activeCategory === 'all' && !activeQuery && isClassicLayout ? classicOrder(res.items) : res.items;
    activeFallbackNotice = res.fallbackNotice;
    shuffleDeckQueue = [];
    if (render) {
      activeCatShown = PICKER_PAGE_SIZE;
      renderPickerSlice();
    }
    return activeCatItems;
  };

  const syncPoolForSetupChange = () => {
    const nextKey = computeSetupKey();
    if (nextKey === lastSetupKey) return;
    lastSetupKey = nextKey;
    if (!sharpOnly) return;
    void rebuildActivePool(true);
  };

  sharpOnlyBtn?.addEventListener('click', () => {
    sharpOnly = !sharpOnly;
    syncSharpOnlyUI();
    void rebuildActivePool(true);
    setStatus(
      sharpOnly
        ? 'Showing the closest sizes. Check the preview for any enlargement.'
        : 'Showing all wide wallpapers (some may upscale on large setups).',
    );
  });

  const ensureActivePool = async (): Promise<SearchIndexItem[]> => {
    const key = computeSetupKey();
    if (catalogCache && lastSetupKey === key && (activeCatItems.length > 0 || activeQuery.trim() || activeCategory !== 'all')) {
      return activeCatItems;
    }
    return rebuildActivePool(false);
  };

  const loadCatalogItem = (item: SearchIndexItem) => {
    highlightPickerSlug(item.slug);
    loadImageSource(fullUrlOf(item), item.slug, item.title, false, previewUrlOf(item), item.width, item.height);
  };

  const pickRandomWallpaper = async () => {
    const pool = await ensureActivePool();
    if (!pool.length) {
      setStatus('No matching wallpapers to pick from. Clear search or switch to All Wide.');
      return;
    }
    const { slug, queue } = drawFromShuffleDeck(
      pool.map((w) => w.slug),
      currentSlug,
      shuffleDeckQueue,
    );
    shuffleDeckQueue = queue;
    const picked = pool.find((w) => w.slug === slug) || pool[0];
    if (picked) loadCatalogItem(picked);
  };

  const stepWallpaper = async (delta: -1 | 1) => {
    const pool = await ensureActivePool();
    if (!pool.length) return;
    const nextSlug = stepInPool(
      pool.map((w) => w.slug),
      currentSlug,
      delta,
    );
    const picked = pool.find((w) => w.slug === nextSlug) || pool[0];
    if (picked) loadCatalogItem(picked);
  };

  randomBtn?.addEventListener('click', () => {
    void pickRandomWallpaper();
  });
  prevBtn?.addEventListener('click', () => {
    void stepWallpaper(-1);
  });
  nextBtn?.addEventListener('click', () => {
    void stepWallpaper(1);
  });

  document.addEventListener(
    'keydown',
    (e) => {
      if (document.querySelector('dialog[open]') || e.key.toLowerCase() !== 'r' || e.metaKey || e.ctrlKey || e.altKey) return;
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = (activeEl?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || activeEl?.isContentEditable) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      void pickRandomWallpaper();
    },
    { capture: true },
  );

  pickerShuffleBtn?.addEventListener('click', async () => {
    const pool = await ensureActivePool();
    if (!pool.length) return;
    activeCatItems = shuffleList(pool);
    shuffleDeckQueue = [];
    activeCatShown = PICKER_PAGE_SIZE;
    renderPickerSlice();
    setStatus(`Shuffled ${activeCatItems.length} wallpapers.`);
  });

  pickerSearchInput?.addEventListener('input', () => {
    activeQuery = pickerSearchInput.value || '';
    void rebuildActivePool(true);
  });

  pickerMoreBtn?.addEventListener('click', async () => {
    if (!catalogCache || !activeCatItems.length) {
      await ensureActivePool();
      activeCatShown = PICKER_PAGE_SIZE * 2;
      renderPickerSlice();
      return;
    }
    activeCatShown += PICKER_PAGE_SIZE;
    renderPickerSlice();
  });

  categorySelect.addEventListener('change', () => {
    activeCategory = categorySelect.value as SplitterPickerCategory;
    void rebuildActivePool(true);
  });

  // ---- Initial state from preset + URL params (#bg=<slug> or legacy ?bg=..., preset, m, pos) --
  const urlState = parseSplitterState(window.location.search, window.location.hash);
  applyPreset(urlState.preset || defaultPresetId, urlState.bezelGap ?? (urlState.preset ? undefined : defaultBezelVal));

  if (urlState.arrangement) arrangement = urlState.arrangement;
  if (urlState.monitors && urlState.monitors.length >= 2) {
    monitorCount = urlState.monitors.length >= 3 ? 3 : 2;
    urlState.monitors.forEach((um, idx) => {
      const card = monCards[idx];
      if (!card) return;
      if (card.w) card.w.value = String(um.width);
      if (card.h) card.h.value = String(um.height);
      // A link without a diagonal means the sender left it empty, so do not keep this page's own.
      if (card.diag) card.diag.value = um.diagonalIn ? String(um.diagonalIn) : '';
      if (card.off && um.offsetY !== undefined) card.off.value = String(um.offsetY);
    });
    syncPresetButtons('custom');
  }
  if (urlState.positions && urlState.positions.length === monitorCount) {
    customPositions = urlState.positions.map((pt) => ({ x: pt.x, y: pt.y }));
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
  syncSharpOnlyUI();
  lastSetupKey = computeSetupKey();

  const loadDefaultPanorama = () => {
    abortBgLookup();
    clearBgAlert();
    const firstPick = pickerGrid?.querySelector<HTMLButtonElement>('[data-split-pick]');
    if (firstPick) {
      firstPick.setAttribute('aria-pressed', 'true');
      loadImageSource(
        firstPick.getAttribute('data-src') || '',
        firstPick.getAttribute('data-slug') || 'dual-monitor',
        firstPick.getAttribute('data-title') || 'panorama',
        false,
        firstPick.getAttribute('data-preview') || '',
        Number(firstPick.getAttribute('data-orig-w') || '0'),
        Number(firstPick.getAttribute('data-orig-h') || '0'),
      );
    } else {
      restoreSourceAfterFailure('Pick a wallpaper or drop a local photo to begin.');
    }
  };

  bgRetryBtn?.addEventListener('click', () => {
    const action = lastBgRetryAction;
    if (action) action();
  });
  bgUploadBtn?.addEventListener('click', () => {
    fileInput?.click();
  });
  bgDefaultBtn?.addEventListener('click', () => {
    loadDefaultPanorama();
  });

  const loadRequestedBgFromUrl = async (search: string, hash: string) => {
    cancelPendingImage();
    clearBgAlert();
    clearLoadedSource();
    const seq = ++loadSeq;
    exporting = false;
    currentIsCatalog = false;
    currentSlug = 'dual-monitor';
    loadState = 'loading';
    highlightPickerSlug('');
    syncExportButtons();
    setStatus('Loading wallpaper…');
    renderPreview();

    const retryCurrent = () => {
      void loadRequestedBgFromUrl(search, hash);
    };

    let bgMod: typeof import('../lib/splitter-bg');
    try {
      bgMod = await loadSplitterBg();
    } catch {
      if (seq === loadSeq) {
        showBgError(BG_IMAGE_ERR, retryCurrent);
      }
      return;
    }
    if (seq !== loadSeq) return;

    const bgGuard = (activeBgGuard ??= bgMod.createSplitterBgGuard());
    const bgReq = bgMod.extractSplitterBgRequest(search, hash);
    if (bgMod.shouldAutoLoadDefaultPanorama(bgReq)) return;

    if (bgReq.kind === 'invalid') {
      bgGuard.abort();
      showBgError(bgReq.reason, null);
      return;
    }
    if (bgReq.kind !== 'slug') return;

    const existing = pickerGrid?.querySelector<HTMLButtonElement>(
      `[data-split-pick][data-slug="${CSS.escape(bgReq.slug)}"]`,
    );
    if (existing) {
      bgGuard.abort();
      existing.setAttribute('aria-pressed', 'true');
      loadImageSource(
        existing.getAttribute('data-src') || '',
        bgReq.slug,
        existing.getAttribute('data-title') || bgReq.slug,
        false,
        existing.getAttribute('data-preview') || '',
        Number(existing.getAttribute('data-orig-w') || '0'),
        Number(existing.getAttribute('data-orig-h') || '0'),
        { isBgRequest: true, retryAction: retryCurrent },
      );
      return;
    }

    const lookup = await bgMod.executeSplitterBgLookup(bgReq, bgGuard, (signal) => fetchRawCatalogIndex(signal));
    if (lookup.stale || seq !== loadSeq) return;
    if (!lookup.ok) {
      showBgError(lookup.reason, lookup.retryable ? retryCurrent : null);
      return;
    }
    approved.add(lookup.slug);
    loadImageSource(lookup.fullUrl, lookup.slug, lookup.title, false, lookup.previewUrl, lookup.width, lookup.height, {
      isBgRequest: true,
      retryAction: retryCurrent,
      keepBgGuard: true,
    });
  };

  window.addEventListener('hashchange', () => {
    if (hasExplicitBgParam('', window.location.hash)) {
      void loadRequestedBgFromUrl('', window.location.hash);
    }
  });

  const initImage = async () => {
    const startSeq = loadSeq;
    const search = window.location.search;
    const hash = window.location.hash;

    if (hasExplicitBgParam(search, hash)) {
      if ((urlState.preset && urlState.preset !== defaultPresetId) || (urlState.monitors && urlState.monitors.length >= 2)) {
        void rebuildActivePool(true);
      }
      await loadRequestedBgFromUrl(search, hash);
      return;
    }

    if (urlState.preset && urlState.preset !== defaultPresetId) {
      await rebuildActivePool(true);
    } else if (urlState.monitors && urlState.monitors.length >= 2) {
      await rebuildActivePool(true);
    }
    if (loadSeq !== startSeq) return;
    loadDefaultPanorama();
  };

  void initImage();
}
