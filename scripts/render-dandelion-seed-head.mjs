#!/usr/bin/env node
// Code-rendered 4K desktop wallpaper: a backlit dandelion seed head (macro) with drifting seeds.
// Technique: ~300 seeds placed on a Fibonacci sphere; each seed is an orthographically projected stalk (beak) plus an
// umbrella-shaped pappus of ~45 curved filaments whose brightness follows the backlight (rim/forward scatter), split into
// three depth layers (back = blurred and dim, middle = sharp, front = soft starbursts seen end-on) and composited with
// screen blending. Defocused meadow bokeh and a warm low sun sit behind, then bloom, vignette and grain.
// Usage: node scripts/render-dandelion-seed-head.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S);
const out = process.argv[2] || 'dandelion.png';
let seed = 90210;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const f = (n) => n.toFixed(1);

const cx = 0.68 * W, cy = 0.40 * H, R = 540 * S;
const sun = { x: 0.9 * W, y: 0.16 * H };            // low sun upper right, behind the head
const L = [0.55, -0.35, -0.75];                      // direction towards the light (behind the flower)
const ll = Math.hypot(...L); for (let i = 0; i < 3; i++) L[i] /= ll;

// ---------- background: teal-green dusk meadow with a warm sun and bokeh ----------
function bgSvg() {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06262b"/><stop offset="0.55" stop-color="#07301f"/><stop offset="1" stop-color="#030f08"/></linearGradient>
<radialGradient id="sun" cx="${sun.x / W}" cy="${sun.y / H}" r="0.62" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#ffe9a8" stop-opacity="1"/><stop offset="0.12" stop-color="#ffc45a" stop-opacity="0.85"/><stop offset="0.42" stop-color="#d98a2a" stop-opacity="0.35"/><stop offset="1" stop-color="#d98a2a" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#g)"/>
<rect width="${W}" height="${H}" fill="url(#sun)"/>`;
  // bokeh discs: warm near the sun, green elsewhere, concentrated on right two thirds
  for (let i = 0; i < 260; i++) {
    const x = Math.pow(rnd(), 0.8) * W * 0.9 + W * 0.1, y = rnd() * H;
    const dsun = Math.hypot(x - sun.x, y - sun.y) / W;
    const r = (14 + Math.pow(rnd(), 2.2) * 90) * S;
    const warm = clamp(1.2 - dsun * 2.2);
    const col = warm > rnd() ? `rgb(255,${190 + (rnd() * 50) | 0},${90 + (rnd() * 40) | 0})` : `rgb(${90 + (rnd() * 60) | 0},${200 + (rnd() * 50) | 0},${110 + (rnd() * 50) | 0})`;
    const a = 0.03 + rnd() * 0.09 + warm * 0.06;
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${col}" fill-opacity="${a.toFixed(3)}" stroke="${col}" stroke-opacity="${(a * 1.6).toFixed(3)}" stroke-width="${f(r * 0.06)}"/>`;
  }
  // soft dark grass blades along the bottom (blurred)
  for (let i = 0; i < 90; i++) {
    const x = rnd() * W, h = (120 + rnd() * 380) * S, lean = (rnd() - 0.5) * 120 * S;
    s += `<path d="M${f(x)} ${H} Q${f(x + lean * 0.3)} ${f(H - h * 0.55)} ${f(x + lean)} ${f(H - h)} Q${f(x + lean * 0.3 + 14 * S)} ${f(H - h * 0.5)} ${f(x + 16 * S)} ${H}Z" fill="#031a0f" fill-opacity="0.85"/>`;
  }
  return s + '</svg>';
}

// ---------- dandelion geometry ----------
const seeds = [];
const N = 420, golden = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < N; i++) {
  const zc = 1 - (i + 0.5) * 2 / N, rr = Math.sqrt(1 - zc * zc), th = i * golden;
  let d = [rr * Math.cos(th), rr * Math.sin(th), zc];
  // jitter
  d = d.map((v) => v + (rnd() - 0.5) * 0.2); const l = Math.hypot(...d); d = d.map((v) => v / l);
  // a bare patch (seeds already blown away) on the lower-left side
  const bare = d[0] * -0.78 + d[1] * 0.5 + d[2] * 0.2;
  if (bare > 0.80) continue;
  seeds.push({ d, len: 0.7 + rnd() * 0.55 });
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// emits SVG for one seed: returns {svg, glowSvg}
function seedSvg(P, d, len, scale, alphaMul, warmBias) {
  // P = receptacle/anchor in screen space (cx,cy); everything in 3D then orthographic projection
  const tip = d.map((v) => v * R * 0.52 * len * scale);          // end of the beak
  const base = d.map((v) => v * R * 0.04);
  const u0 = norm(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v0 = cross(d, u0);
  const toS = (p) => [P.x + p[0], P.y + p[1]];
  const lit = clamp(0.35 + 0.65 * dot(d, L) * -1 * 0.0 + 0.65 * (0.5 + 0.5 * dot(d, L)));   // 0..1 backlight factor
  const warm = clamp(0.25 + 0.75 * lit + warmBias);
  const col = `rgb(255,${(236 + 19 * (1 - warm)) | 0},${(200 + 55 * (1 - warm)) | 0})`;
  let s = '';
  const [bx, by] = toS(base), [tx, ty] = toS(tip);
  s += `<line x1="${f(bx)}" y1="${f(by)}" x2="${f(tx)}" y2="${f(ty)}" stroke="${col}" stroke-opacity="${(0.12 * alphaMul).toFixed(2)}" stroke-width="${f(2.2 * S * scale)}" stroke-linecap="round"/>`;
  // achene (dark seed body) near the base
  const ab = d.map((v) => v * R * 0.13), at = d.map((v) => v * R * 0.30);
  const [abx, aby] = toS(ab), [atx, aty] = toS(at);
  s += `<line x1="${f(abx)}" y1="${f(aby)}" x2="${f(atx)}" y2="${f(aty)}" stroke="#6b4a1e" stroke-opacity="${(0.8 * alphaMul).toFixed(2)}" stroke-width="${f(4.2 * S * scale)}" stroke-linecap="round"/>`;
  // pappus filaments
  const M = 26 + ((rnd() * 24) | 0), flen = R * 0.44 * len * scale;
  const phase = rnd() * 6.283, tilt = 0.35 + rnd() * 0.5;
  for (let k = 0; k < M; k++) {
    const a = phase + k * 6.283 / M + (rnd() - 0.5) * 0.5;
    const ra = Math.cos(a), rb = Math.sin(a);
    const out = [u0[0] * ra + v0[0] * rb, u0[1] * ra + v0[1] * rb, u0[2] * ra + v0[2] * rb];
    const dir = norm(d.map((v, i2) => v * (1 - tilt * 0.55) + out[i2] * tilt * (0.9 + (rnd() - 0.5) * 0.25)));
    const l2 = flen * (0.6 + rnd() * 0.6);
    const end = tip.map((v, i2) => v + dir[i2] * l2);
    const mid = tip.map((v, i2) => v + dir[i2] * l2 * 0.5 + d[i2] * l2 * 0.06);
    const [mx, my] = toS(mid), [ex, ey] = toS(end);
    // filaments facing the light glow brighter (forward scatter along the fibre)
    const g = 0.5 + 0.5 * dot(dir, L) * 0.6 + 0.35 * lit;
    const op = clamp(0.06 + 0.2 * g, 0, 0.5) * alphaMul;
    s += `<path d="M${f(tx)} ${f(ty)} Q${f(mx)} ${f(my)} ${f(ex)} ${f(ey)}" fill="none" stroke="${col}" stroke-opacity="${op.toFixed(2)}" stroke-width="${f(1.25 * S * scale)}" stroke-linecap="round"/>`;
    // little barbs at the filament tip give the fluffy look
    if (k % 2 === 0) {
      for (let b = 0; b < 3; b++) {
        const t = 0.55 + b * 0.18; const px = lerp(tx, ex, t) + (mx - tx) * 0.0, py = lerp(ty, ey, t);
        const ang = Math.atan2(ey - ty, ex - tx) + (b % 2 ? 0.6 : -0.6);
        const bl = (7 + rnd() * 6) * S * scale;
        s += `<line x1="${f(px)}" y1="${f(py)}" x2="${f(px + Math.cos(ang) * bl)}" y2="${f(py + Math.sin(ang) * bl)}" stroke="${col}" stroke-opacity="${(op * 0.7).toFixed(2)}" stroke-width="${f(0.8 * S * scale)}"/>`;
      }
    }
  }
  return s;
}

const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#000"/>${inner}</svg>`;
const back = [], mid = [], front = [];
const anchor = { x: cx, y: cy };
for (const sd of seeds) {
  const z = sd.d[2];
  if (z < -0.22) back.push(seedSvg(anchor, sd.d, sd.len, 1, 0.55, -0.1));
  else if (z > 0.72) front.push(seedSvg(anchor, sd.d, sd.len, 1, 1.0, 0.05));
  else mid.push(seedSvg(anchor, sd.d, sd.len, 1, 1.0, 0));
}
// loose drifting seeds (small, different depths) towards the right/top, left third stays calm
const drift = (n, depth) => {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = (0.40 + rnd() * 0.58) * W, y = (0.05 + rnd() * 0.85) * H;
    if (Math.hypot(x - cx, y - cy) < R * 1.15) { i--; continue; }
    const ang = rnd() * 6.283, d = [Math.cos(ang) * 0.85, Math.sin(ang) * 0.85, (rnd() - 0.5) * 0.9];
    const dn = norm(d);
    const sc = depth === 'near' ? 0.9 : depth === 'far' ? 0.38 : 0.6;
    s += seedSvg({ x, y }, dn, 0.9 + rnd() * 0.2, sc, depth === 'far' ? 0.6 : 1, 0.05);
  }
  return s;
};
const farDrift = drift(26, 'far'), midDrift = drift(8, 'mid'), nearDrift = drift(3, 'near');

// stem: curves from the head down-left, drawn dark with a warm rim on the sun side
const stem = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#000" fill-opacity="0"/>
<path d="M${f(cx + 6 * S)} ${f(cy + 30 * S)} C${f(cx + 40 * S)} ${f(H * 0.62)} ${f(cx - 150 * S)} ${f(H * 0.80)} ${f(cx - 90 * S)} ${H + 20}" fill="none" stroke="#0a2a14" stroke-width="${f(30 * S)}" stroke-linecap="round"/>
<path d="M${f(cx + 16 * S)} ${f(cy + 30 * S)} C${f(cx + 50 * S)} ${f(H * 0.62)} ${f(cx - 140 * S)} ${f(H * 0.80)} ${f(cx - 80 * S)} ${H + 20}" fill="none" stroke="#e8b45a" stroke-opacity="0.55" stroke-width="${f(5 * S)}" stroke-linecap="round"/>
</svg>`;

const scr = async (base, svg, blur, mul = 1) => {
  let l = sharp(Buffer.from(svg)); if (blur > 0) l = l.blur(Math.max(0.3, blur));
  let buf = await l.png().toBuffer();
  if (mul !== 1) buf = await sharp(buf).linear(mul, 0).png().toBuffer();
  return sharp(base).composite([{ input: buf, blend: 'screen' }]).png().toBuffer();
};
let cur = await sharp(Buffer.from(bgSvg())).blur(Math.max(1, 6 * S)).png().toBuffer();
// back layer: blurred, with a warm tint from being lit through the head
cur = await scr(cur, wrap(back.join('') + farDrift), 5.5 * S, 0.9);
// dark receptacle shadow and stem sit between back and middle
cur = await sharp(cur).composite([{ input: await sharp(Buffer.from(stem)).blur(1.6 * S).png().toBuffer(), blend: 'over' }]).png().toBuffer();
const core = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><radialGradient id="c"><stop offset="0" stop-color="#1a1204"/><stop offset="1" stop-color="#1a1204" stop-opacity="0"/></radialGradient></defs><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 0.5)}" fill="url(#c)"/></svg>`;
cur = await sharp(cur).composite([{ input: await sharp(Buffer.from(core)).blur(8 * S).png().toBuffer(), blend: 'over' }]).png().toBuffer();
cur = await scr(cur, wrap(mid.join('') + midDrift), 1.1 * S, 1.0);
cur = await scr(cur, wrap(front.join('')), 3.2 * S, 0.95);
cur = await scr(cur, wrap(nearDrift), 12 * S, 0.9);

// bloom, vignette and grain
const raw = await sharp(cur).removeAlpha().raw().toBuffer();
const glow = await sharp(cur).blur(Math.max(1, 30 * S)).removeAlpha().raw().toBuffer();
const glow2 = await sharp(cur).blur(Math.max(1, 90 * S)).removeAlpha().raw().toBuffer();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = x / W - 0.5, vy = y / H - 0.5;
  const vig = 1 - 0.7 * clamp((vx * vx + vy * vy) * 1.6);
  const calm = 1 - 0.3 * clamp(1 - x / (W * 0.4));
  const g = (rnd() + rnd() - 1) * 3;
  for (let c = 0; c < 3; c++) {
    const v = raw[i + c] + glow[i + c] * 0.22 + glow2[i + c] * 0.18;
    raw[i + c] = clamp(Math.round((255 * (1 - Math.exp(-v / 255 * 1.25)) / (1 - Math.exp(-1.25))) * vig * calm + g), 0, 255);
  }
}
await sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
