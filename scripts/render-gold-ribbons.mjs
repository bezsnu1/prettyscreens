#!/usr/bin/env node
// Code-rendered phone wallpaper (1440x3120): curling metallic New Year ribbons drifting through a dark navy night.
// Technique: parametric 3D ribbon strips (centre curve + twisting width vector), each quad shaded from its normal
// (diffuse + anisotropic-ish specular + environment stripe reflection), painter-sorted by depth, with depth-of-field
// blur on near/far ribbons, bokeh dust and a soft warm glow behind the group.
// Usage: node scripts/render-gold-ribbons.mjs <out.png>
import sharp from 'sharp';

const W = 1440, H = 3120;
const out = process.argv[2] || '/tmp/out/ribbons.png';
let seed = 20270102;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const f = (n) => n.toFixed(1);
const svg = (inner, defs = '') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${inner}</svg>`);
const layer = async (inner, defs, blur) => { let p = sharp(svg(inner, defs)); if (blur) p = p.blur(blur); return p.png().toBuffer(); };
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const hex = (c) => '#' + c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');

// metal ramps: dark -> mid -> bright -> white-hot
const GOLD = [[36, 20, 6], [150, 96, 28], [236, 178, 78], [255, 240, 196]];
const ROSE = [[40, 18, 22], [160, 82, 76], [238, 154, 132], [255, 228, 214]];
const SILVER = [[14, 22, 40], [92, 112, 150], [190, 208, 236], [250, 252, 255]];
const ramp = (R, t) => { t = Math.max(0, Math.min(1, t)) * 3; const i = Math.min(2, Math.floor(t)); return mix(R[i], R[i + 1], t - i); };

const light = norm([-0.5, -0.6, 0.62]);
function ribbon(spec) {
  const { pts, width, twist, ramp: R, steps = 260 } = spec;
  // centre curve: Catmull-like via cosine sums defined by caller
  const quads = [];
  let prev = null;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = pts(t), c2 = pts(Math.min(1, t + 0.002)), c1 = pts(Math.max(0, t - 0.002));
    const T = norm(c2.map((x, k) => x - c1[k]));
    const ref = Math.abs(T[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    const B = norm(cross(T, ref)), N0 = cross(T, B);
    const a = twist(t), wv = norm(B.map((x, k) => x * Math.cos(a) + N0[k] * Math.sin(a)));
    const nv = norm(cross(T, wv));
    const hw = width(t) / 2;
    const L = c.map((x, k) => x - wv[k] * hw), Rr = c.map((x, k) => x + wv[k] * hw);
    const cur = { L, R: Rr, n: nv, c };
    if (prev) quads.push({ a: prev, b: cur });
    prev = cur;
  }
  return quads.map(({ a, b }) => {
    const n = norm(a.n.map((x, k) => x + b.n[k]));
    const diff = Math.abs(dot(n, light));
    const view = Math.abs(n[2]);
    const hv = norm(light.map((x, k) => x + (k === 2 ? 1 : 0)));
    const spec = Math.pow(Math.abs(dot(n, hv)), 18);
    // environment: horizontal light stripes reflected off the ribbon normal
    const env = Math.sin((n[1] * 2.6 + n[0] * 1.3) * 3.2 + 1) * 0.5 + 0.5;
    const v = 0.1 + diff * 0.5 + env * 0.28 + spec * 0.75 + (1 - view) * 0.12;
    return { z: (a.c[2] + b.c[2]) / 2, pts: [a.L, a.R, b.R, b.L], col: ramp(R, v) };
  });
}
// perspective projection
const proj = (p) => { const s = 1500 / (1500 - p[2]); return [W / 2 + (p[0]) * s, H / 2 + (p[1]) * s]; };
const poly = (q) => {
  const P = q.pts.map(proj).map((p) => `${f(p[0])},${f(p[1])}`).join(' ');
  const c = hex(q.col);
  return `<polygon points="${P}" fill="${c}" stroke="${c}" stroke-width="1.1" stroke-linejoin="round"/>`;
};
const rb = async (spec, blur) => {
  const quads = ribbon(spec).sort((a, b) => a.z - b.z);
  return layer(quads.map(poly).join(''), '', blur);
};

// ribbon centre curves (x,y in px around centre, z depth): sweeping S-curves with loops, kept between y 26% and 88%
const wave = (x0, ampX, freq, ph, yTop, yBot, zBase, zAmp, loop = 0) => (t) => {
  const y = yTop + (yBot - yTop) * t - H / 2;
  const a = t * Math.PI * 2 * freq + ph;
  return [x0 + ampX * Math.sin(a) + loop * Math.sin(a * 2.1) * Math.cos(a * 0.7), y + loop * 0.35 * Math.cos(a * 2.1), zBase + zAmp * Math.cos(a * 1.3 + ph)];
};
const mainGold = { pts: wave(60, 330, 1.35, 0.4, H * 0.3, H * 0.8, 0, 380, 120), width: (t) => 150 + 40 * Math.sin(t * 9), twist: (t) => t * 15 + 0.5, ramp: GOLD, steps: 520 };
const roseR = { pts: wave(-80, 400, 1.1, 2.1, H * 0.3, H * 0.82, -150, 420, 90), width: (t) => 110 + 30 * Math.sin(t * 7 + 1), twist: (t) => t * 12 + 2, ramp: ROSE, steps: 480 };
const silverR = { pts: wave(190, 260, 1.7, 4.0, H * 0.33, H * 0.8, -300, 300, 70), width: (t) => 76 + 20 * Math.sin(t * 11), twist: (t) => t * 17 + 1, ramp: SILVER, steps: 480 };
const nearGold = { pts: wave(-260, 220, 0.8, 5.0, H * 0.36, H * 0.84, 620, 160, 40), width: (t) => 260 + 60 * Math.sin(t * 5), twist: (t) => t * 6 + 3, ramp: GOLD, steps: 340 };
const farGold = { pts: wave(300, 200, 1.2, 1.0, H * 0.3, H * 0.8, -900, 120, 40), width: (t) => 90, twist: (t) => t * 10, ramp: GOLD, steps: 300 };

// ---- background: night navy, warm glow behind the ribbons, subtle vertical gradient
const bgDefs = `<radialGradient id="g" cx="0.45" cy="0.55" r="0.7"><stop offset="0" stop-color="#2a2140"/><stop offset="0.4" stop-color="#141830"/><stop offset="0.8" stop-color="#080b1a"/><stop offset="1" stop-color="#04060e"/></radialGradient>
<radialGradient id="w" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#e8a24a" stop-opacity="0.38"/><stop offset="1" stop-color="#e8a24a" stop-opacity="0"/></radialGradient>`;
const bgBuf = await layer(`<rect width="${W}" height="${H}" fill="url(#g)"/><ellipse cx="${W * 0.5}" cy="${H * 0.58}" rx="${W * 0.7}" ry="${H * 0.26}" fill="url(#w)"/>`, bgDefs, 0);

// ---- bokeh dust at three depths
const dust = (n, r0, r1, op, blur) => {
  let s = '';
  for (let i = 0; i < n; i++) {
    const r = rr(r0, r1), x = rr(0, W), y = rr(H * 0.08, H * 0.96);
    const warm = rnd() < 0.75;
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${warm ? '#ffcf86' : '#cfe0ff'}" fill-opacity="${(op * rr(0.4, 1)).toFixed(2)}"/>`;
  }
  return layer(s, '', blur);
};
const dustFar = await dust(70, 3, 9, 0.7, 1.2);
const dustMid = await dust(26, 18, 46, 0.2, 5);
const dustNear = await dust(7, 70, 150, 0.12, 22);

const farBuf = await rb(farGold, 9);
const silverBuf = await rb(silverR, 0.8);
const roseBuf = await rb(roseR, 0.6);
const mainBuf = await rb(mainGold, 0);
const nearBuf = await rb(nearGold, 26);

const comp = [{ input: dustNear }, { input: farBuf }, { input: dustFar }, { input: silverBuf }, { input: roseBuf }, { input: dustMid }, { input: mainBuf }, { input: nearBuf }];
const base = await sharp(bgBuf).composite(comp).raw().toBuffer({ resolveWithObject: true });
const { data, info } = base;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * info.channels;
  const vx = (x / W - 0.5) * 1.1, vy = (y / H - 0.55) * 0.9, vig = 1 - 0.4 * (vx * vx + vy * vy);
  for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round(data[i + c] * vig + (rnd() + rnd() - 1) * 3)));
}
await sharp(data, { raw: { width: W, height: H, channels: info.channels } }).png().toFile(out);
console.log('wrote', out);
