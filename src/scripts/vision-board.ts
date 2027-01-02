import { trackHit } from './shared';
import {
  VISION_BACKGROUNDS,
  VISION_FORMATS,
  clampGapPx,
  clampRadiusPx,
  computeCoverCrop,
  computeVisionGridCells,
  sanitizeYearTitle,
  type VisionBgId,
  type VisionFontId,
  type VisionFormatId,
  type VisionLayoutCount,
} from '../lib/vision-board';
import {
  createObjectUrlManager,
  releaseCanvas,
  revokePendingDownloadUrls,
  triggerSafeBlobDownload,
  validateDecodedImageDimensions,
  validateLocalImageFile,
  yieldToMain,
} from '../lib/tool-hardening';

interface CatalogPhoto {
  slug: string;
  title: string;
  thumb: string;
  full: string;
  color: string;
  category: string;
}

interface PresetBundle {
  id: string;
  label: string;
  title: string;
  bg: VisionBgId;
  slugs: string[];
}

interface SlotItem {
  kind: 'catalog' | 'upload';
  src: string;
  thumb: string;
  title: string;
  color: string;
  slug?: string;
}

interface WindowWithToast extends Window {
  whToast?: (msg: string) => void;
}

const win = window as WindowWithToast;
const root = document.getElementById('vision-board-app');

if (root) {
  const catalog: CatalogPhoto[] = JSON.parse(root.dataset.catalog || '[]');
  const presets: PresetBundle[] = JSON.parse(root.dataset.presets || '[]');
  const bySlug = new Map(catalog.map((p) => [p.slug, p]));

  const canvas = document.getElementById('vb-canvas') as HTMLCanvasElement | null;
  const stageDrop = document.getElementById('vb-stage');
  const fileInput = document.getElementById('vb-file') as HTMLInputElement | null;
  const uploadBtn = document.getElementById('vb-upload-btn') as HTMLButtonElement | null;
  const shuffleBtn = document.getElementById('vb-shuffle-btn') as HTMLButtonElement | null;
  const downloadBtn = document.getElementById('vb-download-btn') as HTMLButtonElement | null;
  const statusEl = document.getElementById('vb-status');
  const slotMetaEl = document.getElementById('vb-slot-meta');
  const gapInput = document.getElementById('vb-gap') as HTMLInputElement | null;
  const gapOut = document.getElementById('vb-gap-out');
  const radiusInput = document.getElementById('vb-radius') as HTMLInputElement | null;
  const radiusOut = document.getElementById('vb-radius-out');
  const titleInput = document.getElementById('vb-title') as HTMLInputElement | null;
  const safeZoneToggle = document.getElementById('vb-safe-zone') as HTMLInputElement | null;
  const formatBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-vb-format]'));
  const layoutBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-vb-layout]'));
  const bgBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-vb-bg]'));
  const fontBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-vb-font]'));
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-vb-preset]'));
  const pickBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-vb-pick]'));

  let formatId: VisionFormatId = 'iphone';
  let tileCount: VisionLayoutCount = 6;
  let gapPx = 12;
  let radiusPx = 18;
  let bgId: VisionBgId = 'black';
  let fontId: VisionFontId = 'serif';
  let titleText = '2027';
  let showSafeZone = true;
  let selectedSlot = 0;
  let exporting = false;
  let renderSeq = 0;
  let boardEpoch = 0;
  let previewWarning = '';

  const imageCache = new Map<string, Promise<HTMLImageElement>>();
  const urlManager = createObjectUrlManager();

  const toSlot = (p: CatalogPhoto): SlotItem => ({
    kind: 'catalog',
    src: p.full,
    thumb: p.thumb,
    title: p.title,
    color: p.color,
    slug: p.slug,
  });

  const buildDefaultSlots = (preset?: PresetBundle): SlotItem[] => {
    const chosen: CatalogPhoto[] = [];
    if (preset) {
      for (const slug of preset.slugs) {
        const hit = bySlug.get(slug);
        if (hit) chosen.push(hit);
      }
    }
    for (const p of catalog) {
      if (chosen.length >= 9) break;
      if (!chosen.some((c) => c.slug === p.slug)) chosen.push(p);
    }
    return chosen.slice(0, 9).map(toSlot);
  };

  let slots: SlotItem[] = buildDefaultSlots(presets[0]);
  if (presets[0]) {
    bgId = presets[0].bg;
    titleText = presets[0].title;
    if (titleInput) titleInput.value = titleText;
  }

  const getFormat = () => VISION_FORMATS.find((f) => f.id === formatId) ?? VISION_FORMATS[0];

  const loadImage = (src: string): Promise<HTMLImageElement> => {
    if (!imageCache.has(src)) {
      imageCache.set(
        src,
        new Promise((resolve, reject) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => {
            const dimCheck = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
            if (!dimCheck.ok) {
              imageCache.delete(src);
              reject(new Error(dimCheck.reason));
              return;
            }
            resolve(im);
          };
          im.onerror = (e) => {
            imageCache.delete(src);
            reject(e);
          };
          im.src = src;
        }),
      );
    }
    return imageCache.get(src)!;
  };

  const roundedRectPath = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    if (rad <= 0) {
      ctx.rect(x, y, w, h);
      ctx.closePath();
      return;
    }
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  };

  const drawSafeZoneOverlay = (ctx: CanvasRenderingContext2D, w: number, h: number, orientation: 'portrait' | 'landscape', isPaper: boolean) => {
    ctx.save();
    const ink = isPaper ? 'rgba(24,24,27,0.72)' : 'rgba(255,255,255,0.85)';
    const badgeBg = isPaper ? 'rgba(24,24,27,0.08)' : 'rgba(255,255,255,0.12)';
    if (orientation === 'portrait') {
      const clockY = h * 0.125;
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${Math.round(w * 0.032)}px "Inter Variable", system-ui, sans-serif`;
      ctx.fillText('Friday, January 1', w / 2, clockY - w * 0.085);
      ctx.font = `700 ${Math.round(w * 0.155)}px "Inter Variable", system-ui, sans-serif`;
      ctx.fillText('9:41', w / 2, clockY + w * 0.015);
      // Bottom indicator bar
      ctx.fillStyle = badgeBg;
      roundedRectPath(ctx, w * 0.34, h * 0.968, w * 0.32, Math.max(4, h * 0.005), 99);
      ctx.fill();
    } else {
      // Desktop taskbar + left icon zone guide
      const barH = Math.round(h * 0.055);
      ctx.fillStyle = badgeBg;
      ctx.fillRect(0, h - barH, w, barH);
      ctx.strokeStyle = isPaper ? 'rgba(24,24,27,0.22)' : 'rgba(255,255,255,0.24)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = Math.max(1.5, w * 0.0014);
      ctx.strokeRect(w * 0.015, h * 0.03, w * 0.09, h * 0.86);
      ctx.setLineDash([]);
      ctx.fillStyle = ink;
      ctx.font = `600 ${Math.round(h * 0.022)}px "Inter Variable", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('Desktop taskbar & icon zone (preview only)', w / 2, h - barH * 0.42);
    }
    ctx.restore();
  };

  interface BoardSnapshot {
    fmt: (typeof VISION_FORMATS)[number];
    tileCount: VisionLayoutCount;
    gapPx: number;
    radiusPx: number;
    bgId: VisionBgId;
    fontId: VisionFontId;
    titleText: string;
    slots: SlotItem[];
    preloaded?: Array<Promise<HTMLImageElement> | undefined>;
  }

  const takeBoardSnapshot = (captureCached = false): BoardSnapshot => {
    const active = slots.slice(0, tileCount).map((s) => ({ ...s }));
    return {
      fmt: getFormat(),
      tileCount,
      gapPx,
      radiusPx,
      bgId,
      fontId,
      titleText,
      slots: active,
      preloaded: captureCached ? active.map((s) => imageCache.get(s.src)) : undefined,
    };
  };

  /** `missing` lists the photos that did not load; an export with any of them draws nothing. */
  interface RenderResult {
    drawn: boolean;
    missing: string[];
  }

  const photosDidNotLoad = (missing: string[]) =>
    missing.length === 1 ? `“${missing[0]}” did not load.` : `${missing.length} photos did not load.`;

  const renderBoard = async (
    target: HTMLCanvasElement,
    targetW: number,
    targetH: number,
    isExport: boolean,
    snapshot?: BoardSnapshot,
  ): Promise<RenderResult> => {
    const seq = isExport ? renderSeq : ++renderSeq;
    const snap = snapshot ?? takeBoardSnapshot();
    const fmt = snap.fmt;
    const bgSpec = VISION_BACKGROUNDS[snap.bgId];
    const cleanTitle = sanitizeYearTitle(snap.titleText);
    const geom = computeVisionGridCells({
      width: targetW,
      height: targetH,
      count: snap.tileCount,
      gapPx: snap.gapPx,
      radiusPx: snap.radiusPx,
      hasTitle: Boolean(cleanTitle),
      clockSafePadding: fmt.orientation === 'portrait',
    });

    const fontSample = `${cleanTitle} A`;
    await Promise.all([
      document.fonts.load('400 80px "Instrument Serif"', fontSample),
      document.fonts.load('600 40px "Inter Variable"', fontSample),
    ]).catch(() => {});

    const activeSlots = snap.slots.slice(0, snap.tileCount);
    const loaded = await Promise.all(
      activeSlots.map((slot, idx) =>
        (isExport && snap.preloaded?.[idx]
          ? snap.preloaded[idx]!
          : loadImage(isExport ? slot.src : slot.thumb || slot.src))
          .catch(() => loadImage(slot.src))
          .catch(() => null),
      ),
    );
    if (!isExport && seq !== renderSeq) return { drawn: false, missing: [] };
    const missing = activeSlots.filter((_, i) => !loaded[i]).map((slot) => slot.title);
    if (isExport && missing.length) return { drawn: false, missing };

    target.width = targetW;
    target.height = targetH;
    const ctx = target.getContext('2d');
    if (!ctx) return { drawn: false, missing };

    ctx.fillStyle = bgSpec.hex;
    ctx.fillRect(0, 0, targetW, targetH);

    if (cleanTitle) {
      ctx.save();
      ctx.fillStyle = bgSpec.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font =
        snap.fontId === 'serif'
          ? `400 ${geom.titleAnchor.fontSize}px "Instrument Serif", Georgia, serif`
          : `700 ${Math.round(geom.titleAnchor.fontSize * 0.78)}px "Inter Variable", system-ui, sans-serif`;
      ctx.fillText(cleanTitle, geom.titleAnchor.x, geom.titleAnchor.y);
      ctx.restore();
    }

    for (let i = 0; i < geom.cells.length; i++) {
      const cell = geom.cells[i];
      const slot = activeSlots[i];
      const im = loaded[i];

      ctx.save();
      roundedRectPath(ctx, cell.x, cell.y, cell.w, cell.h, cell.radius);
      ctx.clip();
      ctx.fillStyle = slot?.color || '#1c1c20';
      ctx.fillRect(cell.x, cell.y, cell.w, cell.h);

      if (im && im.naturalWidth > 0 && im.naturalHeight > 0) {
        const crop = computeCoverCrop(im.naturalWidth, im.naturalHeight, cell.w, cell.h);
        ctx.drawImage(im, crop.sx, crop.sy, crop.sw, crop.sh, cell.x, cell.y, cell.w, cell.h);
      }
      ctx.restore();

      if (!isExport && i === selectedSlot) {
        ctx.save();
        roundedRectPath(ctx, cell.x + 2, cell.y + 2, cell.w - 4, cell.h - 4, Math.max(0, cell.radius - 2));
        ctx.strokeStyle = '#2997ff';
        ctx.lineWidth = Math.max(3, Math.round(Math.min(targetW, targetH) * 0.006));
        ctx.stroke();
        ctx.restore();
      }
    }

    if (!isExport && showSafeZone) {
      drawSafeZoneOverlay(ctx, targetW, targetH, fmt.orientation, snap.bgId === 'paper');
    }

    return { drawn: true, missing };
  };

  const syncUi = () => {
    const fmt = getFormat();
    formatBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vbFormat === formatId)));
    layoutBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.vbLayout) === tileCount)));
    bgBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vbBg === bgId)));
    fontBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vbFont === fontId)));
    if (gapOut) gapOut.textContent = `${gapPx} px`;
    if (radiusOut) radiusOut.textContent = `${radiusPx} px`;
    if (downloadBtn) downloadBtn.textContent = `Download PNG (${fmt.width}×${fmt.height})`;
    if (selectedSlot >= tileCount) selectedSlot = 0;
    const activeSlot = slots[selectedSlot];
    if (slotMetaEl) {
      slotMetaEl.textContent = `Tile ${selectedSlot + 1} of ${tileCount} selected${activeSlot ? ` · ${activeSlot.title}` : ''}`;
    }
  };

  const renderPreview = () => {
    if (!canvas) return;
    const fmt = getFormat();
    const k = Math.min(1, 1100 / Math.max(fmt.width, fmt.height));
    canvas.style.aspectRatio = `${fmt.width} / ${fmt.height}`;
    void renderBoard(canvas, Math.round(fmt.width * k), Math.round(fmt.height * k), false).then(({ drawn, missing }) => {
      if (!drawn || !statusEl || exporting) return;
      if (missing.length) {
        previewWarning = `${photosDidNotLoad(missing)} Check your connection or pick another photo.`;
        statusEl.textContent = previewWarning;
      } else if (previewWarning && statusEl.textContent === previewWarning) {
        previewWarning = '';
        statusEl.textContent = 'All photos loaded. Ready to download.';
      }
    });
  };

  const revokeSlotIfUpload = (idx: number) => {
    const prev = slots[idx];
    if (prev?.kind === 'upload') {
      imageCache.delete(prev.src);
      urlManager.revokeSlot(`slot-${idx}`);
    }
  };

  const revokeAllUploads = () => {
    for (let i = 0; i < slots.length; i++) {
      if (slots[i]?.kind === 'upload') imageCache.delete(slots[i].src);
    }
    urlManager.revokeAll();
  };

  const applyFiles = async (files: FileList | File[]) => {
    const valid: { file: File; safeName: string }[] = [];
    let firstReject = '';
    let rejectedCount = 0;
    for (const file of Array.from(files)) {
      const check = validateLocalImageFile(file);
      if (check.ok) valid.push({ file, safeName: check.safeName });
      else {
        rejectedCount++;
        if (!firstReject) firstReject = check.reason;
      }
    }
    if (!valid.length) {
      if (statusEl) statusEl.textContent = firstReject || 'Please select PNG, JPG, WebP, or AVIF image files (max 25 MB).';
      return;
    }
    let idx = selectedSlot;
    let added = 0;
    const epoch = boardEpoch;
    for (const { file, safeName } of valid) {
      if (epoch !== boardEpoch) break;
      const prevSlot = slots[idx];
      const slotKey = `slot-${idx}`;
      const url = urlManager.stage(file, slotKey);
      try {
        await loadImage(url);
        if (epoch !== boardEpoch) {
          urlManager.discard(url, slotKey);
          imageCache.delete(url);
          break;
        }
        urlManager.commit(url, slotKey);
        if (prevSlot?.kind === 'upload') imageCache.delete(prevSlot.src);
        slots[idx] = {
          kind: 'upload',
          src: url,
          thumb: url,
          title: safeName.replace(/\.[^.]+$/, ''),
          color: '#18181b',
        };
        added++;
        idx = (idx + 1) % tileCount;
      } catch (err) {
        urlManager.discard(url, slotKey);
        imageCache.delete(url);
        rejectedCount++;
        if (!firstReject) {
          firstReject = err instanceof Error ? err.message : 'Image failed dimension or decode check.';
        }
      }
    }
    if (epoch !== boardEpoch) return;
    selectedSlot = idx;
    if (statusEl) {
      if (!added) {
        statusEl.textContent = firstReject || 'Uploaded image failed validation.';
      } else {
        const skipNote = rejectedCount > 0 ? ` (${rejectedCount} skipped: ${firstReject})` : '';
        statusEl.textContent = `Added ${added} local photo${added > 1 ? 's' : ''}${skipNote} (stays 100% on your device).`;
      }
    }
    syncUi();
    renderPreview();
  };

  // Click or arrow-key navigate tiles directly on the preview canvas
  canvas?.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const fmt = getFormat();
    const geom = computeVisionGridCells({
      width: canvas.width,
      height: canvas.height,
      count: tileCount,
      gapPx,
      radiusPx,
      hasTitle: Boolean(sanitizeYearTitle(titleText)),
      clockSafePadding: fmt.orientation === 'portrait',
    });
    const hit = geom.cells.find((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
    if (hit) {
      selectedSlot = hit.index;
      syncUi();
      renderPreview();
    }
  });

  canvas?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      selectedSlot = (selectedSlot + 1) % tileCount;
      syncUi();
      renderPreview();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      selectedSlot = (selectedSlot - 1 + tileCount) % tileCount;
      syncUi();
      renderPreview();
    }
  });

  // Drag & drop local images onto the stage
  stageDrop?.addEventListener('dragover', (e) => {
    e.preventDefault();
    stageDrop.classList.add('is-dragover');
  });
  stageDrop?.addEventListener('dragleave', () => {
    stageDrop.classList.remove('is-dragover');
  });
  stageDrop?.addEventListener('drop', (e) => {
    e.preventDefault();
    stageDrop.classList.remove('is-dragover');
    if (e.dataTransfer?.files?.length) void applyFiles(e.dataTransfer.files);
  });

  uploadBtn?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', () => {
    if (fileInput.files?.length) void applyFiles(fileInput.files);
    fileInput.value = '';
  });

  formatBtns.forEach((b) =>
    b.addEventListener('click', () => {
      formatId = (b.dataset.vbFormat as VisionFormatId) || 'iphone';
      syncUi();
      renderPreview();
    }),
  );

  layoutBtns.forEach((b) =>
    b.addEventListener('click', () => {
      const n = Number(b.dataset.vbLayout);
      tileCount = n === 4 || n === 9 ? n : 6;
      syncUi();
      renderPreview();
    }),
  );

  bgBtns.forEach((b) =>
    b.addEventListener('click', () => {
      const next = b.dataset.vbBg as VisionBgId;
      if (next in VISION_BACKGROUNDS) {
        bgId = next;
        syncUi();
        renderPreview();
      }
    }),
  );

  fontBtns.forEach((b) =>
    b.addEventListener('click', () => {
      fontId = b.dataset.vbFont === 'sans' ? 'sans' : 'serif';
      syncUi();
      renderPreview();
    }),
  );

  gapInput?.addEventListener('input', () => {
    gapPx = clampGapPx(Number(gapInput.value));
    syncUi();
    renderPreview();
  });

  radiusInput?.addEventListener('input', () => {
    radiusPx = clampRadiusPx(Number(radiusInput.value));
    syncUi();
    renderPreview();
  });

  titleInput?.addEventListener('input', () => {
    titleText = titleInput.value;
    renderPreview();
  });

  safeZoneToggle?.addEventListener('change', () => {
    showSafeZone = safeZoneToggle.checked;
    renderPreview();
  });

  presetBtns.forEach((b) =>
    b.addEventListener('click', () => {
      const preset = presets.find((p) => p.id === b.dataset.vbPreset);
      if (!preset) return;
      boardEpoch++;
      presetBtns.forEach((other) => other.setAttribute('aria-pressed', String(other === b)));
      revokeAllUploads();
      slots = buildDefaultSlots(preset);
      bgId = preset.bg;
      titleText = preset.title;
      if (titleInput) titleInput.value = preset.title;
      selectedSlot = 0;
      if (statusEl) statusEl.textContent = `Loaded preset “${preset.label}”. Click any tile to replace it.`;
      syncUi();
      renderPreview();
    }),
  );

  shuffleBtn?.addEventListener('click', () => {
    boardEpoch++;
    const pool = [...catalog];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    revokeAllUploads();
    slots = pool.slice(0, 9).map(toSlot);
    presetBtns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    if (statusEl) statusEl.textContent = 'Shuffled curated PrettyScreens photos.';
    syncUi();
    renderPreview();
  });

  pickBtns.forEach((b) =>
    b.addEventListener('click', () => {
      const slug = b.dataset.vbPick || '';
      const photo = bySlug.get(slug);
      if (!photo) return;
      revokeSlotIfUpload(selectedSlot);
      slots[selectedSlot] = toSlot(photo);
      selectedSlot = (selectedSlot + 1) % tileCount;
      if (statusEl) statusEl.textContent = `Placed “${photo.title}”.`;
      syncUi();
      renderPreview();
    }),
  );

  downloadBtn?.addEventListener('click', async () => {
    if (exporting) return;
    const snap = takeBoardSnapshot(true);
    const fmt = snap.fmt;
    exporting = true;
    downloadBtn.disabled = true;
    downloadBtn.setAttribute('aria-busy', 'true');
    if (statusEl) statusEl.textContent = `Rendering full ${fmt.width}×${fmt.height} PNG…`;
    const off = document.createElement('canvas');
    try {
      await yieldToMain();
      const { drawn, missing } = await renderBoard(off, fmt.width, fmt.height, true, snap);
      if (missing.length) {
        if (statusEl) {
          statusEl.textContent = `Nothing was saved: ${photosDidNotLoad(missing)} Check your connection and try again, or pick another photo.`;
        }
        return;
      }
      if (!drawn) throw new Error('Export failed');
      const blob = await new Promise<Blob | null>((res) => off.toBlob(res, 'image/png'));
      if (!blob) throw new Error('Export failed');
      triggerSafeBlobDownload(blob, `prettyscreens-vision-board-2027-${fmt.width}x${fmt.height}.png`, 4000);
      trackHit('tool-vision-board', 'download', `${fmt.width}x${fmt.height}`);
      if (statusEl) statusEl.textContent = `Downloaded ${fmt.width}×${fmt.height} PNG — zero watermarks.`;
      win.whToast?.('Vision board PNG downloaded');
    } catch {
      if (statusEl) statusEl.textContent = 'Could not export PNG. Try again or pick another photo.';
    } finally {
      releaseCanvas(off);
      exporting = false;
      downloadBtn.disabled = false;
      downloadBtn.setAttribute('aria-busy', 'false');
    }
  });

  window.addEventListener('pagehide', () => {
    urlManager.revokeAll();
    revokePendingDownloadUrls();
  });

  syncUi();
  renderPreview();
}
