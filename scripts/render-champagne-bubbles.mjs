#!/usr/bin/env node
// Code-rendered 4K wallpaper: macro of rising champagne bubbles in a dark gold liquid (New Year toast).
// Technique: bubble streams (nucleation points, radius grows with height, wobble), each bubble shaded as a thin
// refractive shell (dark-centre radial gradient, rim glow, offset specular + counter-highlight), three depths with
// depth-of-field blur, backlit liquid with soft vertical light shafts and a meniscus line at the top.
// Usage: node scripts/render-champagne-bubbles.mjs <out.png>
import sharp from 'sharp';

const W = 3840, H = 2160;
const out = process.argv[2] || '/tmp/out/bubbles.png';
let seed = 20270101;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const f = (n) => n.toFixed(1);
const svg = (inner, defs = '') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${inner}</svg>`);
const layer = async (inner, defs, blur) => { let p = sharp(svg(inner, defs)); if (blur) p = p.blur(blur); return p.png().toBuffer(); };

// ---- liquid: dark amber, brightest backlight right of centre, fading to near-black on the left
const bgDefs = `<linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9b45a" stop-opacity="0.55"/><stop offset="0.12" stop-color="#b9782a" stop-opacity="0.15"/><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#e0a040" stop-opacity="0.22"/></linearGradient>
<radialGradient id="g" cx="0.68" cy="0.5" r="0.75"><stop offset="0" stop-color="#e59a2e"/><stop offset="0.3" stop-color="#9a5a18"/><stop offset="0.65" stop-color="#3a200c"/><stop offset="0.9" stop-color="#120a05"/><stop offset="1" stop-color="#070403"/></radialGradient>`;
let shafts = '';
for (let k = 0; k < 9; k++) {
  const x = rr(W * 0.35, W * 0.98), w = rr(60, 260);
  shafts += `<rect x="${f(x)}" y="0" width="${f(w)}" height="${H}" fill="#ffd28a" fill-opacity="${rr(0.03, 0.09).toFixed(3)}" transform="skewX(${f(rr(-6, 6))})"/>`;
}
const bgBuf = await layer(`<rect width="${W}" height="${H}" fill="url(#g)"/>${await Promise.resolve('')}<rect width="${W}" height="${H}" fill="url(#v)"/>`, bgDefs, 0);
const shaftBuf = await layer(shafts, '', 40);

// ---- bubbles
const bubbleDefs = `<radialGradient id="b" cx="0.62" cy="0.64" r="0.62"><stop offset="0" stop-color="#ffe2a0" stop-opacity="0.42"/><stop offset="0.55" stop-color="#d89038" stop-opacity="0.12"/><stop offset="0.86" stop-color="#5a300c" stop-opacity="0.25"/><stop offset="0.96" stop-color="#ffe6b0" stop-opacity="0.7"/><stop offset="1" stop-color="#fff4d8" stop-opacity="0.95"/></radialGradient>
<radialGradient id="s" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fffaf0" stop-opacity="1"/><stop offset="1" stop-color="#fff0c8" stop-opacity="0"/></radialGradient>`;
const bubble = (x, y, r, a) => {
  const rim = Math.max(1.2, r * 0.035);
  return `<g opacity="${a.toFixed(2)}"><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#b)"/>
<circle cx="${f(x)}" cy="${f(y)}" r="${f(r - rim / 2)}" fill="none" stroke="#ffe3a6" stroke-opacity="0.3" stroke-width="${f(rim)}"/>
<ellipse cx="${f(x - r * 0.4)}" cy="${f(y - r * 0.44)}" rx="${f(r * 0.3)}" ry="${f(r * 0.13)}" transform="rotate(-42 ${f(x - r * 0.4)} ${f(y - r * 0.44)})" fill="url(#s)"/>
<path d="M${f(x + r * 0.2)} ${f(y + r * 0.86)} A${f(r * 0.88)} ${f(r * 0.88)} 0 0 0 ${f(x + r * 0.84)} ${f(y + r * 0.22)}" stroke="#fff0c0" stroke-opacity="0.8" stroke-width="${f(Math.max(1.5, r * 0.07))}" fill="none" stroke-linecap="round"/></g>`;
};
// streams: nucleation points along the bottom, bubbles speed up and grow as they rise
const streams = (nStreams, rMin, rMax, perStream, op) => {
  let s = '';
  for (let i = 0; i < nStreams; i++) {
    const x0 = rnd() < 0.7 ? rr(W * 0.3, W * 0.98) : rr(0, W * 0.3);
    const drift = rr(-0.14, 0.1);
    for (let j = 0; j < perStream; j++) {
      const t = (j + rnd() * 0.7) / perStream, h = t ** 1.7;
      const y = H * 1.04 - h * H * 1.02;
      const r = rMin + (rMax - rMin) * (0.15 + 0.85 * h) * rr(0.65, 1.1);
      const x = x0 + drift * (H - y) + Math.sin(t * 5 + i * 1.7) * W * 0.012 * (0.4 + t) + rr(-r * 0.3, r * 0.3);
      s += bubble(x, y, r, op * rr(0.65, 1));
    }
  }
  return s;
};
const far = await layer(streams(46, 5, 15, 26, 0.7) + streams(10, 4, 8, 20, 0.6), bubbleDefs, 1.6);
const mid = await layer(streams(26, 12, 34, 16, 0.9), bubbleDefs, 0.7);
const near = await layer(streams(7, 40, 100, 7, 0.85), bubbleDefs, 5);
const veryNear = await layer(streams(3, 120, 230, 3, 0.65), bubbleDefs, 22);
const nearSharp = await layer(streams(3, 70, 130, 4, 0.95), bubbleDefs, 0);

// ---- meniscus / foam line near the top: bright thin band + dense tiny bubbles
let foam = `<rect x="0" y="${H * 0.045}" width="${W}" height="5" fill="#ffe7b3" fill-opacity="0.55"/>`;
for (let i = 0; i < 260; i++) foam += bubble(rr(0, W), H * 0.045 + rr(-6, 70) * rnd(), rr(4, 16), rr(0.5, 0.95));
const foamBuf = await layer(foam, bubbleDefs, 1.2);
const foamGlow = await layer(`<rect x="0" y="${H * 0.02}" width="${W}" height="${H * 0.06}" fill="#ffd28a" fill-opacity="0.5"/>`, '', 40);

const comp = [{ input: shaftBuf }, { input: veryNear }, { input: far }, { input: foamGlow }, { input: foamBuf }, { input: mid }, { input: near }, { input: nearSharp }];
const base = await sharp(bgBuf).composite(comp).raw().toBuffer({ resolveWithObject: true });
const { data, info } = base;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * info.channels;
  const vx = (x / W - 0.65) * 1.2, vy = (y / H - 0.5) * 1.1, vig = 1 - 0.38 * (vx * vx + vy * vy);
  for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round(data[i + c] * vig + (rnd() + rnd() - 1) * 3)));
}
await sharp(data, { raw: { width: W, height: H, channels: info.channels } }).png().toFile(out);
console.log('wrote', out);
