#!/usr/bin/env node
// Code-rendered phone wallpaper: night campfire in a snowy birch/spruce forest with rising embers and falling snow.
// Technique: one world-space fire light (inverse-square) lights a perspective snow plane (drift normals, melted ring,
// analytic ray-vs-circle trunk shadows with growing penumbra), ~70 cylinder-shaded trunks (birch + dark bark, painter order,
// fog), a stone ring + teepee logs with a glowing coal bed, turbulent flame particles (blackbody ramp), ember trails,
// fire-lit falling snow, and multi-scale bloom + warm smoke haze.
// Usage: node scripts/render-campfire-snow-forest-embers.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S), H = Math.round(3120 * S), N = W * H;
const out = process.argv[2] || 'campfire.png';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2246822519)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const fbm = (x, y, o = 4, c = 0) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i * 7); n += a; f *= 2.03; a *= 0.5; } return v / n; };
let rs = 90210; const rnd = () => { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return rs / 4294967296; };
const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += rnd(); return (s - 2) * 1.7; };

// ---------- camera / world (metres) ----------
const F = 1500 * S;               // focal length in px
const YH = 1740 * S;              // horizon row
const CAMH = 1.6;
const CX = W / 2;
const FZ = 3.75;                  // fire distance
const FX = 0.15;
const fireY = YH + F * CAMH / FZ; // fire ground row
const fireX = CX + F * FX / FZ;
const LIGHT = [FX, 0.55, FZ];
const FIRE_I = 5.5;
const FIRE_COL = [1.0, 0.52, 0.17];
const MOON = [0.05, 0.08, 0.15];

const img = new Float32Array(N * 3);
const emit = new Float32Array(N * 3); // additive emission (flames, embers) -> bloom source

// ---------- trunks ----------
const trunks = [];
for (let i = 0; i < 120 && trunks.length < 70; i++) {
  const zw = 3.2 + Math.pow(rnd(), 1.6) * 46;
  const xw = (rnd() - 0.5) * zw * 1.25;
  const r = 0.09 + rnd() * 0.17 + (rnd() < 0.12 ? 0.12 : 0);
  if (Math.hypot(xw - FX, zw - FZ) < 2.3) continue;                 // clearing round the fire
  if (zw < FZ + 0.5 && Math.abs(xw - FX) < 0.75 + 0.18 * (FZ - zw + 1)) continue; // keep the line of sight to the flames
  if (zw < 2.6 && Math.abs(xw) < 1.5) continue;
  const lx = CX + F * xw / zw;
  if (Math.abs(lx - CX) > W * 0.62) continue;
  trunks.push({ xw, zw, r, birch: rnd() < 0.42, seed: Math.floor(rnd() * 1e6), lean: (rnd() - 0.5) * 0.02 });
}
trunks.sort((a, b) => b.zw - a.zw);

// ---------- background: sky + ground ----------
const fogCol = (z) => { const f = 1 - Math.exp(-z / 30); return f; };
{
  const sxs = (x) => (x - CX) / F;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x; let r, g, b;
      if (y < YH) {
        const t = (YH - y) / YH;
        r = lerp(0.045, 0.004, Math.pow(t, 0.55)); g = lerp(0.075, 0.01, Math.pow(t, 0.55)); b = lerp(0.13, 0.03, Math.pow(t, 0.6));
        const st = hash(x, y, 5); if (st > 0.99955 && t > 0.2) { const v = (st - 0.99955) / 0.00045; r += v * 0.35; g += v * 0.4; b += v * 0.5; }
      } else {
        const z = F * CAMH / (y - YH + 1e-3), X = CX ? (x - CX) * z / F : 0;
        // snow surface normal from drift noise
        const nx0 = fbm(X * 0.9, z * 0.9, 4, 11), nxe = fbm(X * 0.9 + 0.05, z * 0.9, 4, 11), nze = fbm(X * 0.9, z * 0.9 + 0.05, 4, 11);
        const sxn = (nxe - nx0) * 4.2, szn = (nze - nx0) * 4.2;
        let nx = -sxn, ny = 1, nz = -szn; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        const dx = LIGHT[0] - X, dy = LIGHT[1], dz = LIGHT[2] - z, d2 = dx * dx + dy * dy + dz * dz, dl = Math.sqrt(d2);
        let lam = Math.max(0, (nx * dx + ny * dy + nz * dz) / dl);
        // trunk shadows (ray vs circle in the ground plane)
        let sh = 1; const fx0 = LIGHT[0], fz0 = LIGHT[2]; const gx = X - fx0, gz = z - fz0, gl2 = gx * gx + gz * gz;
        for (let k = 0; k < trunks.length; k++) {
          const T = trunks[k]; const cx = T.xw - fx0, cz = T.zw - fz0; const t = (cx * gx + cz * gz) / gl2;
          if (t <= 0.02 || t >= 1.0) continue;
          const px = cx - t * gx, pz = cz - t * gz, dd = Math.sqrt(px * px + pz * pz);
          const pen = T.r * 0.5 + 0.1 + t * 0.06 * Math.sqrt(gl2);
          if (dd < T.r + pen) sh *= 1 - (1 - sstep(T.r * 0.55, T.r + pen, dd)) * 0.96;
        }
        const clear = sstep(0.4, 1.9, Math.hypot(X - FX, z - FZ));       // melted dark ring near the fire
        const alb = lerp(0.05, 0.62, clear);
        const spark = Math.pow(hash(Math.floor(x / S), Math.floor(y / S), 3), 60) * 3.0; // snow glints
        const irr = FIRE_I / Math.pow(d2 + 0.35, 1.22) * lam * sh;
        const grain = 0.88 + 0.24 * fbm(X * 6, z * 6, 3, 21);
        r = alb * grain * (irr * FIRE_COL[0] + MOON[0]) + spark * irr * 0.25 * FIRE_COL[0];
        g = alb * grain * (irr * FIRE_COL[1] + MOON[1]) + spark * irr * 0.25 * FIRE_COL[1];
        b = alb * grain * (irr * FIRE_COL[2] + MOON[2]) + spark * irr * 0.25 * FIRE_COL[2];
        const f = fogCol(z);
        r = lerp(r, 0.04, f * 0.55); g = lerp(g, 0.07, f * 0.55); b = lerp(b, 0.13, f * 0.55);
      }
      img[i * 3] = r; img[i * 3 + 1] = g; img[i * 3 + 2] = b;
    }
  }
}

// ---------- trunks (painter order, far -> near) ----------
for (const T of trunks) {
  const baseY = YH + F * CAMH / T.zw, cxs = CX + F * T.xw / T.zw, hw = F * T.r / T.zw;
  const x0 = Math.max(0, Math.floor(cxs - hw - 2)), x1 = Math.min(W - 1, Math.ceil(cxs + hw + 2)), yEnd = Math.min(H - 1, Math.floor(baseY));
  const f = fogCol(T.zw);
  for (let y = 0; y <= yEnd; y++) {
    const hgt = CAMH + (YH - y) * T.zw / F;
    const sway = T.lean * (baseY - y);
    for (let x = x0; x <= x1; x++) {
      const uu = (x - cxs - sway) / hw; const cov = 1 - sstep(0.93, 1.0, Math.abs(uu)); if (cov <= 0) continue;
      const u = clamp(uu, -0.999, 0.999), c = Math.sqrt(1 - u * u);
      const Px = T.xw + T.r * u, Pz = T.zw - T.r * c;
      const dx = LIGHT[0] - Px, dy = LIGHT[1] - hgt, dz = LIGHT[2] - Pz, d2 = dx * dx + dy * dy + dz * dz, dl = Math.sqrt(d2);
      const lam = Math.max(0, (u * dx - c * dz) / dl);
      const bu = u * 6 + T.seed % 13, by = hgt;
      let alb, ar, ag, ab;
      if (T.birch) {
        const mark = sstep(0.6, 0.74, fbm(by * 2.6 + T.seed % 7, u * 3.5 + T.seed % 31, 3, 2) + 0.12 * fbm(by * 14, u * 9, 2, 6)) * (0.75 + 0.25 * vnoise(by * 1.5, T.seed % 9, 8)) + 0.12 * sstep(0.55, 0.7, fbm(by * 0.9, u * 2.5 + 3, 3, 12));
        const streak = 0.75 + 0.25 * fbm(bu, by * 0.8, 3, 9);
        alb = clamp(0.8 * streak - mark * 0.7, 0.05, 0.9); ar = alb * 1.0; ag = alb * 0.97; ab = alb * 0.92;
      } else {
        const fis = fbm(bu * 2.2, by * 0.35, 4, 5); const dark = sstep(0.38, 0.62, fis);
        alb = lerp(0.03, 0.14, dark) * (0.7 + 0.6 * fbm(bu * 5, by * 1.5, 3, 8)); ar = alb * 1.15; ag = alb * 0.9; ab = alb * 0.75;
      }
      const irr = FIRE_I / (d2 + 0.35) * lam;
      let r = ar * (irr * FIRE_COL[0] + MOON[0]), g = ag * (irr * FIRE_COL[1] + MOON[1]), b = ab * (irr * FIRE_COL[2] + MOON[2]);
      const ff = f * 0.7; r = lerp(r, 0.035, ff); g = lerp(g, 0.06, ff); b = lerp(b, 0.115, ff);
      const i = (y * W + x) * 3;
      img[i] = lerp(img[i], r, cov); img[i + 1] = lerp(img[i + 1], g, cov); img[i + 2] = lerp(img[i + 2], b, cov);
    }
  }
}

// ---------- splat helpers ----------
function splat(L, cx, cy, rad, col, amp) {
  const sg = rad * 0.55, ext = Math.ceil(rad * 1.6), inv = 1 / (2 * sg * sg);
  const xa = Math.max(0, Math.floor(cx - ext)), xb = Math.min(W - 1, Math.ceil(cx + ext)), ya = Math.max(0, Math.floor(cy - ext)), yb = Math.min(H - 1, Math.ceil(cy + ext));
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy); const w = Math.exp(-d2 * inv) * amp; if (w < 1e-4) continue;
    const i = (y * W + x) * 3; L[i] += col[0] * w; L[i + 1] += col[1] * w; L[i + 2] += col[2] * w;
  }
}
function disc(L, cx, cy, rad, col, amp, soft) { // flat-topped bokeh disc
  const ext = Math.ceil(rad + 2), xa = Math.max(0, Math.floor(cx - ext)), xb = Math.min(W - 1, Math.ceil(cx + ext)), ya = Math.max(0, Math.floor(cy - ext)), yb = Math.min(H - 1, Math.ceil(cy + ext));
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    const d = Math.hypot(x - cx, y - cy); const w = (1 - sstep(rad - soft, rad + 1, d)) * amp * (0.75 + 0.25 * sstep(0, rad, d)); if (w < 1e-4) continue;
    const i = (y * W + x) * 3; L[i] += col[0] * w; L[i + 1] += col[1] * w; L[i + 2] += col[2] * w;
  }
}

// ---------- fire pit: stones, logs, coal bed ----------
const px = (m) => F * m / FZ;           // metres at fire distance -> px
{
  // dark stones in a ring (back half first, then logs, then front half)
  const stones = [];
  for (let k = 0; k < 15; k++) { const a = (k / 15) * Math.PI * 2 + rnd() * 0.15; stones.push({ a, rx: 0.62 + rnd() * 0.08, s: 0.13 + rnd() * 0.07, sd: rnd() }); }
  stones.sort((p, q) => Math.sin(q.a) - Math.sin(p.a));
  const drawStone = (st) => {
    const wx = FX + Math.cos(st.a) * st.rx, wz = FZ + Math.sin(st.a) * st.rx * 0.9; // sin>0 = farther
    const cz = wz, sxp = CX + F * wx / cz, syp = YH + F * CAMH / cz, rw = F * st.s / cz, rh = rw * 0.72;
    for (let y = Math.floor(syp - rh * 1.7); y <= Math.ceil(syp + rh * 0.5); y++) for (let x = Math.floor(sxp - rw * 1.1); x <= Math.ceil(sxp + rw * 1.1); x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const u = (x - sxp) / rw, v = (syp - rh * 0.7 - y) / rh; const q = u * u + v * v * 1.1; if (q > 1) continue;
      const cov = 1 - sstep(0.88, 1.0, q); const nz = Math.sqrt(1 - q);
      const sgn = fireX > sxp ? 1 : -1, toward = u * sgn, front = Math.sin(st.a) < 0;
      const rough = 0.55 + 0.9 * fbm(u * 3 + st.sd * 20, v * 3, 3, 40);
      const topLit = Math.max(0, v) * 0.9 + 0.1;
      const lit = Math.max(0, nz * 0.25 + (front ? -0.15 : 0.55) * toward * 0.9 + topLit * 0.5) * (front ? 0.55 : 1);
      const snow = sstep(0.55, 0.8, v + 0.25 * fbm(u * 5, st.sd * 9, 2, 44)) * 0.9; // snow cap
      const base = 0.045 * rough;
      let rr = base * (0.25 + lit * 5.5), gg = base * (0.22 + lit * 3.6), bb = base * (0.25 + lit * 2.6);
      rr = lerp(rr, 0.12 + lit * 0.9, snow * 0.8); gg = lerp(gg, 0.14 + lit * 0.55, snow * 0.8); bb = lerp(bb, 0.2 + lit * 0.3, snow * 0.8);
      const i = (y * W + x) * 3; img[i] = lerp(img[i], rr, cov); img[i + 1] = lerp(img[i + 1], gg, cov); img[i + 2] = lerp(img[i + 2], bb, cov);
    }
  };
  for (const st of stones) if (Math.sin(st.a) >= 0) drawStone(st);
  // coal bed (glowing)
  for (let y = Math.floor(fireY - px(0.4)); y <= Math.ceil(fireY + px(0.25)); y++) for (let x = Math.floor(fireX - px(0.7)); x <= Math.ceil(fireX + px(0.7)); x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const u = (x - fireX) / px(0.62), v = (y - fireY) / px(0.22); const q = u * u + v * v; if (q > 1) continue;
    const n = fbm(x / S * 0.05, y / S * 0.08, 4, 61), crack = Math.pow(1 - Math.abs(n - 0.5) * 2, 6);
    const heat = clamp(crack * 1.4 + (1 - q) * 0.5 - 0.15, 0, 1.4);
    const i = (y * W + x) * 3, cov = 1 - sstep(0.7, 1.0, q);
    img[i] = lerp(img[i], 0.05 + heat * 2.2, cov); img[i + 1] = lerp(img[i + 1], 0.012 + heat * heat * 0.9, cov); img[i + 2] = lerp(img[i + 2], 0.01 + heat * heat * heat * 0.25, cov);
  }
  // teepee logs
  const logs = 7;
  for (let k = 0; k < logs; k++) {
    const a = (k / logs) * Math.PI * 2 + 0.3, lean = 0.34 + rnd() * 0.14, len = 1.05 + rnd() * 0.25, rad = 0.05 + rnd() * 0.025;
    const bx0 = FX + Math.cos(a) * 0.55, bz0 = FZ + Math.sin(a) * 0.35;
    const topx = FX + Math.cos(a) * 0.08, topz = FZ + Math.sin(a) * 0.05, topY = len * 0.8;
    const b0 = [CX + F * bx0 / bz0, YH + F * CAMH / bz0], b1 = [CX + F * topx / topz, YH + F * (CAMH - topY) / topz];
    const lenpx = Math.hypot(b1[0] - b0[0], b1[1] - b0[1]), hwpx = F * rad / bz0 * 1.05;
    const dxn = (b1[0] - b0[0]) / lenpx, dyn = (b1[1] - b0[1]) / lenpx;
    for (let s = 0; s <= lenpx; s += 0.7) {
      const t = s / lenpx, cx = lerp(b0[0], b1[0], t), cy = lerp(b0[1], b1[1], t), hw = hwpx * (1 - 0.18 * t);
      for (let o = -Math.ceil(hw); o <= Math.ceil(hw); o++) {
        const u = o / hw; if (Math.abs(u) > 1) continue; const x = Math.round(cx - dyn * o), y = Math.round(cy + dxn * o);
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const c = Math.sqrt(1 - u * u), bark = 0.6 + 0.8 * fbm(u * 3 + k, t * 30 + k, 3, 77);
        const heat = Math.pow(1 - t, 1.6) * (0.35 + 0.65 * sstep(0.45, 0.8, fbm(t * 9 + k * 3, u * 2, 3, 31))); // charred glow near the fire
        const lt = Math.max(0, c * 0.6 + (-u * (dyn > 0 ? 1 : -1) * 0) + 0.2) * (0.25 + 0.75 * t);
        const i = (y * W + x) * 3;
        img[i] = 0.05 * bark * (0.3 + lt * 2.2) + heat * 0.55 * c * 0.7; img[i + 1] = 0.034 * bark * (0.3 + lt * 1.4) + heat * heat * 0.1 * c * 0.7; img[i + 2] = 0.022 * bark * (0.3 + lt * 0.8) + heat * 0.04;
      }
    }
  }
  for (const st of stones) if (Math.sin(st.a) < 0) drawStone(st);
}

// ---------- flames (additive particles, blackbody-ish ramp) ----------
const FLAME_H = F * 2.1 / FZ;
function flameCol(u) { // u: 0 base -> 1 tip
  if (u < 0.2) return [1.0, 0.82 - u * 0.3, 0.45 - u * 1.2];
  if (u < 0.55) { const t = (u - 0.2) / 0.35; return [1.0, lerp(0.76, 0.4, t), lerp(0.2, 0.06, t)]; }
  const t = (u - 0.55) / 0.45; return [lerp(1.0, 0.7, t), lerp(0.4, 0.12, t), lerp(0.06, 0.02, t)];
}
// flame tongues: curved spines with tapering width; outer orange sheath + inner yellow-white core
function tongue(bx, hgt, w0, seed, bend) {
  const steps = Math.ceil(hgt / (1.2 * S));
  for (let s = 0; s < steps; s++) {
    const t = s / steps, y = fireY - px(0.1) - t * hgt;
    const wob = (fbm(seed + t * 2.4, seed * 0.3, 3, 90) - 0.5) * 2;
    const x = bx + (bend * t * t + wob * t * 0.5) * px(0.5) ;
    const w = w0 * Math.pow(1 - t, 0.75) * (0.55 + 0.45 * Math.sin(Math.min(1, t * 4) * 1.57)) + 1.5 * S;
    const outer = flameCol(0.25 + 0.7 * t), inner = flameCol(0.02 + 0.45 * t);
    const fade = Math.pow(1 - t, 0.6);
    splat(emit, x, y, w * 1.0, outer, 0.015 * fade);
    splat(emit, x, y, w * 0.52, inner, 0.028 * fade);
  }
}
for (let k = 0; k < 15; k++) {
  const side = (k / 14 - 0.5) * 2, mid = 1 - Math.abs(side);
  const hgt = FLAME_H * (0.4 + 0.6 * mid * (0.6 + 0.6 * rnd())) * (0.8 + 0.3 * rnd());
  tongue(fireX + px(side * 0.3 + (rnd() - 0.5) * 0.08), hgt, px(0.075 + 0.06 * mid) * (0.7 + 0.5 * rnd()), rnd() * 40, side * 0.9 + (rnd() - 0.5) * 0.8);
}
splat(emit, fireX, fireY - px(0.14), px(0.2), [1.0, 0.7, 0.3], 0.05);
// ---------- embers: rising trails ----------
function ember(x0, y0, vx, vy, life, bright, wid) {
  const steps = Math.ceil(life), tail = Math.min(steps, Math.round((14 + rnd() * 34) * S));
  let x = x0, y = y0, vxx = vx, vyy = vy; const ph = rnd() * 6.28, w = 0.02 + rnd() * 0.03, amp = 0.15 + rnd() * 0.5;
  for (let s = 0; s < steps; s++) {
    const t = s / steps; x += vxx + Math.sin(s * w + ph) * amp; y += vyy; vyy *= 0.9992; vxx += (rnd() - 0.5) * 0.05;
    const k = (s - (steps - tail)) / tail; if (k < 0) continue; // only the head and a short tail are visible
    const heat = Math.pow(1 - t, 0.8); const col = [1.0, lerp(0.2, 0.62, heat * heat), lerp(0.03, 0.2, heat * heat * heat)];
    splat(emit, x, y, wid * (0.5 + 0.7 * k), col, bright * heat * (0.15 + 0.85 * k * k) * (0.75 + 0.25 * Math.sin(s * 0.9 + ph)));
  }
}
for (let e = 0; e < 420; e++) {
  const x0 = fireX + px(gauss() * 0.2), y0 = fireY - px(0.5 + rnd() * 0.5);
  const vy = -(1.2 + rnd() * 2.6) * S, vx = (rnd() - 0.35) * 0.6 * S;
  const life = (120 + Math.pow(rnd(), 0.8) * 1000) * S / (Math.abs(vy) / S);
  ember(x0, y0, vx, vy, life, 3 + rnd() * 3, (1.7 + rnd() * 1.6) * S);
}
// big defocused embers close to the camera (bokeh)
for (let e = 0; e < 28; e++) {
  const x = fireX + (rnd() - 0.5) * 900 * S, y = fireY - (300 + rnd() * 1050) * S, r = (12 + rnd() * 34) * S;
  disc(emit, x, y, r, [1.0, 0.35 + rnd() * 0.2, 0.06], 0.1 + rnd() * 0.12, r * 0.25);
}

// ---------- falling snow lit by the fire ----------
for (let k = 0; k < 4200; k++) {
  const z = 1.2 + Math.pow(rnd(), 1.5) * 16, X = (rnd() - 0.5) * z * 1.3, Yh = rnd() * 7 - 0.5 + 0.2;
  const x = CX + F * X / z, y = YH + F * (CAMH - Yh) / z; if (y < 260 * S || y > H) continue;
  const dx = LIGHT[0] - X, dy = LIGHT[1] - Yh, dz = LIGHT[2] - z, d2 = dx * dx + dy * dy + dz * dz;
  const lit = FIRE_I / (d2 + 0.6) * 0.9 + 0.045; const fade = 1 - fogCol(z) * 0.5;
  const rad = Math.max(0.9 * S, 0.014 * F / z); const focus = Math.abs(z - FZ);
  const blur = 1 + Math.min(1, focus / 7) * 0.35 * rad; const rr = rad * blur;
  const amp = Math.min(1.4, lit) * fade * (rad < 2 * S ? 1 : 0.55 / Math.max(1, rr / (3 * S)));
  disc(img, x, y, rr, [FIRE_COL[0] * 0.95 + 0.05 * lit, FIRE_COL[1] * 0.85 + 0.12, FIRE_COL[2] * 0.7 + 0.25], amp * 0.55, rr * 0.5);
}

// ---------- bloom (multi-scale blur of emission) + warm haze ----------
function blurLevel(src, f, passes) {
  const w = Math.ceil(W / f), h = Math.ceil(H / f); let a = new Float32Array(w * h * 3), b = new Float32Array(w * h * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = ((y / f | 0) * w + (x / f | 0)) * 3, i = (y * W + x) * 3; a[j] += src[i]; a[j + 1] += src[i + 1]; a[j + 2] += src[i + 2]; }
  const nrm = 1 / (f * f); for (let i = 0; i < a.length; i++) a[i] *= nrm;
  const R = 2;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let o = -R; o <= R; o++) s += a[(y * w + Math.min(w - 1, Math.max(0, x + o))) * 3 + c]; b[(y * w + x) * 3 + c] = s / (2 * R + 1); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let o = -R; o <= R; o++) s += b[(Math.min(h - 1, Math.max(0, y + o)) * w + x) * 3 + c]; a[(y * w + x) * 3 + c] = s / (2 * R + 1); }
  }
  return { a, w, h, f };
}
const sampleLvl = (L, x, y, c) => { const gx = clamp(x / L.f - 0.5, 0, L.w - 1.001), gy = clamp(y / L.f - 0.5, 0, L.h - 1.001); const x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0; const q = (xx, yy) => L.a[(yy * L.w + xx) * 3 + c]; return lerp(lerp(q(x0, y0), q(x0 + 1, y0), fx), lerp(q(x0, y0 + 1), q(x0 + 1, y0 + 1), fx), fy); };
const lv = [blurLevel(emit, 3, 2), blurLevel(emit, 10, 2), blurLevel(emit, 32, 2)];
const wts = [0.16, 0.18, 0.22];
// warm haze: scattered fire light in the air (screen-space gaussian + smoke plume), tinted by the fog
const hazeA = (x, y) => { const dx = (x - fireX) / (F * 0.55 / FZ * 4.2), dy = (y - (fireY - px(1.4))) / (F * 0.55 / FZ * 7.5); return Math.exp(-(dx * dx + dy * dy)); };

// ---------- compose, tone map, grade, grain ----------
const outBuf = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x; let c3 = [0, 0, 0];
  const hz = hazeA(x, y) * (0.5 + 0.7 * fbm(x / S * 0.004, y / S * 0.003, 4, 123)) * (y < YH + 300 * S ? 1 : 0.35);
  for (let c = 0; c < 3; c++) {
    let v = img[i * 3 + c] + emit[i * 3 + c];
    for (let l = 0; l < 3; l++) v += sampleLvl(lv[l], x, y, c) * wts[l];
    v += hz * [0.075, 0.034, 0.012][c] + 0.0;
    c3[c] = v;
  }
  const vx = (x - CX) / (W / 2), vy = (y - H * 0.55) / (H / 2); const vig = 1 - 0.34 * Math.pow(Math.hypot(vx * 0.9, vy * 0.8), 2.2);
  for (let c = 0; c < 3; c++) {
    let v = c3[c] * vig * 1.25; v = 1 - Math.exp(-v * 1.55); v = Math.pow(v, 0.9);
    v += (hash(x, y, 31 + c) - 0.5) * 0.016; // grain + dither
    outBuf[i * 3 + c] = Math.round(clamp(v) * 255);
  }
}
await sharp(outBuf, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
