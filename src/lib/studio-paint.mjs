import { plan } from './studio.mjs';
const lut = Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const L = (r, g, b) => 0.2126 * lut[r] + 0.7152 * lut[g] + 0.0722 * lut[b];
const mix = (v, a, b) => Math.round(v * (1 - a) + b * a);
const lightMin = Math.min(L(224, 242, 214), L(255, 235, 186));
function contrast(c, box, prefer) {
  const { x, y, w, h } = box,
    im = c.getImageData(x, y, w, h),
    d = im.data;
  function range(a, b) {
    let lo = 1,
      hi = 0;
    for (let i = 0; i < d.length; i += 4) {
      let l = L(mix(d[i], a, b), mix(d[i + 1], a, b), mix(d[i + 2], a, b));
      lo = Math.min(lo, l);
      hi = Math.max(hi, l);
    }
    return [lo, hi];
  }
  const [lo, hi] = range(0, 0);
  function solve(b) {
    let l = hi - lo >= 0.6 ? 30 : 0,
      r = b ? 72 : 70;
    while (l < r) {
      let m = (l + r) >> 1,
        [min, max] = range(m / 100, b);
      if (
        b
          ? (min + 0.05) / (Math.max(L(50, 70, 59), L(83, 55, 33)) + 0.05) >= 4.6
          : (lightMin + 0.05) / (max + 0.05) >= 4.6
      )
        r = m;
      else l = m + 1;
    }
    return l;
  }
  let light = solve(0),
    dark = solve(255),
    ink = Math.abs(light - dark) <= 4 ? prefer : dark < light;
  let alpha = (ink ? dark : light) / 100;
  if (alpha) {
    let u = Math.min(c.canvas.width, c.canvas.height) / 100,
      ex = Math.ceil(15 * u),
      a = Math.max(0, x - ex),
      b = Math.max(0, y - ex);
    let area = c.getImageData(
      a,
      b,
      Math.min(c.canvas.width - a, x + w + ex - a),
      Math.min(c.canvas.height - b, y + h + ex - b),
    );
    for (let j = 0, k = 0; j < area.height; j++)
      for (let i = 0; i < area.width; i++, k += 4) {
        let t = Math.max(
          0,
          Math.min(1, (Math.max(x - a - i, i + a - x - w, y - b - j, j + b - y - h) / u - 3) / 12),
        );
        let f = alpha * (1 - 3 * t * t + 2 * t * t * t);
        for (let z = k; z < k + 3; z++) area.data[z] = mix(area.data[z], f, ink ? 255 : 0);
      }
    c.putImageData(area, a, b);
  }
  const pixels = c.getImageData(x, y, w, h).data;
  let ratio = Infinity;
  for (let i = 0; i < pixels.length; i += 4) {
    let v = L(pixels[i], pixels[i + 1], pixels[i + 2]);
    ratio = Math.min(
      ratio,
      ink ? (v + 0.05) / (Math.max(L(50, 70, 59), L(83, 55, 33)) + 0.05) : (lightMin + 0.05) / (v + 0.05),
    );
  }
  if (!(ratio >= 4.5)) throw Error('Choose a different background.');
  return { ink, ratio };
}
function tint(c, w, h) {
  let d = c.getImageData(0, 0, w, h).data,
    s = [];
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 32; j++) {
      let k = 4 * (Math.floor(((i + 0.5) * w) / 32) + w * Math.floor(((j + 0.5) * h) / 32));
      s.push([d[k], d[k + 1], d[k + 2]]);
    }
  let bins = new Map();
  for (let rgb of s.sort((a, b) => L(...a) - L(...b)).slice(102, -102)) {
    let key = rgb.reduce((v, n) => v * 8 + (n >> 5), 0);
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(rgb);
  }
  let group = [...bins].sort((a, b) => b[1].length - a[1].length || a[0] - b[0])[0][1];
  let avg = [0, 1, 2].map((i) => Math.round(group.reduce((sum, v) => sum + v[i], 0) / group.length)),
    bright = L(...avg) >= 0.3;
  return 'rgb(' + avg.map((v) => mix(v, bright ? 0.72 : 0.7, bright ? 255 : 0)).join(',') + ')';
}
export function paint(c, s, image) {
  let W = c.canvas.width,
    H = c.canvas.height;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  let { rows, cut, cardY, u, p, X, Y, offset } = plan(c, s);
  const card = s.tp === 'card',
    monitor = Math.round(X * 100),
    split = Math.floor((monitor * 2) / 3),
    w = card && !p && monitor === W ? split : W,
    h = card && p ? Math.floor(Y * cardY) : H;
  if (image) {
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    let k = Math.max(w / image.width, h / image.height);
    c.drawImage(image, (w - image.width * k) / 2, (h - image.height * k) / 2, image.width * k, image.height * k);
    c.restore();
  }
  if (card) {
    c.fillStyle = image ? tint(c, w, h) : s.bg === 'black' ? 'black' : '#f8e4e3';
    if (p) c.fillRect(0, h, W, H - h);
    else c.fillRect(offset + split, 0, monitor - split, H);
  }
  if (!rows.length) return { cut, rows, box: null };
  const x = Math.floor(
    Math.min(
      ...rows.map(
        (r) =>
          r.x -
          (r.mark
            ? (p ? (r.mark.startsWith('Q') ? 17 : r.mark === 'box' ? 8 : 9) : card ? 3.5 : (4.8 * u) / X) * X
            : 0),
      ),
    ) - 2,
  );
  const y = Math.floor(Math.min(...rows.map((r) => r.y0)) - 2);
  const box = {
    x,
    y,
    w: Math.ceil(Math.max(...rows.map((r) => r.r)) + 2 - x),
    h: Math.ceil(Math.max(...rows.map((r) => r.y0 + r.h)) + 2 - y),
  };
  const { ink, ratio } = contrast(c, box, ['three', 'whisper'].includes(s.tp));
  const accent = ink ? "#533721" : "#ffebba";
  for (const [i, r] of rows.entries()) {
    let fs = r.size * u,
      z = r.markSize,
      b = r.y0 + r.lines[0].base - (r.lines[0].up - r.lines[0].down) / 2;
    b = Math.max(b, r.y0 + Math.max(r.mark ? z : 0, r.item.done ? fs : 0) / 2);
    c.fillStyle = c.strokeStyle = r.item.done ? (ink ? '#32463b' : '#e0f2d6') : ink ? '#16181d' : 'white';
    if (r.role === 'year' && s.tp === 'word') c.fillStyle = accent;
    c.font = r.font;
    c.letterSpacing = r.spacing;
    let end;
    for (const l of r.lines) {
      let a = r.center ? r.x + (r.r - r.x - l.w - (r.item.done ? 1.1 * fs : 0)) / 2 : r.x;
      c.fillText(l.a, a + l.l, r.y0 + l.base);
      end ??= a + l.w + 0.1 * fs;
    }
    c.letterSpacing = '0px';
    let a = r.x - (p ? (r.mark.startsWith('Q') ? 17 : r.mark === 'box' ? 8 : 9) : card ? 3.5 : (4.8 * u) / X) * X;
    if (r.mark === 'box') {
      c.lineWidth = z * 0.085;
      c.beginPath();
      c.roundRect(a + c.lineWidth / 2, b - z * 0.455, z - c.lineWidth, z - c.lineWidth, z * 0.18);
      c.stroke();
    } else if (r.mark) {
      c.fillStyle = accent;
      c.font = r.mark.startsWith('Q')
        ? '400 ' + z + 'px "Instrument Serif",serif'
        : '650 ' + z + 'px "Inter Variable",sans-serif';
      let m = c.measureText(r.mark);
      c.fillText(r.mark, a, b + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    }
    if (r.item.done) {
      if (r.mark !== 'box') {
        a = end;
        z = fs;
      }
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = 0.11 * z;
      c.beginPath();
      c.moveTo(a + 0.2 * z, b);
      c.lineTo(a + 0.43 * z, b + 0.22 * z);
      c.lineTo(a + 0.82 * z, b - 0.22 * z);
      c.stroke();
    }
    if (s.tp === 'three' && i) {
      c.fillStyle = accent;
      let prev = rows[i - 1];
      c.fillRect(r.x, (prev.y0 + prev.h + r.y0) / 2, r.r - r.x, u * (p ? 0.28 : 0.18));
    }
  }
  return { rows, cut, box, ratio };
}
export function home(c) {
  let { width: w, height: h } = c.canvas,
    s = w * 0.04,
    p = Math.ceil(3 * s);
  const pad = document.createElement('canvas');
  pad.width = w + 2 * p;
  pad.height = h + 2 * p;
  const ctx = pad.getContext('2d');
  for (const [x, a, i, j] of [
    [0, 1, 0, p],
    [0, w, p, w],
    [w - 1, 1, p + w, p],
  ])
    for (const [y, b, k, l] of [
      [0, 1, 0, p],
      [0, h, p, h],
      [h - 1, 1, p + h, p],
    ])
      ctx.drawImage(c.canvas, x, y, a, b, i, k, j, l);
  if ('filter' in c) {
    c.filter = 'blur(' + s + 'px)';
    c.drawImage(pad, -p, -p);
    c.filter = 'none';
  } else {
    const im = c.getImageData(0, 0, w, h),
      d = im.data,
      tmp = new Uint8ClampedArray(d.length);
    for (let pass = 0; pass < 3; pass++)
      for (let axis = 0; axis < 2; axis++) {
        const len = axis ? h : w,
          n = axis ? w : h,
          stride = axis ? w * 4 : 4,
          src = axis ? tmp : d,
          dst = axis ? d : tmp,
          r = Math.round(s);
        for (let j = 0; j < n; j++)
          for (let ch = 0; ch < 4; ch++) {
            const base = j * (axis ? 4 : 4 * w) + ch,
              get = (i) => src[base + Math.min(len - 1, Math.max(0, i)) * stride];
            let sum = 0;
            for (let i = -r; i <= r; i++) sum += get(i);
            for (let i = 0; i < len; i++) {
              dst[base + stride * i] = sum / (2 * r + 1);
              sum += get(i + r + 1) - get(i - r);
            }
          }
      }
    c.putImageData(im, 0, 0);
  }
  pad.width = pad.height = 0;
  c.fillStyle = 'rgba(0,0,0,.42)';
  c.fillRect(0, 0, w, h);
}
