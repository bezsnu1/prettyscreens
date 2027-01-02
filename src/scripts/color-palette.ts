import { fetchSearchIndex, trackHit } from './shared';
import { setToolWallpaper } from './tool-wallpaper';
import {
  buildCatalogColorLinks,
  buildDeskLedPreset,
  extractDominantPalette,
  resolveColorPaletteBgFromIndex,
  type ColorPaletteBgIndexItem,
  type PaletteSwatch,
} from '../lib/color-palette-math';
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
import { fileSize, previewUrl, type FileSized } from '../lib/tool-preview';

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
const root = document.getElementById('color-palette-app');

if (root) {
  const samples: GallerySample[] = JSON.parse(root.dataset.samples || '[]');
  const fileInput = document.getElementById('cp-file') as HTMLInputElement | null;
  const uploadBtn = document.getElementById('cp-upload-btn') as HTMLButtonElement | null;
  const stage = document.getElementById('cp-stage');
  const canvas = document.getElementById('cp-canvas') as HTMLCanvasElement | null;
  const sourceMetaEl = document.getElementById('cp-source-meta');
  const statusEl = document.getElementById('cp-status');
  const swatchesEl = document.getElementById('cp-swatches');
  const ledGridEl = document.getElementById('cp-led-grid');
  const catalogLinksEl = document.getElementById('cp-catalog-links');
  const copyCssBtn = document.getElementById('cp-copy-css') as HTMLButtonElement | null;
  const copyAllBtn = document.getElementById('cp-copy-all') as HTMLButtonElement | null;
  const copyAllHexBtn = document.getElementById('cp-copy-all-hex') as HTMLButtonElement | null;
  const downloadBtn = document.getElementById('cp-download-card') as HTMLButtonElement | null;
  const pickBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-cp-pick]'));

  let currentImage: HTMLImageElement | null = null;
  let currentTitle = 'Wallpaper Palette';
  let currentSlug = 'wallpaper-palette';
  let currentSampleSlug = '';
  let currentIsLocal = false;
  let activeImageLoad: HTMLImageElement | null = null;
  let currentPalette: PaletteSwatch[] = [];
  let loadSeq = 0;
  let exporting = false;
  const urlManager = createObjectUrlManager();
  const copyTimers = new WeakMap<HTMLElement, number>();

  const syncPickerPressed = () => {
    pickBtns.forEach((b) =>
      b.setAttribute('aria-pressed', String(!currentIsLocal && Boolean(currentSampleSlug) && b.dataset.cpPick === currentSampleSlug)),
    );
  };

  const cancelPendingImage = () => {
    if (!activeImageLoad) return;
    activeImageLoad.onload = null;
    activeImageLoad.onerror = null;
    activeImageLoad.src = '';
    activeImageLoad = null;
  };

  const flashCopiedBtn = (btn: HTMLButtonElement | null | undefined, copiedText = 'Copied ✓', ms = 1600) => {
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

  const flashCopiedCard = (card: HTMLElement | null | undefined, ms = 1600) => {
    if (!card) return;
    const prev = copyTimers.get(card);
    if (prev) window.clearTimeout(prev);
    card.classList.add('is-copied');
    copyTimers.set(
      card,
      window.setTimeout(() => {
        card.classList.remove('is-copied');
        copyTimers.delete(card);
      }, ms),
    );
  };

  const writeClipboard = async (value: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        return document.execCommand('copy');
      } catch {
        return false;
      } finally {
        ta.remove();
      }
    }
  };

  const copyText = async (
    value: string,
    label: string,
    triggerBtn?: HTMLButtonElement,
    options?: { copiedText?: string; swatchCard?: HTMLElement },
  ) => {
    const ok = await writeClipboard(value);
    if (ok) {
      if (triggerBtn) flashCopiedBtn(triggerBtn, options?.copiedText || 'Copied ✓');
      if (options?.swatchCard) flashCopiedCard(options.swatchCard);
      if (statusEl) statusEl.textContent = `Copied ${label}: ${value}`;
      win.whToast?.(`Copied ${label}`);
    } else if (statusEl) {
      statusEl.textContent = `${label}: ${value}`;
    }
  };

  const renderPreviewCanvas = (im: HTMLImageElement) => {
    if (!canvas) return;
    const maxW = 960;
    const scale = Math.min(1, maxW / Math.max(1, im.naturalWidth));
    const w = Math.max(1, Math.round(im.naturalWidth * scale));
    const h = Math.max(1, Math.round(im.naturalHeight * scale));
    canvas.width = w;
    canvas.height = h;
    canvas.style.aspectRatio = `${w} / ${h}`;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(im, 0, 0, w, h);
    }
  };

  const renderSwatches = (palette: PaletteSwatch[]) => {
    if (!swatchesEl) return;
    swatchesEl.innerHTML = '';
    for (const sw of palette) {
      const card = document.createElement('div');
      card.className = 'cp-swatch';

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'cp-swatch-fill';
      chip.dataset.ink = sw.textColor.toLowerCase() === '#ffffff' ? 'light' : 'dark';
      chip.style.background = sw.hex;
      chip.style.color = sw.textColor;
      chip.title = `Click to copy ${sw.hex}`;
      chip.setAttribute('aria-label', `Copy ${sw.role} HEX color ${sw.hex}`);

      const roleEl = document.createElement('span');
      roleEl.className = 'cp-swatch-role';
      roleEl.textContent = sw.role;

      const pctEl = document.createElement('span');
      pctEl.className = 'cp-swatch-pct';
      pctEl.textContent = `${sw.sharePct}%`;

      const hexEl = document.createElement('strong');
      hexEl.className = 'cp-swatch-hex';
      hexEl.textContent = sw.hex;

      const pillWrap = document.createElement('span');
      pillWrap.className = 'cp-swatch-pill';
      const hintEl = document.createElement('span');
      hintEl.className = 'cp-swatch-hint';
      hintEl.textContent = 'Click to copy HEX';
      const copiedEl = document.createElement('span');
      copiedEl.className = 'cp-swatch-copied';
      copiedEl.setAttribute('aria-hidden', 'true');
      copiedEl.textContent = 'Copied ✓';
      pillWrap.append(hintEl, copiedEl);

      chip.append(roleEl, pctEl, hexEl, pillWrap);
      chip.addEventListener('click', () => {
        void copyText(sw.hex, `${sw.role} HEX`, undefined, { swatchCard: card });
      });

      const btns = document.createElement('div');
      btns.className = 'cp-swatch-btns';

      const makeCopyBtn = (prefix: string, val: string) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cp-copy-chip';
        b.textContent = `${prefix} ${val}`;
        b.setAttribute('aria-label', `Copy ${prefix} ${val} for ${sw.role}`);
        b.addEventListener('click', () => {
          void copyText(val, `${sw.role} ${prefix}`, b, {
            swatchCard: prefix === 'HEX' ? card : undefined,
          });
        });
        return b;
      };

      btns.append(
        makeCopyBtn('HEX', sw.hex),
        makeCopyBtn('RGB', sw.rgbLabel),
        makeCopyBtn('HSL', sw.hslLabel),
      );

      card.append(chip, btns);
      swatchesEl.appendChild(card);
    }
  };

  const renderLedAndLinks = (palette: PaletteSwatch[]) => {
    const preset = buildDeskLedPreset(palette);
    if (ledGridEl && preset) {
      ledGridEl.innerHTML = '';
      const entries = [
        {
          title: 'Govee (RGB Backlight / Strip)',
          hint: 'Set at 35–55% brightness behind monitor',
          swatch: preset.ambient,
          copyVal: preset.ambient.rgbLabel,
          copyLabel: 'Copy RGB',
        },
        {
          title: 'Philips Hue (Wall Wash & Play Bars)',
          hint: 'HEX/RGB for Hue Sync or ambient scene',
          swatch: preset.ambient,
          copyVal: preset.ambient.hex,
          copyLabel: 'Copy HEX',
        },
        {
          title: 'Nanoleaf (Wall Panels / Shapes)',
          hint: 'Secondary accent color for balanced contrast',
          swatch: preset.accent,
          copyVal: preset.accent.hex,
          copyLabel: 'Copy HEX',
        },
        {
          title: 'Windows 11 Accent Color',
          hint: 'Settings → Personalization → Colors → Custom',
          swatch: preset.accent,
          copyVal: preset.accent.hex,
          copyLabel: 'Copy HEX',
        },
      ];
      for (const item of entries) {
        const row = document.createElement('div');
        row.className = 'cp-led-card';

        const dot = document.createElement('span');
        dot.className = 'cp-led-dot';
        dot.style.background = item.swatch.hex;
        dot.setAttribute('aria-hidden', 'true');

        const info = document.createElement('div');
        info.className = 'cp-led-info';
        const strong = document.createElement('strong');
        strong.textContent = item.title;
        const small = document.createElement('span');
        small.textContent = `${item.swatch.hex} · RGB(${item.swatch.rgbLabel}) — ${item.hint}`;
        info.append(strong, small);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'split-pill split-pill-sm';
        copyBtn.textContent = item.copyLabel;
        copyBtn.addEventListener('click', () => {
          void copyText(item.copyVal, `${item.title}`, copyBtn);
        });

        row.append(dot, info, copyBtn);
        ledGridEl.appendChild(row);
      }
    }

    if (catalogLinksEl) {
      catalogLinksEl.innerHTML = '';
      const links = buildCatalogColorLinks(palette);
      for (const link of links) {
        const a = document.createElement('a');
        a.href = link.href;
        a.className = link.kind === 'color' ? 'btn secondary' : 'split-pill';
        a.textContent = `${link.label} →`;
        catalogLinksEl.appendChild(a);
      }
    }
  };

  const analyzeImage = async (im: HTMLImageElement, seq: number): Promise<boolean> => {
    await yieldToMain();
    if (seq !== loadSeq) return false;
    const maxDim = 160;
    const scale = Math.min(1, maxDim / Math.max(1, im.naturalWidth, im.naturalHeight));
    const sw = Math.max(1, Math.round(im.naturalWidth * scale));
    const sh = Math.max(1, Math.round(im.naturalHeight * scale));
    const off = document.createElement('canvas');
    off.width = sw;
    off.height = sh;
    try {
      const ctx = off.getContext('2d', { willReadFrequently: true });
      if (!ctx) return false;
      ctx.drawImage(im, 0, 0, sw, sh);
      const rgba = ctx.getImageData(0, 0, sw, sh).data;
      if (seq !== loadSeq) return false;
      currentPalette = extractDominantPalette(rgba, 5);
      renderSwatches(currentPalette);
      renderLedAndLinks(currentPalette);
      return true;
    } finally {
      releaseCanvas(off);
    }
  };

  const loadSource = (
    src: string,
    label: string,
    slugName: string,
    isLocal = false,
    size?: { width: number; height: number },
  ) => {
    const safeSrc = sanitizeSafeUrl(src, { allowBlob: isLocal });
    if (!safeSrc) {
      if (isLocal && src) urlManager.discard(src, 'upload');
      syncPickerPressed();
      if (statusEl) statusEl.textContent = 'Blocked invalid image URL.';
      return;
    }
    const seq = ++loadSeq;
    cancelPendingImage();
    if (statusEl) statusEl.textContent = `Analyzing “${label}”…`;
    const im = new Image();
    activeImageLoad = im;
    im.crossOrigin = 'anonymous';
    im.onload = async () => {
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
      currentSampleSlug = isLocal ? '' : slugName;
      setToolWallpaper(isLocal ? undefined : slugName, im.naturalHeight > im.naturalWidth);
      currentTitle = label;
      currentSlug = sanitizeDownloadFilename(slugName, 'palette');
      if (isLocal) urlManager.commit(safeSrc, 'upload');
      else urlManager.revokeSlot('upload');
      syncPickerPressed();
      renderPreviewCanvas(im);
      try {
        const applied = await analyzeImage(im, seq);
        if (!applied || seq !== loadSeq) return;
        if (sourceMetaEl) sourceMetaEl.textContent = `${label} · ${size?.width || im.naturalWidth}×${size?.height || im.naturalHeight}`;
        if (statusEl) statusEl.textContent = 'Here are the 5 main colors. Click any code to copy it.';
      } catch {
        if (seq !== loadSeq) return;
        if (statusEl) statusEl.textContent = 'Could not read image colors. Try uploading a local PNG, JPG, or WebP.';
      }
    };
    im.onerror = () => {
      if (activeImageLoad === im) activeImageLoad = null;
      if (isLocal) urlManager.discard(safeSrc, 'upload');
      if (seq !== loadSeq) return;
      syncPickerPressed();
      if (statusEl) statusEl.textContent = 'Could not load image. Try uploading a local PNG, JPG, or WebP.';
    };
    im.src = safeSrc;
  };

  // The colors come from a 160 px sample and the widest picture drawn here is 1136 px, so the
  // 1600 px preview is enough. The full download is several times heavier and would show nothing more.
  const loadGalleryItem = (item: { slug: string; title: string; thumb: string } & FileSized) =>
    loadSource(previewUrl(item.thumb), item.title, item.slug, false, fileSize(item));

  const handleFile = (file: File) => {
    const check = validateLocalImageFile(file);
    if (!check.ok) {
      if (statusEl) statusEl.textContent = check.reason;
      return;
    }
    const url = urlManager.stage(file, 'upload');
    const cleanName = sanitizeDownloadFilename(check.safeName, 'palette');
    loadSource(url, check.safeName, cleanName, true);
  };

  const exportPaletteCard = async () => {
    if (!currentImage || currentPalette.length === 0 || exporting) return;
    const snapImage = currentImage;
    const snapPalette = currentPalette.map((s) => ({ ...s }));
    const snapTitle = currentTitle;
    const snapSlug = currentSlug;
    exporting = true;
    if (downloadBtn) {
      downloadBtn.disabled = true;
      downloadBtn.setAttribute('aria-busy', 'true');
    }
    if (statusEl) statusEl.textContent = 'Rendering 1200×630 Palette Card PNG…';
    await yieldToMain();
    const out = document.createElement('canvas');
    out.width = 1200;
    out.height = 630;
    try {
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      // Dark clean editorial frame
      ctx.fillStyle = '#0c0d10';
      ctx.fillRect(0, 0, 1200, 630);

      // Top image preview (cover crop inside 1136x376)
      const pad = 32;
      const imgW = 1200 - pad * 2;
      const imgH = 376;
      const scale = Math.max(imgW / snapImage.naturalWidth, imgH / snapImage.naturalHeight);
      const sw = imgW / scale;
      const sh = imgH / scale;
      const sx = (snapImage.naturalWidth - sw) / 2;
      const sy = (snapImage.naturalHeight - sh) / 2;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pad, pad, imgW, imgH, 16);
      ctx.clip();
      ctx.drawImage(snapImage, sx, sy, sw, sh, pad, pad, imgW, imgH);
      ctx.restore();

      // 5 swatch columns below
      const stripY = pad + imgH + 22;
      const stripH = 148;
      const gap = 14;
      const colW = (imgW - gap * (snapPalette.length - 1)) / snapPalette.length;

      snapPalette.forEach((s, i) => {
        const x = pad + i * (colW + gap);
        ctx.fillStyle = s.hex;
        ctx.beginPath();
        ctx.roundRect(x, stripY, colW, stripH, 12);
        ctx.fill();

        ctx.fillStyle = s.textColor;
        ctx.font = '700 22px -apple-system, BlinkMacSystemFont, "Inter Variable", sans-serif';
        ctx.fillText(s.hex, x + 14, stripY + 38);
        ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "Inter Variable", sans-serif';
        ctx.fillText(`RGB ${s.rgbLabel}`, x + 14, stripY + 64);
        ctx.fillText(s.role, x + 14, stripY + 126);
      });

      // Footer caption
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "Inter Variable", sans-serif';
      const titleClip = snapTitle.length > 68 ? `${snapTitle.slice(0, 67)}…` : snapTitle;
      ctx.fillText(`${titleClip}  ·  prettyscreens.com/tools/wallpaper-color-palette`, pad, 608);

      const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNG encode failed');
      triggerSafeBlobDownload(blob, `${snapSlug}-color-palette-card.png`);
      trackHit('tool-color-palette', 'download', 'card');
      if (statusEl) statusEl.textContent = `Downloaded ${snapSlug}-color-palette-card.png (1200×630).`;
      win.whToast?.('Saved Palette Card PNG');
    } catch {
      if (statusEl) statusEl.textContent = 'Could not export palette card. Try again.';
    } finally {
      releaseCanvas(out);
      exporting = false;
      if (downloadBtn) {
        downloadBtn.disabled = false;
        downloadBtn.setAttribute('aria-busy', 'false');
      }
    }
  };

  uploadBtn?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) handleFile(f);
    fileInput.value = '';
  });
  stage?.addEventListener('dragover', (e) => {
    e.preventDefault();
    stage.classList.add('is-dragover');
  });
  stage?.addEventListener('dragleave', () => stage.classList.remove('is-dragover'));
  stage?.addEventListener('drop', (e) => {
    e.preventDefault();
    stage.classList.remove('is-dragover');
    const f = e.dataTransfer?.files?.[0];
    if (f) handleFile(f);
  });

  pickBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.cpPick;
      const sample = samples.find((s) => s.slug === slug);
      if (!sample) return;
      pickBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      loadGalleryItem(sample);
    });
  });

  copyCssBtn?.addEventListener('click', () => {
    const preset = buildDeskLedPreset(currentPalette);
    if (preset) void copyText(preset.cssBlock, 'CSS variables', copyCssBtn);
  });
  copyAllBtn?.addEventListener('click', () => {
    const preset = buildDeskLedPreset(currentPalette);
    if (preset) void copyText(preset.plainText, 'Full palette', copyAllBtn);
  });
  copyAllHexBtn?.addEventListener('click', () => {
    if (!currentPalette.length) return;
    const allHex = currentPalette.map((s) => s.hex).join(', ');
    void copyText(allHex, 'All 5 HEX codes', copyAllHexBtn);
  });
  downloadBtn?.addEventListener('click', () => {
    void exportPaletteCard();
  });

  window.addEventListener('pagehide', () => {
    cancelPendingImage();
    urlManager.revokeAll();
    revokePendingDownloadUrls();
  });

  const init = async () => {
    const bgParam = sanitizeSlugParam(readHashOrSearchParams(window.location).get('bg'));
    if (bgParam) {
      const localMatch = samples.find((s) => s.slug === bgParam);
      if (localMatch) {
        pickBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cpPick === localMatch.slug)));
        loadGalleryItem(localMatch);
        return;
      }
      try {
        const items: (ColorPaletteBgIndexItem & FileSized)[] = await fetchSearchIndex();
        if (loadSeq !== 0) return;
        const resolved = resolveColorPaletteBgFromIndex(bgParam, items);
        if (resolved) {
          pickBtns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
          const { width, height, dlSize } = items.find((w) => w.slug === resolved.slug)!;
          loadGalleryItem({ ...resolved, width, height, dlSize });
          return;
        }
      } catch {
        // Fallback to default sample
      }
    }
    if (loadSeq !== 0) return;
    if (samples[0]) {
      loadGalleryItem(samples[0]);
    }
  };
  void init();
}
