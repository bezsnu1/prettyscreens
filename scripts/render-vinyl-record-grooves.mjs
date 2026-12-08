#!/usr/bin/env node
// Code-rendered desktop wallpaper: a black vinyl record on a dark walnut table, lit by a warm lamp behind it.
// Technique: per-pixel camera rays against the record plane, its side wall, the table and a back wall. The grooved
// area uses tangent-based anisotropic (Kajiya-Kay) specular for the bright radial "light cross", plus a reflection
// grating along the radial direction (grating equation per RGB wavelength, orders 1-2) for the rainbow arcs; track
// gaps, dead wax and the bevelled rim are mirror-like with a Fresnel environment lookup. Blank paper label (no text)
// with fibre noise and pressed rings, chrome spindle, lamp shadow of the record on fBm walnut grain with contact AO,
// depth of field from the circle of confusion (blend of 4 blur levels), defocused bokeh on the back wall, bloom.
// Usage: node scripts/render-vinyl-record-grooves.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S), N = W * H;
const out = process.argv[2] || 'vinyl.png';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, c = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const s = (t) => t * t * (3 - 2 * t); const a = hash(xi, yi, c), b = hash(xi + 1, yi, c), d = hash(xi, yi + 1, c), e = hash(xi + 1, yi + 1, c); return lerp(lerp(a, b, s(fx)), lerp(d, e, s(fx)), s(fy)); };
const fbm = (x, y, o = 4, c = 0) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, c + i * 7); n += a; f *= 2.03; a *= 0.5; } return v / n; };
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// camera
const C = [0.3, -3.55, 2.2], T = [-0.78, 0.32, 0];
const F = norm([T[0] - C[0], T[1] - C[1], T[2] - C[2]]);
const RT = norm(cross(F, [0, 0, 1])), UP = cross(RT, F);
const tanX = Math.tan((50 / 2) * Math.PI / 180), tanY = tanX * H / W;
const pixW = (2 * tanX) / W;
// lights
const LAMP = [-2.3, 3.1, 2.5], LAMPC = [1.0, 0.74, 0.47], FILL = [3.6, 0.2, 1.1], FILLC = [0.32, 0.62, 0.86];
const TABLE_Z = -0.028, WALL_Y = 4.6, REC_R = 1, LABEL_R = 0.33;
const GAPS = [0.462, 0.571, 0.668, 0.776, 0.884];
const LAMBDA = [0.66, 0.55, 0.45]; // wavelength / groove pitch for R, G, B (scaled grating)

const col = new Float32Array(N * 3), depth = new Float32Array(N);

function env(dir, P) {
  // dim room: warm lamp lobe, cool fill lobe, faint warm ceiling bounce
  const ld = norm([LAMP[0] - P[0], LAMP[1] - P[1], LAMP[2] - P[2]]), fd = norm([FILL[0] - P[0], FILL[1] - P[1], FILL[2] - P[2]]);
  const a = Math.max(0, dot(dir, ld)), b = Math.max(0, dot(dir, fd));
  const e = 0.004 + 0.02 * Math.max(0, dir[2]) ** 2;
  const lamp = a ** 900 * 9 + a ** 40 * 0.18, fill = b ** 600 * 2.2 + b ** 30 * 0.05;
  return [e * 1.1 + lamp * LAMPC[0] + fill * FILLC[0], e * 0.9 + lamp * LAMPC[1] + fill * FILLC[1], e * 0.75 + lamp * LAMPC[2] + fill * FILLC[2]];
}

function lightAt(P, Lpos, power) {
  const v = [Lpos[0] - P[0], Lpos[1] - P[1], Lpos[2] - P[2]], d2 = dot(v, v);
  return { L: norm(v), I: power / d2 };
}

// soft shadow of the record disc on the table seen from the lamp (lamp has a finite size)
function recordShadow(Q) {
  const v = [LAMP[0] - Q[0], LAMP[1] - Q[1], LAMP[2] - Q[2]];
  const t = (0 - Q[2]) / v[2];
  const x = Q[0] + v[0] * t, y = Q[1] + v[1] * t, r = Math.hypot(x, y);
  const pen = 0.012 + t * 0.16; // penumbra grows with distance to the occluder
  return sstep(REC_R - pen, REC_R + pen, r);
}

for (let py = 0; py < H; py++) {
  const sy = 1 - (py + 0.5) / H * 2;
  for (let px = 0; px < W; px++) {
    const sx = (px + 0.5) / W * 2 - 1, i = py * W + px;
    const d = norm([F[0] + RT[0] * sx * tanX + UP[0] * sy * tanY, F[1] + RT[1] * sx * tanX + UP[1] * sy * tanY, F[2] + RT[2] * sx * tanX + UP[2] * sy * tanY]);
    const V = [-d[0], -d[1], -d[2]];
    let c = [0, 0, 0], t = 1e9;
    // record top plane
    const t0 = d[2] < 0 ? -C[2] / d[2] : 1e9;
    const P0 = [C[0] + d[0] * t0, C[1] + d[1] * t0, 0];
    const r0 = Math.hypot(P0[0], P0[1]);
    const tT = d[2] < 0 ? (TABLE_Z - C[2]) / d[2] : 1e9;
    const PT = [C[0] + d[0] * tT, C[1] + d[1] * tT, TABLE_Z];
    const rT = Math.hypot(PT[0], PT[1]);
    const tW = d[1] > 0 ? (WALL_Y - C[1]) / d[1] : 1e9;
    if (r0 <= REC_R) {
      t = t0;
      const P = P0, r = r0, R = [P[0] / r, P[1] / r, 0], Tg = [-P[1] / r, P[0] / r, 0];
      const fw = t * pixW / Math.max(0.2, -d[2]);
      const key = lightAt(P, LAMP, 62), fil = lightAt(P, FILL, 7);
      if (r < 0.0115) { // chrome spindle top
        const s = 1 - r / 0.0115, n = norm([R[0] * (1 - s), R[1] * (1 - s), 0.4 + s]);
        const rf = [d[0] - 2 * dot(d, n) * n[0], d[1] - 2 * dot(d, n) * n[1], d[2] - 2 * dot(d, n) * n[2]];
        const e = env(rf, P); c = [e[0] * 0.8 + 0.03, e[1] * 0.8 + 0.03, e[2] * 0.8 + 0.035];
      } else if (r < LABEL_R) { // blank paper label, deep vermilion, pressed rings
        const th = Math.atan2(P[1], P[0]);
        const fib = fbm(P[0] * 900, P[1] * 900, 2, 31) * 0.5 + fbm(P[0] * 140, P[1] * 140, 3, 37) * 0.5;
        const ring = 1 - 0.22 * Math.exp(-(((r - 0.305) / 0.0025) ** 2)) - 0.18 * Math.exp(-(((r - 0.118) / 0.002) ** 2));
        const bump = 0.06 * Math.exp(-(((r - 0.302) / 0.004) ** 2)); // embossed ring catches light
        const alb = [0.5 * (0.88 + 0.24 * fib), 0.075 * (0.9 + 0.2 * fib), 0.035, 0].map((v) => v * ring);
        const cream = Math.exp(-(((r - 0.318) / 0.0016) ** 2)) * 0.55 + Math.exp(-(((r - 0.06) / 0.0012) ** 2)) * 0.4;
        const n = norm([R[0] * bump * Math.sign(r - 0.302), R[1] * bump * Math.sign(r - 0.302), 1]);
        const kd = Math.max(0, dot(n, key.L)) * key.I, fd = Math.max(0, dot(n, fil.L)) * fil.I;
        const H1 = norm([key.L[0] + V[0], key.L[1] + V[1], key.L[2] + V[2]]);
        const sh = Math.max(0, dot(n, H1)) ** 30 * 0.05 * key.I;
        for (let k = 0; k < 3; k++) { const a = lerp(alb[k], [0.82, 0.74, 0.6][k], cream); c[k] = a * (kd * LAMPC[k] + fd * FILLC[k]) * 0.11 + sh * LAMPC[k]; }
        c[0] += 0.004 * (th > 0 ? 1 : 1);
      } else {
        // vinyl: grooves, track gaps, dead wax, bevelled rim
        let n = [0, 0, 1];
        const rim = sstep(0.982, 1.0, r);
        if (rim > 0) n = norm([R[0] * rim * 1.6, R[1] * rim * 1.6, 1]);
        let groove = sstep(0.358, 0.364, r) * (1 - sstep(0.962, 0.968, r));
        for (const g of GAPS) groove *= sstep(0.0028, 0.0042, Math.abs(r - g));
        const th = Math.atan2(P[1], P[0]);
        const loud = clamp(0.25 + 0.95 * fbm(r * 55 + Math.cos(th) * 0.9, Math.sin(th) * 0.9, 3, 11) - 0.15 * fbm(r * 400 + Math.cos(th) * 3, Math.sin(th) * 3, 2, 17));
        const fade = clamp(1 - fw / 0.0045);
        const ringT = 0.5 + 0.5 * Math.sin(2 * Math.PI * r / 0.0065 + 3 * fbm(r * 30 + Math.cos(th) * 2, Math.sin(th) * 2, 2, 5));
        const micro = 1 - 0.42 * groove * fade * ringT;
        const F0 = 0.045, VN = Math.max(0, dot(V, n)), Fr = F0 + (1 - F0) * (1 - VN) ** 5;
        // mirror part (track gaps, dead wax, rim)
        const rf = [d[0] - 2 * dot(d, n) * n[0], d[1] - 2 * dot(d, n) * n[1], d[2] - 2 * dot(d, n) * n[2]];
        const e = env(rf, P);
        const mir = (1 - groove * 0.85) * Fr * 1.6;
        for (let k = 0; k < 3; k++) c[k] = e[k] * mir;
        // diffuse: black PVC with a faint blue-teal tint
        const kd = Math.max(0, dot(n, key.L)) * key.I, fd = Math.max(0, dot(n, fil.L)) * fil.I;
        for (let k = 0; k < 3; k++) c[k] += [0.0035, 0.0042, 0.0058][k] * (kd * LAMPC[k] + fd * FILLC[k]) * 0.1 + [0.0012, 0.0018, 0.0026][k];
        if (groove > 0) {
          for (const [lt, lc, gain] of [[key, LAMPC, 1], [fil, FILLC, 0.55]]) {
            const Hh = norm([lt.L[0] + V[0], lt.L[1] + V[1], lt.L[2] + V[2]]);
            const th2 = dot(Tg, Hh), sinT = Math.sqrt(Math.max(0, 1 - th2 * th2));
            const nh = Math.max(0, dot(n, Hh));
            const p = lerp(1400, 260, loud);
            const ks = sinT ** p * (0.25 + 0.75 * nh) * (0.55 + 0.6 * loud) * groove * micro * gain * lt.I * 0.3;
            // grating along the radial direction: (L + V) . R = m * lambda / d
            const u = Math.abs(dot(lt.L, R) + dot(V, R));
            const an = sinT ** 160 * groove * micro * gain * lt.I * 0.16 * (0.5 + 0.7 * loud);
            for (let k = 0; k < 3; k++) {
              let g = 0;
              for (let m = 1; m <= 2; m++) g += Math.exp(-(((u - m * LAMBDA[k]) / (0.03 * m)) ** 2)) / m;
              c[k] += ks * lc[k] + an * g * [1.0, 0.92, 1.05][k];
            }
          }
          // broad sheen of the groove walls
          const Hh = norm([key.L[0] + V[0], key.L[1] + V[1], key.L[2] + V[2]]);
          const sinT = Math.sqrt(Math.max(0, 1 - dot(Tg, Hh) ** 2));
          for (let k = 0; k < 3; k++) c[k] += sinT ** 14 * 0.0016 * key.I * LAMPC[k] * groove * loud;
        }
        // dust specks
        const gx = Math.floor(P[0] / 0.0035), gy = Math.floor(P[1] / 0.0035);
        if (hash(gx, gy, 77) > 0.99965) { const s = 0.02 + 0.06 * hash(gx, gy, 78); for (let k = 0; k < 3; k++) c[k] += s * LAMPC[k] * fade; }
      }
    } else if (rT <= REC_R && d[2] < 0) {
      // side wall of the record (glossy black edge)
      t = tT;
      const R = [PT[0] / rT, PT[1] / rT, 0];
      const rf = [d[0] - 2 * dot(d, R) * R[0], d[1] - 2 * dot(d, R) * R[1], d[2] - 2 * dot(d, R) * R[2]];
      const e = env(rf, PT), VN = Math.max(0, dot(V, R)), Fr = 0.045 + 0.955 * (1 - VN) ** 5;
      for (let k = 0; k < 3; k++) c[k] = e[k] * Fr * 1.4 + 0.0015;
    } else if (d[2] < 0 && (tT < tW)) {
      // walnut table
      t = tT;
      const P = PT;
      const wx = P[0] * 0.9 + 0.35 * fbm(P[0] * 0.8, P[1] * 3, 3, 3);
      const grain = 0.5 + 0.5 * Math.sin((P[1] * 26 + wx * 3 + 6 * fbm(P[0] * 1.5, P[1] * 4, 4, 9)) * 2.2);
      const fine = fbm(P[0] * 6, P[1] * 160, 3, 21);
      const tone = 0.55 + 0.3 * grain + 0.25 * fine;
      const alb = [0.085 * tone, 0.045 * tone, 0.024 * tone];
      const key = lightAt(P, LAMP, 62), fil = lightAt(P, FILL, 7);
      const sh = recordShadow(P);
      const ao = 1 - 0.75 * Math.exp(-Math.max(0, rT - REC_R) / 0.035);
      const kd = Math.max(0, key.L[2]) * key.I * sh, fd = Math.max(0, fil.L[2]) * fil.I;
      const Hh = norm([key.L[0] + V[0], key.L[1] + V[1], key.L[2] + V[2]]);
      const spec = Hh[2] ** 60 * 0.06 * key.I * sh * (0.7 + 0.6 * fine);
      for (let k = 0; k < 3; k++) c[k] = (alb[k] * (kd * LAMPC[k] + fd * FILLC[k] * 0.6) * 0.1 + spec * LAMPC[k]) * ao + alb[k] * 0.01;
    } else {
      // back wall: dark warm plaster glowing around the lamp
      t = Math.min(tW, 40);
      const P = [C[0] + d[0] * t, C[1] + d[1] * t, C[2] + d[2] * t];
      const dl = Math.hypot(P[0] - LAMP[0], P[2] - LAMP[2]);
      const glow = 0.03 / (1 + (dl / 1.1) ** 2) + 0.003;
      const pl = 0.85 + 0.3 * fbm(P[0] * 3, P[2] * 3, 3, 41);
      c = [glow * pl * 1.0, glow * pl * 0.62, glow * pl * 0.36];
      const df = Math.hypot(P[0] - FILL[0], P[2] - FILL[2]);
      const g2 = 0.006 / (1 + (df / 1.4) ** 2);
      c[0] += g2 * FILLC[0]; c[1] += g2 * FILLC[1]; c[2] += g2 * FILLC[2];
    }
    depth[i] = t;
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  }
}

// bokeh on the back wall: warm string-light discs (added before the blur pass so they defocus naturally)
{
  const discs = [];
  for (let k = 0; k < 34; k++) {
    const x = (0.34 + 0.64 * hash(k, 1, 91)) * W, y = (0.015 + 0.13 * hash(k, 2, 91)) * H;
    const warm = hash(k, 3, 91) > 0.18;
    discs.push({ x, y, rad: (26 + 44 * hash(k, 4, 91)) * S, s: 0.25 + 0.6 * hash(k, 5, 91), c: warm ? [1, 0.62, 0.28] : [0.35, 0.7, 0.85] });
  }
  for (const b of discs) {
    const x0 = Math.max(0, Math.floor(b.x - b.rad - 2)), x1 = Math.min(W - 1, Math.ceil(b.x + b.rad + 2));
    const y0 = Math.max(0, Math.floor(b.y - b.rad - 2)), y1 = Math.min(H - 1, Math.ceil(b.y + b.rad + 2));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x; if (depth[i] < 5.2) continue;
      const q = Math.hypot(x - b.x, y - b.y) / b.rad;
      const a = clamp((1 - q) * b.rad * 0.35) * (0.7 + 0.45 * q ** 4);
      for (let k = 0; k < 3; k++) col[i * 3 + k] += a * b.s * 0.7 * b.c[k];
    }
  }
}

// depth of field: circle of confusion around the focus distance, blend of 4 blur levels
const fp = (() => { const P = [0.25, 0.15, 0]; return Math.hypot(P[0] - C[0], P[1] - C[1], P[2] - C[2]); })();
const coc = new Float32Array(N);
for (let i = 0; i < N; i++) coc[i] = Math.min(40, Math.abs(1 / fp - 1 / depth[i]) * Number(process.env.COC ?? 45) * S);
// separable 3-pass box blur on float RGB (approximates a Gaussian of the given sigma)
function boxBlur(src, sigma) {
  const r = Math.max(1, Math.round(Math.sqrt((12 * sigma * sigma) / 3 + 1) / 2));
  let a = Float32Array.from(src), b = new Float32Array(N * 3);
  const pass = (inp, outp, horiz) => {
    const len = horiz ? W : H, lines = horiz ? H : W, step = horiz ? 3 : W * 3, norm = 1 / (2 * r + 1);
    for (let l = 0; l < lines; l++) {
      const base = horiz ? l * W * 3 : l * 3;
      for (let k = 0; k < 3; k++) {
        let acc = 0;
        for (let j = -r; j <= r; j++) acc += inp[base + clamp(j, 0, len - 1) * step + k];
        for (let x = 0; x < len; x++) {
          outp[base + x * step + k] = acc * norm;
          acc += inp[base + Math.min(len - 1, x + r + 1) * step + k] - inp[base + Math.max(0, x - r) * step + k];
        }
      }
    }
  };
  for (let p = 0; p < 3; p++) { pass(a, b, true); pass(b, a, false); }
  return a;
}
const levels = [0, 3, 9, 24];
const blurred = [col];
for (const s of levels.slice(1)) blurred.push(boxBlur(col, s * S));const dof = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  const r = coc[i] / S; let j = 0;
  while (j < levels.length - 2 && r > levels[j + 1]) j++;
  const t = clamp((r - levels[j]) / (levels[j + 1] - levels[j]));
  for (let k = 0; k < 3; k++) dof[i * 3 + k] = lerp(blurred[j][i * 3 + k], blurred[j + 1][i * 3 + k], t);
}

// bloom
const qw = Math.max(1, Math.round(W / 4)), qh = Math.max(1, Math.round(H / 4)), bq = Buffer.alloc(qw * qh * 3);
for (let y = 0; y < qh; y++) for (let x = 0; x < qw; x++) {
  const i = (Math.min(H - 1, y * 4) * W + Math.min(W - 1, x * 4)) * 3;
  for (let k = 0; k < 3; k++) bq[(y * qw + x) * 3 + k] = Math.round(clamp((dof[i + k] - 0.45) * 0.5) * 255);
}
const bloom = await sharp(bq, { raw: { width: qw, height: qh, channels: 3 } }).blur(Math.max(0.3, 14 * S)).resize(W, H, { kernel: 'cubic' }).raw().toBuffer();
const buf = new Uint8Array(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const gr = (hash(x, y * 3 + 1) + hash(x * 5 + 2, y) - 1) * 0.012;
  const vx = x / W - 0.6, vy = y / H - 0.55, vig = 1 - 0.9 * clamp(vx * vx * 1.1 + vy * vy * 1.6);
  for (let k = 0; k < 3; k++) {
    let v = (dof[i + k] + (bloom[i + k] / 255) * 0.6) * 1.15 * vig;
    v = v / (1 + v * 0.42) * 1.25; v = Math.pow(clamp(v), 1 / 2.2) + gr;
    buf[i + k] = Math.round(clamp(v) * 255);
  }
}
await sharp(Buffer.from(buf.buffer), { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('wrote', out, W, H);
