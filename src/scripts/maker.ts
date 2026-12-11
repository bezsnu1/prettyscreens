// Wallpaper maker (components/Maker.astro). Everything happens in the browser; nothing is uploaded.
type Src = { slug: string; title: string; color: string; thumb: string; preview: string; full: string; o: string };
type Grad = { id: string; name: string; css: string };

const IDEAS: [string, string][] = [
  ['Small steps, every day.', ''],
  ['Slow progress is still progress.', ''],
  ['Be gentle with yourself. You are doing your best.', ''],
  ['Do it tired. Do it anyway.', ''],
  ['The obstacle is the way.', 'Marcus Aurelius'],
  ['We suffer more in imagination than in reality.', 'Seneca'],
  ['A journey of a thousand miles begins with a single step.', 'Lao Tzu'],
  ['Nothing great was ever achieved without enthusiasm.', 'Ralph Waldo Emerson'],
  ['Breathe. You are exactly where you need to be.', ''],
  ['Less scrolling, more living.', ''],
  ['Today is a clean page.', ''],
  ['Done is better than perfect.', ''],
  ['Stay curious.', ''],
  ['Rest is part of the work.', ''],
  ['Be the energy you want to attract.', ''],
  ['Good things take time.', ''],
  ['You are allowed to start again.', ''],
  ['Focus on what you can control.', ''],
  ['Make it simple, but significant.', ''],
  ['Your future self is watching.', ''],
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['It does not matter how slowly you go as long as you do not stop.', 'Confucius'],
  ['Discipline is choosing what you want most over what you want now.', ''],
  ['Kindness is never wasted.', ''],
  ['Drink water. Go outside. Call someone you love.', ''],
  ['One task. One hour. Phone away.', ''],
  ['Keep the promise you made to yourself.', ''],
  ['Calm mind, brave heart.', ''],
];

const app = document.querySelector<HTMLElement>('[data-mk-app]');
if (app) init(app);

function init(app: HTMLElement) {
  const sources: Src[] = JSON.parse(app.dataset.sources || '[]');
  const grads: Grad[] = JSON.parse(app.dataset.gradients || '[]');
  const bySlug = new Map(sources.map((s) => [s.slug, s]));
  const form = document.getElementById('mk-form') as HTMLFormElement;
  const canvas = document.getElementById('mk-canvas') as HTMLCanvasElement;
  const status = document.getElementById('mk-status')!;
  const dragHint = document.getElementById('mk-drag-hint')!;
  const textEl = document.getElementById('mk-text') as HTMLTextAreaElement;
  const authorEl = form.elements.namedItem('author') as HTMLInputElement;
  const dimEl = form.elements.namedItem('dim') as HTMLInputElement;
  const blurEl = form.elements.namedItem('blur') as HTMLInputElement;
  const defaults = { text: app.dataset.defaultText || '', author: app.dataset.defaultAuthor || '' };

  const st = {
    bg: sources[0]?.slug || 'g-night',
    font: 'serif',
    scale: 'm',
    pos: 'middle',
    ink: '#ffffff',
    size: 'auto',
    ox: 0,
    oy: 0,
    remix: '',
  };
  let myPhoto: HTMLImageElement | null = null;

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
          im.onerror = rej;
          im.src = src;
        }),
      );
    return cache.get(src)!;
  };
  const photoFor = async (full: boolean): Promise<HTMLImageElement | null> => {
    if (st.bg === 'mine') return myPhoto;
    const s = bySlug.get(st.bg);
    if (!s) return null;
    try {
      return await loadImg(full ? s.full : s.preview);
    } catch {
      return full ? loadImg(s.preview).catch(() => null) : null;
    }
  };

  // ---------- sizes
  const isPhoneViewport = () => window.innerWidth < window.innerHeight || window.matchMedia('(max-width: 820px)').matches;
  const autoSize = (): [number, number] => {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const wantPortrait = isPhoneViewport();
    let w = Math.round(screen.width * dpr);
    let h = Math.round(screen.height * dpr);
    if (wantPortrait && w > h) {
      if (window.innerWidth <= 820 && screen.width > 1024) {
        const ratio =
          window.innerHeight > window.innerWidth
            ? Math.min(2.3, Math.max(1.6, window.innerHeight / Math.max(1, window.innerWidth)))
            : 2796 / 1290;
        w = 1290;
        h = Math.round(1290 * ratio);
      } else {
        [w, h] = [h, w];
      }
    } else if (!wantPortrait && h > w) {
      [w, h] = [h, w];
    }
    const k = Math.min(1, 3840 / Math.max(w, h));
    w = Math.round(w * k);
    h = Math.round(h * k);
    if (w < 640 || h < 640) return wantPortrait ? [1290, 2796] : [2560, 1440];
    return [w, h];
  };
  const sizeOf = (v: string): [number, number] => (v === 'auto' ? autoSize() : (v.split('x').map(Number) as [number, number]));

  // ---------- backgrounds without a photo
  const gradStops = (id: string): string[] => {
    if (id === 'remix' && st.remix) return [lighten(st.remix, 0.35), st.remix, lighten(st.remix, -0.6)];
    const g = grads.find((x) => x.id === id);
    return g ? [...g.css.matchAll(/#[0-9a-f]{6}/gi)].map((m) => m[0]) : ['#111111'];
  };
  const lighten = (hex: string, k: number) => {
    const n = parseInt(hex.replace('#', ''), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)));
    return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  };
  let grain: HTMLCanvasElement | null = null;
  const grainTile = () => {
    if (grain) return grain;
    grain = document.createElement('canvas');
    grain.width = grain.height = 160;
    const g = grain.getContext('2d')!;
    const d = g.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = Math.random() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = 14;
    }
    g.putImageData(d, 0, 0);
    return grain;
  };
  const paintColor = (ctx: CanvasRenderingContext2D, W: number, H: number) => {
    if (st.bg === 'black' || st.bg === 'paper') {
      ctx.fillStyle = st.bg === 'black' ? '#000' : '#f2eee6';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const stops = gradStops(st.bg);
    const g = ctx.createLinearGradient(W * 0.2, 0, W * 0.8, H);
    stops.forEach((c, i) => g.addColorStop(i / Math.max(1, stops.length - 1), c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // a soft light bloom for depth, then fine grain so the gradient never bands
    const r = ctx.createRadialGradient(W * 0.3, H * 0.25, 0, W * 0.3, H * 0.25, Math.max(W, H) * 0.7);
    r.addColorStop(0, 'rgba(255,255,255,0.28)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = ctx.createPattern(grainTile(), 'repeat')!;
    ctx.fillRect(0, 0, W, H);
  };
  const isPhotoBg = () => st.bg === 'mine' || bySlug.has(st.bg);

  // ---------- text layout
  const wrap = (ctx: CanvasRenderingContext2D, text: string, maxW: number, spacing: number) => {
    const width = (s: string) => ctx.measureText(s).width + spacing * Math.max(0, s.length - 1);
    const lines: string[] = [];
    for (const para of text.split(/\n+/)) {
      let line = '';
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const test = line ? `${line} ${word}` : word;
        if (width(test) > maxW && line) {
          lines.push(line);
          line = word;
        } else line = test;
      }
      if (line) lines.push(line);
    }
    if (lines.length > 1) {
      const last = lines[lines.length - 1];
      const prev = lines[lines.length - 2].split(' ');
      if (!last.includes(' ') && prev.length > 2) {
        lines[lines.length - 1] = `${prev.pop()} ${last}`;
        lines[lines.length - 2] = prev.join(' ');
      }
    }
    return { lines, width };
  };
  const drawSpaced = (ctx: CanvasRenderingContext2D, s: string, cx: number, y: number, spacing: number, w: number) => {
    if (!spacing) return ctx.fillText(s, cx, y);
    let x = cx - w / 2;
    ctx.textAlign = 'left';
    for (const ch of s) {
      ctx.fillText(ch, x, y);
      x += ctx.measureText(ch).width + spacing;
    }
    ctx.textAlign = 'center';
  };
  const FONTS: Record<string, { family: string; weight: number; k: number; lh: number; caps?: boolean }> = {
    serif: { family: '"Instrument Serif", Georgia, serif', weight: 400, k: 1, lh: 1.08 },
    sans: { family: '"Inter Variable", system-ui, sans-serif', weight: 760, k: 0.74, lh: 1.12 },
    quiet: { family: '"Inter Variable", system-ui, sans-serif', weight: 380, k: 0.52, lh: 1.38 },
    caps: { family: '"Inter Variable", system-ui, sans-serif', weight: 600, k: 0.5, lh: 1.3, caps: true },
    card: { family: '"Inter Variable", system-ui, sans-serif', weight: 620, k: 0.58, lh: 1.22 },
  };

  // ---------- draw
  let token = 0;
  let lastGeom = { W: 1, H: 1, ex: 0, ey: 0 };
  const draw = async (W: number, H: number, c: HTMLCanvasElement, full: boolean) => {
    const my = full ? token : ++token;
    const ctx = c.getContext('2d')!;
    const text0 = textEl.value.trim();
    const author = authorEl.value.trim();
    const dim = Number(dimEl.value);
    const blur = Number(blurEl.value);
    const portrait = H >= W;
    const unit = Math.min(W, H) / 100;

    const photo = isPhotoBg() ? await photoFor(full) : null;
    if (!full && my !== token) return;
    c.width = W;
    c.height = H;
    let drawPhoto: ((ctx: CanvasRenderingContext2D, blurPx: number) => void) | null = null;
    if (photo) {
      const k = Math.max(W / photo.naturalWidth, H / photo.naturalHeight);
      const dw = photo.naturalWidth * k;
      const dh = photo.naturalHeight * k;
      const ex = dw - W, ey = dh - H;
      const x = (-ex * (st.ox + 1)) / 2, y = (-ey * (st.oy + 1)) / 2;
      if (c === canvas) lastGeom = { W, H, ex, ey };
      drawPhoto = (cx, blurPx) => {
        const o = blurPx * 2;
        if (blurPx > 0) cx.filter = `blur(${blurPx}px)`;
        cx.drawImage(photo, x - o, y - o, dw + o * 2, dh + o * 2);
        cx.filter = 'none';
      };
      ctx.fillStyle = bySlug.get(st.bg)?.color || '#111';
      ctx.fillRect(0, 0, W, H);
      drawPhoto(ctx, (blur / 1000) * Math.max(W, H));
      if (dim) {
        ctx.fillStyle = `rgba(0,0,0,${dim / 100})`;
        ctx.fillRect(0, 0, W, H);
      }
    } else {
      if (c === canvas) lastGeom = { W, H, ex: 0, ey: 0 };
      paintColor(ctx, W, H);
      if (dim && st.bg !== 'paper') {
        ctx.fillStyle = `rgba(0,0,0,${dim / 160})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    if (!text0) return;
    const F = FONTS[st.font] || FONTS.serif;
    await Promise.all([
      document.fonts.load(`400 ${Math.round(unit * 8)}px "Instrument Serif"`),
      document.fonts.load(`600 ${Math.round(unit * 6)}px "Inter Variable"`),
    ]).catch(() => {});
    if (!full && my !== token) return;

    const text = F.caps ? text0.toUpperCase() : text0;
    const scaleK = st.scale === 's' ? 0.72 : st.scale === 'l' ? 1.3 : 1;
    // Two monitors (32:9): words sit in the middle of the left screen, never on the bezel between them.
    const dual = W / H >= 3;
    const cx = dual ? W * 0.25 : W / 2;
    const maxW = (portrait ? W * 0.8 : dual ? W * 0.3 : W * 0.56) * (st.font === 'card' ? 0.86 : 1);
    let size = unit * (portrait ? 11 : 8.5) * F.k * scaleK;
    let fitted = wrap(ctx, text, maxW, 0);
    for (let i = 0; i < 40; i++) {
      ctx.font = `${F.weight} ${size}px ${F.family}`;
      fitted = wrap(ctx, text, maxW, F.caps ? size * 0.14 : 0);
      if (fitted.lines.length <= 6 && fitted.lines.every((l) => fitted.width(l) <= maxW)) break;
      size *= 0.93;
    }
    const spacing = F.caps ? size * 0.14 : 0;
    const lineH = size * F.lh;
    const authorH = author ? lineH * 0.95 : 0;
    const blockH = fitted.lines.length * lineH + authorH;
    // Phones: "Top" stays below the lock-screen clock, "Bottom" above the dock.
    const centerY = st.pos === 'top' ? H * (portrait ? 0.34 : 0.28) : st.pos === 'low' ? H * (portrait ? 0.7 : 0.72) : H * 0.5;
    const top = centerY - blockH / 2;
    const ink = st.ink;
    const inkIsDark = parseInt(ink.slice(1, 3), 16) < 90;

    let authorSize = 0;
    let authorSp = 0;
    let authorLabel = '';
    let authorW = 0;
    if (author) {
      authorLabel = `— ${author.toUpperCase()}`;
      authorSize = Math.max(unit * (portrait ? 2.6 : 1.7), size * 0.26);
      for (let i = 0; i < 20; i++) {
        ctx.font = `500 ${authorSize}px "Inter Variable", system-ui, sans-serif`;
        authorSp = authorSize * 0.16;
        authorW = ctx.measureText(authorLabel).width + authorSp * Math.max(0, authorLabel.length - 1);
        if (authorW <= maxW) break;
        authorSize *= 0.92;
      }
      ctx.font = `${F.weight} ${size}px ${F.family}`;
    }

    if (st.font === 'card') {
      const blockW = Math.max(...fitted.lines.map((l) => fitted.width(l)), authorW);
      const padX = size * 0.9, padY = size * 0.7;
      const bx = cx - blockW / 2 - padX, by = top - padY, bw = blockW + padX * 2, bh = blockH + padY * 2;
      const r = Math.min(size * 0.8, bh / 2);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, r);
      ctx.clip();
      if (drawPhoto) drawPhoto(ctx, Math.max(W, H) * 0.012); // frosted glass: the picture, blurred, inside the card
      ctx.fillStyle = inkIsDark ? 'rgba(255,255,255,0.62)' : 'rgba(0,0,0,0.38)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.restore();
      ctx.strokeStyle = inkIsDark ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(1, unit * 0.15);
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, r);
      ctx.stroke();
    }

    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (!inkIsDark && st.font !== 'card' && (photo || st.bg !== 'black')) {
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur = size * 0.28;
    }
    ctx.font = `${F.weight} ${size}px ${F.family}`;
    let y = top + size * 0.82;
    for (const line of fitted.lines) {
      drawSpaced(ctx, line, cx, y, spacing, fitted.width(line));
      y += lineH;
    }
    if (author) {
      ctx.font = `500 ${authorSize}px "Inter Variable", system-ui, sans-serif`;
      ctx.globalAlpha = 0.78;
      drawSpaced(ctx, authorLabel, cx, y + lineH * 0.3, authorSp, authorW);
      ctx.globalAlpha = 1;
    }
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
  };

  let afterRender = () => {};
  const render = () => {
    const [w, h] = sizeOf(st.size);
    const k = Math.min(1, 1100 / Math.max(w, h));
    canvas.style.aspectRatio = `${w} / ${h}`;
    return draw(Math.round(w * k), Math.round(h * k), canvas, false).then(() => {
      const pannable = isPhotoBg() && (lastGeom.ex > 2 || lastGeom.ey > 2);
      canvas.classList.toggle('mk-pannable', pannable);
      dragHint.hidden = !pannable || hintShown;
      afterRender();
    });
  };
  let hintShown = false;
  let timer = 0;
  const schedule = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      render();
      writeHash();
    }, 60);
  };

  // ---------- URL state (shareable link; also reads old quote-maker links)
  const writeHash = () => {
    const p = new URLSearchParams();
    if (textEl.value.trim()) p.set('t', textEl.value.trim());
    if (authorEl.value.trim()) p.set('a', authorEl.value.trim());
    if (st.bg !== 'mine') p.set('bg', st.bg);
    if (st.remix) p.set('rx', st.remix.slice(1));
    if (dimEl.value !== '25') p.set('d', dimEl.value);
    if (blurEl.value !== '0') p.set('b', blurEl.value);
    if (st.font !== 'serif') p.set('f', st.font);
    if (st.scale !== 'm') p.set('z', st.scale);
    if (st.pos !== 'middle') p.set('p', st.pos);
    if (st.ink !== '#ffffff') p.set('i', st.ink.slice(1));
    if (st.size !== 'auto') p.set('s', st.size);
    if (st.ox || st.oy) p.set('o', `${st.ox.toFixed(2)},${st.oy.toFixed(2)}`);
    const q = new URLSearchParams(location.search);
    q.delete('bg');
    q.delete('text');
    q.delete('remix');
    const qs = q.toString();
    history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}#${p.toString()}`);
  };
  const okBg = (v: string | null) => !!v && (bySlug.has(v) || grads.some((g) => g.id === v) || v === 'remix');
  const readState = () => {
    const q = new URLSearchParams(location.search);
    const remix = q.get('remix');
    if (remix && /^[0-9a-f]{6}$/i.test(remix)) {
      st.remix = `#${remix}`;
      st.bg = 'remix';
    }
    if (okBg(q.get('bg'))) st.bg = q.get('bg')!;
    if (q.get('text')) textEl.value = q.get('text')!.slice(0, 160);
    const p = new URLSearchParams(location.hash.slice(1));
    if (![...p.keys()].length) return;
    textEl.value = p.get('t') ?? '';
    authorEl.value = p.get('a') ?? '';
    if (p.get('rx') && /^[0-9a-f]{6}$/i.test(p.get('rx')!)) st.remix = `#${p.get('rx')}`;
    if (okBg(p.get('bg'))) st.bg = p.get('bg')!;
    if (p.get('d')) dimEl.value = p.get('d')!;
    if (p.get('b')) blurEl.value = p.get('b')!;
    const f = p.get('f');
    if (f && FONTS[f]) st.font = f;
    if (['s', 'm', 'l'].includes(p.get('z') || '')) st.scale = p.get('z')!;
    const pos = p.get('p');
    if (pos === 'low' || pos === 'top' || pos === 'middle') st.pos = pos;
    if (/^[0-9a-f]{6}$/i.test(p.get('i') || '')) st.ink = `#${p.get('i')}`;
    if (p.get('s') && (p.get('s') === 'auto' || /^\d{3,4}x\d{3,4}$/.test(p.get('s')!))) st.size = p.get('s')!;
    const o = (p.get('o') || '').split(',').map(Number);
    if (o.length === 2 && o.every((v) => Number.isFinite(v))) [st.ox, st.oy] = o.map((v) => Math.max(-1, Math.min(1, v)));
  };

  // ---------- controls
  const press = (sel: string, attr: string, val: string) =>
    app.querySelectorAll<HTMLElement>(sel).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)));
  const showTab = (tab: string) => {
    app.querySelectorAll<HTMLElement>('[data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === tab)));
    app.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== tab));
  };
  const sync = () => {
    press('[data-bg]', 'data-bg', st.bg);
    press('[data-font]', 'data-font', st.font);
    press('[data-scale]', 'data-scale', st.scale);
    press('[data-pos]', 'data-pos', st.pos);
    press('[data-ink]', 'data-ink', st.ink);
    press('[data-size]', 'data-size', st.size);
    // A chosen photo that is still behind "Show more": reveal it.
    const chosen = app.querySelector<HTMLElement>(`[data-panel="photos"] [data-bg="${CSS.escape(st.bg)}"]`);
    if (chosen?.hidden) chosen.hidden = false;
  };
  const pickInk = () => {
    // Light backgrounds read better with dark words, dark ones with white words.
    if (st.bg === 'paper' || ['g-peach', 'g-lilac', 'g-sage', 'g-mocha', 'g-rose'].includes(st.bg)) {
      if (st.ink === '#ffffff' || st.ink === '#f3e9d8') st.ink = '#151515';
    } else if (st.ink === '#151515') st.ink = '#ffffff';
  };

  app.querySelectorAll<HTMLElement>('[data-tab]').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab!)));
  // Delegated, so pictures added later work too.
  app.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-bg]');
    if (!b) return;
    st.bg = b.dataset.bg!;
    st.ox = st.oy = 0;
    pickInk();
    sync();
    schedule();
  });

  // The page ships with the first pictures only; this adds the others (hidden until asked for).
  let allLoaded: Promise<boolean> | null = null;
  const loadAll = () =>
    (allLoaded ||= fetch('/maker-sources.json')
      .then((r) => (r.ok ? (r.json() as Promise<Src[]>) : Promise.reject()))
      .then((list) => {
        const grid = app.querySelector<HTMLElement>('[data-panel="photos"] .mk-bgs')!;
        for (const s of list) {
          if (bySlug.has(s.slug)) continue;
          bySlug.set(s.slug, s);
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mk-bg';
          b.dataset.bg = s.slug;
          b.title = s.title;
          b.hidden = true;
          b.style.background = s.color;
          b.setAttribute('aria-pressed', 'false');
          const im = new Image(120, 120);
          im.alt = '';
          im.loading = 'lazy';
          im.decoding = 'async';
          im.src = s.thumb;
          const name = document.createElement('span');
          name.className = 'sr-only';
          name.textContent = s.title;
          b.append(im, name);
          // Astro scopes the component styles with a data attribute; copy it from a server-rendered one.
          const model = grid.firstElementChild;
          if (model) {
            for (const el of [b, im, name]) {
              for (const at of model.getAttributeNames()) if (at.startsWith('data-astro-cid')) el.setAttribute(at, '');
            }
          }
          grid.appendChild(b);
        }
        return true;
      })
      .catch(() => {
        allLoaded = null;
        status.textContent = 'More pictures could not be loaded. Check your connection and try again.';
        return false;
      }));
  const bind = (attr: string, key: 'font' | 'scale' | 'pos' | 'ink' | 'size') =>
    app.querySelectorAll<HTMLElement>(`[data-${attr}]`).forEach((b) =>
      b.addEventListener('click', () => {
        st[key] = b.getAttribute(`data-${attr}`)!;
        if (key === 'size') st.ox = st.oy = 0;
        sync();
        schedule();
      }),
    );
  bind('font', 'font');
  bind('scale', 'scale');
  bind('pos', 'pos');
  bind('ink', 'ink');
  bind('size', 'size');
  form.addEventListener('input', schedule);
  form.addEventListener('submit', (e) => e.preventDefault());

  document.getElementById('mk-more')?.addEventListener('click', async (e) => {
    const more = e.currentTarget as HTMLElement;
    if (!(await loadAll())) return;
    app.querySelectorAll<HTMLElement>('[data-panel="photos"] [data-bg]').forEach((b) => (b.hidden = false));
    more.hidden = true;
  });
  let ideaIdx = Math.floor(Math.random() * IDEAS.length);
  document.getElementById('mk-idea')?.addEventListener('click', () => {
    ideaIdx = (ideaIdx + 1) % IDEAS.length;
    const [t, a] = IDEAS[ideaIdx];
    textEl.value = t;
    authorEl.value = a;
    schedule();
  });
  document.getElementById('mk-clear')?.addEventListener('click', () => {
    textEl.value = '';
    authorEl.value = '';
    schedule();
  });
  document.getElementById('mk-file')?.addEventListener('change', (e) => {
    const inputEl = e.target as HTMLInputElement;
    const f = inputEl.files?.[0];
    if (!f) return;
    inputEl.value = '';
    const url = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      myPhoto = im;
      st.bg = 'mine';
      st.ox = st.oy = 0;
      if (st.ink === '#151515') st.ink = '#ffffff';
      sync();
      schedule();
      status.textContent = 'Your photo is in. Drag it to move it.';
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      status.textContent = 'Sorry, that file could not be opened. Try a JPG or PNG photo.';
    };
    im.src = url;
  });

  // Drag the picture to choose which part shows.
  let drag: { x: number; y: number; ox: number; oy: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!canvas.classList.contains('mk-pannable')) return;
    drag = { x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy };
    canvas.setPointerCapture(e.pointerId);
    hintShown = true;
    dragHint.hidden = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const r = canvas.getBoundingClientRect();
    const k = lastGeom.W / r.width;
    const { ex, ey } = lastGeom;
    st.ox = ex > 2 ? Math.max(-1, Math.min(1, drag.ox - (2 * (e.clientX - drag.x) * k) / ex)) : 0;
    st.oy = ey > 2 ? Math.max(-1, Math.min(1, drag.oy - (2 * (e.clientY - drag.y) * k) / ey)) : 0;
    render();
  });
  const endDrag = () => {
    if (drag) writeHash();
    drag = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  let exporting = false;
  const makeBlob = async (): Promise<{ blob: Blob; w: number; h: number } | null> => {
    const [w, h] = sizeOf(st.size);
    status.textContent = 'Preparing your wallpaper…';
    const off = document.createElement('canvas');
    await draw(w, h, off, true);
    return new Promise((res) =>
      off.toBlob((b) => {
        off.width = off.height = 0;
        res(b ? { blob: b, w, h } : null);
      }, 'image/png'),
    );
  };
  const doneMsg = (w: number, h: number) =>
    (status.textContent = h >= w ? `Saved ${w}×${h}. Set it as your lock or home screen.` : `Saved ${w}×${h}. Set it as your desktop background.`);
  const download = async () => {
    if (exporting) return;
    exporting = true;
    try {
      const r = await makeBlob();
      if (!r) {
        status.textContent = 'Sorry, your browser could not create the image.';
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(r.blob);
      a.download = `my-wallpaper-${r.w}x${r.h}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      doneMsg(r.w, r.h);
    } finally {
      exporting = false;
    }
  };
  document.getElementById('mk-download')?.addEventListener('click', download);
  document.getElementById('mk-download-2')?.addEventListener('click', download);
  document.getElementById('mk-download-3')?.addEventListener('click', download);

  // ---------- phone: small live preview bar while the big preview is scrolled away
  const mini = document.getElementById('mk-mini');
  const miniCanvas = document.getElementById('mk-mini-canvas') as HTMLCanvasElement | null;
  if (mini && miniCanvas && 'IntersectionObserver' in window) {
    const copyMini = () => {
      const maxH = 112;
      const maxW = 176;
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
    shareBtn.hidden = !navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] });
    shareBtn.addEventListener('click', async () => {
      const r = await makeBlob();
      if (!r) return;
      try {
        await navigator.share({ files: [new File([r.blob], `my-wallpaper-${r.w}x${r.h}.png`, { type: 'image/png' })] });
        status.textContent = 'Shared.';
      } catch {
        status.textContent = 'Not shared. You can use Download instead.';
      }
    });
  }
  document.getElementById('mk-copy')?.addEventListener('click', async () => {
    writeHash();
    try {
      await navigator.clipboard.writeText(location.href);
      status.textContent = st.bg === 'mine' ? 'Link copied (your own photo is not included in links).' : 'Link copied. It opens with your design.';
    } catch {
      status.textContent = 'Copy the address bar to share your design.';
    }
  });
  document.getElementById('mk-reset')?.addEventListener('click', () => {
    history.replaceState(null, '', location.pathname);
    myPhoto = null;
    const fileInput = document.getElementById('mk-file') as HTMLInputElement | null;
    if (fileInput) fileInput.value = '';
    Object.assign(st, { bg: sources[0]?.slug || 'g-night', font: 'serif', scale: 'm', pos: 'middle', ink: '#ffffff', size: 'auto', ox: 0, oy: 0, remix: '' });
    textEl.value = defaults.text;
    authorEl.value = defaults.author;
    dimEl.value = '25';
    blurEl.value = '0';
    status.textContent = 'Made in your browser. Nothing is uploaded.';
    showTab('photos');
    sync();
    render();
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  let lastPortrait = isPhoneViewport();
  window.addEventListener('resize', () => {
    const nowPortrait = isPhoneViewport();
    if (nowPortrait !== lastPortrait) {
      lastPortrait = nowPortrait;
      if (st.size === 'auto') render();
    }
  });

  textEl.value = defaults.text;
  authorEl.value = defaults.author;
  const start = () => {
    readState();
    if (!bySlug.has(st.bg) && st.bg !== 'mine') showTab('colors');
    sync();
    render();
  };
  // A shared or "use this picture" link may point at a picture that is not in the page yet.
  const wanted = new URLSearchParams(location.hash.slice(1)).get('bg') || new URLSearchParams(location.search).get('bg');
  if (wanted && !okBg(wanted)) loadAll().then(start);
  else start();
}
