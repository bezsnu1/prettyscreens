#!/usr/bin/env node
// Code-rendered 4K desktop wallpaper: reversible gold / gunmetal sequin fabric (macro) with a brushed-in pattern, New Year glitter.
// Technique: ~12k shingled sequin discs painted in row order (painter's algorithm, contact shadows on the discs below), each a cupped dish with its own tilt
// (smooth swirl field + per-sequin jitter); reflection vector looks up a procedural studio environment (warm key, strip softbox, cool kicker) so every disc flashes differently;
// reversible sequins flipped gold <-> gunmetal by a domain-warped fBm "brush stroke" mask; tilted-plane depth of field, bloom, grain.
// Usage: node scripts/render-sequin-fabric-gold.mjs <out.png> [scale]
import sharp from 'sharp';

const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S), H = Math.round(2160 * S);
const out = process.argv[2] || 'sequins.png';
let seed = 20261218;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) >>> 0; h = (Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, z = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z); return lerp(lerp(a, b, sx), lerp(c, d, sx), sy); };
const fbm = (x, y, z = 0) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z + 7) * 0.27 + vnoise(x * 4.1, y * 4.1, z + 13) * 0.15 + vnoise(x * 8.3, y * 8.3, z + 19) * 0.08;

const N = W * H;
const cur = new Float32Array(N * 3);
// dark woven backing visible in the gaps
for (let i = 0; i < N; i++) { cur[i * 3] = 0.012; cur[i * 3 + 1] = 0.01; cur[i * 3 + 2] = 0.014; }

// ---- studio environment: reflection direction (rx, ry) -> radiance per channel ----
function env(rx, ry, flip) {
  const g = (px, py, sx, sy) => Math.exp(-(((rx - px) / sx) ** 2 + ((ry - py) / sy) ** 2));
  const key = g(0.36, -0.22, 0.24, 0.2) * 9.0;          // warm key lamp upper right
  const strip = g(0.05, 0.18, 0.75, 0.05) * 2.1;         // long strip softbox
  const kick = g(-0.5, 0.25, 0.16, 0.22) * 1.6;          // cool kicker from left
  const sky = 0.04 + 0.1 * sstep(-0.9, 0.6, -ry) + 0.1 * sstep(-0.2, 0.9, rx);
  const warm = [1.0, 0.8, 0.52], cool = [0.62, 0.78, 1.0];
  return [0, 1, 2].map(c => key * warm[c] + strip * (0.85 + 0.15 * c / 2) + kick * cool[c] * (flip ? 1.4 : 1) + sky * (0.8 + 0.1 * c));
}

// ---- sequin layout ----
const R = 27, DX = 1.62 * R, DY = 0.78 * R;
const rows = Math.ceil(2160 / DY) + 4, cols = Math.ceil(3840 / DX) + 4;
const swirl = (X, Y) => { const a = 6.28 * fbm(X * 0.0009, Y * 0.0011, 3); return [Math.cos(a), Math.sin(a)]; };
let count = 0;
for (let ry = -2; ry < rows; ry++) {
  for (let cx0 = -2; cx0 < cols; cx0++) {
    const jx = (rnd() - 0.5) * 0.18 * R, jy = (rnd() - 0.5) * 0.25 * R;
    const cx = cx0 * DX + (ry & 1 ? DX / 2 : 0) + jx, cy = ry * DY + jy;
    if (cx < -R || cx > 3840 + R || cy < -R || cy > 2160 + R) continue;
    count++;
    const rr = R * (0.97 + 0.06 * rnd());
    // brush-stroke mask: smooth flips with a soft transition (partly flipped sequins at the edge)
    const wx = cx + 420 * (fbm(cx * 0.0008, cy * 0.0008, 11) - 0.5), wy = cy + 420 * (fbm(cx * 0.0008 + 5, cy * 0.0008, 12) - 0.5);
    const stroke = Math.sin(wx * 0.0021 + 2.4 * fbm(wx * 0.0012, wy * 0.0016, 13) * 3.0 + wy * 0.0011) * 0.5 + 0.5;
    const flipAmt = sstep(0.42, 0.58, stroke + (rnd() - 0.5) * 0.12);
    const flip = flipAmt > 0.5 ? 1 : 0;
    const [sx, sy] = swirl(cx, cy);
    const amp = 0.2 + 0.22 * fbm(cx * 0.0015, cy * 0.0015, 21);
    const tx = sx * amp + (rnd() - 0.5) * 0.5 + (flip ? 0.12 : 0), ty = sy * amp + (rnd() - 0.5) * 0.5;
    const rot = rnd() * 6.28;
    const lift = 0.9 + 0.2 * rnd();
    // slightly out-of-focus handling is done later via DOF; here shade the disc
    const x0 = Math.max(0, Math.floor((cx - rr * 1.3) * S)), x1 = Math.min(W - 1, Math.ceil((cx + rr * 1.3) * S));
    const y0 = Math.max(0, Math.floor((cy - rr * 1.3) * S)), y1 = Math.min(H - 1, Math.ceil((cy + rr * 1.3) * S));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x / S, Y = y / S, i = (y * W + x) * 3;
      const u = (X - cx) / rr, v = (Y - cy) / rr, d = Math.hypot(u, v);
      if (d > 1.28) continue;
      if (d > 1.0) { // contact shadow cast on the layer below, shifted down-left
        const sh = Math.hypot(u + 0.12, v - 0.2);
        const k = 1 - 0.72 * (1 - sstep(1.0, 1.28, sh));
        if (sh < 1.28) { cur[i] *= k; cur[i + 1] *= k; cur[i + 2] *= k; }
        continue;
      }
      const cov = clamp((1 - d) * rr * S + 0.5);
      if (cov <= 0) continue;
      // dish normal: cupped centre, bevelled rim that tilts away
      let nx, ny;
      const rim = sstep(0.8, 0.97, d);
      const cup = 0.55 * (1 - rim) + (-1.6) * rim;
      nx = tx + u * cup * 0.55; ny = ty + v * cup * 0.55;
      // sequin face grooves (concentric stamped ridges)
      const ridge = Math.sin(d * 26 + rot) * 0.035 * (1 - rim);
      nx += u / (d + 0.05) * ridge; ny += v / (d + 0.05) * ridge;
      const nl = Math.hypot(nx, ny, 1);
      const nzz = 1 / nl;
      const rx = 2 * nzz * (nx / nl), ry2 = 2 * nzz * (ny / nl);
      const e = env(rx, ry2, flip);
      // brushed micro-streaks around the centre hole
      const ang = Math.atan2(v, u);
      const brush = 0.86 + 0.28 * vnoise(Math.cos(ang + rot) * 3 + 10, Math.sin(ang + rot) * 3, 41 + (flip ? 5 : 0)) * (0.5 + d);
      let col;
      const fres = 0.55 + 0.45 * Math.pow(1 - nzz, 1.5);
      if (flip) col = [0.46 * e[0] * brush, 0.47 * e[1] * brush, 0.55 * e[2] * brush]; // gunmetal
      else col = [1.0 * e[0] * brush, 0.6 * e[1] * brush, 0.17 * e[2] * brush];        // 24k gold
      const dark = flip ? 0.34 : 1.0;
      let sc = (0.5 + 0.5 * fres) * lift * dark;
      // centre hole + thread
      const hole = 1 - sstep(0.1, 0.16, d);
      const edgeAo = 0.55 + 0.45 * sstep(1.0, 0.85, d) * 1; // darker lip next to the rim
      const lip = d > 0.96 ? 0.45 : 1;
      // slight shading from the sequin above overlapping (top part darker)
      const aoTop = 0.72 + 0.28 * sstep(-1.0, 0.1, v);
      for (let c = 0; c < 3; c++) {
        let val = col[c] * sc * edgeAo * lip * aoTop;
        val = lerp(val, 0.01, hole * 0.9);
        cur[i + c] = lerp(cur[i + c], val, cov);
      }
    }
  }
}
console.error('sequins', count);

// ---- lighting falloff: calm dark left third, glow rises to the right ----
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const fx = x / W, fy = y / H;
  const f = 0.2 + 0.95 * sstep(0.02, 0.62, fx) * (0.75 + 0.25 * (1 - Math.abs(fy - 0.45) * 1.2));
  cur[i] *= f; cur[i + 1] *= f; cur[i + 2] *= f;
}

// ---- depth of field: focal band on the right thirds line, tilted ----
const toRaw8 = (buf, k = 120) => { const r = Buffer.alloc(buf.length); for (let i = 0; i < buf.length; i++) r[i] = clamp(Math.round(buf[i] * k), 0, 255); return r; };
async function blurred(sigma) {
  const raw = await sharp(toRaw8(cur), { raw: { width: W, height: H, channels: 3 } }).blur(Math.max(0.5, sigma * S)).raw().toBuffer();
  const f = new Float32Array(N * 3); for (let i = 0; i < f.length; i++) f[i] = raw[i] / 120; return f;
}
const SIG = [0, 6, 16, 38];
const levels = [cur];
for (let k = 1; k < SIG.length; k++) levels.push(await blurred(SIG[k]));
const dof = new Float32Array(N * 3);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const X = x / S, Y = y / S;
    const dist = Math.abs((X - 2750) * 0.9 + (Y - 1000) * 0.45) / 1000;   // diagonal focal band
    const sg = 30 * Math.pow(clamp(dist - 0.25), 1.3) + (X < 1100 ? 8 * (1 - X / 1100) : 0);
    let k = 0; while (k < SIG.length - 2 && sg > SIG[k + 1]) k++;
    const t = clamp((sg - SIG[k]) / (SIG[k + 1] - SIG[k]));
    const i = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) dof[i + c] = lerp(levels[k][i + c], levels[k + 1][i + c], t);
  }
}

// ---- tone map, vignette, grain, bloom ----
const fin = Buffer.alloc(N * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const vx = x / W - 0.5, vy = y / H - 0.5;
  const vig = 1 - 0.34 * clamp((vx * vx * 1.1 + vy * vy * 1.3) * 2.4);
  const gr = (hash(x, y, 91) + hash(x, y, 92) - 1) * 3.4;
  for (let c = 0; c < 3; c++) {
    const v = dof[i + c] * vig;
    const tm = v / (1 + 0.5 * v);
    fin[i + c] = clamp(Math.round(Math.pow(clamp(tm * 1.5), 0.92) * 255 + gr), 0, 255);
  }
}
const base = await sharp(fin, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const glow1 = await sharp(base).blur(Math.max(1, 9 * S)).linear(0.3, 0).toBuffer();
const glow2 = await sharp(base).blur(Math.max(1, 50 * S)).linear(0.28, 0).toBuffer();
await sharp(base).composite([{ input: glow1, blend: 'screen' }, { input: glow2, blend: 'screen' }]).png().toFile(out);
console.log('wrote', out, W, H);
