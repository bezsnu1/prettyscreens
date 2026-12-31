// Keep Astro from hoisting this stylesheet onto every host page.
import styles from '../styles/live-setup.css?inline';
import { framing, displays, clockInk } from '../lib/setup-geometry';
import type { MultiSplitLayout } from '../lib/tools-math';

type C = CanvasRenderingContext2D;
interface Source {
  image: HTMLImageElement;
  title?: string;
  kind?: 'split' | 'phone' | 'organizer';
  layout?: MultiSplitLayout;
  mode?: string;
  os?: string;
  aspect?: string;
  position?: string;
  w: number;
  h: number;
  x?: number;
  y?: number;
  zoom?: number;
  dim?: number;
  dimmer?: (ctx: C, w: number, h: number, pct: number) => void;
}
function rect(c: C, x: number, y: number, w: number, h: number, r: number, color: string | CanvasGradient) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
}
function metal(c: C, x: number, w: number) {
  const g = c.createLinearGradient(x, 0, x + w, 0);
  ['#797d82', '#eceef0', '#bbbfc3', '#66686e'].forEach((v, i) => g.addColorStop(i / 3, v));
  return g;
}
function clock(c: C, w: number, h: number, widgets: boolean) {
  const d = c.getTransform().a;
  const band = () =>
    clockInk(
      c.getImageData(
        Math.round(c.getTransform().e),
        Math.floor(c.getTransform().f + 0.075 * h * d),
        Math.ceil(w * d),
        Math.ceil(0.26 * h * d) + 1,
      ).data,
    );
  let ink = 'white';
  const tint = (light: boolean, alpha: number) => {
    const g = c.createLinearGradient(0, 0, 0, h * 0.44);
    const v = light ? '255,255,255' : '0,0,0';
    for (const t of [0, 0.16, 0.78, 1])
      g.addColorStop(t, 'rgba(' + v + ',' + (t === 0 || t === 1 ? 0 : alpha) + ')');
    rect(c, 0, 0, w, 0.44 * h, 0, g);
  };
  try {
    let b = band();
    if (b.ratio < 4.5) {
      const light = b.bright;
      for (let i = 0; i < 9 && b.ratio < 4.5; i++) {
        tint(light, 0.1);
        b = band();
      }
    }
    ink = b.ink;
  } catch {
    tint(false, 0.56);
  }
  const now = new Date();
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '550 ' + Math.max(11, w * 0.055) + 'px "Inter Variable",system-ui';
  const date = (length: 'long' | 'short') =>
    now.toLocaleDateString('en-US', { weekday: length, month: length, day: 'numeric' });
  c.fillText(
    c.measureText(date('long')).width > w * 0.88 ? date('short') : date('long'),
    w / 2,
    h * 0.109,
    w * 0.88,
  );
  c.font = '610 ' + w * 0.237 + 'px "Inter Variable",system-ui';
  c.letterSpacing = -w * 0.0118 + 'px';
  c.fillText(
    now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    w / 2,
    h * 0.19,
    w * 0.88,
  );
  c.letterSpacing = '0px';
  c.strokeStyle = ink;
  c.lineWidth = 0.014 * w;
  if (widgets)
    for (const x of [0.33, 0.5, 0.67]) {
      c.beginPath();
      c.arc(x * w, 0.29 * h, 0.05 * w, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(x * w, 0.29 * h, 0.025 * w, 0, Math.PI * x * 2);
      c.stroke();
    }
  rect(c, 0.354 * w, 0.024 * h, 0.292 * w, 0.078 * w, w, 'black');
  for (const x of [0.18, 0.82]) {
    rect(c, (x - 0.068) * w, 0.918 * h - 0.068 * w, 0.136 * w, 0.136 * w, w, '#0008');
    c.save();
    c.translate(x * w, 0.918 * h);
    c.scale(w, w);
    c.strokeStyle = 'white';
    c.lineWidth = 0.009;
    if (x > 0.5) {
      c.strokeRect(-0.032, -0.022, 0.064, 0.045);
      c.beginPath();
      c.arc(0, 0, 0.012, 0, Math.PI * 2);
      c.stroke();
    } else {
      c.strokeRect(-0.019, -0.03, 0.038, 0.02);
      c.strokeRect(-0.011, -0.01, 0.022, 0.04);
    }
    c.restore();
  }
  rect(c, 0.33 * w, 0.977 * h, 0.34 * w, 0.012 * w, w, 'white');
}
function desktop(c: C, w: number, h: number, mac: boolean, dark: boolean) {
  const glass = dark ? '#131518cf' : '#f5f6f7cf',
    n = w > 420 ? 7 : 5,
    s = h * (mac ? 0.062 : 0.045);
  if (mac) rect(c, 0, 0, w, h * 0.055, 0, glass);
  const y = h - (mac ? 1.52 : 1.26) * s;
  if (mac)
    rect(c, w / 2 - (n * 0.65 + 0.12) * s, y - 0.14 * s, (n * 1.3 + 0.24) * s, 1.28 * s, 0.3 * s, glass);
  else rect(c, 0, 0.932 * h, w, 0.068 * h, 0, glass);
  for (let i = 0; i < n; i++) {
    let x = w / 2 + ((i - (n - 1) / 2) * 1.3 - 0.5) * s;
    rect(
      c,
      x,
      y,
      s,
      s,
      0.24 * s,
      ['#418be0', '#3fb68d', '#ef9061', '#a780ed', '#519ad4', '#ef6888', '#6b7b94'][i],
    );
    if (n > 5) rect(c, x + 0.26 * s, y + 0.26 * s, 0.48 * s, 0.48 * s, i % 2 ? s : 0.08 * s, '#ffffffcd');
  }
}

export function openSetup(src: Source, button: HTMLButtonElement, box: HTMLElement | null) {
  const im = src.image,
    iw = im.naturalWidth,
    ih = im.naturalHeight;
  const dims = displays(src.w || iw, src.h || ih, src.mode, src.aspect);
  const initial = src.layout ? 'Dual' : src.kind === 'organizer' ? 'Monitor' : dims.scene;
  const init = () =>
    Object.fromEntries(
      ['Phone', 'Monitor', 'Dual'].map((name) => {
        const start = name === initial;
        const ratio =
          name === 'Phone'
            ? dims.phone
              ? dims.ratio
              : 9 / 19.5
            : name === 'Dual'
              ? 32 / 9
              : src.kind === 'organizer'
                ? dims.ratio
                : dims.monitor || 16 / 9;
        return [
          name,
          {
            ratio,
            fill: start && Math.abs(dims.ratio - ratio) < 0.002,
            zoom: start ? src.zoom || 1 : 1,
            x: start ? (src.x ?? parseFloat(src.position || '50') / 100) : 0.5,
            y: start ? (src.y ?? 0.5) : 0.5,
            dim: src.dim || 0,
            mac: src.os !== 'win',
            hide: false,
            widgets: true,
          },
        ];
      }),
    );
  const theme = () => (document.documentElement.dataset.theme === 'light' ? 'Light' : 'Dark');
  let states = init(),
    scene = initial,
    appearance = theme(),
    inspect = false,
    timer = 0;
  const dlg = document.createElement('dialog');
  dlg.dataset.liveSetup = '';
  dlg.setAttribute('aria-labelledby', 'setup-title');
  dlg.innerHTML =
    '<header><h2 id="setup-title">Live Setup Preview</h2><button autofocus>Close</button></header><section><div class="ls-switch"></div><figure role="img"><canvas aria-hidden="true"></canvas></figure><div class="ls-seam"><button>Inspect seam</button></div><div class="ls-panel"></div></section>';
  const style = document.createElement('style');
  style.textContent = styles;
  dlg.append(style);
  const get = (s: string) => dlg.querySelector<HTMLElement>(s)!;
  const stage = get('figure'),
    canvas = dlg.querySelector('canvas')!,
    panel = get('.ls-panel'),
    seam = get('.ls-seam'),
    close = get('header button');
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  let excess = [0, 0],
    expanded = innerWidth >= 1024;
  const previous = document.body.style.overflow;
  const imported = () => scene === 'Dual' && !!src.layout;
  function render() {
    clearTimeout(timer);
    const s = states[scene],
      phone = scene === 'Phone',
      dual = scene === 'Dual',
      dark = appearance === 'Dark';
    const A = stage.clientWidth,
      B = stage.clientHeight - (dual ? 66 : 0);
    if (A < 1 || B < 1) return;
    const d = Math.min(3, Math.max(1.5, devicePixelRatio));
    canvas.width = Math.round(A * d);
    canvas.height = Math.round(B * d);
    canvas.style.height = B + 'px';
    c.setTransform(d, 0, 0, d, 0, 0);
    const gap = dual ? Math.max(4, Math.round(0.009 * A)) : 0;
    const w = phone
      ? Math.min(0.88 * B * s.ratio, 0.85 * A)
      : Math.min((0.92 * A - gap) / (dual ? 2 : 1), (0.84 * B) / (dual ? 9 / 16 + 0.16 : 1 / s.ratio + 0.16));
    const h = dual ? (w * 9) / 16 : w / s.ratio;
    const top = phone ? (B - h) / 2 : (B - h - w * 0.16) / 2;
    const base = top + h + 0.142 * w;
    if (!phone && !inspect) {
      const edge = base - Math.max(18, 0.052 * w);
      const grad = c.createLinearGradient(0, edge, 0, B);
      grad.addColorStop(0, dark ? '#4b4c51' : '#e4e6ea');
      grad.addColorStop(1, dark ? '#212328' : '#afb2b8');
      rect(c, 0, edge, A, B - edge, 0, grad);
    }
    const crop = framing(iw, ih, dual ? w * 2 : w, h, s.fill, s.zoom, s.x, s.y);
    excess = [crop.roomX, crop.roomY];
    const movable = !imported() && !inspect && s.fill && excess.some((v) => v > 0.01);
    canvas.style.touchAction = movable ? 'none' : 'pan-y';
    canvas.style.cursor = movable ? 'grab' : '';
    for (const [i, n] of ['x', 'y'].entries()) {
      const el = panel.querySelector<HTMLInputElement>('[name=' + n + ']');
      if (el) el.parentElement!.hidden = excess[i] < 0.01;
    }
    const draw = (i: number) => {
      c.save();
      const x = dual ? (i ? (A + gap) / 2 : (A - gap) / 2 - w) : (A - w) / 2;
      const rim = phone ? Math.max(3.6, w * 0.027) : dual ? gap / 2 : Math.max(2, 0.009 * w);
      const rad = phone ? w * 0.139 : 0;
      if (inspect) {
        const pivot = i ? (A + gap) / 2 : (A - gap) / 2;
        c.translate(pivot, B / 2);
        c.scale(4, 4);
        c.translate(i ? 0 : -w, -h / 2);
      } else {
        c.translate(x, top);
        if (!phone) {
          rect(c, w * 0.458, h, w * 0.084, 0.142 * w, 0, metal(c, w * 0.458, w * 0.084));
          c.save();
          c.shadowColor = '#0009';
          c.shadowBlur = 0.014 * w * d;
          c.shadowOffsetX = 0.03 * w * d;
          rect(c, 0.356 * w, h + 0.142 * w, w * 0.288, w * 0.019, w * 0.008, metal(c, 0.356 * w, 0.288 * w));
          c.restore();
        }
        c.save();
        c.shadowColor = dual ? 'transparent' : '#0007';
        c.shadowBlur = phone ? 18 : 8;
        c.shadowOffsetY = 6;
        rect(
          c,
          -rim,
          -rim,
          w + 2 * rim,
          h + (phone ? 2 : 2.7) * rim,
          rad + rim,
          phone ? metal(c, -rim, w + 2 * rim) : '#101113',
        );
        c.restore();
        if (phone)
          rect(c, -0.71 * rim, -0.71 * rim, w + 1.42 * rim, h + 1.42 * rim, rad + 0.71 * rim, '#171819');
      }
      rect(c, 0, 0, w, h, rad, '#121315');
      c.clip();
      if (imported()) {
        const l = src.layout!,
          m = l.monitors[i];
        c.save();
        if (l.flipH) {
          c.translate(w, 0);
          c.scale(-1, 1);
        }
        c.drawImage(im, m.drawSx, m.src.sy, m.src.sw, m.src.sh, 0, 0, w, h);
        c.restore();
        if (l.dimPct) rect(c, 0, 0, w, h, 0, 'rgba(0,0,0,' + l.dimPct / 100 + ')');
      } else c.drawImage(im, crop.dx - i * w, crop.dy, crop.dw, crop.dh);
      if (phone) {
        if (src.dimmer && s.dim <= 75) src.dimmer(c, w, h, s.dim);
        else if (s.dim) {
          const g = c.createLinearGradient(0, 0, 0, h * 0.48);
          g.addColorStop(0, 'rgba(0,0,0,' + s.dim / 100 + ')');
          g.addColorStop(1, 'transparent');
          rect(c, 0, 0, w, h * 0.48, 0, g);
        }
        clock(c, w, h, s.widgets);
      } else if (!i && !s.hide && !inspect) desktop(c, w, h, s.mac, dark);
      c.restore();
    };
    draw(0);
    if (dual) draw(1);
    if (phone) timer = window.setTimeout(render, 60000 - (Date.now() % 60000));
  }

  function radio(
    host: HTMLElement,
    name: string,
    label: string,
    values: string[],
    selected: string,
    set: (v: string) => void,
  ) {
    const field = document.createElement('fieldset');
    field.innerHTML =
      '<legend>' +
      label +
      '</legend>' +
      values
        .map(
          (v) =>
            '<label><input type="radio" name="' +
            name +
            '" value="' +
            v +
            '" ' +
            (v === selected ? 'checked' : '') +
            '><span>' +
            v +
            '</span></label>',
        )
        .join('');
    field.onchange = (e) => {
      const input = e.target as HTMLInputElement;
      set(input.value);
      update();
      get('input[name=' + name + ']:checked').focus({ preventScroll: true });
    };
    host.append(field);
  }
  function update() {
    const s = states[scene],
      phone = scene === 'Phone',
      dual = scene === 'Dual';
    dlg.dataset.appearance = appearance;
    seam.hidden = !dual;
    seam.firstElementChild!.textContent = inspect ? 'Show full desk' : 'Inspect seam';
    const tabs = get('.ls-switch');
    tabs.replaceChildren();
    radio(tabs, 'device', 'Device', ['Phone', 'Monitor', 'Dual'], scene, (v) => {
      scene = v;
      inspect = false;
    });
    const ratios: Record<string, number> = {
      '16:9': 16 / 9,
      '16:10': 1.6,
      '21:9': 21 / 9,
      '43:18 · 3440×1440': 43 / 18,
      '32:9': 32 / 9,
    };
    const known = Object.keys(ratios).find((k) => ratios[k] === s.ratio);
    const format =
      known ||
      (Math.abs(s.ratio - src.w / src.h) < 0.001
        ? src.w + '×' + src.h
        : s.ratio === 9 / 19.5
          ? '9:19.5'
          : s.ratio.toFixed(3) + ':1');
    if (!known) ratios[format] = s.ratio;
    const title = (phone ? 'Lock screen' : dual ? 'Two displays' : 'Display') + ' · ' + format;
    const note = imported()
      ? src.layout!.bezelGap + ' px compensation · Adjust crop in Splitter'
      : dual && dims.triple
        ? 'Three-screen image shown on two displays'
        : src.kind === 'organizer'
          ? 'Wallpaper only · Simulated framing'
          : 'Simulated framing';
    stage.setAttribute(
      'aria-label',
      [src.title || 'Wallpaper', title, imported() ? 'Splitter crop' : s.fill ? 'Fill' : 'Fit', note].join(
        ', ',
      ),
    );
    panel.replaceChildren();
    function text(tag: string, value: string) {
      const el = document.createElement(tag);
      el.textContent = value;
      panel.append(el);
      return el;
    }
    function toggle(name: string, label: string, value: boolean, fn: () => void) {
      const el = text('button', label);
      el.id = 'ls-' + name;
      el.setAttribute('aria-pressed', String(value));
      el.onclick = () => {
        fn();
        update();
        get('#ls-' + name).focus({ preventScroll: true });
      };
    }
    function slider(
      host: HTMLElement,
      k: 'zoom' | 'x' | 'y' | 'dim',
      label: string,
      min: number,
      max: number,
    ) {
      const l = document.createElement('div');
      const factor = k === 'dim' ? 1 : 100;
      const value = Math.round(s[k] * factor);
      l.innerHTML =
        '<label for="ls-range-' + k + '">' + label + '</label>' +
        ' <output>' +
        value +
        '%</output><input name="' +
        k +
        '" type="range" min="' +
        min +
        '" max="' +
        max +
        '" value="' +
        value +
        '">';
      const input = l.querySelector('input')!;
      input.id = 'ls-range-' + k;
      input.oninput = () => {
        s[k] = input.valueAsNumber / factor;
        l.querySelector('output')!.value = input.value + '%';
        render();
      };
      host.append(l);
    }
    text('h3', title);
    text('p', note);
    text('small', 'Appearance');
    radio(panel, 'appearance', 'Appearance', ['Light', 'Dark'], appearance, (v) => (appearance = v));
    if (phone) {
      toggle('widgets', 'Sample widgets', s.widgets, () => (s.widgets = !s.widgets));
      slider(panel, 'dim', 'Dim clock area', 0, 80);
    } else {
      if (!dual) {
        const select = document.createElement('select');
        select.setAttribute('aria-label', 'Display ratio');
        Object.keys(ratios).forEach((k) => select.add(new Option(k, k, false, k === format)));
        select.onchange = () => {
          s.ratio = ratios[select.value];
          update();
          get('select').focus({ preventScroll: true });
        };
        panel.append(select);
      }
      radio(
        panel,
        'system',
        'System',
        ['macOS', 'Windows'],
        s.mac ? 'macOS' : 'Windows',
        (v) => (s.mac = v === 'macOS'),
      );
      toggle('hide', 'Hide interface', s.hide, () => (s.hide = !s.hide));
    }
    if (!imported()) {
      const b = text('button', 'Framing · ' + (s.fill ? 'Fill' : 'Fit') + (expanded ? ' −' : ' +'));
      b.id = 'ls-framing';
      b.setAttribute('aria-expanded', String(expanded));
      b.onclick = () => {
        expanded = !expanded;
        update();
        get('#ls-framing').focus();
      };
      if (expanded) {
        radio(
          panel,
          'fit',
          'Framing',
          ['Fit', 'Fill'],
          s.fill ? 'Fill' : 'Fit',
          (v) => (s.fill = v === 'Fill'),
        );
        if (s.fill) {
          slider(panel, 'zoom', 'Zoom', 100, Math.max(200, Math.round((src.zoom || 1) * 100)));
          slider(panel, 'x', 'Position X', 0, 100);
          slider(panel, 'y', 'Position Y', 0, 100);
        }
      }
    }
    const reset = text('button', 'Reset preview');
    reset.id = 'ls-reset';
    reset.onclick = () => {
      states = init();
      scene = initial;
      appearance = theme();
      inspect = false;
      expanded = innerWidth >= 1024;
      update();
      get('#ls-reset').focus();
    };
    text('p', 'Preview only. Your download stays unchanged.');
    render();
  }
  seam.querySelector('button')!.onclick = () => {
    inspect = !inspect;
    update();
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      dlg.close();
      return;
    }
    if (e.key === 'Tab') {
      const all = Array.from(
        dlg.querySelectorAll<HTMLElement>('button,select,input:not([type=radio]),input:checked'),
      ).filter((el) => el.offsetWidth);
      if (e.shiftKey && document.activeElement === all[0]) {
        e.preventDefault();
        all.at(-1)?.focus();
      } else if (!e.shiftKey && document.activeElement === all.at(-1)) {
        e.preventDefault();
        close.focus();
      }
    }
    if (/^([fsdr?\/]|Arrow.*)$/i.test(e.key)) e.stopImmediatePropagation();
  };
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || canvas.style.cursor !== 'grab') return;
    const state = states[scene],
      from = [state.x, state.y];
    canvas.setPointerCapture(e.pointerId);
    canvas.onpointermove = (move) => {
      if (!canvas.hasPointerCapture(move.pointerId)) return;
      const delta = [move.clientX - e.clientX, move.clientY - e.clientY];
      for (const [i, axis] of (['x', 'y'] as const).entries()) {
        if (excess[i] <= 0.01) continue;
        const value = Math.max(0, Math.min(1, from[i] - delta[i] / excess[i]));
        state[axis] = value;
        const slider = panel.querySelector<HTMLInputElement>('input[name=' + axis + ']');
        if (slider) {
          slider.value = String(Math.round(value * 100));
          slider.parentElement!.querySelector('output')!.value = slider.value + '%';
        }
      }
      render();
    };
    canvas.onlostpointercapture = () => (canvas.onpointermove = null);
  };
  const observer = new ResizeObserver(render);
  const cleanup = () => {
    clearTimeout(timer);
    observer.disconnect();
    window.removeEventListener('keydown', keys, true);
    dlg.remove();
    canvas.width = canvas.height = 0;
    if (box) box.hidden = false;
    document.body.style.overflow = previous;
    button.focus({ preventScroll: true });
  };
  close.onclick = () => dlg.close();
  document.body.append(dlg);
  try {
    if (box) box.hidden = true;
    document.body.style.overflow = 'hidden';
    dlg.showModal();
    update();
    close.focus();
    observer.observe(stage);
    window.addEventListener('keydown', keys, true);
    dlg.onclose = cleanup;
  } catch (err) {
    cleanup();
    throw err;
  }
}
