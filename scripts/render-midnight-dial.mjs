#!/usr/bin/env node
// Code-rendered 4K wallpaper: a golden midnight dial seconds before the New Year.
// Technique: polar tick geometry (60 ticks, 12 hour bars) + comet-like second-hand sweep built from fading arc
// segments, radial god-rays from the 12 o'clock mark, tumbling gold confetti (rotated, foreshortened rectangles)
// with depth-of-field blur, multi-scale glow. Usage: node scripts/render-midnight-dial.mjs <out.png>
import sharp from 'sharp';

const W = 3840, H = 2160;
const out = process.argv[2] || '/tmp/out/dial.png';
let seed = 20261231;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const svg = (inner, defs = '') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${inner}</svg>`);
const layer = async (inner, defs, blur) => {
  let p = sharp(svg(inner, defs));
  if (blur) p = p.blur(blur);
  return p.png().toBuffer();
};

const CX = W * 0.68, CY = H * 0.52, R = H * 0.38;
const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [CX + Math.cos(a) * r, CY + Math.sin(a) * r]; };
const f = (n) => n.toFixed(1);

// ---- background: midnight navy with a warm bloom behind the dial
const bgDefs = `<radialGradient id="g" cx="${CX / W}" cy="${CY / H}" r="0.85"><stop offset="0" stop-color="#2a2144"/><stop offset="0.35" stop-color="#141633"/><stop offset="1" stop-color="#05060f"/></radialGradient>
<radialGradient id="w" cx="${CX / W}" cy="${CY / H}" r="0.4"><stop offset="0" stop-color="#ffb860" stop-opacity="0.42"/><stop offset="0.5" stop-color="#d97a3a" stop-opacity="0.12"/><stop offset="1" stop-color="#d97a3a" stop-opacity="0"/></radialGradient>`;
const bgBuf = await layer(`<rect width="${W}" height="${H}" fill="url(#g)"/><rect width="${W}" height="${H}" fill="url(#w)"/>`, bgDefs, 0);

// ---- god-rays from the 12 o'clock mark upward and fanning outward
let rays = '';
const [tx, ty] = pt(0, R * 0.98);
for (let k = 0; k < 26; k++) {
  const ang = (-90 + rr(-62, 62)) * Math.PI / 180, len = rr(0.7, 2.4) * R, spread = rr(0.015, 0.05);
  const x1 = tx + Math.cos(ang - spread) * len, y1 = ty + Math.sin(ang - spread) * len;
  const x2 = tx + Math.cos(ang + spread) * len, y2 = ty + Math.sin(ang + spread) * len;
  rays += `<polygon points="${f(tx)},${f(ty)} ${f(x1)},${f(y1)} ${f(x2)},${f(y2)}" fill="#ffd89a" fill-opacity="${rr(0.03, 0.1).toFixed(3)}"/>`;
}
const rayBuf = await layer(rays, '', 22);

// ---- dial: rings, ticks, numerals-free hour bars
const gold = '#f4c978', pale = '#fff1cf';
let dial = '';
for (const [rf, w, o] of [[1.0, 5, 0.9], [0.935, 2.2, 0.7], [0.62, 2, 0.35], [0.3, 2, 0.3], [0.04, 0, 0]]) {
  if (w) dial += `<circle cx="${CX}" cy="${CY}" r="${R * rf}" fill="none" stroke="${gold}" stroke-opacity="${o}" stroke-width="${w}"/>`;
}
dial += `<circle cx="${CX}" cy="${CY}" r="${R * 0.62}" fill="none" stroke="${gold}" stroke-opacity="0.28" stroke-width="14" stroke-dasharray="2 17"/>`;
for (let m = 0; m < 60; m++) {
  const hour = m % 5 === 0;
  const [x1, y1] = pt(m * 6, R * (hour ? 0.8 : 0.875)), [x2, y2] = pt(m * 6, R * 0.925);
  dial += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${hour ? pale : gold}" stroke-opacity="${hour ? 0.95 : 0.55}" stroke-width="${hour ? 11 : 3.5}" stroke-linecap="round"/>`;
}
// hour & minute hands (11:59:5x -> both nearly at 12)
const hand = (deg, len, tail, w) => { const [x1, y1] = pt(deg + 180, tail), [x2, y2] = pt(deg, len); return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${pale}" stroke-width="${w}" stroke-linecap="round"/>`; };
dial += hand(359.5, R * 0.5, R * 0.08, 16) + hand(354, R * 0.74, R * 0.1, 9);
// second hand: tip near 12, trailing comet of fading arc segments
const secDeg = 357.2;
let comet = '', cometCore = '';
for (let k = 0; k < 160; k++) {
  const d0 = secDeg - k * 0.55, d1 = d0 - 0.58, t = 1 - k / 160;
  const [ax, ay] = pt(d0, R * 0.96), [bx, by] = pt(d1, R * 0.96);
  const o = (t ** 2.2).toFixed(3);
  comet += `<path d="M${f(ax)} ${f(ay)} A${R * 0.96} ${R * 0.96} 0 0 0 ${f(bx)} ${f(by)}" stroke="#ffb35c" stroke-opacity="${o}" stroke-width="${(26 * t + 4).toFixed(1)}" fill="none" stroke-linecap="round"/>`;
  cometCore += `<path d="M${f(ax)} ${f(ay)} A${R * 0.96} ${R * 0.96} 0 0 0 ${f(bx)} ${f(by)}" stroke="#fff3d6" stroke-opacity="${o}" stroke-width="${(5 * t + 1).toFixed(1)}" fill="none" stroke-linecap="round"/>`;
}
const [sx, sy] = pt(secDeg, R * 0.96), [s0x, s0y] = pt(secDeg + 180, R * 0.14);
const secHand = `<line x1="${f(s0x)}" y1="${f(s0y)}" x2="${f(sx)}" y2="${f(sy)}" stroke="#ff8a4c" stroke-width="5" stroke-linecap="round"/><circle cx="${CX}" cy="${CY}" r="26" fill="#ff8a4c"/><circle cx="${CX}" cy="${CY}" r="11" fill="#2a1a24"/><circle cx="${sx}" cy="${sy}" r="16" fill="#fff3d6"/>`;
const dialBuf = await layer(dial, '', 0.7);
const dialGlow = await layer(dial.replace(/stroke-width="([\d.]+)"/g, (m, w) => `stroke-width="${w * 2.2}"`), '', 20);
const cometGlow = await layer(comet, '', 30);
const cometBuf = await layer(comet, '', 3);
const cometCoreBuf = await layer(cometCore + secHand, '', 0.8);
const tipGlow = await layer(`<circle cx="${sx}" cy="${sy}" r="70" fill="#ffd9a0" fill-opacity="0.75"/>`, '', 36);

// ---- confetti: gold, champagne, rose; tumbling (foreshortened) rectangles at three depths
const cols = ['#f4c978', '#ffe6b0', '#e9a24f', '#f2b8a0', '#fff3d6', '#c98b3d'];
const confetti = (n, sizeA, sizeB, op) => {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = rnd() < 0.55 ? rr(0, W * 0.5) : rr(0, W), y = rr(-40, H + 40);
    const w = rr(sizeA, sizeB), h = w * rr(0.35, 0.9), rot = rr(0, 360), tumble = rr(0.15, 1);
    const c = cols[Math.floor(rnd() ** 1.3 * cols.length)];
    s += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(1 ${tumble.toFixed(2)})"><rect x="${-w / 2}" y="${-h / 2}" width="${f(w)}" height="${f(h)}" fill="${c}" fill-opacity="${(op * rr(0.6, 1)).toFixed(2)}"/></g>`;
  }
  return s;
};
const confFar = await layer(confetti(260, 7, 15, 0.7), '', 1.6);
const confMid = await layer(confetti(90, 16, 30, 0.85), '', 0.9);
const confNear = await layer(confetti(16, 70, 120, 0.55), '', 22);
const confNear2 = await layer(confetti(9, 45, 70, 0.7), '', 9);
// tiny gold dust
let dust = '';
for (let n = 0; n < 420; n++) dust += `<circle cx="${f(rnd() * W)}" cy="${f(rnd() * H)}" r="${rr(1.5, 4.5).toFixed(1)}" fill="#ffe9bd" fill-opacity="${rr(0.2, 0.8).toFixed(2)}"/>`;
const dustBuf = await layer(dust, '', 0.8);

const comp = [
  { input: rayBuf }, { input: confFar }, { input: dialGlow }, { input: cometGlow }, { input: dialBuf },
  { input: cometBuf }, { input: cometCoreBuf }, { input: tipGlow }, { input: confMid }, { input: dustBuf },
  { input: confNear2 }, { input: confNear },
];
const base = await sharp(bgBuf).composite(comp).raw().toBuffer({ resolveWithObject: true });
const { data, info } = base;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * info.channels;
  const vx = (x / W - 0.6) * 1.3, vy = (y / H - 0.5) * 1.2, vig = 1 - 0.35 * (vx * vx + vy * vy);
  for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round(data[i + c] * vig + (rnd() + rnd() - 1) * 3)));
}
await sharp(data, { raw: { width: W, height: H, channels: info.channels } }).png().toFile(out);
console.log('wrote', out);
