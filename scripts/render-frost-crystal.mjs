#!/usr/bin/env node
// Code-rendered 4K wallpaper: macro snowflake (dendritic ice crystal) against warm Christmas-light bokeh.
// Technique: recursive branching growth (stem -> side branches -> sub-branches, 6-fold mirror symmetry),
// drawn as tapered strokes with an inner bright core + multi-scale glow, a faint hexagonal plate, and
// defocused copies of the crystal at other depths. Usage: node scripts/render-frost-crystal.mjs <out.png>
import sharp from 'sharp';

const W = 3840, H = 2160;
const out = process.argv[2] || '/tmp/out/crystal.png';
let seed = 20261224;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();

// One arm as a list of segments {x1,y1,x2,y2,w} in local units (arm along +x, length 1).
function growArm() {
  const segs = [];
  const branch = (x, y, ang, len, w, depth) => {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    segs.push({ x1: x, y1: y, x2, y2, w });
    if (depth <= 0) return;
    const n = depth === 3 ? 5 : depth === 2 ? 2 : 1;
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 1) * (depth === 3 ? 1.02 : 0.95);
      const px = x + (x2 - x) * t, py = y + (y2 - y) * t;
      const l = len * (depth === 3 ? 0.34 * (1 - t * 0.7) : 0.36) * (1 + (rnd() - 0.5) * 0.06);
      const sp = depth === 3 ? 1.05 : 0.9;
      branch(px, py, ang + sp, l, w * 0.55, depth - 1);
      branch(px, py, ang - sp, l, w * 0.55, depth - 1);
    }
  };
  branch(0, 0, 0, 1, 1, 3);
  return segs;
}
const arm = growArm();

// Build an SVG group for a crystal at (cx,cy), radius R, rotation rot.
function crystal(cx, cy, R, rot, core, wbase) {
  let s = `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${R})" stroke-linecap="round">`;
  for (let a = 0; a < 6; a++) {
    s += `<g transform="rotate(${a * 60})">`;
    for (const mirror of [1, -1]) {
      s += `<g transform="scale(1 ${mirror})">`;
      for (const g of arm) {
        s += `<line x1="${g.x1.toFixed(4)}" y1="${g.y1.toFixed(4)}" x2="${g.x2.toFixed(4)}" y2="${g.y2.toFixed(4)}" stroke-width="${(g.w * wbase).toFixed(5)}"/>`;
        if (core) s += '';
      }
      s += '</g>';
      if (mirror === 1) break; // mirrored half only matters for off-axis branches already symmetric
    }
    s += '</g>';
  }
  // hexagonal plate in the centre
  const hex = Array.from({ length: 6 }, (_, k) => `${(0.2 * Math.cos(k * Math.PI / 3)).toFixed(4)},${(0.2 * Math.sin(k * Math.PI / 3)).toFixed(4)}`).join(' ');
  s += `<polygon points="${hex}" fill="none" stroke-width="${(wbase * 0.8).toFixed(5)}"/>`;
  return s + '</g>';
}
// symmetric arm: draw branches on both sides by mirroring the whole arm's side branches
function crystalSym(cx, cy, R, rot, wbase) {
  let s = `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${R})" stroke-linecap="round">`;
  for (let a = 0; a < 6; a++) {
    s += `<g transform="rotate(${a * 60})"><g>`;
    for (const g of arm) s += `<line x1="${g.x1.toFixed(4)}" y1="${g.y1.toFixed(4)}" x2="${g.x2.toFixed(4)}" y2="${g.y2.toFixed(4)}" stroke-width="${(g.w * wbase).toFixed(5)}"/>`;
    s += '</g><g transform="scale(1 -1)">';
    for (const g of arm) if (Math.abs(g.y1) > 1e-6 || Math.abs(g.y2) > 1e-6) s += `<line x1="${g.x1.toFixed(4)}" y1="${g.y1.toFixed(4)}" x2="${g.x2.toFixed(4)}" y2="${g.y2.toFixed(4)}" stroke-width="${(g.w * wbase).toFixed(5)}"/>`;
    s += '</g></g>';
  }
  const hex = Array.from({ length: 6 }, (_, k) => `${(0.16 * Math.cos(k * Math.PI / 3)).toFixed(4)},${(0.16 * Math.sin(k * Math.PI / 3)).toFixed(4)}`).join(' ');
  s += `<polygon points="${hex}" fill="none" stroke-width="${(wbase * 0.7).toFixed(5)}"/>`;
  return s + '</g>';
}
const svg = (inner, defs = '') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${inner}</svg>`);
const layer = async (inner, defs, blur) => {
  let p = sharp(svg(inner, defs));
  if (blur) p = p.blur(blur);
  return p.png().toBuffer();
};

// ---- background: deep blue gradient + warm bokeh lights (Christmas lights far behind)
let bg = `<rect width="${W}" height="${H}" fill="url(#g)"/>`;
const bgDefs = `<radialGradient id="g" cx="68%" cy="48%" r="85%"><stop offset="0" stop-color="#1b3a63"/><stop offset="0.5" stop-color="#0d2142"/><stop offset="1" stop-color="#050b1c"/></radialGradient>`;
const bokeh = [];
const palette = ['#ffb25a', '#ff7a45', '#ffd98a', '#ff5d6c', '#9fd0ff'];
for (let n = 0; n < 70; n++) {
  const x = rnd() < 0.7 ? rr(0, W * 0.5) : rr(0, W), y = rr(0, H), r = rr(30, 150);
  const c = palette[Math.floor(rnd() ** 1.6 * palette.length)];
  bokeh.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" fill-opacity="${rr(0.05, 0.17)}"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-opacity="0.12" stroke-width="3"/>`);
}
const bgBuf = await layer(bg, bgDefs, 0);
const bokehBuf = await layer(bokeh.join(''), '', 5);

// ---- crystals. hero: large, in focus, right of centre
const HX = W * 0.66, HY = H * 0.5, HR = H * 0.37;
const stroke = (c, o) => `stroke="${c}" stroke-opacity="${o}" fill="none"`;
const heroCore = await layer(`<g ${stroke('#f2fbff', 1)}>${crystalSym(HX, HY, HR, 12, 0.010)}</g>`, '', 0.6);
const heroBody = await layer(`<g ${stroke('#9fd6ff', 0.75)}>${crystalSym(HX, HY, HR, 12, 0.026)}</g>`, '', 2.2);
const glow1 = await layer(`<g ${stroke('#6fb8ff', 0.55)}>${crystalSym(HX, HY, HR, 12, 0.05)}</g>`, '', 14);
const glow2 = await layer(`<g ${stroke('#3a86ff', 0.5)}>${crystalSym(HX, HY, HR, 12, 0.09)}</g>`, '', 60);
// glints: warm rim light from the bokeh side on a few branch tips
let glints = '';
for (let a = 0; a < 6; a++) {
  const ang = (12 + a * 60) * Math.PI / 180;
  for (const f of [1.0, 0.7]) {
    const gx = HX + Math.cos(ang) * HR * f, gy = HY + Math.sin(ang) * HR * f;
    glints += `<circle cx="${gx}" cy="${gy}" r="${f === 1 ? 9 : 6}" fill="#fff4dc" fill-opacity="0.95"/>`;
  }
}
const glintBuf = await layer(glints, '', 1.2);
const glintGlow = await layer(glints.replace(/r="(\d+)"/g, (m, r) => `r="${r * 4}"`), '', 18);
// out-of-focus crystals at other depths
const bgCr = [];
const defocus = [[0.12, 0.3, 0.16, 28, 9], [0.9, 0.18, 0.1, 5, 12], [0.97, 0.78, 0.14, 33, 16], [0.8, 0.9, 0.06, 44, 7]];
for (const [fx, fy, fr, rot, bl] of defocus) {
  bgCr.push(await layer(`<g ${stroke('#cfe8ff', 0.3)}>${crystalSym(W * fx, H * fy, H * fr, rot, 0.03)}</g>`, '', bl));
}
// falling snow specks
let specks = '';
for (let n = 0; n < 260; n++) specks += `<circle cx="${rnd() * W}" cy="${rnd() * H}" r="${rr(2, 7) * (rnd() < 0.05 ? 3 : 1)}" fill="#e8f3ff" fill-opacity="${rr(0.15, 0.6)}"/>`;
const speckBuf = await layer(specks, '', 1.4);

const comp = [
  { input: bokehBuf },
  ...bgCr.map(input => ({ input })),
  { input: glow2 }, { input: glow1 }, { input: heroBody }, { input: heroCore },
  { input: glintGlow }, { input: glintBuf }, { input: speckBuf },
];
const base = await sharp(bgBuf).composite(comp).raw().toBuffer({ resolveWithObject: true });
const { data, info } = base;
// vignette + grain (dither), tone
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * info.channels;
  const vx = (x / W - 0.6) * 1.3, vy = (y / H - 0.5) * 1.2, vig = 1 - 0.33 * (vx * vx + vy * vy);
  for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round(data[i + c] * vig + (rnd() + rnd() - 1) * 3)));
}
await sharp(data, { raw: { width: W, height: H, channels: info.channels } }).png().toFile(out);
console.log('wrote', out);
