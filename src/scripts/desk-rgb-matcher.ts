import { fetchSearchIndex, trackHit, type SearchIndexItem } from './shared';
import { setToolWallpaper } from './tool-wallpaper';
import { type PaletteSwatch } from '../lib/color-palette-math';
import {
  analyzeRgbaForDeskTheme,
  buildDeskThemeBundle,
  evaluateAmbientLighting,
  rankMatchingPhoneWallpapers,
  type DeskThemeBundle,
  type LedMoodMode,
  type PhoneWallpaperCandidate,
  type RankedPhoneMatch,
  type RoomLightingMode,
  type WcagContrastResult,
} from '../lib/desk-rgb-math';
import {
  createObjectUrlManager,
  createRafScheduler,
  escapeHtml,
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
import { fileSize, previewUrl } from '../lib/tool-preview';

interface GallerySample {
  slug: string;
  title: string;
  thumb: string;
  color: string;
  width: number;
  height: number;
  dlSize?: [number, number];
}

interface WindowWithToast extends Window {
  whToast?: (msg: string) => void;
}

const win = window as WindowWithToast;
const root = document.getElementById('desk-rgb-app');

if (root) {
  const initialSamples: GallerySample[] = JSON.parse(root.dataset.samples || '[]');
  const phonePool: PhoneWallpaperCandidate[] = JSON.parse(root.dataset.phones || '[]');

  const canvas = document.getElementById('dr-canvas') as HTMLCanvasElement | null;
  const stage = document.getElementById('dr-stage');
  const fileInput = document.getElementById('dr-file') as HTMLInputElement | null;
  const uploadBtn = document.getElementById('dr-upload-btn') as HTMLButtonElement | null;
  const cardBtn = document.getElementById('dr-download-card') as HTMLButtonElement | null;
  const cropperLink = document.getElementById('dr-cropper-link') as HTMLAnchorElement | null;
  const sourceMetaEl = document.getElementById('dr-source-meta');
  const modePillEl = document.getElementById('dr-mode-pill');
  const statusEl = document.getElementById('dr-status');

  const moodGroup = document.getElementById('dr-mood-group');
  const roomGroup = document.getElementById('dr-room-group');
  const biasToggleBtn = document.getElementById('dr-bias-toggle') as HTMLButtonElement | null;
  const comfortBadgeEl = document.getElementById('dr-comfort-badge');
  const ambientTextEl = document.getElementById('dr-ambient-text');
  const oledPctEl = document.getElementById('dr-oled-pct');
  const oledGradeEl = document.getElementById('dr-oled-grade');
  const oledMeterEl = document.getElementById('dr-oled-meter');
  const oledSegPureEl = document.getElementById('dr-oled-seg-pure');
  const oledSegNearEl = document.getElementById('dr-oled-seg-near');
  const oledSegLitEl = document.getElementById('dr-oled-seg-lit');
  const oledMetaEl = document.getElementById('dr-oled-meta');
  const oledLedPillBtn = document.getElementById('dr-oled-led-pill') as HTMLButtonElement | null;
  const oledLedDotEl = document.getElementById('dr-oled-led-dot');
  const oledLedTextEl = document.getElementById('dr-oled-led-text');
  const copyAllHexBtn = document.getElementById('dr-copy-all-hex') as HTMLButtonElement | null;
  const swatchesEl = document.getElementById('dr-swatches');
  const osCardEl = document.getElementById('dr-os-card');
  const ledGridEl = document.getElementById('dr-led-grid');
  const cssPreEl = document.getElementById('dr-css-code');
  const vscodePreEl = document.getElementById('dr-vscode-code');
  const copyCssBtn = document.getElementById('dr-copy-css') as HTMLButtonElement | null;
  const copyVscodeBtn = document.getElementById('dr-copy-vscode') as HTMLButtonElement | null;
  const copySummaryBtn = document.getElementById('dr-copy-summary') as HTMLButtonElement | null;
  const phoneGridEl = document.getElementById('dr-phone-matches');

  const searchInput = document.getElementById('dr-gallery-search') as HTMLInputElement | null;
  const filterSelect = document.getElementById('dr-gallery-filter') as HTMLSelectElement | null;
  const pickerGrid = document.getElementById('dr-picker-grid');
  const pickerCountEl = document.getElementById('dr-picker-count');

  interface SampleOledMetrics {
    pureBlackPct: number;
    nearBlackPct: number;
    oledBlackPct: number;
    litPct: number;
    grade: string;
    tone: 'oled' | 'good' | 'neutral';
  }

  let currentImg: HTMLImageElement | null = null;
  let currentPhoneImg: HTMLImageElement | null = null;
  let currentPhoneSlug = '';
  let currentSlug = initialSamples[0]?.slug || '';
  let currentTitle = initialSamples[0]?.title || 'Wallpaper';
  let isLocalUpload = false;
  let currentFile: { width: number; height: number } | undefined;
  let currentMood: LedMoodMode = 'balanced';
  let currentRoomMode: RoomLightingMode = 'dark-bias';
  let biasLedOn = true;
  let currentSwatches: PaletteSwatch[] = [];
  let currentBundle: DeskThemeBundle | null = null;
  let currentMatches: RankedPhoneMatch[] = [];
  let currentOled: SampleOledMetrics = {
    pureBlackPct: 0,
    nearBlackPct: 0,
    oledBlackPct: 0,
    litPct: 100,
    grade: 'Scanning…',
    tone: 'neutral',
  };

  let loadSeq = 0;
  let phoneLoadSeq = 0;
  let filterSeq = 0;
  let exporting = false;
  let activeImageLoad: HTMLImageElement | null = null;
  let fullCatalog: SearchIndexItem[] | null = null;
  const urlManager = createObjectUrlManager();
  const copyTimers = new WeakMap<HTMLElement, number>();

  const syncPickerPressed = () => {
    if (!pickerGrid) return;
    for (const el of pickerGrid.querySelectorAll<HTMLButtonElement>('.vb-pick')) {
      el.setAttribute('aria-pressed', !isLocalUpload && Boolean(currentSlug) && el.dataset.slug === currentSlug ? 'true' : 'false');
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

  const notify = (msg: string) => {
    setStatus(msg);
    if (win.whToast) win.whToast(msg);
  };

  const flashButtonCopied = (btn: HTMLButtonElement | null | undefined, copiedText = 'Copied ✓', ms = 1600) => {
    if (!btn) return;
    if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent || '';
    const prev = copyTimers.get(btn);
    if (prev) window.clearTimeout(prev);
    btn.classList.add('is-copied-btn');
    btn.textContent = copiedText;
    copyTimers.set(
      btn,
      window.setTimeout(() => {
        btn.classList.remove('is-copied-btn');
        if (btn.dataset.origLabel !== undefined) btn.textContent = btn.dataset.origLabel;
        copyTimers.delete(btn);
      }, ms),
    );
  };

  const flashSwatchCopied = (card: HTMLElement, chip: HTMLButtonElement, ms = 1600) => {
    const prev = copyTimers.get(chip);
    if (prev) window.clearTimeout(prev);
    card.classList.add('is-copied');
    chip.classList.add('is-copied');
    copyTimers.set(
      chip,
      window.setTimeout(() => {
        card.classList.remove('is-copied');
        chip.classList.remove('is-copied');
        copyTimers.delete(chip);
      }, ms),
    );
  };

  const measureSampleOledBlack = (rgba: Uint8ClampedArray): SampleOledMetrics => {
    let total = 0;
    let pure = 0;
    let near = 0;
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] < 128) continue;
      total++;
      const r = rgba[i];
      const g = rgba[i + 1];
      const b = rgba[i + 2];
      if (r === 0 && g === 0 && b === 0) {
        pure++;
      } else if (0.2126 * r + 0.7152 * g + 0.0722 * b <= 12) {
        near++;
      }
    }
    if (total === 0) {
      return { pureBlackPct: 0, nearBlackPct: 0, oledBlackPct: 0, litPct: 100, grade: 'Bright / Lit', tone: 'neutral' };
    }
    const pureBlackPct = Number(((pure / total) * 100).toFixed(1));
    const nearBlackPct = Number(((near / total) * 100).toFixed(1));
    const oledBlackPct = Math.min(100, Number((((pure + near) / total) * 100).toFixed(1)));
    const litPct = Math.max(0, Number((100 - oledBlackPct).toFixed(1)));
    const grade =
      oledBlackPct >= 45
        ? 'True OLED'
        : oledBlackPct >= 20
          ? 'OLED Friendly'
          : oledBlackPct >= 8
            ? 'Dark Accent'
            : 'Bright / Lit';
    const tone: SampleOledMetrics['tone'] = oledBlackPct >= 45 ? 'oled' : oledBlackPct >= 20 ? 'good' : 'neutral';
    return { pureBlackPct, nearBlackPct, oledBlackPct, litPct, grade, tone };
  };

  const renderOledStrip = (metrics: SampleOledMetrics, bundle: DeskThemeBundle | null) => {
    if (oledPctEl) oledPctEl.textContent = `${metrics.oledBlackPct.toFixed(1)}%`;
    if (oledGradeEl) {
      oledGradeEl.textContent = metrics.grade;
      oledGradeEl.dataset.tone = metrics.tone;
    }
    if (oledMeterEl) {
      oledMeterEl.setAttribute(
        'aria-label',
        `OLED true black meter: ${metrics.oledBlackPct.toFixed(1)}% total OLED black (${metrics.pureBlackPct.toFixed(1)}% pure #000000, ${metrics.nearBlackPct.toFixed(1)}% near-black <= 12 luma, ${metrics.litPct.toFixed(1)}% lit)`,
      );
    }
    const setSeg = (el: HTMLElement | null, pct: number) => {
      if (!el) return;
      el.dataset.empty = pct <= 0.1 ? 'true' : 'false';
      el.style.width = `${pct}%`;
    };
    setSeg(oledSegPureEl, metrics.pureBlackPct);
    setSeg(oledSegNearEl, metrics.nearBlackPct);
    setSeg(oledSegLitEl, metrics.litPct);
    if (oledMetaEl) {
      oledMetaEl.textContent = `Pure #000: ${metrics.pureBlackPct.toFixed(1)}% · ≤12 luma: ${metrics.nearBlackPct.toFixed(1)}%`;
    }
    if (bundle) {
      const hex = bundle.led.ambientBias.hex;
      if (oledLedDotEl) oledLedDotEl.style.background = hex;
      if (oledLedTextEl) oledLedTextEl.textContent = `LED ${hex}`;
      if (oledLedPillBtn) {
        oledLedPillBtn.dataset.origLabel = '';
        oledLedPillBtn.title = `Click to copy Desk Bias LED ${hex}`;
        oledLedPillBtn.setAttribute('aria-label', `Copy Desk Bias LED HEX ${hex}`);
      }
    }
  };

  const copyText = async (text: string, label: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`Copied ${label}`);
      return true;
    } catch {
      // Fallback for non-HTTPS or restricted clipboard contexts
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        notify(`Copied ${label}`);
        return true;
      } catch {
        notify(`Copy failed — select ${label} manually`);
        return false;
      } finally {
        ta.remove();
      }
    }
  };

  const updateCropperBridge = () => {
    if (!cropperLink) return;
    if (!isLocalUpload && currentSlug) {
      cropperLink.href = `/tools/multi-monitor-cropper/#slug=${encodeURIComponent(currentSlug)}`;
      cropperLink.title = `Open ${currentTitle} in Multi-Monitor Cropper`;
    } else {
      cropperLink.href = '/tools/multi-monitor-cropper/';
      cropperLink.title = 'Open Multi-Monitor Cropper';
    }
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

  const renderDeskCanvas = () => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const bundle = currentBundle;
    const ambientHex = bundle?.led.ambientBias.hex || '#3B82F6';
    const keyHex = bundle?.led.keyAccent.hex || '#8B5CF6';
    const winHex = bundle?.osTheme.windows11AccentHex || '#6366F1';
    const inkHex = bundle?.osTheme.inkOnAccent || '#FFFFFF';

    const room = evaluateAmbientLighting(currentSwatches, currentRoomMode, {
      biasLedOn,
      mood: currentMood,
    });

    if (comfortBadgeEl) {
      comfortBadgeEl.textContent = room.comfortBadge;
      comfortBadgeEl.dataset.tone = room.comfortGrade;
    }
    if (ambientTextEl) {
      const ledHint = room.recommendedBiasLedPct > 0 ? `Bias LED ~${room.recommendedBiasLedPct}%` : 'Bias LED Off (daylight)';
      ambientTextEl.textContent = `${room.label} · Monitor ~${room.recommendedMonitorBrightnessPct}% · ${ledHint} — ${room.verdict}`;
    }

    // 1. Room wall backdrop (Dark / Dim Studio / Bright Daylight Office)
    const wallGrad = ctx.createLinearGradient(0, 0, 0, H);
    wallGrad.addColorStop(0, room.wallTopHex);
    wallGrad.addColorStop(0.72, room.wallMidHex);
    wallGrad.addColorStop(1, room.wallBottomHex);
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, H);

    // 1b. Daylight window beam or warm evening lamp falloff
    if (room.daylightBeamAlpha > 0) {
      ctx.save();
      const beam = ctx.createLinearGradient(0, 0, W * 0.72, H * 0.85);
      if (room.roomMode === 'bright-office') {
        beam.addColorStop(0, `rgba(255, 252, 240, ${room.daylightBeamAlpha})`);
        beam.addColorStop(0.45, `rgba(255, 255, 255, ${(room.daylightBeamAlpha * 0.42).toFixed(3)})`);
        beam.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        beam.addColorStop(0, `rgba(255, 198, 132, ${room.daylightBeamAlpha})`);
        beam.addColorStop(0.55, `rgba(255, 178, 102, ${(room.daylightBeamAlpha * 0.3).toFixed(3)})`);
        beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // 2. Ambient LED wall-wash bias glow behind monitor
    if (room.ledGlowAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = room.ledGlowAlpha;
      const leftGlow = ctx.createRadialGradient(W * 0.34, H * 0.42, 24, W * 0.36, H * 0.42, W * 0.42);
      leftGlow.addColorStop(0, ambientHex);
      leftGlow.addColorStop(0.55, `${ambientHex}66`);
      leftGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = leftGlow;
      ctx.fillRect(0, 0, W, H);

      const rightGlow = ctx.createRadialGradient(W * 0.64, H * 0.45, 20, W * 0.62, H * 0.45, W * 0.34);
      rightGlow.addColorStop(0, keyHex);
      rightGlow.addColorStop(0.5, `${keyHex}44`);
      rightGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rightGlow;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // 3. Desk surface + desk pad LED strip
    const deskY = Math.round(H * 0.77);
    const deskGrad = ctx.createLinearGradient(0, deskY, 0, H);
    deskGrad.addColorStop(0, room.deskTopHex);
    deskGrad.addColorStop(1, room.deskBottomHex);
    ctx.fillStyle = deskGrad;
    ctx.fillRect(0, deskY, W, H - deskY);

    // Subtle LED desk edge reflection
    if (room.deskEdgeAlpha > 0) {
      ctx.save();
      ctx.fillStyle = ambientHex;
      ctx.globalAlpha = room.deskEdgeAlpha;
      ctx.fillRect(0, deskY, W, 2.5);
      ctx.restore();
    } else if (room.roomMode === 'bright-office') {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(0, deskY, W, 1.5);
      ctx.restore();
    }

    // Desk mat
    const matX = Math.round(W * 0.12);
    const matW = Math.round(W * 0.62);
    const matY = deskY + 20;
    const matH = H - matY - 12;
    ctx.save();
    drawRoundedRect(ctx, matX, matY, matW, matH, 10);
    ctx.fillStyle = room.matFillHex;
    ctx.fill();
    if (room.deskEdgeAlpha > 0) {
      ctx.strokeStyle = ambientHex;
      ctx.globalAlpha = Math.min(0.75, room.deskEdgeAlpha + 0.18);
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = room.roomMode === 'bright-office' ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    // 4. Monitor stand & frame
    const monW = Math.round(W * 0.57);
    const monH = Math.round(monW * (9 / 16));
    const monX = Math.round(W * 0.14);
    const monY = Math.round(deskY - monH - 42);

    // Stand neck + foot
    ctx.fillStyle = room.standHex;
    ctx.fillRect(monX + monW / 2 - 22, monY + monH, 44, 38);
    drawRoundedRect(ctx, monX + monW / 2 - 74, deskY - 6, 148, 12, 5);
    ctx.fillStyle = room.standFootHex;
    ctx.fill();

    // Monitor outer bezel shadow + chassis
    ctx.save();
    ctx.shadowColor = `rgba(0, 0, 0, ${room.shadowAlpha})`;
    ctx.shadowBlur = room.roomMode === 'bright-office' ? 20 : 28;
    ctx.shadowOffsetY = 12;
    drawRoundedRect(ctx, monX - 7, monY - 7, monW + 14, monH + 14, 12);
    ctx.fillStyle = room.chassisHex;
    ctx.fill();
    ctx.restore();

    // Monitor active screen
    ctx.save();
    drawRoundedRect(ctx, monX, monY, monW, monH, 6);
    ctx.clip();
    if (currentImg) {
      drawCover(ctx, currentImg, monX, monY, monW, monH);
    } else {
      ctx.fillStyle = '#141926';
      ctx.fillRect(monX, monY, monW, monH);
    }

    // Realistic daylight window reflection & ambient contrast veil on screen
    if (room.screenGlareAlpha > 0) {
      const glareGrad = ctx.createLinearGradient(monX, monY, monX + monW * 0.85, monY + monH);
      glareGrad.addColorStop(0, `rgba(255, 255, 255, ${(room.screenGlareAlpha * 1.15).toFixed(3)})`);
      glareGrad.addColorStop(0.32, `rgba(241, 245, 249, ${(room.screenGlareAlpha * 0.58).toFixed(3)})`);
      glareGrad.addColorStop(0.55, `rgba(255, 255, 255, ${(room.screenGlareAlpha * 0.14).toFixed(3)})`);
      glareGrad.addColorStop(1, `rgba(226, 232, 240, ${(room.screenGlareAlpha * 0.25).toFixed(3)})`);
      ctx.fillStyle = glareGrad;
      ctx.fillRect(monX, monY, monW, monH);

      // Subtle diagonal window sheen band in bright office mode
      if (room.roomMode === 'bright-office') {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(monX + monW * 0.06, monY);
        ctx.lineTo(monX + monW * 0.34, monY);
        ctx.lineTo(monX + monW * 0.14, monY + monH);
        ctx.lineTo(monX - monW * 0.08, monY + monH);
        ctx.closePath();
        ctx.fillStyle = `rgba(255, 255, 255, ${(room.screenGlareAlpha * 0.45).toFixed(3)})`;
        ctx.fill();
        ctx.restore();
      }
    }

    // Simulated OS Taskbar with matched Windows 11 accent highlight
    const tbH = 22;
    const tbY = monY + monH - tbH;
    ctx.fillStyle = bundle?.osTheme.recommendedOsMode === 'light' ? 'rgba(244,246,250,0.82)' : 'rgba(14,16,22,0.80)';
    ctx.fillRect(monX, tbY, monW, tbH);

    // Accent strip along active taskbar indicator & app icons
    const iconCount = 6;
    const iconW = 12;
    const iconGap = 8;
    const totalIconsW = iconCount * iconW + (iconCount - 1) * iconGap;
    const startX = monX + (monW - totalIconsW) / 2;
    for (let i = 0; i < iconCount; i++) {
      const ix = startX + i * (iconW + iconGap);
      drawRoundedRect(ctx, ix, tbY + 5, iconW, 11, 2.5);
      ctx.fillStyle = i === 0 ? winHex : i === 2 ? keyHex : 'rgba(255,255,255,0.45)';
      ctx.fill();
      if (i === 0) {
        ctx.fillStyle = winHex;
        ctx.fillRect(ix + 2, tbY + tbH - 3, iconW - 4, 2);
      }
    }

    // Floating mini active window header tinted with accent
    const chipW = 112;
    const chipH = 20;
    const chipX = monX + monW - chipW - 14;
    const chipY = monY + 12;
    drawRoundedRect(ctx, chipX, chipY, chipW, chipH, 6);
    ctx.fillStyle = winHex;
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = inkHex;
    ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`OS Accent ${winHex}`, chipX + chipW / 2, chipY + chipH / 2 + 0.5);
    ctx.restore();

    // 5. Mechanical keyboard & mouse with Razer Chroma / keycap accent glow
    const kbW = Math.round(monW * 0.54);
    const kbH = 38;
    const kbX = Math.round(monX + monW * 0.14);
    const kbY = matY + Math.max(10, Math.round((matH - kbH) / 2));

    ctx.save();
    if (room.keyGlowAlpha > 0.15) {
      ctx.shadowColor = keyHex;
      ctx.shadowBlur = room.roomMode === 'bright-office' ? 6 : 18;
    }
    drawRoundedRect(ctx, kbX, kbY, kbW, kbH, 6);
    ctx.fillStyle = room.kbFillHex;
    ctx.fill();
    ctx.strokeStyle = room.keyGlowAlpha > 0.15 ? keyHex : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Keycap backlit rows
    ctx.save();
    ctx.fillStyle = room.keyGlowAlpha > 0.15 ? keyHex : '#64748B';
    ctx.globalAlpha = Math.max(0.28, room.keyGlowAlpha);
    const cols = 13;
    const rows = 3;
    const padX = 8;
    const padY = 6;
    const cellW = (kbW - padX * 2) / cols;
    const cellH = (kbH - padY * 2) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (r === 2 && c >= 4 && c <= 8) continue; // spacebar slot
        ctx.fillRect(kbX + padX + c * cellW + 1.5, kbY + padY + r * cellH + 1.5, cellW - 3.5, cellH - 3.5);
      }
    }
    ctx.fillRect(kbX + padX + 4 * cellW + 1.5, kbY + padY + 2 * cellH + 1.5, cellW * 5 - 3.5, cellH - 3.5);
    ctx.restore();

    // Gaming mouse with subtle accent wheel
    const mouseX = kbX + kbW + 26;
    const mouseY = kbY + 4;
    ctx.save();
    if (room.ledGlowAlpha > 0.15) {
      ctx.shadowColor = ambientHex;
      ctx.shadowBlur = 12;
    }
    drawRoundedRect(ctx, mouseX, mouseY, 24, 32, 11);
    ctx.fillStyle = room.kbFillHex;
    ctx.fill();
    ctx.strokeStyle = room.keyGlowAlpha > 0.15 ? keyHex : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = room.keyGlowAlpha > 0.15 ? keyHex : '#94A3B8';
    ctx.fillRect(mouseX + 10.5, mouseY + 6, 3, 7);
    ctx.restore();

    // 6. Paired Phone Stand on right side of desk showing #1 matched phone wallpaper
    const phW = 94;
    const phH = 192;
    const phX = Math.round(W * 0.79);
    const phY = Math.round(deskY - phH + 22);

    // Phone dock base
    drawRoundedRect(ctx, phX - 8, phY + phH - 4, phW + 16, 12, 5);
    ctx.fillStyle = room.standFootHex;
    ctx.fill();

    // Phone bezel
    ctx.save();
    ctx.shadowColor = `rgba(0,0,0,${Math.max(0.25, room.shadowAlpha - 0.1)})`;
    ctx.shadowBlur = 20;
    drawRoundedRect(ctx, phX - 5, phY - 5, phW + 10, phH + 10, 18);
    ctx.fillStyle = room.chassisHex;
    ctx.fill();
    ctx.strokeStyle = room.roomMode === 'bright-office' ? 'rgba(15,23,42,0.28)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Phone active screen
    ctx.save();
    drawRoundedRect(ctx, phX, phY, phW, phH, 13);
    ctx.clip();
    if (currentPhoneImg) {
      drawCover(ctx, currentPhoneImg, phX, phY, phW, phH);
    } else {
      const pGrad = ctx.createLinearGradient(phX, phY, phX, phY + phH);
      pGrad.addColorStop(0, currentMatches[0]?.color || '#0F172A');
      pGrad.addColorStop(1, ambientHex);
      ctx.fillStyle = pGrad;
      ctx.fillRect(phX, phY, phW, phH);
    }
    if (room.screenGlareAlpha > 0) {
      const pGlare = ctx.createLinearGradient(phX, phY, phX + phW, phY + phH * 0.8);
      pGlare.addColorStop(0, `rgba(255,255,255,${(room.screenGlareAlpha * 0.95).toFixed(3)})`);
      pGlare.addColorStop(0.55, 'rgba(255,255,255,0)');
      ctx.fillStyle = pGlare;
      ctx.fillRect(phX, phY, phW, phH);
    }
    // Dynamic Island + Lock Screen Clock
    drawRoundedRect(ctx, phX + phW / 2 - 14, phY + 7, 28, 7, 3.5);
    ctx.fillStyle = '#000000';
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 6;
    ctx.font = '700 22px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('09:41', phX + phW / 2, phY + 22);
    ctx.restore();

    // Phone match caption badge
    if (currentMatches[0]) {
      ctx.save();
      ctx.fillStyle = 'rgba(10,12,18,0.84)';
      drawRoundedRect(ctx, phX - 10, phY - 30, phW + 20, 20, 999);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#E5E7EB';
      ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`Phone Match ${currentMatches[0].matchPct}%`, phX + phW / 2, phY - 20);
      ctx.restore();
    }

    // Top-left live Room + LED legend pill
    ctx.save();
    ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
    const briLabel = room.biasLedOn
      ? bundle
        ? `${bundle.led.recommendedBrightnessPct}% LED`
        : 'LED On'
      : 'LED Off';
    const legendText = `${room.label} · Wall ${ambientHex} · ${briLabel}`;
    const pillW = Math.min(W - 28, Math.max(244, Math.ceil(ctx.measureText(legendText).width) + 64));
    ctx.fillStyle = 'rgba(10,12,18,0.84)';
    drawRoundedRect(ctx, 14, 14, pillW, 26, 999);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.stroke();
    ctx.fillStyle = room.biasLedOn ? ambientHex : '#6B7280';
    ctx.beginPath();
    ctx.arc(28, 27, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = room.biasLedOn ? keyHex : '#4B5563';
    ctx.beginPath();
    ctx.arc(41, 27, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F3F4F6';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(legendText, 53, 27.5);
    ctx.restore();
  };

  const renderScheduler = createRafScheduler(renderDeskCanvas);

  const loadTopPhonePreview = (match: RankedPhoneMatch | undefined) => {
    if (!match) {
      currentPhoneImg = null;
      currentPhoneSlug = '';
      renderDeskCanvas();
      return;
    }
    if (match.slug === currentPhoneSlug && currentPhoneImg) {
      renderDeskCanvas();
      return;
    }
    currentPhoneSlug = match.slug;
    const seq = ++phoneLoadSeq;
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      if (seq !== phoneLoadSeq) return;
      currentPhoneImg = im;
      renderDeskCanvas();
    };
    im.onerror = () => {
      if (seq !== phoneLoadSeq) return;
      currentPhoneImg = null;
      renderDeskCanvas();
    };
    im.src = match.thumb;
  };

  const badgeTone = (res: WcagContrastResult): string => {
    if (res.passesAAA) return 'aaa';
    if (res.passesAA) return 'aa';
    return 'warn';
  };

  const renderSwatches = (bundle: DeskThemeBundle) => {
    if (!swatchesEl) return;
    swatchesEl.innerHTML = '';
    for (const s of bundle.swatches) {
      const isAccent = s.hex === bundle.accentSwatch.hex && s.role === bundle.accentSwatch.role;
      const inkMode = s.textColor.toLowerCase() === '#ffffff' ? 'light' : 'dark';
      const card = document.createElement('div');
      card.className = `dr-swatch${isAccent ? ' is-accent' : ''}`;
      card.innerHTML = `
        <button
          type="button"
          class="dr-swatch-chip"
          data-ink="${inkMode}"
          style="background:${s.hex};color:${s.textColor}"
          title="Click to copy ${s.hex}"
          aria-label="Copy ${escapeHtml(s.role)} HEX color ${s.hex}"
        >
          <span class="dr-swatch-top">
            <span class="dr-swatch-role">${escapeHtml(s.role)}</span>
            <span class="dr-swatch-share">${s.sharePct}%</span>
          </span>
          <strong class="dr-swatch-hex">${s.hex}</strong>
          <span class="dr-swatch-pill">
            <span class="dr-swatch-hint">Click to copy HEX</span>
            <span class="dr-swatch-copied" aria-hidden="true">Copied ✓</span>
          </span>
        </button>
        <div class="dr-swatch-meta">
          <button type="button" class="dr-mini-copy" data-copy="rgb(${s.rgbLabel})" data-label="RGB (${s.rgbLabel})">RGB ${s.rgbLabel}</button>
          <button type="button" class="dr-mini-copy" data-copy="hsl(${s.hslLabel})" data-label="HSL (${s.hslLabel})">HSL ${s.hslLabel}</button>
        </div>
      `;
      const mainBtn = card.querySelector<HTMLButtonElement>('.dr-swatch-chip');
      mainBtn?.addEventListener('click', async () => {
        if (await copyText(s.hex, `${s.role} HEX ${s.hex}`)) {
          flashSwatchCopied(card, mainBtn, 1600);
        }
      });
      for (const b of card.querySelectorAll<HTMLButtonElement>('.dr-mini-copy')) {
        b.addEventListener('click', async () => {
          if (await copyText(b.dataset.copy || '', b.dataset.label || 'color')) {
            flashButtonCopied(b, 'Copied ✓', 1600);
          }
        });
      }
      swatchesEl.appendChild(card);
    }
  };

  const renderOsCard = (bundle: DeskThemeBundle) => {
    if (!osCardEl) return;
    const os = bundle.osTheme;
    if (modePillEl) {
      modePillEl.textContent =
        os.recommendedOsMode === 'dark' ? 'Dark OS Mode Recommended' : 'Light OS Mode Recommended';
      modePillEl.dataset.mode = os.recommendedOsMode;
    }

    osCardEl.innerHTML = `
      <div class="dr-os-row">
        <div class="dr-os-info">
          <span class="dr-dot" style="background:${os.windows11AccentHex}"></span>
          <div>
            <div class="dr-os-title">Windows 11 Accent (WCAG-Tuned)</div>
            <div class="dr-mono">${os.windows11AccentHex} · RGB(${os.windows11AccentRgb})</div>
          </div>
        </div>
        <div class="dr-btn-row">
          <button type="button" class="split-pill" data-copy="${os.windows11AccentHex}" data-label="Windows 11 Accent HEX ${os.windows11AccentHex}">Copy HEX</button>
          <button type="button" class="split-pill" data-copy="${os.windows11AccentRgb}" data-label="Windows 11 Accent RGB">Copy RGB</button>
        </div>
      </div>

      <div class="dr-wcag-strip" aria-label="WCAG 2.1 contrast check">
        <span class="dr-wcag-pill" data-tone="${badgeTone(os.windowsContrastOnDark)}">
          Dark UI: ${os.windowsContrastOnDark.ratio}:1 (${os.windowsContrastOnDark.grade})
        </span>
        <span class="dr-wcag-pill" data-tone="${badgeTone(os.windowsContrastOnLight)}">
          Light UI: ${os.windowsContrastOnLight.ratio}:1 (${os.windowsContrastOnLight.grade})
        </span>
        <span class="dr-wcag-pill" data-tone="${badgeTone(os.inkContrast)}">
          Button Ink ${os.inkOnAccent}: ${os.inkContrast.ratio}:1 (${os.inkContrast.grade})
        </span>
      </div>

      <div class="dr-os-row dr-os-row-sub">
        <div class="dr-os-info">
          <span class="dr-dot" style="background:${os.macOsClosestAccent.systemHex}"></span>
          <div>
            <div class="dr-os-title">macOS System Accent: <strong>${escapeHtml(os.macOsClosestAccent.name)}</strong></div>
            <div class="dr-mono">Native ${os.macOsClosestAccent.systemHex} · Custom ${os.customUiAccentHex}</div>
          </div>
        </div>
        <div class="dr-btn-row">
          <button type="button" class="split-pill" data-copy="${os.macOsClosestAccent.systemHex}" data-label="macOS ${os.macOsClosestAccent.name} HEX">Copy macOS HEX</button>
        </div>
      </div>
    `;

    for (const btn of osCardEl.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
      btn.addEventListener('click', async () => {
        if (await copyText(btn.dataset.copy || '', btn.dataset.label || 'accent')) {
          flashButtonCopied(btn, 'Copied ✓', 1600);
        }
      });
    }
  };

  const renderLedEcosystems = (bundle: DeskThemeBundle) => {
    if (!ledGridEl) return;
    const { led } = bundle;
    const cards = [
      {
        name: 'Govee LED Strip / Light Bars',
        swatchA: led.ambientBias.hex,
        swatchB: led.keyAccent.hex,
        primary: `RGB(${led.ambientBias.rgbLabel}) · ${led.ambientBias.hex}`,
        sub: `Accent ${led.keyAccent.hex} · Suggested Brightness ${led.recommendedBrightnessPct}%`,
        copyVal: led.goveeCode,
        copyLabel: 'Govee RGB preset',
        btnText: 'Copy Govee Code',
      },
      {
        name: 'Philips Hue (Bridge / CIE xy)',
        swatchA: led.philipsHue.hex,
        swatchB: led.deepFill.hex,
        primary: `xy: [${led.philipsHue.xy[0]}, ${led.philipsHue.xy[1]}]`,
        sub: `HEX ${led.philipsHue.hex} · RGB(${led.philipsHue.rgbLabel})`,
        copyVal: led.philipsHue.summary,
        copyLabel: 'Philips Hue xy & HEX',
        btnText: 'Copy Hue xy',
      },
      {
        name: 'WLED JSON API (/json/state)',
        swatchA: led.ambientBias.hex,
        swatchB: led.keyAccent.hex,
        primary: `bri: ${Math.round((led.recommendedBrightnessPct / 100) * 255)} · 3-color segment`,
        sub: led.wledJson,
        copyVal: led.wledJson,
        copyLabel: 'WLED JSON payload',
        btnText: 'Copy WLED JSON',
      },
      {
        name: 'Razer Chroma / OpenRGB',
        swatchA: led.razerChroma.primaryHex,
        swatchB: led.razerChroma.secondaryHex,
        primary: `Keycaps ${led.razerChroma.primaryHex} · RGB(${led.razerChroma.rgbLabel})`,
        sub: `Desk Pad Glow ${led.razerChroma.secondaryHex} · RGB(${led.ambientBias.rgbLabel})`,
        copyVal: led.razerChroma.summary,
        copyLabel: 'Razer Chroma / OpenRGB values',
        btnText: 'Copy Chroma RGB',
      },
    ];

    ledGridEl.innerHTML = '';
    for (const c of cards) {
      const el = document.createElement('div');
      el.className = 'dr-led-card';
      el.innerHTML = `
        <div class="dr-led-top">
          <div class="dr-led-dots">
            <span class="dr-dot" style="background:${c.swatchA}"></span>
            <span class="dr-dot dr-dot-sm" style="background:${c.swatchB}"></span>
          </div>
          <div class="dr-led-title">${escapeHtml(c.name)}</div>
        </div>
        <div class="dr-mono dr-led-main">${escapeHtml(c.primary)}</div>
        <div class="dr-led-sub">${escapeHtml(c.sub)}</div>
        <button type="button" class="split-pill dr-led-copy">${escapeHtml(c.btnText)}</button>
      `;
      const copyBtn = el.querySelector<HTMLButtonElement>('.dr-led-copy');
      copyBtn?.addEventListener('click', async () => {
        if (await copyText(c.copyVal, c.copyLabel)) {
          flashButtonCopied(copyBtn, 'Copied ✓', 1600);
        }
      });
      ledGridEl.appendChild(el);
    }
  };

  const renderSnippets = (bundle: DeskThemeBundle) => {
    if (cssPreEl) cssPreEl.textContent = bundle.cssSnippet;
    if (vscodePreEl) vscodePreEl.textContent = bundle.vsCodeSnippet;
  };

  const renderPhoneMatches = (matches: RankedPhoneMatch[]) => {
    if (!phoneGridEl) return;
    phoneGridEl.innerHTML = '';
    if (!matches.length) {
      phoneGridEl.innerHTML = '<p class="muted">No matching phone wallpapers available.</p>';
      return;
    }

    for (const m of matches) {
      const cropHref =
        !isLocalUpload && currentSlug
          ? `/tools/multi-monitor-cropper/#slug=${encodeURIComponent(currentSlug)}`
          : `/tools/multi-monitor-cropper/#slug=${encodeURIComponent(m.slug)}`;
      const card = document.createElement('article');
      card.className = 'dr-phone-card';
      card.innerHTML = `
        <a class="dr-phone-thumb" href="/wallpaper/${encodeURIComponent(m.slug)}/" style="background:${escapeHtml(m.color)}">
          <img src="${escapeHtml(m.thumb)}" alt="${escapeHtml(m.title)} matching phone wallpaper" width="140" height="220" loading="lazy" decoding="async" />
          <span class="dr-match-badge">${m.matchPct}% match</span>
        </a>
        <div class="dr-phone-body">
          <h3 class="dr-phone-title"><a href="/wallpaper/${encodeURIComponent(m.slug)}/">${escapeHtml(m.title)}</a></h3>
          <p class="dr-phone-reason">${escapeHtml(m.reason)}</p>
          <div class="dr-phone-actions">
            <a class="split-pill" href="/wallpaper/${encodeURIComponent(m.slug)}/">Get Phone Wallpaper</a>
            <a class="split-pill" href="${cropHref}">Crop Pair →</a>
          </div>
        </div>
      `;
      phoneGridEl.appendChild(card);
    }
  };

  const rebuildFromSwatches = () => {
    if (!currentSwatches.length) return;
    currentBundle = buildDeskThemeBundle(currentSwatches, { mood: currentMood, title: currentTitle });
    currentMatches = rankMatchingPhoneWallpapers(currentBundle.swatches, phonePool, {
      excludeSlug: isLocalUpload ? '' : currentSlug,
      limit: 4,
    });
    renderOledStrip(currentOled, currentBundle);
    renderSwatches(currentBundle);
    renderOsCard(currentBundle);
    renderLedEcosystems(currentBundle);
    renderSnippets(currentBundle);
    renderPhoneMatches(currentMatches);
    loadTopPhonePreview(currentMatches[0]);
    renderDeskCanvas();
    updateCropperBridge();
  };

  const extractAndRender = async (im: HTMLImageElement, seq: number): Promise<boolean> => {
    await yieldToMain();
    if (seq !== loadSeq) return false;
    const sampleMax = 160;
    const iw = im.naturalWidth || im.width;
    const ih = im.naturalHeight || im.height;
    const scale = Math.min(1, sampleMax / Math.max(iw, ih, 1));
    const sw = Math.max(16, Math.round(iw * scale));
    const sh = Math.max(16, Math.round(ih * scale));

    const off = document.createElement('canvas');
    off.width = sw;
    off.height = sh;
    let data: Uint8ClampedArray;
    try {
      const ctx = off.getContext('2d', { willReadFrequently: true });
      if (!ctx) return false;
      ctx.drawImage(im, 0, 0, sw, sh);
      data = ctx.getImageData(0, 0, sw, sh).data;
    } finally {
      releaseCanvas(off);
    }
    if (seq !== loadSeq) return false;

    currentOled = measureSampleOledBlack(data);
    const bundle = analyzeRgbaForDeskTheme(data, { mood: currentMood, title: currentTitle, count: 5 });
    currentSwatches = bundle.swatches;
    currentBundle = bundle;
    currentMatches = rankMatchingPhoneWallpapers(bundle.swatches, phonePool, {
      excludeSlug: isLocalUpload ? '' : currentSlug,
      limit: 4,
    });

    if (sourceMetaEl) {
      sourceMetaEl.textContent = `${currentTitle} · ${currentFile?.width || iw}×${currentFile?.height || ih} px`;
    }
    renderOledStrip(currentOled, bundle);
    renderSwatches(bundle);
    renderOsCard(bundle);
    renderLedEcosystems(bundle);
    renderSnippets(bundle);
    renderPhoneMatches(currentMatches);
    loadTopPhonePreview(currentMatches[0]);
    renderDeskCanvas();
    updateCropperBridge();
    return true;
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
    setStatus(`Analyzing ${title}…`);
    const im = new Image();
    activeImageLoad = im;
    im.crossOrigin = 'anonymous';
    im.onload = async () => {
      if (activeImageLoad === im) activeImageLoad = null;
      if (seq !== loadSeq) {
        if (localFile) urlManager.discard(safeSrc, 'upload');
        return;
      }
      const dimCheck = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
      if (!dimCheck.ok) {
        if (localFile) urlManager.discard(safeSrc, 'upload');
        syncPickerPressed();
        notify(dimCheck.reason);
        return;
      }
      currentImg = im;
      setToolWallpaper(localFile ? undefined : slug, im.naturalHeight > im.naturalWidth);
      currentSlug = localFile ? '' : slug;
      currentTitle = title;
      isLocalUpload = localFile;
      currentFile = file;
      if (localFile) urlManager.commit(safeSrc, 'upload');
      else urlManager.revokeSlot('upload');
      syncPickerPressed();
      try {
        const applied = await extractAndRender(im, seq);
        if (!applied || seq !== loadSeq) return;
        setStatus('100% browser Canvas extraction · Click any HEX, RGB, WLED, or VS Code button to copy.');
      } catch {
        if (seq !== loadSeq) return;
        setStatus('Could not read image pixels (try another wallpaper or upload a local file).');
      }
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
        syncPickerPressed();
        setStatus('Could not load that image — pick another wallpaper or upload a local image.');
      }
    };
    im.src = safeSrc;
  };

  // The colors come from a 160 px sample and the scene is 920 px wide, so the 1600 px preview
  // is enough. The full download is several times heavier and would show nothing more.
  const loadGalleryItem = (item: Omit<GallerySample, 'color'>) =>
    loadImageSource(previewUrl(item.thumb), item.slug, item.title, item.thumb, false, fileSize(item));

  const handleLocalFile = (file: File) => {
    const check = validateLocalImageFile(file);
    if (!check.ok) {
      notify(check.reason);
      return;
    }
    const url = urlManager.stage(file, 'upload');
    const baseName = check.safeName.replace(/\.[^.]+$/, '') || 'Custom Wallpaper';
    loadImageSource(url, 'local-upload', baseName, undefined, true);
  };

  const downloadDeskCard = async () => {
    if (exporting || !currentBundle || !canvas) return;
    const snapBundle = currentBundle;
    const snapSwatches = currentSwatches.map((s) => ({ ...s }));
    const snapOled: SampleOledMetrics = { ...currentOled };
    const snapTitle = currentTitle;
    const snapSlug = currentSlug || (isLocalUpload ? 'custom-desk-setup' : 'desk-setup');
    const snapRoomMode = currentRoomMode;
    const snapBiasLedOn = biasLedOn;
    const snapMood = currentMood;
    const previewSnap = document.createElement('canvas');
    previewSnap.width = Math.max(1, canvas.width);
    previewSnap.height = Math.max(1, canvas.height);
    const previewSnapCtx = previewSnap.getContext('2d');
    if (previewSnapCtx && canvas.width > 0 && canvas.height > 0) {
      previewSnapCtx.drawImage(canvas, 0, 0);
    }

    exporting = true;
    if (cardBtn) {
      cardBtn.disabled = true;
      cardBtn.setAttribute('aria-busy', 'true');
    }
    setStatus('Rendering 1200×675 Shareable Desk Setup Card PNG…');
    await yieldToMain();

    const out = document.createElement('canvas');
    out.width = 1200;
    out.height = 675;
    try {
      const ctx = out.getContext('2d');
      if (!ctx) return;

      const room = evaluateAmbientLighting(snapSwatches, snapRoomMode, {
        biasLedOn: snapBiasLedOn,
        mood: snapMood,
      });

      ctx.fillStyle = '#080A10';
      ctx.fillRect(0, 0, out.width, out.height);

      // Top metadata strip: title + Room Lighting pill + OLED True Black % badge
      const oledLabel = `OLED Black ${snapOled.oledBlackPct.toFixed(1)}%`;
      const roomLabel = room.label;
      ctx.font = '700 13px ui-sans-serif, system-ui, sans-serif';
      const oledPillW = Math.ceil(ctx.measureText(oledLabel).width) + 34;
      const roomPillW = Math.ceil(ctx.measureText(roomLabel).width) + 26;
      const oledPillX = 1164 - oledPillW;
      const roomPillX = oledPillX - roomPillW - 10;

      // Left title clipped cleanly before pills
      const maxTitleW = Math.max(240, roomPillX - 52);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 17px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      let headerTitle = snapTitle;
      while (headerTitle.length > 10 && ctx.measureText(headerTitle).width > maxTitleW) {
        headerTitle = `${headerTitle.slice(0, -2)}…`;
      }
      ctx.fillText(headerTitle, 36, 32);

      // Active Room Lighting mode pill
      drawRoundedRect(ctx, roomPillX, 18, roomPillW, 28, 999);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 12.5px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(roomLabel, roomPillX + roomPillW / 2, 32.5);

      // OLED True Black % badge
      const oledTint =
        snapOled.tone === 'oled'
          ? { bg: 'rgba(16, 185, 129, 0.18)', border: '#10B981', ink: '#6EE7B7', dot: '#10B981' }
          : snapOled.tone === 'good'
            ? { bg: 'rgba(56, 189, 248, 0.16)', border: '#38BDF8', ink: '#BAE6FD', dot: '#38BDF8' }
            : { bg: 'rgba(148, 163, 184, 0.14)', border: '#64748B', ink: '#E2E8F0', dot: '#94A3B8' };
      drawRoundedRect(ctx, oledPillX, 18, oledPillW, 28, 999);
      ctx.fillStyle = oledTint.bg;
      ctx.fill();
      ctx.strokeStyle = oledTint.border;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#020406';
      ctx.beginPath();
      ctx.arc(oledPillX + 14, 32, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = oledTint.dot;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = oledTint.ink;
      ctx.font = '700 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(oledLabel, oledPillX + 24, 32.5);

      // Use one scale for both axes so the monitor and phone retain their shape.
      const scale = Math.min(840 / previewSnap.width, 420 / previewSnap.height);
      const previewW = previewSnap.width * scale;
      const previewH = previewSnap.height * scale;
      const previewX = 36 + (840 - previewW) / 2;
      const previewY = 56 + (420 - previewH) / 2;
      ctx.save();
      drawRoundedRect(ctx, previewX, previewY, previewW, previewH, 14);
      ctx.clip();
      ctx.drawImage(previewSnap, previewX, previewY, previewW, previewH);
      ctx.restore();
      drawRoundedRect(ctx, previewX, previewY, previewW, previewH, 14);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Keep the actionable colors beside the preview, separate from the source palette.
      const { osTheme, led } = snapBundle;
      const settings = [
        ['Windows 11 accent', osTheme.windows11AccentHex],
        ['macOS ' + osTheme.macOsClosestAccent.name, osTheme.macOsClosestAccent.systemHex],
        ['Bias lighting', led.ambientBias.hex],
        ['Keyboard', led.razerChroma.primaryHex],
      ];
      drawRoundedRect(ctx, 892, 56, 272, 420, 14);
      ctx.fillStyle = '#10141E';
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 19px system-ui, sans-serif';
      ctx.fillText('Setup colors', 916, 91);
      settings.forEach(([label, hex], index) => {
        const y = 144 + index * 75;
        drawRoundedRect(ctx, 916, y - 22, 44, 44, 10);
        ctx.fillStyle = hex;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#B9C4D5';
        ctx.font = '500 14px system-ui, sans-serif';
        ctx.fillText(label, 976, y - 11);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 19px ui-monospace, monospace';
        ctx.fillText(hex, 976, y + 12);
      });
      ctx.fillStyle = '#B9C4D5';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText(room.biasLedOn ? 'LED brightness ' + led.recommendedBrightnessPct + '%' : 'Bias lighting off', 916, 439);

      // 5 Dominant HEX swatch strip
      const swY = 492;
      const swH = 96;
      const swGap = 14;
      const swCount = snapBundle.swatches.length;
      const swW = (1128 - swGap * (swCount - 1)) / Math.max(1, swCount);
      snapBundle.swatches.forEach((s, idx) => {
        const sx = 36 + idx * (swW + swGap);
        drawRoundedRect(ctx, sx, swY, swW, swH, 10);
        ctx.fillStyle = s.hex;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = s.textColor;
        ctx.font = '700 19px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(s.hex, sx + 14, swY + 14);

        ctx.font = '600 12px ui-sans-serif, system-ui, sans-serif';
        ctx.fillText(s.role, sx + 14, swY + 44);
        ctx.font = '500 12px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText(`RGB(${s.rgbLabel})`, sx + 14, swY + 66);

        ctx.textAlign = 'right';
        ctx.font = '700 12px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText(`${s.sharePct}%`, sx + swW - 12, swY + 18);
      });

      // Clean footer bar
      ctx.fillStyle = '#E5E7EB';
      ctx.font = '600 14.5px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const specLine = `Windows RGB (${osTheme.windows11AccentRgb})  ·  Bias LED RGB (${led.ambientBias.rgbLabel})  ·  Keyboard RGB (${led.razerChroma.rgbLabel})`;
      ctx.fillText(specLine, 36, 619);

      ctx.fillStyle = '#9CA3AF';
      ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('prettyscreens.com/tools/desk-rgb-theme-matcher/', 36, 648);
      ctx.textAlign = 'right';
      ctx.font = '500 13px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(`Room: ${roomLabel} · 100% Local Browser Canvas`, 1164, 648);

      const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, 'image/png'));
      if (!blob) {
        notify('Could not export Desk Setup Card PNG.');
        return;
      }
      const stem = sanitizeDownloadFilename(snapSlug, 'desk-setup');
      triggerSafeBlobDownload(blob, `${stem}-desk-rgb-card.png`);
      trackHit('tool-desk-rgb-matcher', 'download', 'card');
      notify('Exported Shareable Desk Setup Card (.PNG)');
    } finally {
      releaseCanvas(previewSnap);
      releaseCanvas(out);
      exporting = false;
      if (cardBtn) {
        cardBtn.disabled = false;
        cardBtn.setAttribute('aria-busy', 'false');
      }
    }
  };

  // Drag & drop local files onto desk stage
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
  cardBtn?.addEventListener('click', () => void downloadDeskCard());

  oledLedPillBtn?.addEventListener('click', async () => {
    if (!currentBundle) return;
    const hex = currentBundle.led.ambientBias.hex;
    if (await copyText(hex, `Desk Bias LED ${hex}`)) {
      const prev = copyTimers.get(oledLedPillBtn);
      if (prev) window.clearTimeout(prev);
      oledLedPillBtn.classList.add('is-copied-btn');
      if (oledLedTextEl) oledLedTextEl.textContent = 'Copied ✓';
      copyTimers.set(
        oledLedPillBtn,
        window.setTimeout(() => {
          oledLedPillBtn.classList.remove('is-copied-btn');
          if (oledLedTextEl && currentBundle) oledLedTextEl.textContent = `LED ${currentBundle.led.ambientBias.hex}`;
          copyTimers.delete(oledLedPillBtn);
        }, 1600),
      );
    }
  });

  copyAllHexBtn?.addEventListener('click', async () => {
    if (!currentBundle) return;
    const hexList = currentBundle.swatches.map((s) => s.hex).join(', ');
    if (await copyText(hexList, 'all 5 HEX colors')) {
      flashButtonCopied(copyAllHexBtn, 'Copied 5 HEX ✓', 1600);
    }
  });

  moodGroup?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-dr-mood]');
    if (!btn) return;
    const m = btn.dataset.drMood;
    currentMood = m === 'vibrant' || m === 'warm-cinema' ? m : 'balanced';
    for (const el of moodGroup.querySelectorAll<HTMLButtonElement>('[data-dr-mood]')) {
      el.setAttribute('aria-pressed', el.dataset.drMood === currentMood ? 'true' : 'false');
    }
    rebuildFromSwatches();
    notify(`LED mood set to ${btn.textContent?.trim() || currentMood}`);
  });

  roomGroup?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-dr-room]');
    if (!btn) return;
    const r = btn.dataset.drRoom;
    currentRoomMode = r === 'bright-office' || r === 'dim-studio' ? r : 'dark-bias';
    for (const el of roomGroup.querySelectorAll<HTMLButtonElement>('[data-dr-room]')) {
      el.setAttribute('aria-pressed', el.dataset.drRoom === currentRoomMode ? 'true' : 'false');
    }
    renderScheduler.schedule();
    notify(`Room lighting: ${btn.textContent?.trim() || currentRoomMode}`);
  });

  biasToggleBtn?.addEventListener('click', () => {
    biasLedOn = !biasLedOn;
    biasToggleBtn.setAttribute('aria-pressed', biasLedOn ? 'true' : 'false');
    biasToggleBtn.textContent = biasLedOn ? 'Bias LED: On' : 'Bias LED: Off';
    renderScheduler.schedule();
    notify(biasLedOn ? 'Rear Bias LED glow enabled' : 'Rear Bias LED glow turned off');
  });

  copyCssBtn?.addEventListener('click', async () => {
    if (currentBundle && (await copyText(currentBundle.cssSnippet, 'CSS :root theme tokens'))) {
      flashButtonCopied(copyCssBtn, 'Copied ✓', 1600);
    }
  });
  copyVscodeBtn?.addEventListener('click', async () => {
    if (currentBundle && (await copyText(currentBundle.vsCodeSnippet, 'VS Code colorCustomizations JSON'))) {
      flashButtonCopied(copyVscodeBtn, 'Copied ✓', 1600);
    }
  });
  copySummaryBtn?.addEventListener('click', async () => {
    if (!currentBundle) return;
    const summary = [
      `Desk Setup Palette — ${currentTitle}`,
      `OLED True Black: ${currentOled.oledBlackPct.toFixed(1)}% (Pure #000: ${currentOled.pureBlackPct.toFixed(1)}%, ≤12 luma: ${currentOled.nearBlackPct.toFixed(1)}%)`,
      `5 Dominant HEX: ${currentBundle.swatches.map((s) => `${s.hex} (${s.role})`).join(' | ')}`,
      `Windows 11 Accent: ${currentBundle.osTheme.windows11AccentHex} (RGB ${currentBundle.osTheme.windows11AccentRgb})`,
      `macOS Accent: ${currentBundle.osTheme.macOsClosestAccent.name} (${currentBundle.osTheme.macOsClosestAccent.systemHex})`,
      currentBundle.led.goveeCode,
      currentBundle.led.philipsHue.summary,
      `WLED JSON: ${currentBundle.led.wledJson}`,
      currentBundle.led.razerChroma.summary,
    ].join('\n');
    if (await copyText(summary, 'complete Desk RGB & OS setup summary')) {
      flashButtonCopied(copySummaryBtn, 'Copied ✓', 1600);
    }
  });

  // Full gallery picker via lazy /search-index.json
  const initialPickerLabel =
    pickerCountEl?.textContent?.trim() ||
    `Showing ${initialSamples.length} curated picks — type to search all gallery wallpapers`;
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
      btn.setAttribute('aria-label', `Extract Desk RGB theme from ${item.title}`);
      btn.setAttribute('aria-pressed', !isLocalUpload && item.slug === currentSlug ? 'true' : 'false');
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
    if (q || filter !== 'all') {
      await ensureCatalogLoaded();
    }
    if (seq !== filterSeq) return;
    if (!fullCatalog) {
      renderPickerCards(initialSamples, initialPickerLabel);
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
      color: w.color,
      width: w.width,
      height: w.height,
      dlSize: w.dlSize,
    }));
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
    renderScheduler.cancel();
    urlManager.revokeAll();
    revokePendingDownloadUrls();
  });
  window.addEventListener('beforeunload', () => {
    cancelPendingImage();
    urlManager.revokeAll();
    revokePendingDownloadUrls();
  });

  // Boot: support strictly sanitized deep-linking via #slug=<wallpaper-slug> (or legacy ?slug=) from Multi-Monitor Cropper or gallery
  const boot = async () => {
    renderPickerCards(initialSamples, initialPickerLabel);
    const slugParam = sanitizeSlugParam(readHashOrSearchParams(window.location).get('slug'));
    if (slugParam) {
      const direct = initialSamples.find((s) => s.slug === slugParam);
      if (direct) {
        loadGalleryItem(direct);
        return;
      }
      await ensureCatalogLoaded();
      if (loadSeq !== 0) return;
      const catalogMatch = fullCatalog?.find((w) => w.slug === slugParam);
      if (catalogMatch) {
        loadGalleryItem(catalogMatch);
        return;
      }
    }
    if (loadSeq !== 0) return;
    if (initialSamples[0]) {
      loadGalleryItem(initialSamples[0]);
    }
  };

  void boot();
}
