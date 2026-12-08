#!/usr/bin/env node
// Code-rendered 4K desktop wallpaper: lighthouse on a rocky headland at night, its beam sweeping through sea fog.
// Technique: screen-space volumetric beam wedge (width grows with distance, Beer-Lambert-like falloff, modulated by an
// fBm fog density), perspective sea plane with a multi-octave wave normal field (octaves fade with pixel footprint),
// glossy reflection of the lantern + dusk sky with Fresnel, per-pixel cylindrical tower (banded, lit windows, gallery
// rail, lantern room, copper cap), ridged-fBm headland with warm rim light + wet specular, surf foam, mist bands,
// multi-scale bloom, grain.
// Usage: node scripts/render-lighthouse-beam-sea-fog.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S), N = W * H;
const out = process.argv[2] || 'lighthouse.png';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2246822519)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const fbm = (x, y, o = 4, c = 0) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i * 7); n += a; f *= 2.03; a *= 0.5; } return v / n; };
const ridged = (x, y, o = 5, c = 0) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { const r = 1 - Math.abs(2 * vnoise(x * f, y * f, c + i * 11) - 1); v += a * r * r; n += a; f *= 2.1; a *= 0.5; } return v / n; };
let rs = 4242; const rnd = () => { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return rs / 4294967296; };

// ---------- layout (all lengths in units of H) ----------
const u = H;
const YH = 0.615 * H;                       // horizon row
const TX = 0.705 * W;                        // tower axis
const BASE = 0.715 * H, GAL = 0.305 * H;     // tower base row, gallery row
const HW0 = 0.027 * u, HW1 = 0.0175 * u;     // tower half width at base / under gallery
const LANT_Y = GAL - 0.0235 * u;             // lantern centre row
const LX = TX, LY = LANT_Y;

// headland silhouette (rows): left slope long and gentle, right side a steeper cliff
const rockTop = (x) => {
  const d = (x - TX) / W;
  const k = d < 0 ? 0.46 : 0.27;
  const t = clamp(Math.abs(d) / k, 0, 1.7);
  let y = BASE + (0.36 * u) * Math.pow(t, 1.5);
  y += (ridged(x / u * 3.0, 0.3, 5, 5) - 0.42) * 0.17 * u * (0.15 + Math.min(t, 1));
  y += (ridged(x / u * 22, 1.7, 3, 8) - 0.45) * 0.022 * u * Math.min(t * 3, 1);
  y = lerp(BASE + 0.004 * u, y, sstep(0.0, 0.06, Math.abs(d)));
  return y;
};
const rockTopArr = new Float32Array(W);
for (let x = 0; x < W; x++) rockTopArr[x] = rockTop(x);
// foreground rock mound bottom-left for depth
const fgTop = (x) => H * 1.02 - 0.15 * u * Math.exp(-Math.pow((x / u - 0.16) / 0.20, 2)) * (0.75 + 0.5 * ridged(x / u * 5, 2, 4, 9));

const img = new Float32Array(N * 3);
const emit = new Float32Array(N * 3);

// ---------- palette ----------
const SKY_TOP = [0.006, 0.016, 0.040], SKY_MID = [0.020, 0.062, 0.115], SKY_HOR = [0.17, 0.30, 0.37];
const DUSK = [0.55, 0.26, 0.24]; // faint warm band low on the left horizon
const LAMP = [1.0, 0.80, 0.48];
const BEAM_COL = [1.0, 0.86, 0.60];

// beams: [direction angle (rad, 0 = right, +y down), strength, length scale]
const BEAMS = [
  { a: Math.PI + 0.045, s: 1.0, L: 1.15 * W },   // main beam sweeping left over the sea
  { a: -0.020, s: 0.55, L: 0.55 * W },           // short, dim opposite beam
];

// ---------- sea plane ----------
const F = 1.2 * u, CAMH = 8.0;
const seaZ = (y) => F * CAMH / Math.max(y - YH, 1);   // distance of the sea row
const waveH = (wx, wz, foot) => {
  // sum of travelling swells + fbm chop, octaves fade as they approach the pixel footprint
  let h = 0, dx = 0, dz = 0;
  const waves = [[0.045, 0.30, 0.9], [0.061, 0.22, 1.3], [0.083, 0.17, -0.5], [0.113, 0.12, 0.1], [0.15, 0.09, 0.35], [0.21, 0.07, -0.8], [0.33, 0.045, -1.1], [0.47, 0.03, 0.6], [0.71, 0.02, 0.8], [1.1, 0.012, -0.3]];
  for (const [k, amp, ang] of waves) {
    const fade = 1 - sstep(0.25, 0.9, foot * k * 6);
    if (fade <= 0) continue;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const wp = (fbm(wx * 0.045 + 3, wz * 0.045, 3, 5) - 0.5) * 9; const ph = (wx * ca + wz * sa) * k * 6.28 + k * 7 + wp;
    const sv = Math.cos(ph) * amp * fade * k * 6.28;
    dx += sv * ca; dz += sv * sa; h += Math.sin(ph) * amp * fade;
  }
  return { h, dx, dz };
};
const skyAt = (el, wob) => { // el: elevation 0 (horizon) .. 1 (zenith)
  const e = clamp(el, 0, 1);
  const t1 = Math.pow(e, 0.45), t2 = Math.pow(e, 0.9);
  return [0, 1, 2].map((c) => lerp(lerp(SKY_HOR[c], SKY_MID[c], t1), SKY_TOP[c], t2));
};

// ---------- main per-pixel pass ----------
const toL = (x, y) => [x - LX, y - LY];
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3;
    let r, g, b;
    const nx = x / u, ny = y / u;
    if (y < YH) {
      // ---- sky ----
      const el = (YH - y) / YH;
      const sky = skyAt(el);
      // high cloud streaks (stretched fBm), dark against the glow
      const cl = fbm(nx * 1.6 + 3, ny * 5.5, 5, 40);
      const cm = sstep(0.42, 0.74, cl) * sstep(0.0, 0.18, el) * (1 - sstep(0.55, 0.95, el) * 0.7);
      const warm = Math.exp(-Math.pow((nx - 0.12) / 0.38, 2)) * Math.exp(-Math.pow((YH - y) / (0.075 * u), 2));
      r = sky[0] * (1 - 0.55 * cm) + DUSK[0] * warm * 0.55; g = sky[1] * (1 - 0.5 * cm) + DUSK[1] * warm * 0.55; b = sky[2] * (1 - 0.35 * cm) + DUSK[2] * warm * 0.55;
      // cloud undersides catch the horizon glow
      const rimC = cm * (1 - cm) * 4 * (1 - el) * 0.6;
      r += rimC * 0.18; g += rimC * 0.17; b += rimC * 0.17;
      // stars, faint, hidden by haze near the horizon
      const sx = Math.floor(x / (2.2 * S)), sy = Math.floor(y / (2.2 * S));
      const sh = hash(sx, sy, 77);
      if (sh > 0.9965) { const mag = Math.pow(hash(sx, sy, 78), 3); const v = (0.18 + 0.7 * mag) * sstep(0.12, 0.5, el) * (1 - 0.8 * cm); r += v * 0.85; g += v * 0.9; b += v; }
    } else {
      // ---- sea ----
      const dy = y - YH;
      const z = seaZ(y), foot = z / F; // metres per pixel at this row
      const wx = (x - W / 2) * z / F;
      const wz = z;
      const { h, dx, dz } = waveH(wx, wz, foot);
      // small chop from fbm (normal via slope), also fading with the footprint
      const cf = 1 - sstep(0.12, 0.5, foot * 6);
      const q = fbm(wx * 0.9 + wz * 0.3, wz * 0.9, 3, 12) - 0.5;
      const sx = (dx + q * 0.5 * cf) * 0.9, sz = (dz + 0.25 * (fbm(wx * 0.8 - 5, wz * 0.8 + 3, 3, 21) - 0.5) * cf) * 0.9;
      // surface normal (y up), view vector
      let nnx = -sx, nnz = -sz, nny = 1; const nl = Math.hypot(nnx, nny, nnz); nnx /= nl; nny /= nl; nnz /= nl;
      const vx = -wx, vy = CAMH, vz = -wz; const vl = Math.hypot(vx, vy, vz); const Vx = vx / vl, Vy = vy / vl, Vz = vz / vl;
      const ndv = clamp(nnx * Vx + nny * Vy + nnz * Vz, 0.02, 1);
      const fres = 0.02 + 0.98 * Math.pow(1 - ndv, 5);
      // reflect (view points to the eye; reflected ray goes away)
      const rx = 2 * ndv * nnx - Vx, ry = 2 * ndv * nny - Vy, rz = 2 * ndv * nnz - Vz;
      const elev = clamp(ry / Math.hypot(rx, ry, rz), 0, 1);
      const sky = skyAt(Math.pow(elev, 0.8) * 0.85);
      const deep = [0.002, 0.009, 0.017];
      const lighten = 0.45 * (1 - Math.abs(h) * 2);
      const fogFade = Math.exp(-dy / (0.05 * u)) * 0.55; // haze right at the horizon
      r = deep[0] * (1 + lighten) + sky[0] * fres * 0.8; g = deep[1] * (1 + lighten) + sky[1] * fres * 0.8; b = deep[2] * (1 + lighten) + sky[2] * fres * 0.8;
      // lantern glitter: lobe around the mirror direction to the lamp (lamp is world-space at TX, height Yl, distance zl)
      const zl = seaZ(BASE), Yl = CAMH + (YH - LY) * zl / F, wxl = (TX - W / 2) * zl / F;
      const lx = wxl - wx, ly = Yl, lz = zl - wz; const ll = Math.hypot(lx, ly, lz);
      const dotr = (rx * lx + ry * ly + rz * lz) / ll / Math.hypot(rx, ry, rz);
      const spec = Math.exp((dotr - 1) / 0.0035);
      const glint = spec * 1.3 + Math.exp((dotr - 1) / 0.012) * 0.10;
      r += LAMP[0] * glint; g += LAMP[1] * glint; b += LAMP[2] * glint;
      emit[i] += LAMP[0] * spec * 0.8; emit[i + 1] += LAMP[1] * spec * 0.8; emit[i + 2] += LAMP[2] * spec * 0.8;
      // beam light grazing the wave crests (broad, fogless): warm lift near the beam axis
      const ambient = Math.exp(-Math.pow((x - (LX - 0.5 * W)) / (0.5 * W), 2)) * Math.exp(-dy / (0.24 * u));
      const facing = clamp(0.55 - sx * 3.2 + 0.6 * dz * 0.0, 0, 1.6);
      const crest = clamp(h * 2.2 + 0.45, 0, 1.2) * facing * ambient * 0.34 * (0.6 + 0.8 * fbm(wx * 0.3, wz * 0.3, 3, 17));
      r += crest * 0.95; g += crest * 0.78; b += crest * 0.52;
      emit[i] += crest * 0.12; emit[i + 1] += crest * 0.1; emit[i + 2] += crest * 0.06;
      r += sky[0] * fogFade; g += sky[1] * fogFade * 1.05; b += sky[2] * fogFade * 1.05;
    }
    img[i] = r; img[i + 1] = g; img[i + 2] = b;
  }
}
console.log('sky + sea done');

// ---------- mist bands over the sea (before the tower so the base stands in it) ----------
for (let y = Math.round(YH - 0.03 * u); y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3; const ny = y / u, nx = x / u;
    const band = Math.exp(-Math.pow((y - (YH + 0.045 * u)) / (0.07 * u), 2)) * 0.9 + Math.exp(-Math.pow((y - (YH + 0.2 * u)) / (0.05 * u), 2)) * 0.35;
    const dn = fbm(nx * 2.2 + 11, ny * 9, 5, 91);
    const m = clamp((dn - 0.30) * 2.2, 0, 1) * band;
    if (m <= 0) continue;
    const bright = 0.5 + 0.5 * Math.exp(-Math.pow((x - W * 0.45) / (0.55 * W), 2));
    const mc = [0.15, 0.25, 0.31];
    img[i] = lerp(img[i], mc[0] * bright, m * 0.62); img[i + 1] = lerp(img[i + 1], mc[1] * bright, m * 0.62); img[i + 2] = lerp(img[i + 2], mc[2] * bright, m * 0.62);
  }
}
console.log('mist done');

// ---------- tower ----------
const towerHW = (y) => lerp(HW0, HW1, clamp((BASE - y) / (BASE - GAL), 0, 1));
const cov = (d) => clamp(0.5 - d, 0, 1); // coverage from signed distance in pixels (negative inside)
const lampDist = (x, y) => Math.hypot(x - LX, y - LY);
function shadeTower(x, y) {
  // returns [r,g,b,cover] for tower + gallery + lantern room + cap
  const hw = towerHW(y);
  const ax = x - TX;
  let c = 0, col = [0, 0, 0];
  const pxw = 1.0;
  // main shaft
  if (y >= GAL && y <= BASE + 4) {
    const edge = (hw - Math.abs(ax)) / pxw; c = clamp(edge + 0.5, 0, 1);
    if (c > 0) {
      const uu = clamp(ax / hw, -1, 1), nz = Math.sqrt(Math.max(0, 1 - uu * uu));
      const t = (BASE - y) / (BASE - GAL); // 0 base .. 1 top
      // albedo bands: white / red / white
      let alb = [0.78, 0.78, 0.76];
      if (t > 0.30 && t < 0.62) alb = [0.52, 0.06, 0.05];
      // light: lantern (above), cool horizon fill from the left, faint warm bounce
      const d = lampDist(x, y) / u;
      const lampLit = 0.020 / (0.015 + d * d) * (0.5 + 0.5 * nz) * (0.6 + 0.4 * (uu * 0.4 + 0.6)) ;
      const fill = 0.075 * (0.3 + 0.7 * clamp(-uu * 0.8 + 0.4, 0, 1)) + 0.012;
      const grain = 0.88 + 0.24 * vnoise(x / (0.004 * u), y / (0.02 * u), 3);
      col = [0, 1, 2].map((k) => alb[k] * (fill * [0.62, 0.84, 1.0][k] + lampLit * LAMP[k]) * grain * (0.55 + 0.45 * nz));
      // lit windows
      for (const wy of [0.78, 0.52, 0.40]) {
        const yc = BASE - wy * (BASE - GAL);
        const wd = Math.max(Math.abs(ax) - 0.0034 * u, Math.abs(y - yc) - 0.0085 * u);
        const wc = clamp(0.5 - wd, 0, 1);
        if (wc > 0) { col = [lerp(col[0], 1.0, wc), lerp(col[1], 0.68, wc), lerp(col[2], 0.30, wc)]; emit[(y * W + x) * 3] += 0.55 * wc; emit[(y * W + x) * 3 + 1] += 0.33 * wc; emit[(y * W + x) * 3 + 2] += 0.1 * wc; }
      }
      // door
      const dd = Math.max(Math.abs(ax) - 0.0045 * u, Math.abs(y - (BASE - 0.011 * u)) - 0.011 * u);
      const dc = clamp(0.5 - dd, 0, 1); if (dc > 0) col = col.map((v) => lerp(v, 0.012, dc * 0.9));
      // horizontal seams
      const seam = 0.5 + 0.5 * Math.cos((BASE - y) / (0.012 * u) * 6.283); if (seam < 0.0) col = col.map((v) => v * 0.7);
    }
  }
  return { c, col };
}

for (let y = Math.round(0.20 * u); y < Math.round(BASE + 6); y++) {
  for (let x = Math.round(TX - 0.06 * u); x < Math.round(TX + 0.06 * u); x++) {
    const i = (y * W + x) * 3;
    let layers = [];
    const sh = shadeTower(x, y);
    if (sh.c > 0) layers.push(sh);
    const ax = x - TX;
    // gallery deck + rail
    { const gy = y - GAL; const deckHW = 0.0305 * u; const dd = Math.max(Math.abs(ax) - deckHW, Math.abs(gy - 0.0045 * u) - 0.0042 * u); const dc = cov(dd);
      if (dc > 0) { const f = 0.05 + 0.1 * lampDist(x, y) / u < 0 ? 0 : 0.045; layers.push({ c: dc, col: [0.035 + 0.12 * Math.exp(-lampDist(x, y) / (0.05 * u)), 0.036 + 0.1 * Math.exp(-lampDist(x, y) / (0.05 * u)), 0.045 + 0.05 * Math.exp(-lampDist(x, y) / (0.05 * u))] }); }
      // rail: top bar + posts
      const railTop = Math.abs(gy + 0.0125 * u) < 0.0013 * u && Math.abs(ax) < deckHW;
      const post = gy < 0 && gy > -0.0125 * u && Math.abs(ax) < deckHW && Math.abs(((ax / (0.0042 * u)) % 1 + 1) % 1 - 0.5) > 0.4;
      if (railTop || post) layers.push({ c: 0.85, col: [0.02, 0.025, 0.035].map((v, k) => v + 0.08 * Math.exp(-lampDist(x, y) / (0.04 * u)) * LAMP[k]) });
    }
    // lantern room (glass) + mullions
    { const ly = y - LY; const half = 0.0112 * u; const dd = Math.max(Math.abs(ax) - half, Math.abs(ly) - 0.0135 * u); const dc = cov(dd);
      if (dc > 0) { const mull = Math.abs(((ax / (0.0056 * u)) % 1 + 1) % 1 - 0.5) > 0.465 ? 0 : 1; const gl = Math.exp(-Math.pow(ax / (half * 0.9), 2) * 0.35);
        const k = mull ? 1 : 0.02; layers.push({ c: dc, col: [4.2 * gl * k + 0.01, 3.2 * gl * k + 0.01, 1.8 * gl * k + 0.01] });
        if (mull) { emit[i] += 2.2 * dc; emit[i + 1] += 1.7 * dc; emit[i + 2] += 0.9 * dc; } }
      // base ring under glass
      const dd2 = Math.max(Math.abs(ax) - 0.0145 * u, Math.abs(ly - 0.0155 * u) - 0.0022 * u); const dc2 = cov(dd2); if (dc2 > 0) layers.push({ c: dc2, col: [0.03, 0.032, 0.04] });
      // copper cap: cone with a bright rim from the lamp
      const capTop = -0.032 * u, capBot = -0.0135 * u; if (ly > capTop && ly < capBot) { const t = (ly - capTop) / (capBot - capTop); const chw = lerp(0.0012 * u, 0.0148 * u, Math.pow(t, 0.8)); const dd3 = Math.abs(ax) - chw; const dc3 = cov(dd3);
        if (dc3 > 0) { const uu = ax / chw; const lit = 0.07 + 0.3 * (1 - t) * Math.exp(-uu * uu * 3) ; layers.push({ c: dc3, col: [0.06 + lit * 0.45, 0.045 + lit * 0.3, 0.04 + lit * 0.14] }); } }
      // finial
      const dd4 = Math.max(Math.abs(ax) - 0.0007 * u, Math.abs(ly + 0.0375 * u) - 0.0055 * u); const dc4 = cov(dd4); if (dc4 > 0) layers.push({ c: dc4, col: [0.05, 0.05, 0.06] });
    }
    for (const l of layers) { img[i] = lerp(img[i], l.col[0], l.c); img[i + 1] = lerp(img[i + 1], l.col[1], l.c); img[i + 2] = lerp(img[i + 2], l.col[2], l.c); }
  }
}
console.log('tower done');

// ---------- headland (ridged rock, warm rim from the lamp, wet specular) + foam ----------
const rockH = (nx, ny) => { // layered ridged height field, domain-warped so cracks bend like real strata
  const wx = nx + 0.35 * (fbm(nx * 2.1, ny * 2.1, 3, 3) - 0.5), wy = ny + 0.35 * (fbm(nx * 2.1 + 9, ny * 2.1, 3, 4) - 0.5);
  return 0.55 * ridged(wx * 5, wy * 5.5, 3, 31) + 0.3 * ridged(wx * 12, wy * 13, 3, 41) + 0.15 * ridged(wx * 34, wy * 38, 2, 51);
};
const rockCol = (x, y) => {
  const nx = x / u, ny = y / u; const top = rockTopArr[Math.min(W - 1, Math.max(0, Math.round(x)))];
  const depth = (y - top) / u;
  const e0 = 1.2 / u;
  const h0 = rockH(nx, ny), hx = rockH(nx + e0, ny) - h0, hy = rockH(nx, ny + e0) - h0;
  const K = 38;
  let n = [-hx / e0 * 0.05 * K / 38 * 6, -hy / e0 * 0.05 * K / 38 * 6, 1]; const nl = Math.hypot(...n); n = n.map((v) => v / nl);
  // light from the lamp (up and to the right of most of the rock), plus a cool sky fill
  const lx = (LX - x) / u, ly = (LY - y) / u; const ld = Math.hypot(lx, ly);
  const L = [lx / (ld + 0.3), ly / (ld + 0.3), 0.55]; const ll = Math.hypot(...L);
  const lam = clamp((n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / ll, 0, 1);
  const lamS = Math.pow(lam, 1.6);
  const atten = 0.050 / (0.05 + ld * ld);
  const edge = Math.exp(-depth / 0.010);
  const e = 0.55 + 0.9 * fbm(nx * 11, ny * 14, 4, 61);
  const alb = 0.45 + 0.55 * h0;
  const fill = (0.012 + 0.020 * (0.5 + 0.5 * n[1] * -1 + 0.2)) * alb * e;
  const cool = [0.45, 0.72, 1.0].map((k) => fill * k);
  const warm = [LAMP[0], LAMP[1] * 0.85, LAMP[2] * 0.6].map((k) => (lamS * atten * 0.55 + edge * atten * 0.9) * k * alb * e);
  return [cool[0] + warm[0], cool[1] + warm[1], cool[2] + warm[2]];
};
for (let y = Math.round(0.60 * u); y < H; y++) {
  for (let x = 0; x < W; x++) {
    const top = rockTopArr[x]; const fg = fgTop(x);
    if (y < top - 3 && y < fg - 3) continue;
    const i = (y * W + x) * 3;
    // anti-aliased silhouette
    const c = clamp(y - top + 0.5, 0, 1);
    if (c > 0) {
      const col = rockCol(x, y);
      for (let k = 0; k < 3; k++) emit[i + k] *= 1 - c;
      // mist at the foot of the headland
      const mist = Math.exp(-Math.pow((y - (BASE + 0.12 * u)) / (0.06 * u), 2)) * 0.25 * clamp((fbm(x / u * 3, y / u * 10, 4, 91) - 0.3) * 3, 0, 1);
      for (let k = 0; k < 3; k++) { const v = lerp(col[k], [0.12, 0.2, 0.25][k] * 0.6, mist); img[i + k] = lerp(img[i + k], v, c); }
    }
    // surf foam along the skyline where the headland drops towards the water (lower part of the slope)
    if (top > 0.80 * u) {
      const slope = (y - top) / u; // inside rock positive
      const inten = sstep(0.80 * u, 0.93 * u, top);
      const fz = fbm(x / u * 28, y / u * 20, 4, 71);
      const band = Math.exp(-Math.pow((slope - 0.004) / 0.012, 2)) * (0.45 + 0.9 * fz) * inten * (y < H - 2 ? 1 : 0);
      const lit = 0.30 + 0.9 * Math.exp(-Math.pow((x - (TX - 0.1 * W)) / (0.5 * W), 2));
      const fv = clamp(band, 0, 1) * lit;
      img[i] += fv * 0.07; img[i + 1] += fv * 0.095; img[i + 2] += fv * 0.11;
      // drifting spray above the edge
      const sp = Math.exp(-Math.pow((slope + 0.012) / 0.012, 2)) * clamp((fz - 0.45) * 3, 0, 1) * inten;
      if (sp > 0 && slope < 0) { img[i] += sp * 0.17; img[i + 1] += sp * 0.24; img[i + 2] += sp * 0.28; }
    }
    // foreground mound (very dark, rim lit)
    if (y > fg - 2) {
      const cf = clamp(y - fg + 0.5, 0, 1); const depth = (y - fg) / u; const t = fbm(x / u * 9, y / u * 12, 5, 55);
      const rim = Math.exp(-depth / 0.01) * 0.10;
      const v = 0.006 + 0.012 * t;
      img[i] = lerp(img[i], v + rim * 0.55, cf); img[i + 1] = lerp(img[i + 1], v * 1.2 + rim * 0.7, cf); img[i + 2] = lerp(img[i + 2], v * 1.6 + rim * 0.9, cf);
    }
  }
}
console.log('rock done');

// ---------- volumetric beams + lamp halo (additive, modulated by fog density) ----------
const fogDen = (x, y) => {
  const nx = x / u, ny = y / u;
  const base = fbm(nx * 1.7 + 20, ny * 4.0, 5, 111);               // stretched horizontally
  const low = Math.exp(-Math.abs(y - (YH - 0.05 * u)) / (0.30 * u));   // thicker low and near the horizon
  return clamp((base - 0.22) * 2.1, 0, 1.5) * (0.35 + 0.9 * low);
};
for (let y = Math.round(0.02 * u); y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3;
    const [lx, ly] = toL(x, y);
    const dist = Math.hypot(lx, ly);
    let acc = 0;
    for (const bm of BEAMS) {
      const ca = Math.cos(bm.a), sa = Math.sin(bm.a);
      const s = lx * ca + ly * sa; if (s <= 0) continue;
      const perp = -lx * sa + ly * ca;
      // beam half width grows with distance; perspective: a bit of extra widening towards the viewer
      const w = 0.0060 * u + 0.040 * s + 0.00000001;
      const prof = Math.exp(-Math.pow(perp / w, 2) * 1.2);
      const fall = Math.exp(-s / bm.L) / (1 + s / (0.11 * u));
      acc += bm.s * prof * fall * 4.2;
    }
    if (acc <= 0.0004 && dist > 1.5 * u) continue;
    // under the horizon the beam stays in the air above the water, fading into the sea haze
    const airMask = y < YH + 0.05 * u ? 1 : Math.exp(-(y - YH - 0.05 * u) / (0.10 * u));
    const den = fogDen(x, y);
    const mult = acc * (0.32 + 1.05 * den) * airMask;
    // lamp halo (Mie scattering around the source), stronger in fog
    const halo = (0.0016 * u * u) / (dist * dist + 0.0016 * u * u * 0.6) * (0.6 + 0.9 * den) + 0.0045 * u / (dist + 0.04 * u) * 0.9;
    const hv = halo * 0.55;
    const vr = mult * BEAM_COL[0] * 0.58 + hv * LAMP[0], vg = mult * BEAM_COL[1] * 0.58 + hv * LAMP[1], vb = mult * BEAM_COL[2] * 0.58 + hv * LAMP[2] * 0.85;
    img[i] += vr; img[i + 1] += vg; img[i + 2] += vb;
    emit[i] += vr * 0.4; emit[i + 1] += vg * 0.4; emit[i + 2] += vb * 0.4;
  }
}
console.log('beam done');
// star flare: soft cross at the lantern
for (let y = Math.round(LY - 0.12 * u); y < LY + 0.12 * u; y++) for (let x = Math.round(LX - 0.3 * u); x < LX + 0.3 * u; x++) {
  const i = (y * W + x) * 3; const dx = Math.abs(x - LX), dy = Math.abs(y - LY);
  const f = Math.exp(-dx / (0.09 * u)) * Math.exp(-dy / (0.0022 * u)) * 0.22 + Math.exp(-dy / (0.05 * u)) * Math.exp(-dx / (0.0015 * u)) * 0.07;
  emit[i] += f * LAMP[0]; emit[i + 1] += f * LAMP[1]; emit[i + 2] += f * LAMP[2] * 0.8;
}

// ---------- bloom ----------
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
const lv = [blurLevel(emit, 4, 2), blurLevel(emit, 14, 2), blurLevel(emit, 44, 2)];
const wts = [0.20, 0.22, 0.30];

// ---------- compose, tone map, grade, grain ----------
const outBuf = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  const vx = (x - W * 0.55) / (W / 2), vy = (y - H * 0.5) / (H / 2); const vig = 1 - 0.30 * Math.pow(Math.hypot(vx * 0.85, vy * 0.9), 2.3);
  for (let c = 0; c < 3; c++) {
    let v = img[i * 3 + c] + emit[i * 3 + c] * 0.3;
    for (let l = 0; l < 3; l++) v += sampleLvl(lv[l], x, y, c) * wts[l];
    v *= vig * 1.12;
    v = 1 - Math.exp(-v * 1.9); v = Math.pow(v, 0.92);
    v += (hash(x, y, 31 + c) - 0.5) * 0.017;
    outBuf[i * 3 + c] = Math.round(clamp(v) * 255);
  }
}
await sharp(outBuf, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
