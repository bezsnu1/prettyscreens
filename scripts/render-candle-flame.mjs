#!/usr/bin/env node
// Code-rendered 4K wallpaper: an Advent candle at night, macro-ish, with a translucent glowing wax pool.
// Technique: per-pixel flame model (teardrop profile, temperature ramp from blue base to white core to orange rim,
// dark wick zone, sway), cylindrical wax shading lit by the flame with distance falloff + subsurface glow near the
// top, melted-wax pool with unmelted rim, drips, warm light pool on a dark table, defocused Christmas-light bokeh.
// Usage: node scripts/render-candle-flame.mjs <out.png>
import sharp from 'sharp';

const W = 3840, H = 2160;
const out = process.argv[2] || '/tmp/out/candle.png';
let seed = 24122026;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const f = (n) => n.toFixed(1);
const svg = (inner, defs = '') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${inner}</svg>`);
const layer = async (inner, defs, blur) => { let p = sharp(svg(inner, defs)); if (blur) p = p.blur(blur); return p.png().toBuffer(); };

const CX = 2640, TOP = 1290, R = 175, FLOOR = 1880, RY = 48;   // candle axis, wax top, radius, base line, ellipse depth
const FLAME_BASE = TOP - 52, FLAME_H = 440, FLAME_CY = FLAME_BASE - FLAME_H * 0.38;

// ---- background: warm-black room with a faint warm wall glow
const bgDefs = `<radialGradient id="g" cx="${CX / W}" cy="${FLAME_CY / H}" r="0.62"><stop offset="0" stop-color="#7a3d12"/><stop offset="0.25" stop-color="#3c1c0a"/><stop offset="0.6" stop-color="#150b07"/><stop offset="1" stop-color="#060405"/></radialGradient>`;
const bgBuf = await layer(`<rect width="${W}" height="${H}" fill="url(#g)"/>`, bgDefs, 0);

// ---- defocused Christmas lights (bokeh), colours from a small festive palette
const cols = ['#e0261c', '#ff9a14', '#1fa04a', '#ffc766', '#d4301c', '#ffb02e', '#14884e'];
const bokehDefs = `<radialGradient id="k" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="0.86" stop-color="#fff" stop-opacity="0.7"/><stop offset="0.95" stop-color="#fff" stop-opacity="0.95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
const bokeh = (n, rMin, rMax, op, region) => {
  let s = '';
  for (let i = 0; i < n; i++) {
    const [x0, x1, y0, y1] = region;
    const x = rr(x0, x1), y = rr(y0, y1), r = rr(rMin, rMax), c = cols[(rnd() * cols.length) | 0];
    const d = Math.hypot(x - CX, y - FLAME_CY) / W;
    s += `<g opacity="${(op * rr(0.4, 1) * Math.min(1, 0.4 + d * 1.6)).toFixed(2)}"><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${c}" stroke-width="${f(r * 0.1)}" opacity="0.9"/></g>`;
  }
  return s;
};
const bokehFar = await layer(bokeh(70, 40, 120, 0.5, [W * 0.3, W, 0, H * 0.62]) + bokeh(20, 35, 90, 0.3, [0, W * 0.3, 0, H * 0.5]), bokehDefs, 6);
const bokehBig = await layer(bokeh(10, 190, 320, 0.28, [W * 0.35, W, 0, H * 0.7]), bokehDefs, 22);
const bokehTiny = await layer(bokeh(120, 8, 22, 0.55, [W * 0.35, W, 0, H * 0.58]), bokehDefs, 2);

const base = await sharp(bgBuf).composite([{ input: bokehBig }, { input: bokehFar }, { input: bokehTiny }]).raw().toBuffer({ resolveWithObject: true });
const { data, info } = base;
const ch = info.channels;

// ---- helpers
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
// value noise for wax streaks and flame flicker
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return mix(mix(hash(xi, yi), hash(xi + 1, yi), u), mix(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v); };

// drips: x offset (−1..1 of radius), length below the rim, width in px
const drips = [[-0.55, 210, 34], [0.18, 330, 40], [0.7, 150, 28], [-0.1, 90, 22]];
// flame centre-line sway
const sway = (v) => 22 * v * v + 7 * Math.sin(v * 5.2);
const flameHalfWidth = (v) => 118 * Math.pow(v, 0.55) * Math.pow(1 - v, 1.35) * 1.7;

const acc = (i, r, g, b) => { data[i] = data[i] + r; data[i + 1] = data[i + 1] + g; data[i + 2] = data[i + 2] + b; };
const FL = { x: CX + 4, y: FLAME_CY };

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * ch;
    let r = data[i], g = data[i + 1], b = data[i + 2];
    const dxF = x - FL.x, dyF = y - FL.y, dF = Math.hypot(dxF, dyF);

    // table: dark wood with a warm pool of light and a soft candle reflection
    if (y > FLOOR - 30) {
      const depth = (y - (FLOOR - RY)) / (H - FLOOR + RY);
      const pool = Math.exp(-(((x - CX) / 900) ** 2) - (((y - FLOOR) / 330) ** 2));
      const grain = 0.8 + 0.4 * vnoise(x * 0.004, y * 0.06) + 0.15 * vnoise(x * 0.02, y * 0.2);
      const tr = 0.04 + 0.62 * pool * grain, tg = 0.022 + 0.32 * pool * grain, tb = 0.012 + 0.1 * pool * grain;
      const t = sstep(FLOOR - 30, FLOOR + 10, y);
      // reflection of the candle body (soft) directly below it
      const refl = Math.exp(-(((x - CX) / (R * 0.75)) ** 2)) * Math.exp(-(y - FLOOR) / 150) * 0.28;
      r = mix(r, (tr + refl * 0.95) * 255 * (1 - depth * 0.35), t);
      g = mix(g, (tg + refl * 0.7) * 255 * (1 - depth * 0.35), t);
      b = mix(b, (tb + refl * 0.45) * 255 * (1 - depth * 0.35), t);
      // contact shadow
      const sh = Math.exp(-(((x - CX) / (R * 1.15)) ** 2) - (((y - FLOOR - 6) / 26) ** 2));
      r *= 1 - 0.85 * sh; g *= 1 - 0.85 * sh; b *= 1 - 0.85 * sh;
    }

    // candle body
    const nx = (x - CX) / R;
    const inCol = Math.abs(nx) < 1;
    if (inCol) {
      const z = Math.sqrt(1 - nx * nx);
      const bottomY = FLOOR + RY * z;
      const rimTop = TOP + RY * z;      // front edge of the top ellipse
      const backTop = TOP - RY * z;     // back edge of the top ellipse
      if (y >= backTop && y <= bottomY) {
        let body = y >= rimTop;
        // top ellipse (wax pool)
        let pr = 0, pg = 0, pb = 0;
        if (!body) {
          const ex = (x - CX) / R, ey = (y - TOP) / RY;
          const e = Math.hypot(ex, ey); // 0 centre .. 1 edge
          const poolEdge = 0.8;
          if (e <= 1) {
            const m = sstep(poolEdge, poolEdge - 0.06, e);               // 1 inside melted pool
            const wickD = Math.hypot((x - CX) / 130, (y - TOP) / 40);
            const glow = Math.exp(-wickD * 1.5);
            const mr = 1.0 * (0.55 + 0.9 * glow), mg = 0.62 * (0.5 + 1.0 * glow), mb = 0.2 * (0.45 + 0.8 * glow);
            const rim = [0.95, 0.84, 0.66];
            const rimShade = 0.55 + 0.45 * (1 - ey * 0.4);
            pr = mix(rim[0] * rimShade, mr, m); pg = mix(rim[1] * rimShade, mg, m); pb = mix(rim[2] * rimShade, mb, m);
            const k = sstep(1, 0.97, e);
            r = mix(r, pr * 255, k); g = mix(g, pg * 255, k); b = mix(b, pb * 255, k);
          }
        } else {
          // lit side wall; light comes from the flame above, wax is warm cream with subsurface orange near the top
          const wy = y - TOP;
          const ldx = x - FL.x, ldy = (y - FL.y), ld = Math.hypot(ldx, ldy);
          const lit = 1 / (1 + (ld / 620) ** 2);
          const facing = 0.35 + 0.65 * z;
          const streak = 0.9 + 0.2 * vnoise(x * 0.05, y * 0.004) + 0.08 * vnoise(x * 0.3, y * 0.02);
          const ss = Math.exp(-wy / 230) * (0.35 + 0.65 * z);          // subsurface glow near the top
          const amb = 0.03 + 0.03 * Math.exp(-(((nx + 0.55) ** 2) * 6));
          let k = (amb + 2.1 * lit * lit * facing) * streak;
          let wr = 1.0 * k + 0.95 * ss, wg = 0.58 * k + 0.42 * ss, wb = 0.27 * k + 0.1 * ss;
          // drips
          for (const [dx0, len, w] of drips) {
            const ddx = x - (CX + dx0 * R * 0.8), top = TOP + RY * 0.2;
            const inside = Math.abs(ddx) < w * 0.5 && wy > 0 && wy < len;
            const cap = wy > len - w * 0.5 ? Math.hypot(ddx, wy - (len - w * 0.5)) < w * 0.5 : inside;
            if (cap) {
              const dn = ddx / (w * 0.5), dz = Math.sqrt(Math.max(0, 1 - dn * dn));
              const gl = 0.5 + 0.8 * Math.exp(-wy / 160);
              wr += 0.24 * dz * gl; wg += 0.16 * dz * gl; wb += 0.07 * dz * gl;
              wr *= 1 + 0.15 * dz; // drip is slightly more translucent/warm
            }
          }
          // soft top edge ambient occlusion & vertical falloff to the base
          const edge = 0.22 + 0.78 * sstep(1, 0.8, Math.abs(nx));
          const baseFade = sstep(FLOOR, FLOOR - 400, y) * 0.6 + 0.4;
          wr *= edge * baseFade; wg *= edge * baseFade; wb *= edge * baseFade;
          const aa = sstep(1, 0.985, Math.abs(nx)) * sstep(bottomY + 1, bottomY - 1, y);
          r = mix(r, wr * 255, aa); g = mix(g, wg * 255, aa); b = mix(b, wb * 255, aa);
        }
      }
    }

    // wick (dark curved cord, glowing tip)
    {
      const wv = clamp((TOP - y) / 70);
      if (y < TOP + 6 && y > TOP - 72) {
        const wx = CX + 3 + 10 * wv * wv;
        const wd = Math.abs(x - wx);
        if (wd < 5 + (1 - wv) * 2) {
          const cool = 1 - wv;
          const tip = sstep(0.55, 1, wv);
          r = mix(r, 40 + 190 * tip, 0.95); g = mix(g, 22 + 70 * tip, 0.95); b = mix(b, 12 + 18 * tip, 0.95);
        }
      }
    }

    // flame (additive, per-pixel model)
    {
      const v = (FLAME_BASE - y) / FLAME_H;
      if (v > -0.04 && v < 1.03) {
        const vv = clamp(v, 0.0005, 0.9995);
        const turb = (vnoise(x * 0.012 + 3.1, y * 0.02) - 0.5) * 8 * vv;
        const u = x - (CX + 3 + sway(vv)) + turb;
        const hw = flameHalfWidth(vv) * (v < 0 ? 0.6 : 1);
        const s = Math.abs(u) / Math.max(hw, 1);
        if (s < 1.25) {
          const body = clamp(1 - s * s, 0, 1);
          let I = Math.pow(body, 1.1) * (1 - 0.3 * vv);
          const alpha = sstep(1.0, 0.55, s) * sstep(1.0, 0.86, vv);
          // temperature ramp
          const t = I * (1 - vv * 0.5);
          let fr = 1, fg = 0.35 + 0.65 * sstep(0.1, 0.62, t), fb = 0.06 + 0.8 * sstep(0.45, 0.95, t);
          if (t < 0.14) { fr = 0.7 + 0.3 * (t / 0.14); }
          // blue base
          const blue = clamp(1 - vv / 0.2) * sstep(0.25, 0.85, s);
          fr = mix(fr, 0.2, blue * 0.9); fg = mix(fg, 0.42, blue * 0.9); fb = mix(fb, 1.0, blue * 0.9);
          // dark cone around the wick
          const dark = sstep(0.4, 0.05, vv) * sstep(0.28, 0.0, s) * 0.55;
          const e = (1.75 * I + 0.15) * alpha * (1 - dark);
          // tip flicker thinness
          r += fr * 255 * e; g += fg * 255 * e; b += fb * 255 * e;
        }
      }
    }

    // glow: halo around the flame lighting the room, plus lighter wide fill
    {
      const d1 = dF / 230, d2 = dF / 760, d3 = dF / 1900;
      const gl = 0.5 / (1 + d1 * d1 * 1.3) + 0.16 / (1 + d2 * d2) + 0.06 / (1 + d3 * d3);
      const occl = (Math.abs(nx) < 1 && y >= TOP + RY * Math.sqrt(Math.max(0, 1 - nx * nx))) ? 0 : 1; // body already lit separately
      r += 255 * gl * 1.0 * occl; g += 255 * gl * 0.5 * occl; b += 255 * gl * 0.14 * occl;
    }

    // vignette + gentle film grain/dither
    const vx = (x / W - 0.66) * 1.15, vy = (y / H - 0.5) * 1.1, vig = 1 - 0.42 * (vx * vx + vy * vy);
    const n = (rnd() + rnd() - 1) * 3.2;
    // soft highlight roll-off (keeps the flame core from clipping to flat white)
    const roll = (c) => (c <= 200 ? c : 200 + 55 * (1 - Math.exp(-(c - 200) / 55)));
    data[i] = Math.max(0, Math.min(255, Math.round(roll(r) * vig + n)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round(roll(g) * vig + n)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round(roll(b) * vig + n)));
  }
}
await sharp(data, { raw: { width: W, height: H, channels: ch } }).png().toFile(out);
console.log('wrote', out);
