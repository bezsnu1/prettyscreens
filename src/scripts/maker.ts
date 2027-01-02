import { setToolWallpaper } from './tool-wallpaper';
// Wallpaper Maker 3.0 (components/Maker.astro). Everything runs locally in the browser; nothing is uploaded.
import { trackHit } from './shared';
import type { MakerDrawGeom, MakerGrad, MakerTextBox } from './maker-renderer';
import { createRetryingLoader } from '../lib/lazy-retry';

class RendererLoadError extends Error {}
let releaseRendererGrain: (() => void) | null = null;
const loadModule = createRetryingLoader(() => import('./maker-renderer'));
const loadRenderer = async () => {
  try {
    const m = await loadModule();
    releaseRendererGrain = m.releaseMakerGrain;
    return m.renderMakerCanvas;
  } catch {
    throw new RendererLoadError();
  }
};
import {
  clampCustomDim,
  clampFloat,
  clampInt,
  clampZoom,
  createDefaultMakerState,
  filterMakerSources,
  hexLuma,
  inferMakerSizeForSource,
  isDarkInk,
  isSoftCrop,
  nativeCropSize,
  MakerHistory,
  parseMakerState,
  resolveMakerInitialTab,
  sanitizeHex,
  sanitizeSavedDesignThumb,
  sanitizeSavedMakerState,
  SCALE_TO_FSIZE,
  serializeMakerHash,
  sizeGroupForSize,
  tyToPos,
  type MakerAlign,
  type MakerDesignState,
  type MakerFormat,
  type MakerGradType,
  type MakerPhotoFilter,
  type MakerScale,
  type MakerSizeGroup,
  type MakerStepTab,
} from '../lib/maker-state';
import {
  createObjectUrlManager,
  releaseCanvas,
  revokePendingDownloadUrls,
  triggerSafeBlobDownload,
  validateDecodedImageDimensions,
  validateLocalImageFile,
  yieldToMain,
} from '../lib/tool-hardening';

type Src = {
  slug: string;
  title: string;
  color: string;
  thumb: string;
  preview: string;
  full: string;
  o: string;
  w?: number;
  h?: number;
  cat?: string;
  k?: string;
  d?: 1;
  n?: 1;
};
type Grad = MakerGrad;
type SavedDesign = { id: string; savedAt: number; label: string; thumb: string; state: Partial<MakerDesignState> };
import type { IdeaMood } from '../lib/maker-inspiration';

const DESIGNS_KEY = 'wh_maker_designs_v1';
const MAX_SAVED_DESIGNS = 12;
const PHOTO_BATCH = 24;

const PRESET_INKS = new Set(['#ffffff', '#f3e9d8', '#e8c27a', '#f6b8c8', '#a8d4ff', '#151515']);

const app = document.querySelector<HTMLElement>('[data-mk-app]');
if (app) {
 if(app.dataset.defaultMode==='motivation' && document.readyState!=='complete') window.addEventListener('DOMContentLoaded',()=>init(app),{once:true});
 else init(app);
}

function init(app: HTMLElement) {
 const extension = (app as HTMLElement & {extension?:any}).extension;
 const storageKey=extension?.key || DESIGNS_KEY;
 const foreign = !extension && [location.search,location.hash.slice(1)].some(v=>new URLSearchParams(v).has('tp'));
  const inlineSources: Src[] = JSON.parse(app.dataset.sources || '[]');
  const totalCatalogue = Number(app.dataset.totalSources || inlineSources.length);
  const grads: Grad[] = JSON.parse(app.dataset.gradients || '[]');
  const allSources: Src[] = [...inlineSources];
  const bySlug = new Map(allSources.map((s) => [s.slug, s]));

  const form = document.getElementById('mk-form') as HTMLFormElement;
  const canvas = document.getElementById('mk-canvas') as HTMLCanvasElement & {
    autoSize: () => [number, number];
    firstPhoto: string;
  };
  const overlay = document.getElementById('mk-overlay')!;
  const safeGuides = document.getElementById('mk-safe-guides')!;
  const safeToggle = document.getElementById('mk-safe-toggle') as HTMLButtonElement;
  const outBadge = document.getElementById('mk-out-badge')!;
  const autoSubEl = document.getElementById('mk-auto-sub');
  const thirdsGrid = document.getElementById('mk-thirds-grid');
  const softWarnEl = document.getElementById('mk-soft-warn');
  const status = document.getElementById('mk-status')!;
  const dragHint = document.getElementById('mk-drag-hint')!;
  const dateEl = document.getElementById('mk-ov-date');
  if (dateEl) {
    try {
      dateEl.textContent = new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }).format(new Date());
    } catch {
      /* keep server fallback */
    }
  }

  const textEl = document.getElementById('mk-text') as HTMLTextAreaElement;
  const authorEl = form.elements.namedItem('author') as HTMLInputElement;
  const dimEl = form.elements.namedItem('dim') as HTMLInputElement;
  const blurEl = form.elements.namedItem('blur') as HTMLInputElement;
  const vigEl = form.elements.namedItem('vig') as HTMLInputElement;
  const grainEl = form.elements.namedItem('grain') as HTMLInputElement;
  const contrastEl = document.getElementById('mk-contrast') as HTMLInputElement;
  const satEl = document.getElementById('mk-sat') as HTMLInputElement;
  const fsizeEl = document.getElementById('mk-fsize') as HTMLInputElement;
  const topacityEl = document.getElementById('mk-topacity') as HTMLInputElement;
  const twidthEl = document.getElementById('mk-twidth') as HTMLInputElement;
  const inkCustomEl = document.getElementById('mk-ink-custom') as HTMLInputElement;
  const inkCustomWrap = document.getElementById('mk-ink-custom-wrap')!;
  const zoomEl = document.getElementById('mk-zoom') as HTMLInputElement;
  const c1El = document.getElementById('mk-c1') as HTMLInputElement;
  const c2El = document.getElementById('mk-c2') as HTMLInputElement;
  const angleEl = document.getElementById('mk-angle') as HTMLInputElement;
  const angleWrap = document.getElementById('mk-angle-wrap')!;
  const cwEl = document.getElementById('mk-cw') as HTMLInputElement;
  const chEl = document.getElementById('mk-ch') as HTMLInputElement;
  const customSwatch = document.getElementById('mk-custom-swatch') as HTMLButtonElement | null;
  const cropBar = document.getElementById('mk-crop-bar')!;
  const dropzone = document.getElementById('mk-dropzone');
  const photoGrid = document.getElementById('mk-photo-grid') as HTMLElement & {
    sortByFit: (photos: Src[], targetW: number, targetH: number) => Src[];
  };
  const photoSearchEl = document.getElementById('mk-photo-q') as HTMLInputElement;
  const photoEmptyEl = document.getElementById('mk-photo-empty')!;
  const moreBtn = document.getElementById('mk-more') as HTMLButtonElement | null;
  const undoBtn = document.getElementById('mk-undo') as HTMLButtonElement;
  const redoBtn = document.getElementById('mk-redo') as HTMLButtonElement;
  const savedWrap = document.getElementById('mk-saved-wrap')!;
  const savedListEl = document.getElementById('mk-saved-list')!;
  const savedCountEl = document.getElementById('mk-saved-count')!;

  const dimOut = document.getElementById('mk-dim-out')!;
  const blurOut = document.getElementById('mk-blur-out')!;
  const vigOut = document.getElementById('mk-vig-out')!;
  const grainOut = document.getElementById('mk-grain-out')!;
  const contrastOut = document.getElementById('mk-contrast-out')!;
  const satOut = document.getElementById('mk-sat-out')!;
  const fsizeOut = document.getElementById('mk-fsize-out')!;
  const topacityOut = document.getElementById('mk-topacity-out')!;
  const twidthOut = document.getElementById('mk-twidth-out')!;
  const zoomOut = document.getElementById('mk-zoom-out')!;
  const angleOut = document.getElementById('mk-angle-out')!;

  const defaultBg = canvas.firstPhoto || allSources[0]?.slug || 'g-night';
  const defaults = { text: app.dataset.defaultText || '', author: app.dataset.defaultAuthor || '' };
  const st: MakerDesignState = createDefaultMakerState(defaultBg, defaults.text, defaults.author);

  let myPhoto: HTMLImageElement | null = null;
  let actionEpoch = 0;
  let uploadSeq = 0;
  let pendingUploadImg: HTMLImageElement | null = null;
  const urlManager = createObjectUrlManager();
  const cancelPendingUpload = () => {
    if (!pendingUploadImg) return;
    pendingUploadImg.onload = null;
    pendingUploadImg.onerror = null;
    pendingUploadImg.src = '';
    pendingUploadImg = null;
  };
  let activePreset = '';
  let mockupMode = 'clean';
  let showSafeZones = false;
  let activeMood: IdeaMood = 'all';
  let photoFilter: MakerPhotoFilter = 'all';
  let photoQuery = '';
  let photoLimit = inlineSources.length;
  let catalogueComplete = allSources.length >= totalCatalogue;

  // Capture Astro scoped CSS attribute once so dynamically created tiles/cards inherit scoping.
  const astroCid = (() => {
    const sample = photoGrid.firstElementChild;
    return sample ? sample.getAttributeNames().filter((a) => a.startsWith('data-astro-cid')) : [];
  })();
  const stampScope = (...els: Element[]) => {
    for (const el of els) for (const at of astroCid) el.setAttribute(at, '');
  };

  // ---------- history (Undo / Redo)
  let hist = new MakerHistory<MakerDesignState, HTMLImageElement>(st, 40);
  let historyTimer = 0;
  const syncHistoryBtns = () => {
    undoBtn.disabled = !hist.canUndo();
    redoBtn.disabled = !hist.canRedo();
  };
  const commitHistoryNow = () => {
    clearTimeout(historyTimer);
    historyTimer = 0;
    // Only the history keeps an upload that the current design no longer shows.
    if (st.bg !== 'mine') myPhoto = null;
    hist.push({ ...st }, myPhoto);
    syncHistoryBtns();
  };
  const scheduleHistory = () => {
    clearTimeout(historyTimer);
    historyTimer = window.setTimeout(commitHistoryNow, 260);
  };

  // ---------- images
  const cache = new Map<string, Promise<HTMLImageElement>>();
  const loadImg = (src: string) => {
    if (!cache.has(src))
      cache.set(
        src,
        new Promise((res, rej) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.decoding = 'async';
          im.onload = () => res(im);
          im.onerror = (err) => {
            cache.delete(src);
            rej(err);
          };
          im.src = src;
        }),
      );
    return cache.get(src)!;
  };
  const photoFor = async (
    full: boolean,
    s: MakerDesignState = st,
    localPhoto: HTMLImageElement | null = myPhoto,
  ): Promise<HTMLImageElement | null> => {
    if (s.bg === 'mine') return localPhoto;
    const src = bySlug.get(s.bg);
    if (!src) return null;
    try {
      return await loadImg(full ? src.full : src.preview);
    } catch {
      return null;
    }
  };

  // ---------- sizes
  const isPhoneViewport = () => window.innerWidth < window.innerHeight || window.matchMedia('(max-width: 820px)').matches;
  const autoSize = canvas.autoSize;
  const sizeOf = (v: string, s: MakerDesignState = st): [number, number] => {
    if (v === 'auto') return autoSize();
    if (v === 'custom') return [clampCustomDim(s.cw, 1920), clampCustomDim(s.ch, 1080)];
    const [w, h] = v.split('x').map(Number);
    return [clampCustomDim(w, 1920), clampCustomDim(h, 1080)];
  };

  const isPhotoBg = (s: MakerDesignState = st) => s.bg === 'mine' || bySlug.has(s.bg);

  // ---------- draw (delegated to lazy-loaded maker-renderer chunk)
  let token = 0;
  let lastGeom: MakerDrawGeom = { W: 1, H: 1, ex: 0, ey: 0 };
  let lastTextBox: MakerTextBox | null = null;
  let activeSnap = { x: false, y: false };

  const retry = document.getElementById('mk-retry') as HTMLButtonElement;
  let errorText = '';
  let retryFocused = false;
  const showError = (kind: 'renderer' | 'preview' | 'render', message: string) => {
    status.dataset.error = kind;
    status.textContent = errorText = message;
    retry.hidden = false;
  };
  const clearError = () => {
    if (!status.dataset.error) return;
    if (status.textContent === errorText) status.textContent = '';
    delete status.dataset.error;
    // Disabling a focused button can move focus to the document body.
    if (document.activeElement === retry || (retryFocused && document.activeElement === document.body)) {
      document.getElementById('mk-download')?.focus();
    }
    retry.hidden = true;
  };

  const draw = async (
    W: number,
    H: number,
    c: HTMLCanvasElement,
    full: boolean,
    s: MakerDesignState = st,
    localPhoto: HTMLImageElement | null = myPhoto,
  ) => {
    const my = full ? token : ++token;
    const epoch=actionEpoch;
    const isPreviewCanvas = c === canvas;
    if (!full && isPreviewCanvas) {
      const current = bySlug.get(s.bg);
      canvas.style.background = current ? 'url("' + current.thumb + '") center / cover' : '';
    }
    const needsPhoto = isPhotoBg(s);
    const [photo, renderCanvas] = await Promise.all([
      needsPhoto ? photoFor(full || !!extension?.active(), s, localPhoto) : Promise.resolve(null),
      loadRenderer(),
    ]);
    if (needsPhoto && !photo) {
      if (full) throw new Error('Original unavailable');
      if (my === token) {
        c.width = W;
        c.height = H;
        showError('preview', 'Preview unavailable. Choose another photo or try again.');
        canvas.style.background = '';
      }
      return;
    }
    if (!full && my !== token) return;
    if (!full && isPreviewCanvas) canvas.style.background = '';
    if(extension?.active()) await extension.ready(`${s.text || ''} ${s.author || ''}`);
    if(!full && (my!==token||extension&&epoch!==actionEpoch))return;
    const res = await renderCanvas({
      layer:extension?.active()?extension.paint:undefined,
      canvas: c,
      W,
      H,
      full,
      isPreviewCanvas,
      state: s,
      photo,
      bgColor: bySlug.get(s.bg)?.color || '#111',
      grads,
      inkIsDark: isDarkInk(s.ink),
      activeSnap,
      isCurrent: () => my === token,
    });
    if (isPreviewCanvas && !res.aborted && my === token) {
      clearError();
      lastGeom = res.geom;
      lastTextBox = res.textBox;
    }
  };

  let afterRender = () => {};
  const updateOutBadge = () => {
    const [w, h] = sizeOf(st.size);
    outBadge.textContent = `${w} × ${h} · ${st.fmt.toUpperCase()} ▾`;
    if (autoSubEl) {
      const [aw, ah] = autoSize();
      autoSubEl.textContent = `${aw}×${ah}`;
    }
    if (softWarnEl) {
      let srcW = 0;
      let srcH = 0;
      if (st.bg === 'mine' && myPhoto) {
        srcW = myPhoto.naturalWidth;
        srcH = myPhoto.naturalHeight;
      } else {
        const s = bySlug.get(st.bg);
        if (s?.w && s?.h) {
          srcW = s.w;
          srcH = s.h;
        }
      }
      softWarnEl.hidden = !isSoftCrop(w, h, srcW, srcH, st.zoom);
      if (!softWarnEl.hidden) {
        const scale = Math.max(w / srcW, h / srcH) * st.zoom / 100;
        const suggested = nativeCropSize(w,h,srcW,srcH,st.zoom);
        document.getElementById('mk-scale-note')!.textContent = 'This crop enlarges the photo ' + scale.toFixed(1) + '×. Detail may look soft.';
        const fit = document.getElementById('mk-fit-native') as HTMLButtonElement;
        fit.hidden = !suggested;
        if (suggested) {
          fit.textContent = 'Avoid enlargement · Use ' + suggested.join(' × ');
          fit.onclick = () => {
            [st.cw, st.ch] = suggested;
            st.size = 'custom';
            activePreset = '';
            sync();
            commitHistoryNow();
            schedule(false);
            outBadge.focus();
          };
        }
      }
    }
  };

  const render = async () => {
    const [w, h] = sizeOf(st.size);
    if (extension?.size(w, h) === false) {
      token++; // Ignore in-flight previews while Studio asks for shorter text.
      return;
    }
    const k = extension?.active()?1:Math.min(1, 1600 / Math.max(w, h));
    canvas.style.aspectRatio = `${w} / ${h}`;
    overlay.dataset.orient = h >= w ? 'portrait' : 'landscape';
    updateOutBadge();
    const job = draw(Math.round(w * k), Math.round(h * k), canvas, false);
    const mine = token; // draw increments the preview token before its first await.
    try {
      await job;
    } catch (error) {
      if (mine !== token) return;
      if (error instanceof RendererLoadError) {
        showError('renderer', 'Preview could not load. Check your connection and try again. If it still fails, reload the page.');
      } else {
        showError('render', 'Could not draw the preview. Try again.');
      }
      return;
    }
    if (mine !== token) return;
    const pannable = isPhotoBg() && (lastGeom.ex > 2 || lastGeom.ey > 2);
    const hasText = Boolean(st.text.trim());
    canvas.classList.toggle('mk-pannable', pannable);
    if (hasText) dragHint.textContent = 'Drag text';
    else dragHint.textContent = 'Drag photo';
    dragHint.hidden = !(pannable || hasText) || hintShown;
    afterRender();
  };

  retry.addEventListener('click', async () => {
    retryFocused = document.activeElement === retry;
    retry.disabled = true;
    try {
      await render();
    } finally {
      retry.disabled = false;
      if (!retry.hidden && retryFocused && document.activeElement === document.body) retry.focus();
      retryFocused = false;
    }
  });
  window.addEventListener('online', () => {
    if (status.dataset.error === 'renderer' || status.dataset.error === 'preview') void render();
  });

  let hintShown = false;
  let timer = 0;
  // False while a link waits for the full photo list. Writing the address then would erase that link.
  let started = false;
  const writeHash = () => {
    if (!started) return;
    const hashStr = extension?extension.hash(serializeMakerHash({...st,text:'',author:''})):serializeMakerHash(st);
    const q = new URLSearchParams(location.search);
    q.delete('tp');
    q.delete('bg');
    q.delete('text');
    q.delete('author');
    q.delete('tone');
    q.delete('font');
    q.delete('ink');
    q.delete('remix');
    const qs = q.toString();
    history.replaceState(extension?{draft:{text:st.text,author:st.author,hash:hashStr}}:null, '', `${location.pathname}${qs ? `?${qs}` : ''}${hashStr ? `#${hashStr}` : ''}`);
  };
  /** The address bar of the quote maker leaves the words out, so a copied link has to add them. */
  const shareLink = () => {
    if (!extension || !started) return location.href;
    const p = new URLSearchParams(extension.hash(serializeMakerHash(st)));
    if (!p.has('t')) p.set('t', ''); // without it the link would open with the example quote
    return `${location.href.split('#')[0]}#${p}`;
  };
  const schedule = (recordHistory = true) => {
    if (!started) return;
    extension?.invalidate();
    actionEpoch++;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      render();
      writeHash();
    }, extension?120:45);
    if (recordHistory) scheduleHistory();
  };

  const okBg = (v: string) => bySlug.has(v) || grads.some((g) => g.id === v) || v === 'custom' || v === 'remix';

  // ---------- UI sync & tabs
  const press = (sel: string, attr: string, val: string) =>
    app.querySelectorAll<HTMLElement>(sel).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)));

  const showStepTab = (step: MakerStepTab) => {
    const help = {
      photo: 'Choose a photo, a color or your own image.',
      size: 'Choose your screen size. Drag the photo to frame it.',
      look: 'Change the light and color. Undo restores the previous edit.',
      text: 'Write a line, then drag it into place on the preview.',
    };
    document.getElementById('mk-guidance')!.textContent = help[step];
    if (step === 'photo') refreshPhotoGrid();
    app.querySelectorAll<HTMLElement>('[data-step-tab]').forEach((t) =>
      t.setAttribute('aria-selected', String(t.dataset.stepTab === step)),
    );
    app.querySelectorAll<HTMLElement>('[data-step-panel]').forEach((p) => {
      p.hidden = p.dataset.stepPanel !== step;
    });
  };

  const showSizeGroup = (group: MakerSizeGroup) => {
    app.querySelectorAll<HTMLElement>('[data-size-group]').forEach((t) =>
      t.setAttribute('aria-selected', String(t.dataset.sizeGroup === group)),
    );
    app.querySelectorAll<HTMLElement>('[data-size-panel]').forEach((p) => {
      p.hidden = p.dataset.sizePanel !== group;
    });
  };

  const showBgSubTab = (tab: string) => {
    app.querySelectorAll<HTMLElement>('[data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === tab)));
    app.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== tab));
  };

  const syncPosGrid = () => {
    let bestId = '';
    let bestDist = 0.085;
    app.querySelectorAll<HTMLElement>('[data-grid-pos]').forEach((cell) => {
      const gx = Number(cell.dataset.tx);
      const gy = Number(cell.dataset.ty);
      const dist = Math.hypot(st.tx - gx, st.ty - gy);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = cell.dataset.gridPos || '';
      }
    });
    press('[data-grid-pos]', 'data-grid-pos', bestId);
  };

  const sync = () => {
    textEl.value = st.text;
    authorEl.value = st.author;
    dimEl.value = String(st.dim);
    blurEl.value = String(st.blur);
    vigEl.value = String(st.vig);
    grainEl.value = String(st.grain);
    contrastEl.value = String(st.contrast);
    satEl.value = String(st.sat);
    fsizeEl.value = String(st.fsize);
    topacityEl.value = String(st.topacity);
    twidthEl.value = String(st.twidth);
    inkCustomEl.value = st.ink;
    zoomEl.value = String(st.zoom);
    c1El.value = st.c1;
    c2El.value = st.c2;
    angleEl.value = String(st.ang);
    cwEl.value = String(st.cw);
    chEl.value = String(st.ch);

    dimOut.textContent = `${st.dim}%`;
    blurOut.textContent = String(st.blur);
    vigOut.textContent = `${st.vig}%`;
    grainOut.textContent = `${st.grain}%`;
    contrastOut.textContent = `${st.contrast}%`;
    satOut.textContent = `${st.sat}%`;
    fsizeOut.textContent = `${st.fsize}%`;
    topacityOut.textContent = `${st.topacity}%`;
    twidthOut.textContent = `${st.twidth}%`;
    zoomOut.textContent = `${st.zoom}%`;
    angleOut.textContent = `${st.ang}°`;

    if (customSwatch) {
      customSwatch.style.background =
        st.gtype === 'radial'
          ? `radial-gradient(circle at 50% 42%,${st.c1},${st.c2})`
          : `linear-gradient(${st.ang}deg,${st.c1},${st.c2})`;
    }
    angleWrap.hidden = st.gtype === 'radial';
    if (st.size !== 'auto') {
      showSizeGroup(sizeGroupForSize(st.size, isPhoneViewport()));
    }
    cropBar.hidden = !isPhotoBg();

    const isCustomInk = !PRESET_INKS.has(st.ink.toLowerCase());
    inkCustomWrap.classList.toggle('mk-ink-active', isCustomInk);
    inkCustomWrap.style.background = isCustomInk ? st.ink : '';
    inkCustomWrap.style.color = isCustomInk ? (hexLuma(st.ink) > 140 ? '#111' : '#fff') : '';

    const wallpaper = bySlug.get(st.bg);
    setToolWallpaper(wallpaper?.slug, wallpaper?.o === 'portrait');
    press('[data-bg]', 'data-bg', st.bg);
    press('[data-gtype]', 'data-gtype', st.gtype);
    press('[data-font]', 'data-font', st.font);
    press('[data-scale]', 'data-scale', st.scale);
    press('[data-align]', 'data-align', st.align);
    press('[data-tback]', 'data-tback', st.tback);
    press('[data-ink]', 'data-ink', st.ink.toLowerCase());
    press('[data-grade]', 'data-grade', st.grade);
    press('[data-size]', 'data-size', st.size);
    press('[data-fmt]', 'data-fmt', st.fmt);
    press('[data-preset]', 'data-preset', activePreset);
    press('button[data-mockup]', 'data-mockup', mockupMode);
    press('[data-pfilter]', 'data-pfilter', photoFilter);
    press('[data-mood]', 'data-mood', activeMood);
    syncPosGrid();
    updateOutBadge();

    const chosen = photoGrid.querySelector<HTMLElement>(`[data-bg="${CSS.escape(st.bg)}"]`);
    if (chosen?.hidden) chosen.hidden = false;
  };

  const pickInk = () => {
    const lightCustom = st.bg === 'custom' && (hexLuma(st.c1) + hexLuma(st.c2)) / 2 > 175;
    if (st.bg === 'paper' || lightCustom || ['g-linen', 'g-sage', 'g-peach', 'g-mocha', 'g-rose'].includes(st.bg)) {
      if (st.ink === '#ffffff' || st.ink === '#f3e9d8') st.ink = '#151515';
    } else if (st.ink === '#151515') {
      st.ink = '#ffffff';
    }
  };

  // ---------- photo catalogue loading, search & filtering
  const ensureTile = (s: Src): HTMLButtonElement => {
    let btn = photoGrid.querySelector<HTMLButtonElement>(`[data-bg="${CSS.escape(s.slug)}"]`);
    if (btn) return btn;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mk-bg';
    btn.dataset.bg = s.slug;
    btn.title = s.title;
    btn.style.background = s.color;
    btn.setAttribute('aria-pressed', String(st.bg === s.slug));
    const im = new Image(120, 120);
    im.alt = '';
    im.loading = 'lazy';
    im.decoding = 'async';
    im.src = s.thumb;
    const name = document.createElement('span');
    name.className = 'sr-only';
    name.textContent = s.title;
    stampScope(btn, im, name);
    btn.append(im, name);
    photoGrid.appendChild(btn);
    return btn;
  };

  let allLoaded: Promise<boolean> | null = null;
  const loadAll = () =>
    (allLoaded ||= fetch('/maker-sources.json')
      .then((r) => (r.ok ? (r.json() as Promise<Src[]>) : Promise.reject()))
      .then((list) => {
        for (const s of list) {
          if (!bySlug.has(s.slug)) {
            bySlug.set(s.slug, s);
            allSources.push(s);
          } else {
            Object.assign(bySlug.get(s.slug)!, s);
          }
        }
        catalogueComplete = true;
        return true;
      })
      .catch(() => {
        allLoaded = null;
        status.textContent = 'More pictures could not be loaded. Check your connection and try again.';
        return false;
      }));

  const refreshPhotoGrid = () => {
    photoType.value = photoFilter;
    const matched = filterMakerSources(allSources, photoQuery, photoFilter);
    photoGrid.sortByFit(matched, ...sizeOf(st.size));
    const matchedSet = new Set(matched.slice(0, photoLimit).map((s) => s.slug));
    matched.slice(0, photoLimit).forEach((source, i) => {
      const tile = ensureTile(source);
      if (photoGrid.children[i] !== tile) photoGrid.insertBefore(tile, photoGrid.children[i] || null);
    });
    if (!photoQuery && photoFilter === 'all' && bySlug.has(st.bg) && !matchedSet.has(st.bg)) {
      const selectedTile = ensureTile(bySlug.get(st.bg)!);
      if (selectedTile !== photoGrid.firstElementChild) photoGrid.prepend(selectedTile);
    }

    photoGrid.querySelectorAll<HTMLElement>('[data-bg]').forEach((btn) => {
      const slug = btn.dataset.bg || '';
      const keepSelected = !photoQuery && photoFilter === 'all' && slug === st.bg;
      btn.hidden = !(matchedSet.has(slug) || keepSelected);
      btn.setAttribute('aria-pressed', String(slug === st.bg));
    });

    photoEmptyEl.hidden = matched.length > 0;
    if (moreBtn) {
      const remaining = matched.length - Math.min(matched.length, photoLimit);
      if (remaining > 0) {
        moreBtn.hidden = false;
        moreBtn.textContent = `Show more pictures (${remaining} left)`;
      } else if (!catalogueComplete && !photoQuery && photoFilter === 'all') {
        moreBtn.hidden = false;
        moreBtn.textContent = `Browse all ${totalCatalogue} photos`;
      } else {
        moreBtn.hidden = true;
      }
    }
  };

  const photoType = document.getElementById('mk-photo-type') as HTMLSelectElement;
  photoType.addEventListener('change', () => {
    const filter = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-pfilter]'))
      .find(button => button.dataset.pfilter === photoType.value);
    filter?.click();
  });
  let searchTimer = 0;
  let filterSeq = 0;
  photoSearchEl.addEventListener('input', () => {
    clearTimeout(searchTimer);
    const seq = ++filterSeq;
    searchTimer = window.setTimeout(async () => {
      photoQuery = photoSearchEl.value;
      photoLimit = PHOTO_BATCH;
      if (!catalogueComplete && photoQuery.trim()) await loadAll();
      if (seq !== filterSeq) return;
      refreshPhotoGrid();
    }, 120);
  });

  app.querySelectorAll<HTMLElement>('[data-pfilter]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const seq = ++filterSeq;
      photoFilter = (btn.dataset.pfilter as MakerPhotoFilter) || 'all';
      photoLimit = photoFilter === 'all' && !photoQuery.trim() ? Math.max(photoLimit, inlineSources.length) : PHOTO_BATCH;
      press('[data-pfilter]', 'data-pfilter', photoFilter);
      if (!catalogueComplete && photoFilter !== 'all') await loadAll();
      if (seq !== filterSeq) return;
      refreshPhotoGrid();
    });
  });

  moreBtn?.addEventListener('click', async () => {
    const seq = ++filterSeq;
    if (!catalogueComplete) {
      if (!(await loadAll())) return;
    }
    if (seq !== filterSeq) return;
    photoLimit += PHOTO_BATCH * 2;
    refreshPhotoGrid();
  });

  // Keep the mock screen separate from the labels on the preview buttons.
  // ---------- screen mockup overlay & safe-zone toggle
  app.querySelectorAll<HTMLElement>('button[data-mockup]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mockupMode = btn.dataset.mockup || 'clean';
      overlay.dataset.mockup = mockupMode;
      press('button[data-mockup]', 'data-mockup', mockupMode);
    });
  });

  safeToggle.addEventListener('click', () => {
    showSafeZones = !showSafeZones;
    safeToggle.setAttribute('aria-pressed', String(showSafeZones));
    safeGuides.hidden = !showSafeZones;
  });

  // ---------- 6 quick starter presets (Dopamine, Quiet Focus, Editorial Calm, Stoic Lock, AMOLED Pure, Clean Photo)
  const loadInspiration = async () => {
    try {
      return await import('../lib/maker-inspiration');
    } catch {
      status.textContent = 'Could not load suggestions. Check your connection and try again.';
      return null;
    }
  };
  const applyPreset = async (id: string) => {
    if(extension?.active())return;
    const myEpoch = ++actionEpoch;
    const inspiration = await loadInspiration();
    if (!inspiration || myEpoch !== actionEpoch) return;
    activePreset = id;
    const firstPhoto = isPhotoBg() && st.bg !== 'mine' ? st.bg : defaultBg;
    inspiration.applyStarter(st, id, firstPhoto);
    showBgSubTab(bySlug.has(st.bg) ? 'photos' : 'colors');
    sync();
    commitHistoryNow();
    schedule(false);
  };

  app.querySelectorAll<HTMLElement>('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => applyPreset(btn.dataset.preset || ''));
  });

  // ---------- 4-tab inspector navigation, size groups & sub-tabs
  app.querySelectorAll<HTMLElement>('[data-step-tab]').forEach((t) =>
    t.addEventListener('click', () => showStepTab((t.dataset.stepTab as MakerStepTab) || 'photo')),
  );
  app.querySelectorAll<HTMLElement>('[data-tab]').forEach((t) => t.addEventListener('click', () => showBgSubTab(t.dataset.tab!)));
  app.querySelectorAll<HTMLElement>('[data-size-group]').forEach((t) =>
    t.addEventListener('click', () => {
      const grp = (t.dataset.sizeGroup as MakerSizeGroup) || 'desktop';
      showSizeGroup(grp);
      if (grp === 'custom' && st.size !== 'custom') {
        activePreset = '';
        st.size = 'custom';
        st.ox = st.oy = 0;
        sync();
        commitHistoryNow();
        schedule(false);
      }
    }),
  );
  outBadge.addEventListener('click', () => {
    showStepTab('size');
    document.getElementById('mk-tab-size')?.focus();
  });
  document.getElementById('mk-open-file')?.addEventListener('click', () => document.getElementById('mk-file')?.click());
  const frame = document.getElementById('mk-wrap');
  frame?.addEventListener('dragover', (e) => {
    e.preventDefault();
    frame.classList.add('mk-drop-active');
  });
  frame?.addEventListener('dragleave', () => frame.classList.remove('mk-drop-active'));
  frame?.addEventListener('drop', (e) => {
    e.preventDefault();
    frame.classList.remove('mk-drop-active');
    const file = e.dataTransfer?.files[0];
    if (file) loadLocalFile(file);
  });

  // ---------- background selection, custom gradient, zoom & center crop
  app.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-bg]');
    if (!b) return;
    activePreset = '';
    st.bg = b.dataset.bg!;
    st.ox = st.oy = 0;
    st.zoom = 100;
    pickInk();
    sync();
    commitHistoryNow();
    schedule(false);
  });

  const onCustomColor = () => {
    activePreset = '';
    st.c1 = sanitizeHex(c1El.value, st.c1);
    st.c2 = sanitizeHex(c2El.value, st.c2);
    st.ang = clampInt(angleEl.value, 0, 360, st.ang);
    st.bg = 'custom';
    pickInk();
    sync();
    schedule(true);
  };
  c1El.addEventListener('input', onCustomColor);
  c2El.addEventListener('input', onCustomColor);
  angleEl.addEventListener('input', onCustomColor);

  app.querySelectorAll<HTMLElement>('[data-gtype]').forEach((b) =>
    b.addEventListener('click', () => {
      activePreset = '';
      st.gtype = (b.dataset.gtype as MakerGradType) || 'linear';
      st.bg = 'custom';
      sync();
      commitHistoryNow();
      schedule(false);
    }),
  );

  zoomEl.addEventListener('input', () => {
    activePreset = '';
    st.zoom = clampZoom(zoomEl.value);
    zoomOut.textContent = `${st.zoom}%`;
    schedule(true);
  });
  document.getElementById('mk-center-crop')?.addEventListener('click', () => {
    st.zoom = 100;
    st.ox = 0;
    st.oy = 0;
    sync();
    commitHistoryNow();
    schedule(false);
  });

  // ---------- 3×3 text position grid & center button
  app.querySelectorAll<HTMLElement>('[data-grid-pos]').forEach((cell) => {
    cell.addEventListener('click', () => {
      activePreset = '';
      st.tx = clampFloat(cell.dataset.tx, 0.08, 0.92, 0.5);
      st.ty = clampFloat(cell.dataset.ty, 0.12, 0.88, 0.5);
      st.pos = tyToPos(st.ty);
      const al = cell.dataset.gridAlign as MakerAlign | undefined;
      if (al) st.align = al;
      sync();
      commitHistoryNow();
      schedule(false);
    });
  });

  document.getElementById('mk-center-text')?.addEventListener('click', () => {
    activePreset = '';
    st.tx = 0.5;
    st.ty = 0.5;
    st.pos = 'middle';
    st.align = 'center';
    sync();
    commitHistoryNow();
    schedule(false);
  });

  // ---------- button bindings for text, look, export
  const bindBtn = <K extends 'font' | 'align' | 'tback' | 'ink' | 'grade' | 'size' | 'fmt'>(attr: string, key: K) => {
    app.querySelectorAll<HTMLElement>(`[data-${attr}]`).forEach((b) =>
      b.addEventListener('click', () => {
        activePreset = '';
        st[key] = b.getAttribute(`data-${attr}`) as MakerDesignState[K];
        if (key === 'size') st.ox = st.oy = 0;
        sync();
        commitHistoryNow();
        schedule(false);
      }),
    );
  };
  bindBtn('font', 'font');
  bindBtn('align', 'align');
  bindBtn('tback', 'tback');
  bindBtn('ink', 'ink');
  bindBtn('grade', 'grade');
  document.getElementById('mk-restore-look')?.addEventListener('click', () => {
    Object.assign(st, {grade:'none', dim:0, blur:0, vig:0, grain:0, contrast:100, sat:100});
    activePreset = '';
    sync();
    commitHistoryNow();
    schedule(false);
  });
  bindBtn('size', 'size');
  bindBtn('fmt', 'fmt');

  app.querySelectorAll<HTMLElement>('[data-scale]').forEach((b) =>
    b.addEventListener('click', () => {
      activePreset = '';
      const sc = (b.dataset.scale as MakerScale) || 'm';
      st.scale = sc;
      st.fsize = SCALE_TO_FSIZE[sc];
      sync();
      commitHistoryNow();
      schedule(false);
    }),
  );

  inkCustomEl.addEventListener('input', () => {
    activePreset = '';
    st.ink = sanitizeHex(inkCustomEl.value, st.ink);
    sync();
    schedule(true);
  });

  form.addEventListener('input', (e) => {
    const target = e.target as HTMLElement;
    if (
      target === photoSearchEl ||
      target === c1El ||
      target === c2El ||
      target === angleEl ||
      target === zoomEl ||
      target === inkCustomEl
    )
      return;
    activePreset = '';
    st.text = extension?textEl.value.normalize('NFC'):textEl.value.slice(0, 160);
    st.author = extension?authorEl.value.normalize('NFC'):authorEl.value.slice(0, 40);
    st.dim = clampInt(dimEl.value, 0, 80, 25);
    st.blur = clampInt(blurEl.value, 0, 24, 0);
    st.vig = clampInt(vigEl.value, 0, 80, 0);
    st.grain = clampInt(grainEl.value, 0, 60, 0);
    st.contrast = clampInt(contrastEl.value, 70, 140, 100);
    st.sat = clampInt(satEl.value, 0, 160, 100);
    st.fsize = clampInt(fsizeEl.value, 60, 160, 100);
    st.topacity = clampInt(topacityEl.value, 30, 100, 100);
    st.twidth = clampInt(twidthEl.value, 40, 92, 76);

    if (target === fsizeEl) {
      st.scale = st.fsize <= 85 ? 's' : st.fsize <= 112 ? 'm' : st.fsize <= 136 ? 'l' : 'xl';
      press('[data-scale]', 'data-scale', st.scale);
    }
    if (target === cwEl || target === chEl) {
      const wRaw = Number(cwEl.value);
      const hRaw = Number(chEl.value);
      if (Number.isFinite(wRaw) && wRaw >= 480) st.cw = clampCustomDim(wRaw, st.cw);
      if (Number.isFinite(hRaw) && hRaw >= 480) st.ch = clampCustomDim(hRaw, st.ch);
    }

    dimOut.textContent = `${st.dim}%`;
    blurOut.textContent = String(st.blur);
    vigOut.textContent = `${st.vig}%`;
    grainOut.textContent = `${st.grain}%`;
    contrastOut.textContent = `${st.contrast}%`;
    satOut.textContent = `${st.sat}%`;
    fsizeOut.textContent = `${st.fsize}%`;
    topacityOut.textContent = `${st.topacity}%`;
    twidthOut.textContent = `${st.twidth}%`;
    schedule(true);
  });

  const clampCustomInputs = () => {
    st.cw = clampCustomDim(cwEl.value, 1920);
    st.ch = clampCustomDim(chEl.value, 1080);
    cwEl.value = String(st.cw);
    chEl.value = String(st.ch);
    commitHistoryNow();
    schedule(false);
  };
  cwEl.addEventListener('change', clampCustomInputs);
  chEl.addEventListener('change', clampCustomInputs);
  form.addEventListener('submit', (e) => e.preventDefault());

  // ---------- mood-filtered quote ideas
  let ideaIdx = -1;
  app.querySelectorAll<HTMLElement>('[data-mood]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeMood = (btn.dataset.mood as IdeaMood) || 'all';
      press('[data-mood]', 'data-mood', activeMood);
    });
  });

  document.getElementById('mk-idea')?.addEventListener('click', async () => {
    if(extension?.active())return;
    const myEpoch = ++actionEpoch;
    const inspiration = await loadInspiration();
    if (!inspiration || myEpoch !== actionEpoch) return;
    const { IDEAS } = inspiration;
    activePreset = '';
    const pool = activeMood === 'all' ? IDEAS : IDEAS.filter((i) => i.mood === activeMood);
    if (!pool.length) return;
    ideaIdx = ideaIdx < 0 ? Math.floor(Math.random() * pool.length) : (ideaIdx + 1) % pool.length;
    const pick = pool[ideaIdx];
    st.text = pick.text;
    st.author = pick.author;
    sync();
    commitHistoryNow();
    schedule(false);
  });
  document.getElementById('mk-clear')?.addEventListener('click', () => {
    activePreset = '';
    st.text = '';
    st.author = '';
    sync();
    commitHistoryNow();
    schedule(false);
  });

  // ---------- local photo upload + drag-and-drop dropzone
  const loadLocalFile = (f: File) => {
    const check = validateLocalImageFile(f);
    if (!check.ok) {
      status.textContent = check.reason;
      return;
    }
    const seq = ++uploadSeq;
    cancelPendingUpload();
    const url = urlManager.stage(f, 'upload');
    const im = new Image();
    pendingUploadImg = im;
    im.onload = () => {
      if (pendingUploadImg === im) pendingUploadImg = null;
      urlManager.discard(url, 'upload');
      if (seq !== uploadSeq) return;
      const dimCheck = validateDecodedImageDimensions(im.naturalWidth, im.naturalHeight);
      if (!dimCheck.ok) {
        status.textContent = dimCheck.reason;
        return;
      }
      commitHistoryNow(); // Edits typed just before the photo arrived stay a separate step.
      myPhoto = im;
      activePreset = '';
      st.bg = 'mine';
      st.ox = st.oy = 0;
      st.zoom = 100;
      if (st.ink === '#151515') st.ink = '#ffffff';
      sync();
      commitHistoryNow();
      schedule(false);
      showStepTab('size');
      status.textContent = 'Drag to frame your photo. Adjust zoom in Size & crop.';
    };
    im.onerror = () => {
      if (pendingUploadImg === im) pendingUploadImg = null;
      urlManager.discard(url, 'upload');
      if (seq !== uploadSeq) return;
      status.textContent = 'Sorry, that file could not be opened. Try a JPG or PNG photo.';
    };
    im.src = url;
  };

  document.getElementById('mk-file')?.addEventListener('change', (e) => {
    const inputEl = e.target as HTMLInputElement;
    const f = inputEl.files?.[0];
    if (!f) return;
    inputEl.value = '';
    loadLocalFile(f);
  });

  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('mk-drop-over');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('mk-drop-over'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('mk-drop-over');
      const f = e.dataTransfer?.files?.[0];
      if (f) loadLocalFile(f);
    });
  }

  // ---------- Undo / Redo actions & keyboard shortcuts
  const restoreSnapshot = (snap: MakerDesignState | null) => {
    if (!snap) return;
    actionEpoch++;
    activePreset = '';
    Object.assign(st, snap);
    myPhoto = hist.photo();
    if (bySlug.has(st.bg)) showBgSubTab('photos');
    else if (st.bg === 'mine') showBgSubTab('mine');
    else showBgSubTab('colors');
    sync();
    syncHistoryBtns();
    render();
    writeHash();
  };
  const stepHistory = (dir: 'undo' | 'redo') => {
    if (historyTimer) commitHistoryNow(); // An edit still waiting to be recorded is the newest step.
    restoreSnapshot(hist[dir]());
  };
  undoBtn.addEventListener('click', () => stepHistory('undo'));
  redoBtn.addEventListener('click', () => stepHistory('redo'));

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const mod = e.ctrlKey || e.metaKey;
    if (!mod || e.altKey) return;
    if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
      if (hist.canUndo()) {
        e.preventDefault();
        stepHistory('undo');
      }
    } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
      if (hist.canRedo()) {
        e.preventDefault();
        stepHistory('redo');
      }
    }
  });

  // ---------- Direct canvas interaction: Drag-to-place text (with snap guides) OR drag photo to pan
  const canvasPoint = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / Math.max(1, r.width)) * canvas.width,
      y: ((e.clientY - r.top) / Math.max(1, r.height)) * canvas.height,
      rect: r,
    };
  };
  const hitsText = (pt: { x: number; y: number }) =>
    Boolean(
      lastTextBox &&
        st.text.trim() &&
        pt.x >= lastTextBox.x &&
        pt.x <= lastTextBox.x + lastTextBox.w &&
        pt.y >= lastTextBox.y &&
        pt.y <= lastTextBox.y + lastTextBox.h,
    );

  type DragState =
    | { mode: 'text'; startX: number; startY: number; startTx: number; startTy: number }
    | { mode: 'photo'; startX: number; startY: number; ox: number; oy: number };
  let drag: DragState | null = null;

  canvas.addEventListener('pointerdown', (e) => {
    const pt = canvasPoint(e);
    if (hitsText(pt)) {
      drag = { mode: 'text', startX: e.clientX, startY: e.clientY, startTx: st.tx, startTy: st.ty };
      canvas.classList.add('mk-text-dragging');
      canvas.setPointerCapture(e.pointerId);
      hintShown = true;
      dragHint.hidden = true;
      return;
    }
    if (!canvas.classList.contains('mk-pannable')) return;
    drag = { mode: 'photo', startX: e.clientX, startY: e.clientY, ox: st.ox, oy: st.oy };
    thirdsGrid?.classList.add('is-active');
    canvas.setPointerCapture(e.pointerId);
    hintShown = true;
    dragHint.hidden = true;
  });

  let moveRaf = 0;
  const scheduleMoveRender = () => {
    if (moveRaf) return;
    moveRaf = requestAnimationFrame(() => {
      moveRaf = 0;
      render();
    });
  };

  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      canvas.classList.toggle('mk-text-hover', hitsText(canvasPoint(e)));
      return;
    }
    const r = canvas.getBoundingClientRect();
    if (drag.mode === 'text') {
      let nx = drag.startTx + (e.clientX - drag.startX) / Math.max(1, r.width);
      let ny = drag.startTy + (e.clientY - drag.startY) / Math.max(1, r.height);
      const snapX = Math.abs(nx - 0.5) < 0.024;
      const snapY = Math.abs(ny - 0.5) < 0.024;
      if (snapX) nx = 0.5;
      if (snapY) ny = 0.5;
      activeSnap = { x: snapX, y: snapY };
      st.tx = clampFloat(nx, 0.08, 0.92, 0.5);
      st.ty = clampFloat(ny, 0.12, 0.88, 0.5);
      st.pos = tyToPos(st.ty);
      activePreset = '';
      syncPosGrid();
      scheduleMoveRender();
      return;
    }
    const k = lastGeom.W / Math.max(1, r.width);
    const { ex, ey } = lastGeom;
    st.ox = ex > 2 ? Math.max(-1, Math.min(1, drag.ox - (2 * (e.clientX - drag.startX) * k) / ex)) : 0;
    st.oy = ey > 2 ? Math.max(-1, Math.min(1, drag.oy - (2 * (e.clientY - drag.startY) * k) / ey)) : 0;
    scheduleMoveRender();
  });

  const endDrag = () => {
    if (!drag) return;
    const wasText = drag.mode === 'text';
    drag = null;
    canvas.classList.remove('mk-text-dragging');
    thirdsGrid?.classList.remove('is-active');
    if (activeSnap.x || activeSnap.y) {
      activeSnap = { x: false, y: false };
      render();
    } else if (wasText) {
      syncPosGrid();
    }
    writeHash();
    commitHistoryNow();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // ---------- export (PNG / JPG / WebP + single + matching Phone & Desktop pair)
  const mimeOf = (fmt: MakerFormat): [string, string, number | undefined] => {
    if (fmt === 'jpg') return ['image/jpeg', 'jpg', 0.94];
    if (fmt === 'webp') return ['image/webp', 'webp', 0.94];
    return ['image/png', 'png', undefined];
  };

  let exporting = false;
  const exportBtns = ['mk-download', 'mk-download-2', 'mk-download-3', 'mk-download-pair', 'mk-inspect', 'mk-share']
    .map((id) => document.getElementById(id) as HTMLButtonElement | null)
    .filter((b): b is HTMLButtonElement => Boolean(b));
  const setExportBusy = (busy: boolean) => {
    exporting = busy;
    for (const b of exportBtns) {
      b.disabled = busy;
      if (busy) b.setAttribute('aria-busy', 'true');
      else b.removeAttribute('aria-busy');
    }
  };

  const makeBlobFor = async (
    w: number,
    h: number,
    snap: MakerDesignState = { ...st },
    photoSnap: HTMLImageElement | null = myPhoto,
  ): Promise<{ blob: Blob; w: number; h: number; ext: string } | null> => {
    if(extension&&!extension.valid())return null;
    const epoch=actionEpoch;
    const [mime, ext, quality] = mimeOf(extension?.active()?'png':snap.fmt);
    const off = document.createElement('canvas');
    try {
      await draw(w, h, off, true, snap, photoSnap);
      const blob = await new Promise<Blob | null>((res) => off.toBlob(res, mime, quality));
      if(extension&&(epoch!==actionEpoch||!extension.valid()))return null;
      if (!blob) {
        status.textContent = 'Image too large for this browser. Try a smaller size.';
        return null;
      }
      if (status.dataset.error === 'renderer') void render();
      return { blob, w, h, ext };
    } catch (error) {
      if (error instanceof RendererLoadError) {
        showError('renderer', 'The editor could not finish loading. Check your connection and try again. No file was saved.');
        return null;
      }
      status.textContent = 'Could not load the original. Check your connection or choose another photo. No file was saved.';
      return null;
    } finally {
      releaseCanvas(off);
    }
  };

  document.getElementById('mk-inspect')?.addEventListener('click', async () => {
    if (exporting) return;
    const snap: MakerDesignState = { ...st };
    const photoSnap = myPhoto;
    const [w, h] = sizeOf(snap.size, snap);
    const { openPixelPreview } = await import('./pixel-preview');
    openPixelPreview([{ name: 'Your wallpaper', load: async () => (await makeBlobFor(w, h, snap, photoSnap))?.blob ?? null }]);
  });

  const runExport = async (
    busyMsg: string,
    fn: (snap: MakerDesignState, photoSnap: HTMLImageElement | null) => Promise<void>,
  ) => {
    if (exporting) return;
    const snap: MakerDesignState = { ...st };
    const photoSnap = myPhoto;
    setExportBusy(true);
    status.textContent = busyMsg;
    await yieldToMain();
    try {
      await fn(snap, photoSnap);
    } finally {
      setExportBusy(false);
    }
  };

  const downloadSingle = () =>
    runExport('Preparing your wallpaper…', async (snap, photoSnap) => {
      const [w, h] = sizeOf(snap.size, snap);
      const r = await makeBlobFor(w, h, snap, photoSnap);
      if (!r) return;
      triggerSafeBlobDownload(r.blob, `my-wallpaper-${r.w}x${r.h}.${r.ext}`);
      trackHit('wallpaper-maker', 'download', `${r.w}x${r.h}`);
      status.textContent =
        r.h >= r.w
          ? `Saved ${r.w}×${r.h} (${r.ext.toUpperCase()}). Set it as your lock or home screen.`
          : `Saved ${r.w}×${r.h} (${r.ext.toUpperCase()}). Set it as your desktop background.`;
    });

  const downloadPair = () =>
    runExport('Preparing matching desktop 4K and phone pair…', async (snap, photoSnap) => {
      const desk = await makeBlobFor(3840, 2160, snap, photoSnap);
      if (!desk) return;
      const phone = await makeBlobFor(1290, 2796, snap, photoSnap);
      if (!phone) return;
      triggerSafeBlobDownload(desk.blob, `my-wallpaper-desktop-${desk.w}x${desk.h}.${desk.ext}`);
      await new Promise((r) => setTimeout(r, 360));
      triggerSafeBlobDownload(phone.blob, `my-wallpaper-phone-${phone.w}x${phone.h}.${phone.ext}`);
      trackHit('wallpaper-maker', 'download', 'pair');
      status.textContent = `Saved matching pair: Desktop 3840×2160 and Phone 1290×2796 (${desk.ext.toUpperCase()}).`;
    });

  document.getElementById('mk-download')?.addEventListener('click', downloadSingle);
  document.getElementById('mk-download-2')?.addEventListener('click', downloadSingle);
  document.getElementById('mk-download-3')?.addEventListener('click', downloadSingle);
  document.getElementById('mk-download-pair')?.addEventListener('click', downloadPair);

  // ---------- Saved designs ("My designs" in localStorage, max 12, never storing private uploaded files)
  const readDesigns = (key=storageKey): SavedDesign[] => {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw
        .filter(
          (item): item is SavedDesign =>
            Boolean(item && typeof item === 'object' && typeof item.id === 'string' && item.state && typeof item.state === 'object'),
        )
        .slice(0, MAX_SAVED_DESIGNS)
        .map((item) => ({
          ...item,
          label: typeof item.label === 'string' && item.label.trim() ? item.label.trim().slice(0, 80) : 'Saved design',
          thumb: sanitizeSavedDesignThumb(item.thumb),
        }));
    } catch {
      return [];
    }
  };
  const writeDesigns = (list: SavedDesign[]): boolean => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(list.slice(0, MAX_SAVED_DESIGNS)));
      return true;
    } catch {
      return false;
    }
  };
  const makeThumbDataUrl = (): string => {
    const maxEdge = 160;
    const scale = Math.min(1, maxEdge / Math.max(1, canvas.width, canvas.height));
    const tc = document.createElement('canvas');
    try {
      tc.width = Math.max(1, Math.round(canvas.width * scale));
      tc.height = Math.max(1, Math.round(canvas.height * scale));
      tc.getContext('2d')?.drawImage(canvas, 0, 0, tc.width, tc.height);
      return tc.toDataURL('image/jpeg', 0.72);
    } catch {
      return '';
    } finally {
      releaseCanvas(tc);
    }
  };
  const renderSavedDesigns = () => {
    const list = readDesigns();
    savedWrap.hidden = list.length === 0;
    savedCountEl.textContent = `${list.length} / ${MAX_SAVED_DESIGNS}`;
    savedListEl.innerHTML = '';
    const legacy=extension?readDesigns(DESIGNS_KEY):[];
    if(legacy.length)savedWrap.hidden=false;
    for (const item of [...list,...legacy]) {
      const card = document.createElement('div');
      card.className = 'mk-saved-item';
      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'mk-saved-load';
      loadBtn.setAttribute('aria-label', `Load saved design: ${item.label}`);
      const im = document.createElement('img');
      if (item.thumb) im.src = item.thumb;
      im.alt = '';
      im.width = 120;
      im.height = 120;
      const cap = document.createElement('span');
      cap.textContent = item.label;
      loadBtn.append(im, cap);
      loadBtn.addEventListener('click', async () => {
        const myEpoch = ++actionEpoch;
        const savedBg = typeof item.state.bg === 'string' ? item.state.bg : '';
        if (savedBg && savedBg !== 'mine' && !okBg(savedBg) && !catalogueComplete) await loadAll();
        if (myEpoch !== actionEpoch) return;
        Object.assign(st, sanitizeSavedMakerState(item.state, createDefaultMakerState(defaultBg), okBg));
        extension?.restore((item as SavedDesign & {extra?:unknown}).extra,item.state);
        if(extension&&savedBg==='mine'){myPhoto=null;st.bg='mine';}
        activePreset = '';
        if (bySlug.has(st.bg)) showBgSubTab('photos');
        else showBgSubTab('colors');
        sync();
        commitHistoryNow();
        render();
        writeHash();
        status.textContent = savedBg==='mine'?'Choose your private photo again.':`Loaded design "${item.label}".`;
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.hidden=legacy.includes(item);
      delBtn.className = 'mk-saved-del';
      delBtn.textContent = '×';
      delBtn.setAttribute('aria-label', `Delete saved design: ${item.label}`);
      delBtn.title = 'Delete saved design';
      delBtn.addEventListener('click', () => {
        const next = readDesigns().filter((d) => d.id !== item.id);
        writeDesigns(next);
        renderSavedDesigns();
        status.textContent = 'Removed design from My designs.';
      });

      stampScope(card, loadBtn, im, cap, delBtn);
      card.append(loadBtn, delBtn);
      savedListEl.appendChild(card);
    }
  };

  document.getElementById('mk-save-design')?.addEventListener('click', () => {
    if (!extension && st.bg === 'mine') {
      status.textContent = 'Designs with your own device photo stay private and are not saved in the browser. Use Download instead.';
      return;
    }
    const label =
      st.text.trim().split(/\s+/).slice(0, 4).join(' ') ||
      bySlug.get(st.bg)?.title ||
      grads.find((g) => g.id === st.bg)?.name ||
      'Custom wallpaper';
    const entry: SavedDesign = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      savedAt: Date.now(),
      label,
      ...(extension?{extra:extension.save()}:{}),
      thumb: st.bg==='mine'?'':makeThumbDataUrl(),
      state: { ...st },
    };
    const next = [entry, ...readDesigns()].slice(0, MAX_SAVED_DESIGNS);
    if (writeDesigns(next)) {
      renderSavedDesigns();
      status.textContent = `Saved "${label}" to My designs (${next.length}/${MAX_SAVED_DESIGNS}).`;
    } else {
      status.textContent = 'Could not save design in browser storage.';
    }
  });

  // ---------- mobile frosted floating preview bar
  const mini = document.getElementById('mk-mini');
  const miniCanvas = document.getElementById('mk-mini-canvas') as HTMLCanvasElement | null;
  if (!extension && mini && miniCanvas && 'IntersectionObserver' in window) {
    const copyMini = () => {
      const maxH = 100;
      const maxW = 164;
      const scale = Math.min(maxH / Math.max(1, canvas.height), maxW / Math.max(1, canvas.width));
      miniCanvas.width = Math.max(1, Math.round(canvas.width * scale));
      miniCanvas.height = Math.max(1, Math.round(canvas.height * scale));
      miniCanvas.style.height = `${Math.round(miniCanvas.height / 2)}px`;
      miniCanvas.style.width = `${Math.round(miniCanvas.width / 2)}px`;
      miniCanvas.getContext('2d')?.drawImage(canvas, 0, 0, miniCanvas.width, miniCanvas.height);
    };
    let visible = true;
    new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        mini.hidden = visible;
        if (!visible) copyMini();
      },
      { threshold: 0.15 },
    ).observe(canvas);
    afterRender = () => {
      if (!visible) copyMini();
    };
    document.getElementById('mk-mini-show')?.addEventListener('click', () => {
      canvas.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    });
  }

  const shareBtn = document.getElementById('mk-share') as HTMLButtonElement | null;
  if (shareBtn && 'canShare' in navigator) {
    const [initMime, initExt] = mimeOf(st.fmt);
    shareBtn.hidden = !navigator.canShare({ files: [new File([''], `x.${initExt}`, { type: initMime })] });
    shareBtn.addEventListener('click', () =>
      runExport('Preparing your wallpaper…', async (snap, photoSnap) => {
        const [w, h] = sizeOf(snap.size, snap);
        const r = await makeBlobFor(w, h, snap, photoSnap);
        if (!r) return;
        const file = new File([r.blob], `my-wallpaper-${r.w}x${r.h}.${r.ext}`, { type: r.blob.type || 'image/png' });
        if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
          status.textContent = 'This format cannot be shared here. Use Download instead.';
          return;
        }
        try {
          await navigator.share({ files: [file] });
          status.textContent = 'Shared.';
        } catch {
          status.textContent = 'Not shared. You can use Download instead.';
        }
      }),
    );
  }

  document.getElementById('mk-copy')?.addEventListener('click', async () => {
    writeHash();
    try {
      await navigator.clipboard.writeText(shareLink());
      status.textContent =
        st.bg === 'mine' ? 'Link copied (your own photo is not included in links).' : 'Link copied. It opens with your design.';
    } catch {
      status.textContent = extension
        ? 'Could not copy the link. The address bar opens this design without your words.'
        : 'Copy the address bar to share your design.';
    }
  });

  document.getElementById('mk-reset')?.addEventListener('click', () => {
    actionEpoch++;
    uploadSeq++;
    cancelPendingUpload();
    urlManager.revokeAll();
    history.replaceState(null, '', location.pathname);
    myPhoto = null;
    activePreset = '';
    const fileInput = document.getElementById('mk-file') as HTMLInputElement | null;
    if (fileInput) fileInput.value = '';
    Object.assign(st, createDefaultMakerState(defaultBg, defaults.text, defaults.author));
    if (!defaults.text) st.dim = 0;
    photoQuery = '';
    photoFilter = 'all';
    photoSearchEl.value = '';
    photoLimit = inlineSources.length;
    refreshPhotoGrid();
    status.textContent = 'Made locally in your browser. Nothing is uploaded.';
    showStepTab(app.dataset.defaultMode === 'motivation' ? 'text' : 'photo');
    showBgSubTab('photos');
    showSizeGroup(isPhoneViewport() ? 'mobile' : 'desktop');
    sync();
    commitHistoryNow();
    render();
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  window.addEventListener('pagehide', () => {
    cancelPendingUpload();
    urlManager.revokeAll();
    revokePendingDownloadUrls();
    releaseRendererGrain?.();
  });

  let lastPortrait = isPhoneViewport();
  window.addEventListener('resize', () => {
    const nowPortrait = isPhoneViewport();
    if (nowPortrait !== lastPortrait) {
      lastPortrait = nowPortrait;
      if (st.size === 'auto') render();
    }
  });

  const start = () => {
    const q = new URLSearchParams(foreign?'':location.search);
    const h = new URLSearchParams(foreign?'':location.hash.slice(1));
    const isMotivationPage = app.dataset.defaultMode === 'motivation';
    const parsed = parseMakerState(foreign?'':location.search, foreign?'':location.hash, createDefaultMakerState(defaultBg, defaults.text, defaults.author), okBg);
    if (!isMotivationPage && !h.has('d') && !h.has('tone') && !q.has('tone') && !parsed.text) parsed.dim = 0;
    Object.assign(st, parsed);
    if (extension) {
      // Same counting as the quote editor: an emoji is one character, and text that is too long stays to be shortened.
      if (h.has('t')) st.text = h.get('t')!.slice(0, 4096).normalize('NFC');
      if (h.has('a')) st.author = h.get('a')!.slice(0, 4096).normalize('NFC');
    }
    const draft=history.state?.draft;
    if(extension&&draft?.hash===location.hash.slice(1)&&typeof draft.text==='string'&&typeof draft.author==='string'){st.text=draft.text;st.author=draft.author;}
    // On a slow connection a visitor may type before this runs. Those words win over the link and the example.
    // The fields are empty in the HTML and have autocomplete="off", so the browser does not refill them on refresh.
    const typed = (el: HTMLInputElement | HTMLTextAreaElement, example: string) => Boolean(el.value) && el.value !== example;
    const typedText = typed(textEl, defaults.text);
    const typedAuthor = typed(authorEl, defaults.author);
    if (typedText) st.text = extension ? textEl.value.normalize('NFC') : textEl.value.slice(0, 160);
    if (typedAuthor) st.author = extension ? authorEl.value.normalize('NFC') : authorEl.value.slice(0, 40);
    const hasBgParam = q.has('bg') || h.has('bg');
    const hasTextParam = q.has('text') || h.has('text') || h.has('t');
    const hasAuthorParam = q.has('author') || h.has('author') || h.has('a');
    if (hasBgParam && !h.has('s') && bySlug.has(st.bg)) {
      st.size = inferMakerSizeForSource(bySlug.get(st.bg), isPhoneViewport());
    }
    if (bySlug.has(st.bg)) showBgSubTab('photos');
    else if (st.bg !== 'mine') showBgSubTab('colors');
    const initialTab = resolveMakerInitialTab({
      hasBgParam,
      hasTextParam,
      hasAuthorParam,
      isMotivationPage,
    });
    started = true;
    extension?.connect({
      st, canvas, schedule, sync, size: () => sizeOf(st.size),
      draw: async (target: HTMLCanvasElement) => {
        const [w, h] = sizeOf(st.size);
        await draw(w, h, target, true, { ...st }, myPhoto);
      },
      exportFailed: (error: unknown) => {
        if (error instanceof RendererLoadError) {
          showError('renderer', 'The editor could not finish loading. Check your connection and try again. No file was saved.');
        } else {
          status.textContent = 'Could not finish. Check your photo and try again.';
        }
      },
      exportFinished: () => {
        if (status.dataset.error === 'renderer') void render();
      },
    });
    showStepTab(initialTab);
    showSizeGroup(sizeGroupForSize(st.size, isPhoneViewport()));
    if (initialTab === 'size' && !isMotivationPage) {
      const h1 = document.getElementById('mk-page-h1');
      if (h1) h1.textContent = 'Remix wallpaper';
    }
    hist = new MakerHistory<MakerDesignState, HTMLImageElement>(st, 40);
    syncHistoryBtns();
    refreshPhotoGrid();
    sync();
    renderSavedDesigns();
    render();
    if (typedText || typedAuthor) schedule(false); // puts the early words where later ones would go
  };

  const wanted = foreign?null:new URLSearchParams(location.hash.slice(1)).get('bg') || new URLSearchParams(location.search).get('bg');
  if (wanted && !okBg(wanted)) loadAll().then(start);
  else start();
}
