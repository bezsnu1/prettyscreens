#!/usr/bin/env node
// Code-rendered 4K wallpaper: long-exposure star trails over a snowy valley with a glowing tent.
// Technique: stars on circles around the celestial pole, drawn as sub-pixel stepped additive arcs
// (magnitude -> width/brightness, colour temperature), faint Milky Way band with dust lanes,
// airglow + light-pollution horizon, fBm mountain ridge, SVG foreground (snow, spruces, lit tent) and bloom.
// Usage: node scripts/render-star-trails-tent.mjs <out.png>
import sharp from 'sharp';

const W = 3840, H = 2160;
const out = process.argv[2] || '/tmp/out/startrails.png';
let seed = 20270107;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = t => t * t * (3 - 2 * t);
const f = v => v.toFixed(1);

// 2D value noise
const P = Array.from({ length: 256 * 256 }, () => rnd());
const hv = (x, y) => P[((y & 255) << 8) | (x & 255)];
const n2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
  return lerp(lerp(hv(xi, yi), hv(xi + 1, yi), fx), lerp(hv(xi, yi + 1), hv(xi + 1, yi + 1), fx), fy); };
const fbm = (x, y, o = 5) => { let a = 0.5, s = 0, fr = 1; for (let k = 0; k < o; k++) { s += a * n2(x * fr, y * fr); fr *= 2.03; a *= 0.5; } return s; };

const HOR = H * 0.7;
const pole = [W * 0.6, H * 0.27];
const buf = new Float32Array(W * H * 3);

// ---- sky: deep navy up high, teal airglow near the horizon, warm town glow low right
const stops = [[0, [3, 6, 22]], [0.45, [10, 24, 62]], [0.8, [22, 62, 98]], [1, [74, 128, 142]]];
const skyAt = t => { for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const k = (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]); return stops[i - 1][1].map((v, c) => lerp(v, stops[i][1][c], sm(k))); } return stops[3][1]; };
// Milky Way: a tilted band with dust lanes
const mwA = -0.52, mwC = [W * 0.34, H * 0.25];
for (let y = 0; y < HOR + 40; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const t = clamp(y / HOR), c = skyAt(Math.pow(t, 1.5));
  const dx = x - mwC[0], dy = y - mwC[1];
  const along = dx * Math.cos(mwA) + dy * Math.sin(mwA), across = -dx * Math.sin(mwA) + dy * Math.cos(mwA);
  const wob = (fbm(along * 0.0016 + 3, 7, 4) - 0.5) * 380;
  const band = Math.exp(-((across + wob) ** 2) / (2 * 300 * 300));
  const cloud = fbm(x * 0.0035, y * 0.0035, 6), fine = fbm(x * 0.012 + 40, y * 0.012, 4);
  const dust = clamp((fbm(x * 0.0042 + 9, y * 0.0042 + 2, 5) - 0.46) * 3.4);
  const mw = band * (0.3 + 1.1 * cloud) * (1 - 0.8 * dust) * (0.7 + 0.6 * fine) * (1 - 0.8 * t * t);
  buf[i] = c[0] + mw * 52; buf[i + 1] = c[1] + mw * 66; buf[i + 2] = c[2] + mw * 84;
  const tg = Math.exp(-(((x - W * 0.86) / (W * 0.22)) ** 2) - (((y - HOR) / (H * 0.2)) ** 2)); // town glow
  buf[i] += 120 * tg; buf[i + 1] += 56 * tg; buf[i + 2] += 24 * tg;
}

// ---- star trails
function splat(x, y, r, col, a) {
  const x0 = Math.max(0, Math.floor(x - r * 2.5)), x1 = Math.min(W - 1, Math.ceil(x + r * 2.5));
  const y0 = Math.max(0, Math.floor(y - r * 2.5)), y1 = Math.min(H - 1, Math.ceil(y + r * 2.5));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d2 = ((xx - x) ** 2 + (yy - y) ** 2) / (r * r);
    if (d2 > 6.25) continue;
    const k = a * Math.exp(-d2 * 1.6), i = (yy * W + xx) * 3;
    buf[i] += col[0] * k; buf[i + 1] += col[1] * k; buf[i + 2] += col[2] * k;
  }
}
const temps = [[255, 196, 150], [255, 228, 200], [255, 255, 255], [200, 220, 255], [160, 190, 255], [255, 170, 120]];
const SWEEP = 0.78; // radians of rotation during the exposure
for (let n = 0; n < 2900; n++) {
  const r = Math.pow(rnd(), 0.8) * 3300 + 40;
  const th0 = rnd() * Math.PI * 2;
  const mag = Math.pow(rnd(), 3.2);                      // few bright, many faint
  const wid = 0.55 + mag * 1.9, bri = (0.1 + mag * 0.95) * (th0 > 0 ? 1 : 1);
  const col = temps[Math.floor(rnd() * temps.length)];
  const sweep = SWEEP * rr(0.97, 1.0);
  const len = r * sweep, steps = Math.max(4, Math.ceil(len / (wid * 0.7)));
  // only the part of the arc that can reach the sky region matters; skip fully hidden arcs
  for (let s = 0; s <= steps; s++) {
    const th = th0 + sweep * s / steps;
    const x = pole[0] + r * Math.cos(th), y = pole[1] + r * Math.sin(th);
    if (y > HOR + 20 || y < -10 || x < -10 || x > W + 10) continue;
    const fade = Math.min(1, s / 4, (steps - s) / 4);     // soft start/end of the exposure
    const horizonFade = 1 - 0.7 * clamp((y - H * 0.5) / (HOR - H * 0.5));
    splat(x, y, wid, col, bri * 0.5 * fade * horizonFade * (0.55 + 0.45 * clamp(x / (W * 0.4))) * (0.9 + 0.2 * Math.sin(s * 0.9 + n)));
  }
}
// a few short faint satellite/aircraft dashes crossing the trails
for (let k = 0; k < 2; k++) {
  const x0 = rr(0.1, 0.5) * W, y0 = rr(0.05, 0.3) * H, ang = rr(0.2, 0.6), L = rr(900, 1500);
  for (let s = 0; s < L; s += 1.2) if (Math.floor(s / 38) % 2 === 0 || k === 1) splat(x0 + s * Math.cos(ang), y0 + s * Math.sin(ang), 1.1, [255, 240, 220], 0.45 * (1 - s / L));
}

// ---- bloom on the sky only
const toneBuf = (b, sc) => { const t = Buffer.alloc(W * H * 3); for (let i = 0; i < t.length; i++) t[i] = clamp(Math.round(b[i] * sc), 0, 255); return t; };
const skyRaw = Buffer.from(toneBuf(buf, 1));
const glow1 = await sharp(skyRaw, { raw: { width: W, height: H, channels: 3 } }).blur(7).raw().toBuffer();
const glow2 = await sharp(skyRaw, { raw: { width: W, height: H, channels: 3 } }).blur(40).raw().toBuffer();
const sky = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
  const i = (y * W + x) * 3 + c;
  const g = (rnd() + rnd() - 1) * 2.2;
  sky[i] = clamp(Math.round(buf[i] + glow1[i] * 0.35 + glow2[i] * 0.22 + g), 0, 255);
}

// ---- foreground (SVG): far ridge, snow field, spruces, lit tent
const ridge = (base, amp, fr, off) => Array.from({ length: Math.ceil(W / 8) + 1 }, (_, k) => { const x = k * 8; return [x, (base - (fbm(x * fr + off, off, 6) - 0.4) * amp) * H]; });
const poly = (pts, bottom) => `M0 ${bottom} ` + pts.map(([x, y]) => `L${f(x)} ${f(y)}`).join(' ') + ` L${W} ${bottom} Z`;
const far = ridge(0.665, 0.34, 0.0011, 5);
const mid = ridge(0.7, 0.2, 0.0019, 21);
const snowY = x => { const t = x / W; return H * (0.79 + 0.025 * Math.sin(t * 5.2 + 1) + 0.03 * (fbm(x * 0.0012, 61, 4) - 0.5) + 0.05 * Math.pow(Math.abs(t - 0.5), 2)); };
const snowPts = Array.from({ length: Math.ceil(W / 8) + 1 }, (_, k) => [k * 8, snowY(k * 8)]);
function spruce(cx, base, h, w, shade) {
  const tiers = Math.round(7 + h / 60); let d = '';
  for (let t = 0; t < tiers; t++) {
    const k = t / tiers, yTop = base - h + h * k * 0.92, yBot = base - h + h * Math.min(1, (t + 1.6) / tiers);
    const half = w * (0.12 + 0.88 * Math.pow((t + 1) / tiers, 0.92)) * (0.9 + 0.2 * rnd());
    const droop = half * 0.12;
    d += `M${f(cx)} ${f(yTop)} L${f(cx + half)} ${f(yBot + droop)} Q${f(cx + half * 0.5)} ${f(yBot - h * 0.01)} ${f(cx)} ${f(yBot - h * 0.012)} Q${f(cx - half * 0.5)} ${f(yBot - h * 0.01)} ${f(cx - half)} ${f(yBot + droop)} Z `;
  }
  return `<path d="${d}" fill="${shade}"/><rect x="${f(cx - w * 0.04)}" y="${f(base - h * 0.05)}" width="${f(w * 0.08)}" height="${f(h * 0.08)}" fill="${shade}"/>`;
}
let trees = '', farTrees = '';
for (let k = 0; k < 90; k++) { const x = rr(-40, W + 40), y = mid[Math.min(mid.length - 1, Math.max(0, Math.round(x / 8)))][1] + 12; farTrees += spruce(x, y, rr(60, 120), rr(14, 28), '#0b1530'); }
const treeSpots = [[-10, 1.0], [150, 0.82], [330, 0.62], [480, 0.42], [W - 40, 1.05], [W - 260, 0.7], [W - 430, 0.5], [W - 560, 0.38], [1180, 0.2], [2000, 0.16], [2850, 0.24], [3150, 0.3]];
for (const [x, s] of treeSpots.sort((a, b) => a[1] - b[1])) { const h = 560 * s + 120, base = snowY(x) + 20 + 40 * s; trees += spruce(x, base, h, h * 0.27, s > 0.3 ? '#03070f' : '#080f24'); }
// tent: dome with a lit door, right-third line
const tx = W * 0.665, ty = snowY(W * 0.665) + 78, tw = 190, th = 132;
const tent = `
  
  <path d="M${f(tx - tw)} ${f(ty)} C${f(tx - tw * 1.02)} ${f(ty - th * 1.36)} ${f(tx + tw * 1.02)} ${f(ty - th * 1.36)} ${f(tx + tw)} ${f(ty)} Z" fill="url(#tentbody)"/>
  <path d="M${f(tx - tw * 0.28)} ${f(ty)} C${f(tx - tw * 0.3)} ${f(ty - th * 0.86)} ${f(tx + tw * 0.3)} ${f(ty - th * 0.86)} ${f(tx + tw * 0.28)} ${f(ty)} Z" fill="#ffd27a" opacity="0.9"/>
  <path d="M${f(tx - tw * 0.02)} ${f(ty - th * 0.88)} L${f(tx - tw * 0.02)} ${f(ty)}" stroke="#7a3e12" stroke-width="3" opacity="0.5"/>
  <path d="M${f(tx - tw)} ${f(ty)} C${f(tx - tw * 1.02)} ${f(ty - th * 1.36)} ${f(tx + tw * 1.02)} ${f(ty - th * 1.36)} ${f(tx + tw)} ${f(ty)}" fill="none" stroke="#ffb45a" stroke-width="3" opacity="0.35"/>
  <path d="M${f(tx - tw * 0.9)} ${f(ty - th * 0.45)} L${f(tx - tw * 1.7)} ${f(ty + 22)} M${f(tx + tw * 0.9)} ${f(ty - th * 0.45)} L${f(tx + tw * 1.7)} ${f(ty + 22)}" stroke="#e9b778" stroke-width="2" opacity="0.4"/>
  <path d="M${f(tx - tw)} ${f(ty)} C${f(tx - tw * 1.02)} ${f(ty - th * 1.36)} ${f(tx + tw * 1.02)} ${f(ty - th * 1.36)} ${f(tx + tw)} ${f(ty)} Z" fill="url(#tentside)"/>
  <rect x="${f(tx + tw * 1.25)}" y="${f(ty - 4)}" width="26" height="6" fill="#0a1020"/>`;
const defs = `<defs>
  <clipPath id="snowclip"><path d="${poly(snowPts, H)}"/></clipPath>
  <linearGradient id="mt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a5a8a"/><stop offset="0.25" stop-color="#1d3258"/><stop offset="1" stop-color="#0a1632"/></linearGradient>
  <linearGradient id="mt2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c3260"/><stop offset="1" stop-color="#091430"/></linearGradient>
  <linearGradient id="sn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34528a"/><stop offset="0.3" stop-color="#1a2f5a"/><stop offset="1" stop-color="#050a1a"/></linearGradient>
  <radialGradient id="warm" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffb04a" stop-opacity="0.85"/><stop offset="0.35" stop-color="#ff8a30" stop-opacity="0.38"/><stop offset="1" stop-color="#ff7a20" stop-opacity="0"/></radialGradient>
  <linearGradient id="tentside" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a0f18" stop-opacity="0.55"/><stop offset="0.3" stop-color="#2a0f18" stop-opacity="0"/><stop offset="0.7" stop-color="#2a0f18" stop-opacity="0"/><stop offset="1" stop-color="#2a0f18" stop-opacity="0.7"/></linearGradient>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.006 0.02" numOctaves="5" seed="7"/><feColorMatrix values="0 0 0 0 0.75  0 0 0 0 0.85  0 0 0 0 1  0 0 0 1.6 -0.62"/></filter>
  <radialGradient id="tentbody" cx="0.5" cy="0.85" r="0.75"><stop offset="0" stop-color="#ffbe62"/><stop offset="0.5" stop-color="#e0742a"/><stop offset="1" stop-color="#5a2a22"/></radialGradient>
  <linearGradient id="drift" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9dc0f0" stop-opacity="0"/><stop offset="0.5" stop-color="#a8c8f4" stop-opacity="0.16"/><stop offset="1" stop-color="#9dc0f0" stop-opacity="0"/></linearGradient>
</defs>`;
const farSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${defs}
  <path d="${poly(far, H)}" fill="url(#mt)"/><path d="${poly(mid, H)}" fill="url(#mt2)"/>${farTrees}</svg>`;
let drifts = '';
for (let k = 0; k < 9; k++) { const cx = rr(0.05, 0.95) * W, cy = snowY(cx) + rr(40, 260); drifts += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rr(180, 520))}" ry="${f(rr(8, 22))}" fill="url(#drift)"/>`; }
const nearSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${defs}
  <path d="${poly(snowPts, H)}" fill="url(#sn)"/>${drifts}
    <ellipse cx="${f(tx)}" cy="${f(ty - 10)}" rx="${tw * 2.6}" ry="${f(tw * 0.55)}" fill="url(#warm)"/>
  <ellipse cx="${f(tx + tw * 0.1)}" cy="${f(ty + 22)}" rx="${tw * 1.5}" ry="${f(tw * 0.22)}" fill="url(#warm)" opacity="0.8"/>
  ${tent}
  <ellipse cx="${f(tx)}" cy="${f(ty - th * 0.3)}" rx="${tw * 1.5}" ry="${f(th * 1.1)}" fill="url(#warm)" opacity="0.5"/>
  ${trees}</svg>`;
const farPng = await sharp(Buffer.from(farSvg)).blur(1.2).png().toBuffer();
const nearPng = await sharp(Buffer.from(nearSvg)).blur(0.9).png().toBuffer();
// snow sparkle, drawn after the snow so it stays sharp
let spark = '';
for (let k = 0; k < 700; k++) { const x = rnd() * W, y = snowY(x) + Math.pow(rnd(), 0.8) * (H - snowY(x)); const near = Math.hypot(x - tx, y - ty) < 700; spark += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr(0.5, 1.4) * (0.6 + (y / H)))}" fill="${near ? '#ffd9a0' : '#cfe0ff'}" opacity="${f(rr(0.25, 0.8))}"/>`; }
const sparkPng = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${spark}</svg>`)).png().toBuffer();
// order: sky, far ridges, snow+tent+trees, sparkle (trees re-cover it via a second pass would be overkill: sparkle sits only on snow rows)
let img = sharp(sky, { raw: { width: W, height: H, channels: 3 } }).png();
const composed = await img.toBuffer();
await sharp(composed).composite([{ input: farPng }, { input: nearPng }, { input: sparkPng }]).png().toFile(out);
console.log('wrote', out, W, H);
