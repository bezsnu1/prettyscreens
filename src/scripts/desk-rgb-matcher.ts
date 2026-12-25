import { type PaletteSwatch } from '../lib/color-palette-math';
import {
  analyzeRgbaForDeskTheme,
  buildDeskThemeBundle,
  rankMatchingPhoneWallpapers,
  type DeskThemeBundle,
  type LedMoodMode,
  type PhoneWallpaperCandidate,
  type RankedPhoneMatch,
  type WcagContrastResult,
} from '../lib/desk-rgb-math';
import {
  createObjectUrlManager,
  escapeHtml,
  releaseCanvas,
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
const root = document.getElementById('desk-rgb-app');

if (root) {
  const imageBase = (root.dataset.imageBase || '').replace(/\/+$/, '');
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

  let currentImg: HTMLImageElement | null = null;
  let currentPhoneImg: HTMLImageElement | null = null;
  let currentPhoneSlug = '';
  let currentSlug = initialSamples[0]?.slug || '';
  let currentTitle = initialSamples[0]?.title || 'Wallpaper';
  let isLocalUpload = false;
  let currentMood: LedMoodMode = 'balanced';
  let currentSwatches: PaletteSwatch[] = [];
  let currentBundle: DeskThemeBundle | null = null;
  let currentMatches: RankedPhoneMatch[] = [];

  let loadSeq = 0;
  let phoneLoadSeq = 0;
  let fullCatalog: SearchIndexItem[] | null = null;
  let catalogLoading = false;
  const urlManager = createObjectUrlManager();

  const setStatus = (msg: string) => {
    if (statusEl) statusEl.textContent = msg;
  };

  const notify = (msg: string) => {
    setStatus(msg);
    if (win.whToast) win.whToast(msg);
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`Copied ${label}`);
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
      } catch {
        notify(`Copy failed — select ${label} manually`);
      } finally {
        ta.remove();
      }
    }
  };

  const updateCropperBridge = () => {
    if (!cropperLink) return;
    if (!isLocalUpload && currentSlug) {
      cropperLink.href = `/tools/multi-monitor-cropper/?slug=${encodeURIComponent(currentSlug)}`;
      cropperLink.title = `Open ${currentTitle} in Custom Multi-Monitor Studio`;
    } else {
      cropperLink.href = '/tools/multi-monitor-cropper/';
      cropperLink.title = 'Open Custom Multi-Monitor Wallpaper Studio';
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
    const briAlpha = bundle ? Math.min(0.68, Math.max(0.24, (bundle.led.recommendedBrightnessPct / 100) * 0.68)) : 0.4;

    // 1. Dark room wall backdrop
    const wallGrad = ctx.createLinearGradient(0, 0, 0, H);
    wallGrad.addColorStop(0, '#090B10');
    wallGrad.addColorStop(0.72, '#0E1118');
    wallGrad.addColorStop(1, '#141822');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Ambient LED wall-wash bias glow behind monitor
    ctx.save();
    ctx.globalAlpha = briAlpha;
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

    // 3. Desk surface + desk pad LED strip
    const deskY = Math.round(H * 0.77);
    const deskGrad = ctx.createLinearGradient(0, deskY, 0, H);
    deskGrad.addColorStop(0, '#171B24');
    deskGrad.addColorStop(1, '#0C0E14');
    ctx.fillStyle = deskGrad;
    ctx.fillRect(0, deskY, W, H - deskY);

    // Subtle LED desk edge reflection
    ctx.save();
    ctx.fillStyle = ambientHex;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, deskY, W, 2.5);
    ctx.restore();

    // Desk mat
    const matX = Math.round(W * 0.12);
    const matW = Math.round(W * 0.62);
    const matY = deskY + 20;
    const matH = H - matY - 12;
    ctx.save();
    drawRoundedRect(ctx, matX, matY, matW, matH, 10);
    ctx.fillStyle = '#0B0D13';
    ctx.fill();
    ctx.strokeStyle = ambientHex;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 4. Monitor stand & frame
    const monW = Math.round(W * 0.57);
    const monH = Math.round(monW * (9 / 16));
    const monX = Math.round(W * 0.14);
    const monY = Math.round(deskY - monH - 42);

    // Stand neck + foot
    ctx.fillStyle = '#1E232F';
    ctx.fillRect(monX + monW / 2 - 22, monY + monH, 44, 38);
    drawRoundedRect(ctx, monX + monW / 2 - 74, deskY - 6, 148, 12, 5);
    ctx.fillStyle = '#252B39';
    ctx.fill();

    // Monitor outer bezel shadow + chassis
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    drawRoundedRect(ctx, monX - 7, monY - 7, monW + 14, monH + 14, 12);
    ctx.fillStyle = '#0A0C10';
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
    const chipX = monX + 14;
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
    ctx.shadowColor = keyHex;
    ctx.shadowBlur = 18;
    drawRoundedRect(ctx, kbX, kbY, kbW, kbH, 6);
    ctx.fillStyle = '#151922';
    ctx.fill();
    ctx.strokeStyle = keyHex;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Keycap backlit rows
    ctx.save();
    ctx.fillStyle = keyHex;
    ctx.globalAlpha = 0.65;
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
    ctx.shadowColor = ambientHex;
    ctx.shadowBlur = 12;
    drawRoundedRect(ctx, mouseX, mouseY, 24, 32, 11);
    ctx.fillStyle = '#171C26';
    ctx.fill();
    ctx.strokeStyle = keyHex;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = keyHex;
    ctx.fillRect(mouseX + 10.5, mouseY + 6, 3, 7);
    ctx.restore();

    // 6. Paired Phone Stand on right side of desk showing #1 matched phone wallpaper
    const phW = 94;
    const phH = 192;
    const phX = Math.round(W * 0.79);
    const phY = Math.round(deskY - phH + 22);

    // Phone dock base
    drawRoundedRect(ctx, phX - 8, phY + phH - 4, phW + 16, 12, 5);
    ctx.fillStyle = '#232836';
    ctx.fill();

    // Phone bezel
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 20;
    drawRoundedRect(ctx, phX - 5, phY - 5, phW + 10, phH + 10, 18);
    ctx.fillStyle = '#090B0F';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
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
      ctx.fillStyle = 'rgba(10,12,18,0.82)';
      drawRoundedRect(ctx, phX - 10, phY - 30, phW + 20, 20, 999);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#E5E7EB';
      ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`Phone Match ${currentMatches[0].matchPct}%`, phX + phW / 2, phY - 20);
      ctx.restore();
    }

    // Top-left live LED legend pill
    ctx.save();
    ctx.fillStyle = 'rgba(10,12,18,0.78)';
    drawRoundedRect(ctx, 14, 14, 214, 26, 999);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.stroke();
    ctx.fillStyle = ambientHex;
    ctx.beginPath();
    ctx.arc(28, 27, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = keyHex;
    ctx.beginPath();
    ctx.arc(41, 27, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E5E7EB';
    ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const briLabel = bundle ? `${bundle.led.recommendedBrightnessPct}% LED` : 'LED Bias';
    ctx.fillText(`Wall ${ambientHex} · Key ${keyHex} · ${briLabel}`, 53, 27.5);
    ctx.restore();
  };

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
      const card = document.createElement('div');
      card.className = `dr-swatch${isAccent ? ' is-accent' : ''}`;
      card.innerHTML = `
        <button
          type="button"
          class="dr-swatch-chip"
          style="background:${s.hex};color:${s.textColor}"
          title="Copy ${s.hex}"
          aria-label="Copy ${s.role} HEX color ${s.hex}"
        >
          <span class="dr-swatch-role">${escapeHtml(s.role)}</span>
          <strong class="dr-swatch-hex">${s.hex}</strong>
          <span class="dr-swatch-share">${s.sharePct}%</span>
        </button>
        <div class="dr-swatch-meta">
          <button type="button" class="dr-mini-copy" data-copy="rgb(${s.rgbLabel})" data-label="RGB (${s.rgbLabel})">RGB ${s.rgbLabel}</button>
          <button type="button" class="dr-mini-copy" data-copy="hsl(${s.hslLabel})" data-label="HSL (${s.hslLabel})">HSL ${s.hslLabel}</button>
        </div>
      `;
      const mainBtn = card.querySelector<HTMLButtonElement>('.dr-swatch-chip');
      mainBtn?.addEventListener('click', () => void copyText(s.hex, `${s.role} HEX ${s.hex}`));
      for (const b of card.querySelectorAll<HTMLButtonElement>('.dr-mini-copy')) {
        b.addEventListener('click', () => void copyText(b.dataset.copy || '', b.dataset.label || 'color'));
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
      btn.addEventListener('click', () => void copyText(btn.dataset.copy || '', btn.dataset.label || 'accent'));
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
      el.querySelector<HTMLButtonElement>('.dr-led-copy')?.addEventListener('click', () => {
        void copyText(c.copyVal, c.copyLabel);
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
          ? `/tools/multi-monitor-cropper/?slug=${encodeURIComponent(currentSlug)}`
          : `/tools/multi-monitor-cropper/?slug=${encodeURIComponent(m.slug)}`;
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
    renderSwatches(currentBundle);
    renderOsCard(currentBundle);
    renderLedEcosystems(currentBundle);
    renderSnippets(currentBundle);
    renderPhoneMatches(currentMatches);
    loadTopPhonePreview(currentMatches[0]);
    renderDeskCanvas();
    updateCropperBridge();
  };

  const extractAndRender = async (im: HTMLImageElement) => {
    await yieldToMain();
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
      if (!ctx) return;
      ctx.drawImage(im, 0, 0, sw, sh);
      data = ctx.getImageData(0, 0, sw, sh).data;
    } finally {
      releaseCanvas(off);
    }

    const bundle = analyzeRgbaForDeskTheme(data, { mood: currentMood, title: currentTitle, count: 5 });
    currentSwatches = bundle.swatches;
    currentBundle = bundle;
    currentMatches = rankMatchingPhoneWallpapers(bundle.swatches, phonePool, {
      excludeSlug: isLocalUpload ? '' : currentSlug,
      limit: 4,
    });

    if (sourceMetaEl) {
      sourceMetaEl.textContent = `${currentTitle} · ${iw}×${ih} px`;
    }
    renderSwatches(bundle);
    renderOsCard(bundle);
    renderLedEcosystems(bundle);
    renderSnippets(bundle);
    renderPhoneMatches(currentMatches);
    loadTopPhonePreview(currentMatches[0]);
    renderDeskCanvas();
    updateCropperBridge();
  };

  const loadImageSource = (
    srcUrl: string,
    slug: string,
    title: string,
    fallbackUrl?: string,
    localFile = false,
  ) => {
    const safeSrc = sanitizeSafeUrl(srcUrl, { allowBlob: localFile });
    if (!safeSrc) {
      setStatus('Blocked invalid image URL.');
      return;
    }
    const seq = ++loadSeq;
    setStatus(`Analyzing ${title}…`);
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = async () => {
      if (seq !== loadSeq) return;
      const dimCheck = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
      if (!dimCheck.ok) {
        if (localFile) urlManager.revokeSlot('upload');
        notify(dimCheck.reason);
        return;
      }
      currentImg = im;
      currentSlug = slug;
      currentTitle = title;
      isLocalUpload = localFile;
      if (!localFile) urlManager.revokeSlot('upload');
      try {
        await extractAndRender(im);
        setStatus('100% browser Canvas extraction · Click any HEX, RGB, WLED, or VS Code button to copy.');
      } catch {
        setStatus('Could not read image pixels (try another wallpaper or upload a local file).');
      }
    };
    im.onerror = () => {
      if (seq !== loadSeq) return;
      if (fallbackUrl && fallbackUrl !== srcUrl) {
        loadImageSource(fallbackUrl, slug, title, undefined, localFile);
      } else {
        if (localFile) urlManager.revokeSlot('upload');
        setStatus('Could not load that image — pick another wallpaper or upload a local image.');
      }
    };
    im.src = safeSrc;
  };

  const handleLocalFile = (file: File) => {
    const check = validateLocalImageFile(file);
    if (!check.ok) {
      notify(check.reason);
      return;
    }
    const url = urlManager.replace(file, 'upload');
    const baseName = check.safeName.replace(/\.[^.]+$/, '') || 'Custom Wallpaper';
    loadImageSource(url, 'local-upload', baseName, undefined, true);
  };

  const downloadDeskCard = async () => {
    if (!currentBundle || !canvas) return;
    if (cardBtn) cardBtn.disabled = true;
    setStatus('Rendering 1200×675 Desk Mood Card PNG…');
    await yieldToMain();

    const out = document.createElement('canvas');
    out.width = 1200;
    out.height = 675;
    try {
      const ctx = out.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#0A0C12';
      ctx.fillRect(0, 0, out.width, out.height);

      // Draw live desk preview on top
      ctx.drawImage(canvas, 36, 28, 1128, 444);

      // Bottom palette strip + setup codes
      const swY = 492;
      const swH = 88;
      const swGap = 14;
      const swCount = currentBundle.swatches.length;
      const swW = (1128 - swGap * (swCount - 1)) / Math.max(1, swCount);
      currentBundle.swatches.forEach((s, idx) => {
        const sx = 36 + idx * (swW + swGap);
        drawRoundedRect(ctx, sx, swY, swW, swH, 10);
        ctx.fillStyle = s.hex;
        ctx.fill();
        ctx.fillStyle = s.textColor;
        ctx.font = '700 18px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(s.hex, sx + 14, swY + 14);
        ctx.font = '500 12px ui-sans-serif, system-ui, sans-serif';
        ctx.fillText(s.role, sx + 14, swY + 42);
        ctx.fillText(`RGB(${s.rgbLabel})`, sx + 14, swY + 62);
      });

      // Footer bar
      ctx.fillStyle = '#E5E7EB';
      ctx.font = '600 15px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        `${currentTitle} — Win11 Accent ${currentBundle.osTheme.windows11AccentHex} · macOS ${currentBundle.osTheme.macOsClosestAccent.name} · LED ${currentBundle.led.ambientBias.hex} (${currentBundle.led.ambientBias.rgbLabel})`,
        36,
        608,
      );
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '500 13px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText('Generated locally on prettyscreens.com/tools/desk-rgb-theme-matcher/', 36, 636);

      const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, 'image/png'));
      if (!blob) {
        notify('Could not export Desk Mood Card PNG.');
        return;
      }
      const stem = sanitizeDownloadFilename(currentSlug || 'desk-setup', 'desk-setup');
      triggerSafeBlobDownload(blob, `${stem}-desk-rgb-card.png`);
      notify('Downloaded Desk RGB Setup Card (.PNG)');
    } finally {
      releaseCanvas(out);
      if (cardBtn) cardBtn.disabled = false;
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

  copyCssBtn?.addEventListener('click', () => {
    if (currentBundle) void copyText(currentBundle.cssSnippet, 'CSS :root theme tokens');
  });
  copyVscodeBtn?.addEventListener('click', () => {
    if (currentBundle) void copyText(currentBundle.vsCodeSnippet, 'VS Code colorCustomizations JSON');
  });
  copySummaryBtn?.addEventListener('click', () => {
    if (!currentBundle) return;
    const summary = [
      `Desk Setup Palette — ${currentTitle}`,
      `5 Dominant HEX: ${currentBundle.swatches.map((s) => `${s.hex} (${s.role})`).join(' | ')}`,
      `Windows 11 Accent: ${currentBundle.osTheme.windows11AccentHex} (RGB ${currentBundle.osTheme.windows11AccentRgb})`,
      `macOS Accent: ${currentBundle.osTheme.macOsClosestAccent.name} (${currentBundle.osTheme.macOsClosestAccent.systemHex})`,
      currentBundle.led.goveeCode,
      currentBundle.led.philipsHue.summary,
      `WLED JSON: ${currentBundle.led.wledJson}`,
      currentBundle.led.razerChroma.summary,
    ].join('\n');
    void copyText(summary, 'complete Desk RGB & OS setup summary');
  });

  // Full 786+ gallery picker via lazy /search-index.json
  const renderPickerCards = (items: GallerySample[], totalLabel: string) => {
    if (!pickerGrid) return;
    pickerGrid.innerHTML = '';
    if (pickerCountEl) pickerCountEl.textContent = totalLabel;
    for (const item of items) {
      const thumbUrl = sanitizeSafeUrl(item.thumb);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vb-pick';
      btn.title = `${item.title} (${item.width}×${item.height})`;
      btn.setAttribute('aria-label', `Extract Desk RGB theme from ${item.title}`);
      btn.setAttribute('aria-pressed', !isLocalUpload && item.slug === currentSlug ? 'true' : 'false');
      btn.style.background = item.color || '#111827';
      btn.innerHTML = `<img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(item.title)}" width="160" height="110" loading="lazy" decoding="async" />`;
      btn.addEventListener('click', () => {
        for (const el of pickerGrid.querySelectorAll('.vb-pick')) el.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-pressed', 'true');
        loadImageSource(item.full, item.slug, item.title, item.thumb, false);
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
      /* keep starter strip */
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
  searchInput?.addEventListener('focus', () => void ensureCatalogLoaded());
  searchInput?.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => void runGalleryFilter(), 140);
  });
  filterSelect?.addEventListener('change', () => void runGalleryFilter());

  window.addEventListener('beforeunload', () => urlManager.revokeAll());

  // Boot: support strictly sanitized deep-linking via ?slug=<wallpaper-slug> from Multi-Monitor Studio or gallery
  const boot = async () => {
    renderPickerCards(initialSamples, `Showing ${initialSamples.length} curated picks — type to search all 786 wallpapers`);
    const slugParam = sanitizeSlugParam(new URLSearchParams(window.location.search).get('slug'));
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
    }
  };

  void boot();
}
