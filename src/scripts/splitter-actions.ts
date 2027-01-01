import {
  analyzeScreenMetrics,
  clampToolDim,
  serializeSplitterState,
  type MonitorSpec,
  type SplitArrangement,
  type VerticalAlign,
} from '../lib/tools-math';

export interface ScreenDetailedLike {
  left: number;
  top: number;
  width: number;
  height: number;
  devicePixelRatio?: number;
  label?: string;
}

export interface DetectScreensContext {
  win: Window & { getScreenDetails?: () => Promise<{ screens: ScreenDetailedLike[] }> };
  detectBtn: HTMLButtonElement;
  actions: HTMLElement;
  isCurrent: () => boolean;
  report: (msg: string) => void;
  getArrangement: () => SplitArrangement;
  getMonitorCount: () => 2 | 3;
  writeMonitor: (idx: number, w: number, h: number) => void;
  applyDetected: (nextArrangement: SplitArrangement | null, nextCount: 2 | 3 | null, applySizes: () => void) => void;
}

export async function runDetectScreens(ctx: DetectScreensContext): Promise<void> {
  ctx.detectBtn.disabled = true;
  ctx.report('Checking screens… Allow screen access if prompted.');
  let screens: ScreenDetailedLike[] = [];
  let reason = 'This browser only reports the current screen.';
  if (typeof ctx.win.getScreenDetails === 'function') {
    let timer = 0;
    try {
      const details = await Promise.race([
        ctx.win.getScreenDetails(),
        new Promise<never>((_, reject) => {
          timer = window.setTimeout(() => reject(new Error('timeout')), 15000);
        }),
      ]);
      screens = details.screens.filter((s) => s.width > 0 && s.height > 0);
      reason = 'Only one screen was reported.';
    } catch (error) {
      reason =
        error instanceof Error && error.name === 'NotAllowedError'
          ? 'Screen access was denied.'
          : 'Could not read all screens.';
    } finally {
      clearTimeout(timer);
    }
  }
  if (!ctx.isCurrent()) return;
  ctx.detectBtn.disabled = false;

  const offer = (label: string, nextArr: SplitArrangement | null, nextCount: 2 | 3 | null, apply: () => void) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'split-pill split-pill-sm';
    button.textContent = label;
    button.onclick = () => {
      if (!ctx.isCurrent()) return;
      ctx.applyDetected(nextArr, nextCount, apply);
      ctx.report('Screen sizes updated. Reset restores the default layout.');
      ctx.detectBtn.focus();
    };
    ctx.actions.append(button);
  };

  const write = (idx: number, w: number, h: number) => {
    ctx.writeMonitor(idx, clampToolDim(w, 1920), clampToolDim(h, 1080));
  };

  if (screens.length > 3) {
    ctx.report('Detected more than three screens. Choose up to three in Edit sizes.');
    return;
  }

  if (screens.length >= 2) {
    const [a, b] = screens;
    const stacked =
      screens.length === 2 &&
      Math.abs(a.top - b.top + (a.height - b.height) / 2) > Math.abs(a.left - b.left + (a.width - b.width) / 2);
    screens.sort((x, y) => (stacked ? x.top - y.top : x.left - y.left || x.top - y.top));
    const sizes = screens.map((s) => {
      const scale = s.devicePixelRatio || 1;
      return { w: Math.round(s.width * scale), h: Math.round(s.height * scale) };
    });
    ctx.report((stacked ? 'Top to bottom' : 'Left to right') + ' · ' + sizes.map((s) => `${s.w}×${s.h}`).join(' / '));
    offer('Apply sizes', stacked ? 'stacked' : 'horizontal', sizes.length === 3 ? 3 : 2, () => {
      sizes.forEach((s, i) => write(i, s.w, s.h));
    });
    return;
  }

  const m = analyzeScreenMetrics({
    screenWidth: screens[0]?.width || window.screen.width || window.innerWidth,
    screenHeight: screens[0]?.height || window.screen.height || window.innerHeight,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    dpr: screens[0]?.devicePixelRatio || window.devicePixelRatio || 1,
  });
  ctx.report(`${reason} Estimated ${m.physicalW}×${m.physicalH}. Choose where to use it.`);
  const arr = ctx.getArrangement();
  const count = ctx.getMonitorCount();
  const labels = arr === 'stacked' ? ['Top', 'Bottom'] : count === 3 ? ['Left', 'Center', 'Right'] : ['Left', 'Right'];
  labels.forEach((name, i) => offer(name, null, null, () => write(i, m.physicalW, m.physicalH)));
  offer('All screens', null, null, () => labels.forEach((_, i) => write(i, m.physicalW, m.physicalH)));
}

export interface ShareSplitterStateInput {
  preset: string;
  bg?: string;
  arrangement: SplitArrangement;
  bezelGap: number;
  zoom: number;
  panX: number;
  panY: number;
  align: VerticalAlign;
  usePhysicalScale: boolean;
  flipH: boolean;
  dimPct: number;
  monitors: readonly MonitorSpec[];
  customPositions: Array<{ x: number; y: number }> | null;
}

export async function copySplitterSetupLink(
  input: ShareSplitterStateInput,
  setStatus: (msg: string) => void,
  toast?: (msg: string) => void,
): Promise<void> {
  const qs = serializeSplitterState({
    preset: input.preset,
    bg: input.bg,
    arrangement: input.arrangement,
    bezelGap: input.bezelGap,
    zoom: input.zoom,
    panX: input.panX,
    panY: input.panY,
    align: input.align,
    usePhysicalScale: input.usePhysicalScale,
    flipH: input.flipH,
    dimPct: input.dimPct,
    monitors: input.monitors.map((m) => ({
      width: m.width,
      height: m.height,
      diagonalIn: m.diagonalIn,
      offsetY: m.offsetY,
      posX: m.posX,
      posY: m.posY,
    })),
    ...(input.customPositions ? { positions: input.customPositions } : {}),
  });
  const shareUrl = `${window.location.origin}${window.location.pathname}${qs ? `?${qs}` : ''}`;
  history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
  try {
    await navigator.clipboard.writeText(shareUrl);
    setStatus('Copied shareable setup link to clipboard.');
    toast?.('Copied setup link');
  } catch {
    setStatus('Setup URL updated in address bar.');
  }
}
