// Rain-slicked tartan running track curves under stadium floodlights at night (desktop 3840x2160).
// Perspective ray-plane intersection onto curved athletic lanes with multi-scale EPDM rubber
// granule relief (pixel-footprint mip-faded), weathered painted lane lines, Beer-Lambert wet
// puddles with damped raindrop ripple rings, Fresnel stadium & floodlight reflections, distant
// stadium bowl silhouette with architectural canopy & floodlight arrays, volumetric mist cones,
// shallow depth-of-field bokeh, ACES filmic tone mapping, and film grain.
// Usage: node scripts/render-running-track-rain-lights.mjs out.png [scale]
import sharp from 'sharp';

const out = process.argv[2] || 'running-track-preview.png';
const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S);
const H = Math.round(2160 * S);

// ---------- math & noise ----------
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const norm3 = (x, y, z) => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

function hash2(x, y) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y, oct = 4) {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}

// ---------- track & camera geometry ----------
// Camera low over lane 3/4, looking toward a sweeping stadium curve.
// Actual horizon (ry = 0) sits right around py = 0.42.
const CAM_H = 0.54;
const PITCH = 0.048; // +PITCH pitches camera slightly UP or DOWN? Let's check:
// Wait: in pixelRay, y1 = ry * cp - rz * sp. When v = 0.5 - py > 0 (top of screen), ry > 0.
// If PITCH > 0, y1 = ry * cp - rz * sp pushes horizon UP (smaller py) or DOWN (larger py)?
// Let's derive: y1 = 0 when ry / rz = tan(PITCH) => v = FOCAL * tan(PITCH) => py = 0.5 - FOCAL * tan(PITCH).
// With PITCH = +0.055 and FOCAL = 1.60: v_horizon = 0.088 => py_horizon = 0.412!
const YAW = 0.20;
const FOCAL = 1.60;

const cp = Math.cos(PITCH), sp = Math.sin(PITCH);
const cy = Math.cos(YAW), sy = Math.sin(YAW);

function pixelRay(u, v) {
  const rx = u;
  const ry = v;
  const rz = FOCAL;
  const y1 = ry * cp - rz * sp;
  const z1 = ry * sp + rz * cp;
  const x2 = rx * cy + z1 * sy;
  const z2 = -rx * sy + z1 * cy;
  return norm3(x2, y1, z2);
}

// Compute exact screen py where horizon (ry = 0) occurs for a given u
// For small yaw, horizon is at py ≈ 0.5 - FOCAL * Math.tan(PITCH) = 0.412.
const HORIZON_PY = 0.5 - FOCAL * Math.tan(PITCH);

// Track circular bend curving gracefully to the right
const R_CURVE = 27.5;
const LANE_W = 1.22; // 1.22m official lane width
const LINE_W = 0.055; // 5.5cm painted white lane line

let seed = 918273;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

// Pre-seeded raindrop ripple rings in world (wx, wz)
const ripples = [];
for (let i = 0; i < 72; i++) {
  const rz = 1.3 + Math.pow(rnd(), 1.45) * 14.0;
  const rx = (rnd() - 0.30) * (rz * 0.72 + 1.5);
  ripples.push({
    x: rx,
    z: rz,
    r0: 0.02 + rnd() * 0.16,
    amp: 0.015 + rnd() * 0.022,
    freq: 72 + rnd() * 55,
    maxR: 0.22 + rnd() * 0.22,
  });
}

// Primary stadium floodlight bank on the right-third above the stadium canopy
const BANK1_X = 0.71;
const BANK1_Y = 0.175;
// Secondary distant stadium floodlight bank further along the curve
const BANK2_X = 0.46;
const BANK2_Y = 0.255;

// Direction vectors in world space for specular & reflection alignment
// Ray at (BANK1_X, BANK1_Y) has u = (0.71 - 0.5)*AR = 0.373, v = 0.5 - 0.175 = 0.325
const FLOOD_DIR = pixelRay((BANK1_X - 0.5) * (16 / 9), 0.5 - BANK1_Y);
const BANK2_DIR = pixelRay((BANK2_X - 0.5) * (16 / 9), 0.5 - BANK2_Y);
const FILL_DIR = norm3(-0.35, 0.55, 0.75);

// Distinct crisp-rimmed floodlight lamp bokeh discs (softly defocused f/2.0 stadium bank)
const bokehDiscs = [];
for (let row = 0; row < 2; row++) {
  for (let col = 0; col < 5; col++) {
    bokehDiscs.push({
      x: BANK1_X + (col - 2) * 0.021 + (rnd() - 0.5) * 0.002,
      y: BANK1_Y + (row - 0.5) * 0.021 + (rnd() - 0.5) * 0.002,
      rad: 0.0105,
      col: row === 0 ? [2.0, 2.2, 2.4] : [2.3, 1.85, 1.35],
      ring: 0.35,
    });
  }
}
for (let row = 0; row < 2; row++) {
  for (let col = 0; col < 4; col++) {
    bokehDiscs.push({
      x: BANK2_X + (col - 1.5) * 0.014,
      y: BANK2_Y + (row - 0.5) * 0.015,
      rad: 0.0068,
      col: [1.75, 1.5, 1.1],
      ring: 0.32,
    });
  }
}
// Stadium stand & scoreboard ambient lights along the upper rim
for (let i = 0; i < 34; i++) {
  const bx = 0.30 + rnd() * 0.68;
  const by = 0.28 + rnd() * 0.095;
  const warm = rnd() > 0.38;
  bokehDiscs.push({
    x: bx,
    y: by,
    rad: 0.003 + rnd() * 0.0055,
    col: warm ? [1.6, 1.0, 0.42] : [0.55, 1.25, 1.85],
    ring: 0.3,
  });
}

// Thin backlit rain streaks (short crisp line segments inside the floodlight glow)
const rainStreaks = [];
for (let i = 0; i < 160; i++) {
  const sx = 0.34 + rnd() * 0.62;
  const sy = 0.14 + rnd() * 0.56;
  const len = 0.020 + rnd() * 0.038;
  rainStreaks.push({
    x: sx,
    y: sy,
    dx: -0.11 * len,
    dy: len,
    w: 0.00045 + rnd() * 0.00055,
    bright: (0.12 + rnd() * 0.32) * Math.exp(-Math.pow((sx - BANK1_X) / 0.30, 2) - Math.pow((sy - 0.32) / 0.28, 2)),
  });
}

function evalTrackCoord(wx, wz) {
  // Circle centre on the right so track curves rightward smoothly
  const dx = wx - R_CURVE;
  const dz = wz - 1.5;
  const distFromCenter = Math.hypot(dx, dz);
  const trackU = R_CURVE - distFromCenter + 2.75; // lanes 0..8
  const angle = Math.atan2(dz, -dx);
  const trackS = angle * R_CURVE;
  return { trackU, trackS };
}

function evalPuddle(wx, wz) {
  const n1 = fbm(wx * 0.42 + 2.1, wz * 0.28 + 5.7, 4);
  const n2 = fbm(wx * 1.25 + 7.3, wz * 0.92 + 1.4, 3);
  const basin = n1 * 0.70 + n2 * 0.30;
  return basin - 0.495; // > 0 => puddle water
}

const buf = new Float32Array(W * H * 3);
const AR = W / H;

// Sky + stadium architecture above horizon (ry >= 0)
function evalSky(px, py, ry) {
  const hProx = Math.exp(-Math.pow(clamp(ry, 0, 1) / 0.14, 2));
  const floodAz = Math.exp(-Math.pow((px - BANK1_X) / 0.30, 2));
  const flood2Az = Math.exp(-Math.pow((px - BANK2_X) / 0.24, 2));

  // Deep midnight indigo sky
  let r = mix(0.008, 0.022, hProx) + 0.036 * hProx * floodAz + 0.015 * hProx * flood2Az;
  let g = mix(0.014, 0.036, hProx) + 0.044 * hProx * floodAz + 0.018 * hProx * flood2Az;
  let b = mix(0.032, 0.082, hProx) + 0.068 * hProx * floodAz + 0.028 * hProx * flood2Az;

  // High night clouds catching stadium light glow
  const cloud = fbm(px * 4.2 + 1.4, py * 8.5 + 3.1, 4);
  const cMask = sstep(0.46, 0.78, cloud) * hProx * (floodAz * 0.8 + flood2Az * 0.4);
  r += cMask * 0.035;
  g += cMask * 0.042;
  b += cMask * 0.062;

  // Stadium bowl & cantilevered canopy silhouette sitting immediately on the horizon (ry = 0..0.11)
  const canopyTop = 0.095 - 0.018 * Math.cos((px - 0.62) * 3.2) + 0.004 * fbm(px * 18, 2.0, 2);
  if (ry < canopyTop) {
    const edge = sstep(canopyTop, canopyTop - 0.006, ry);
    // Stadium roof fascia + tiered seating glow
    const tier1 = Math.exp(-Math.pow((ry - 0.052) / 0.012, 2)) * (0.35 + 0.65 * sstep(0.22, 0.85, px));
    const tier2 = Math.exp(-Math.pow((ry - 0.024) / 0.009, 2)) * (0.25 + 0.75 * sstep(0.28, 0.90, px));
    const rib = Math.pow(Math.max(0, Math.sin(px * 110.0)), 14) * sstep(0.055, 0.088, ry);
    const bowlR = 0.008 + tier1 * 0.032 + tier2 * 0.024 + rib * 0.020 * floodAz;
    const bowlG = 0.011 + tier1 * 0.034 + tier2 * 0.026 + rib * 0.024 * floodAz;
    const bowlB = 0.020 + tier1 * 0.048 + tier2 * 0.038 + rib * 0.036 * floodAz;

    // Track perimeter advertising/rail glow right at ground horizon (ry ~ 0.004)
    const rail = Math.exp(-Math.pow((ry - 0.004) / 0.003, 2)) * sstep(0.18, 0.80, px) * 0.045;
    r = mix(r, bowlR + rail * 0.8, edge);
    g = mix(g, bowlG + rail * 0.9, edge);
    b = mix(b, bowlB + rail * 1.1, edge);
  }

  // Slim steel floodlight mast pylons connecting light banks down into the stadium roof
  const mast1 = Math.exp(-Math.pow((px - BANK1_X) / 0.0032, 2)) * sstep(BANK1_Y + 0.01, BANK1_Y + 0.03, py);
  const mast2 = Math.exp(-Math.pow((px - BANK2_X) / 0.0022, 2)) * sstep(BANK2_Y + 0.01, BANK2_Y + 0.025, py);
  const mastMask = clamp(mast1 + mast2, 0, 1);
  r = mix(r, 0.012, mastMask * 0.75);
  g = mix(g, 0.016, mastMask * 0.75);
  b = mix(b, 0.026, mastMask * 0.75);

  // Volumetric mist beams fanning down from BANK1
  const vx = (px - BANK1_X) * AR;
  const vy = py - BANK1_Y;
  const dist1 = Math.hypot(vx, vy);
  if (vy > -0.01 && dist1 < 0.75) {
    const ang = Math.atan2(vy, vx);
    const inFan = Math.exp(-Math.pow((ang - 1.96) / 0.58, 2));
    const streak = 0.65 + 0.35 * fbm(ang * 16.0 + 1.2, dist1 * 5.0, 3);
    const beam = inFan * streak * Math.exp(-dist1 * 3.6) * 0.25;
    r += beam * 1.05;
    g += beam * 0.96;
    b += beam * 0.84;
  }

  // Soft atmospheric halo around floodlight banks
  const halo1 = Math.exp(-dist1 * dist1 * 32.0) * 0.34;
  const dist2 = Math.hypot((px - BANK2_X) * AR, py - BANK2_Y);
  const halo2 = Math.exp(-dist2 * dist2 * 58.0) * 0.18;
  r += halo1 * 1.12 + halo2 * 1.10;
  g += halo1 * 1.02 + halo2 * 0.95;
  b += halo1 * 0.90 + halo2 * 0.72;

  // Bokeh discs (soft defocused circle-of-confusion edges)
  for (let i = 0; i < bokehDiscs.length; i++) {
    const bd = bokehDiscs[i];
    const d = Math.hypot((px - bd.x) * AR, py - bd.y);
    if (d < bd.rad * 1.45) {
      const core = 1 - sstep(bd.rad * 0.55, bd.rad * 1.15, d);
      const rim = Math.exp(-Math.pow((d - bd.rad * 0.78) / (bd.rad * 0.18), 2)) * bd.ring;
      const w = (core * 0.65 + rim) * 0.90;
      r += bd.col[0] * w;
      g += bd.col[1] * w;
      b += bd.col[2] * w;
    }
  }

  return [r, g, b];
}

// Sharp stadium reflection along reflected ray R (for wet puddles & glossy lines)
function evalEnvRefl(rx, ry, rz) {
  const up = clamp(ry, 0, 1);
  // Deep night sky reflection (dark navy, NOT tan!)
  let r = mix(0.020, 0.007, up);
  let g = mix(0.032, 0.012, up);
  let b = mix(0.068, 0.030, up);

  // Subtle reflected stadium horizon tier glow
  const hBand = Math.exp(-Math.pow(ry / 0.09, 2)) * sstep(-0.1, 0.5, rx);
  r += hBand * 0.038;
  g += hBand * 0.044;
  b += hBand * 0.064;

  // Sharp primary floodlight reflection + tight halo
  const d1 = Math.max(0, rx * FLOOD_DIR[0] + ry * FLOOD_DIR[1] + rz * FLOOD_DIR[2]);
  const lobe1 = Math.pow(d1, 240) * 4.8 + Math.pow(d1, 48) * 0.55;
  r += lobe1 * 1.12;
  g += lobe1 * 1.02;
  b += lobe1 * 0.88;

  // Secondary floodlight reflection
  const d2 = Math.max(0, rx * BANK2_DIR[0] + ry * BANK2_DIR[1] + rz * BANK2_DIR[2]);
  const lobe2 = Math.pow(d2, 220) * 2.4 + Math.pow(d2, 55) * 0.30;
  r += lobe2 * 1.15;
  g += lobe2 * 0.92;
  b += lobe2 * 0.62;

  return [r, g, b];
}

for (let y = 0; y < H; y++) {
  const py = y / H;
  const v = 0.5 - py;
  for (let x = 0; x < W; x++) {
    const px = x / W;
    const u = (px - 0.5) * AR;

    const ray = pixelRay(u, v);
    const rx = ray[0], ry = ray[1], rz = ray[2];

    let r = 0, g = 0, b = 0;

    if (ry >= 0.0) {
      [r, g, b] = evalSky(px, py, ry);
    } else {
      const t = -CAM_H / ry;
      const wx = rx * t;
      const wz = rz * t;
      const dist = t;

      // Distance haze toward the stadium horizon
      const fog = 1 - Math.exp(-Math.max(0, dist - 10.0) * 0.020);
      const foot = dist / (H * 0.48);
      const granDetail = 1 - sstep(0.0025, 0.022, foot);

      const { trackU, trackS } = evalTrackCoord(wx, wz);

      // Lanes 0..8
      const inTrack = sstep(-0.35, 0.0, trackU) * (1 - sstep(LANE_W * 8.1, LANE_W * 8.45, trackU));
      const lanePos = ((trackU % LANE_W) + LANE_W) % LANE_W;
      const distToLine = Math.min(lanePos, LANE_W - lanePos);
      const aaW = Math.max(0.0045, foot * 1.15);
      const lineMask = inTrack * (1 - sstep(LINE_W * 0.5 - aaW, LINE_W * 0.5 + aaW, distToLine));

      // Subtle track stagger tick marks
      const laneIdx = Math.floor(trackU / LANE_W);
      let tickMask = 0;
      if ((laneIdx === 2 || laneIdx === 4) && Math.abs(lanePos - LANE_W * 0.5) < 0.038) {
        const sMod = ((trackS % 5.0) + 5.0) % 5.0;
        if (sMod < 0.13) tickMask = 0.85;
      }

      // Multi-scale EPDM tartan rubber granules
      const gScale1 = 165.0;
      const gScale2 = 360.0;
      const g1 = vnoise(wx * gScale1, wz * gScale1);
      const g2 = vnoise(wx * gScale2 + 11.3, wz * gScale2 + 4.7);

      const geps = 0.0020;
      const gx = (vnoise((wx + geps) * gScale1, wz * gScale1) - vnoise((wx - geps) * gScale1, wz * gScale1)) * 0.65
               + (vnoise((wx + geps) * gScale2 + 11.3, wz * gScale2 + 4.7) - vnoise((wx - geps) * gScale2 + 11.3, wz * gScale2 + 4.7)) * 0.35;
      const gz = (vnoise(wx * gScale1, (wz + geps) * gScale1) - vnoise(wx * gScale1, (wz - geps) * gScale1)) * 0.65
               + (vnoise(wx * gScale2 + 11.3, (wz + geps) * gScale2 + 4.7) - vnoise(wx * gScale2 + 11.3, (wz - geps) * gScale2 + 4.7)) * 0.35;

      const granTilt = 4.6 * granDetail;
      let nx = -gx * granTilt;
      let ny = 1.0;
      let nz = -gz * granTilt;

      // Rainwater puddles with Beer-Lambert shallow transparency
      const pRaw = evalPuddle(wx, wz);
      const waterDepth = Math.max(0, pRaw);
      const puddleMask = sstep(0.004, 0.042, waterDepth);
      const normBlend = sstep(-0.012, 0.032, pRaw);
      const deepWater = sstep(0.01, 0.14, waterDepth);
      const dampMask = sstep(-0.085, 0.015, pRaw);

      // Raindrop concentric ripple rings in puddles
      let ripX = 0, ripZ = 0;
      if (puddleMask > 0.02 && dist < 24.0) {
        for (let i = 0; i < ripples.length; i++) {
          const rp = ripples[i];
          const rdx = wx - rp.x;
          const rdz = wz - rp.z;
          const rDist = Math.hypot(rdx, rdz);
          if (rDist < rp.maxR && rDist > 0.004) {
            const env = Math.exp(-Math.pow((rDist - rp.r0) / 0.065, 2)) * (1 - sstep(rp.maxR * 0.45, rp.maxR, rDist));
            const slope = Math.cos((rDist - rp.r0) * rp.freq) * rp.amp * env;
            ripX += (rdx / rDist) * slope;
            ripZ += (rdz / rDist) * slope;
          }
        }
      }

      const windNx = (fbm(wx * 4.5, wz * 3.0, 3) - 0.5) * 0.014 + ripX * 1.45;
      const windNz = (fbm(wx * 4.5 + 8.2, wz * 3.0 + 3.9, 3) - 0.5) * 0.014 + ripZ * 1.45;
      nx = mix(nx, windNx, normBlend);
      nz = mix(nz, windNz, normBlend);
      const N = norm3(nx, ny, nz);

      // Albedo: rich crimson-terracotta EPDM tartan + crisp painted white lines
      const granTone = 0.78 + 0.44 * g1;
      let baseR = mix(0.022 * granTone, 0.255 * granTone, inTrack);
      let baseG = mix(0.026 * granTone, 0.036 * granTone, inTrack);
      let baseB = mix(0.034 * granTone, 0.030 * granTone, inTrack);

      const paintBreakup = mix(0.95, sstep(0.16, 0.50, g1 + 0.26), granDetail);
      const paintAlpha = clamp((lineMask + tickMask * 0.75) * paintBreakup, 0, 1);
      baseR = mix(baseR, 0.80, paintAlpha);
      baseG = mix(baseG, 0.81, paintAlpha);
      baseB = mix(baseB, 0.82, paintAlpha);

      // Wet darkening
      const wetDark = mix(1.0, 0.54, dampMask);
      baseR *= wetDark;
      baseG *= wetDark;
      baseB *= wetDark;

      // Floodlight pool: illuminates the right two-thirds warmly, left third falls into night shadow
      const poolWeight = sstep(-1.9, 2.5, wx - wz * 0.16) * 0.88 + 0.12;
      const ndlFlood = Math.max(0, N[0] * FLOOD_DIR[0] + N[1] * FLOOD_DIR[1] + N[2] * FLOOD_DIR[2]);
      const ndlFill = Math.max(0, N[0] * FILL_DIR[0] + N[1] * FILL_DIR[1] + N[2] * FILL_DIR[2]);

      const floodIrr = (0.22 + 1.85 * poolWeight) * ndlFlood;
      const skyIrr = 0.20 * ndlFill + 0.06;
      let diffR = baseR * (floodIrr * 1.10 + skyIrr * 0.48);
      let diffG = baseG * (floodIrr * 0.98 + skyIrr * 0.68);
      let diffB = baseB * (floodIrr * 0.84 + skyIrr * 1.12);

      // Beer-Lambert shallow water absorption over submerged tartan
      const trR = mix(1.0, Math.exp(-deepWater * 2.2), puddleMask);
      const trG = mix(1.0, Math.exp(-deepWater * 1.7), puddleMask);
      const trB = mix(1.0, Math.exp(-deepWater * 1.4), puddleMask);
      diffR *= trR; diffG *= trG; diffB *= trB;

      // View & reflection vectors
      const V = [-rx, -ry, -rz];
      const ndv = Math.max(0.001, N[0] * V[0] + N[1] * V[1] + N[2] * V[2]);
      const reflX = 2 * ndv * N[0] - V[0];
      const reflY = 2 * ndv * N[1] - V[1];
      const reflZ = 2 * ndv * N[2] - V[2];

      // Wet rubber granule specular glints
      const Hflood = norm3(FLOOD_DIR[0] + V[0], FLOOD_DIR[1] + V[1], FLOOD_DIR[2] + V[2]);
      const ndh = Math.max(0, N[0] * Hflood[0] + N[1] * Hflood[1] + N[2] * Hflood[2]);
      const granSpecPow = mix(24, 190, dampMask);
      const granSpecAmp = mix(0.06, 0.82, dampMask) * (0.20 + 0.80 * poolWeight);
      const granSpec = Math.pow(ndh, granSpecPow) * granSpecAmp;

      // Fresnel mirror reflection on puddles (reflects dark sky + sharp floodlight glare streaks)
      const fresnel = (0.04 + 0.84 * Math.pow(1 - ndv, 3.6)) * puddleMask;
      const [envR, envG, envB] = evalEnvRefl(reflX, reflY, reflZ);

      r = mix(diffR, envR, fresnel) + granSpec * 1.05 * (1 - puddleMask * 0.72);
      g = mix(diffG, envG, fresnel) + granSpec * 0.96 * (1 - puddleMask * 0.72);
      b = mix(diffB, envB, fresnel) + granSpec * 0.84 * (1 - puddleMask * 0.72);

      // Subtle atmospheric perspective into the stadium bowl horizon
      const [skyHR, skyHG, skyHB] = evalSky(px, HORIZON_PY, 0.002);
      r = mix(r, skyHR * 0.85, fog);
      g = mix(g, skyHG * 0.85, fog);
      b = mix(b, skyHB * 0.85, fog);
    }

    // Crisp hair-thin backlit rain streaks inside the floodlight cones
    if (px > 0.30 && py > 0.12 && py < 0.74) {
      let streakSum = 0;
      for (let i = 0; i < rainStreaks.length; i++) {
        const rs = rainStreaks[i];
        if (Math.abs(px - rs.x) > 0.015 || Math.abs(py - rs.y) > rs.dy + 0.01) continue;
        const apx = (px - rs.x) * AR;
        const apy = py - rs.y;
        const abx = rs.dx * AR;
        const aby = rs.dy;
        const abLen2 = abx * abx + aby * aby;
        const t = clamp((apx * abx + apy * aby) / abLen2, 0, 1);
        const distSeg = Math.hypot(apx - abx * t, apy - aby * t);
        if (distSeg < rs.w * 2.2) {
          const endFade = Math.sin(t * Math.PI);
          const profile = 1 - sstep(rs.w * 0.3, rs.w * 2.0, distSeg);
          streakSum += profile * endFade * rs.bright;
        }
      }
      if (streakSum > 0) {
        r += streakSum * 1.05;
        g += streakSum * 0.98;
        b += streakSum * 0.88;
      }
    }

    // Calm dark left third for desktop icons + subtle vignette
    const leftCalm = mix(0.36, 1.0, sstep(0.0, 0.40, px));
    const edgeVig = 1.0 - 0.24 * Math.pow((px - 0.58) * 1.4, 2) - 0.18 * Math.pow((py - 0.52) * 1.5, 2);
    const vig = clamp(leftCalm * edgeVig, 0.20, 1.05);

    const grain = (hash2(x, y) - 0.5) * 0.016;
    const idx = (y * W + x) * 3;
    buf[idx] = Math.max(0, r * vig + grain);
    buf[idx + 1] = Math.max(0, g * vig + grain);
    buf[idx + 2] = Math.max(0, b * vig + grain);
  }
}

// ACES filmic tone map + sRGB
const rgb8 = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H * 3; i++) {
  const x = buf[i];
  const mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  const srgb = Math.pow(clamp(mapped, 0, 1), 1 / 2.2);
  rgb8[i] = Math.round(srgb * 255);
}

const rawImg = sharp(rgb8, { raw: { width: W, height: H, channels: 3 } });
const bloomBuf = await rawImg
  .clone()
  .threshold(205)
  .blur(Math.max(2, Math.round(16 * S)))
  .png()
  .toBuffer();

await rawImg
  .composite([{ input: bloomBuf, blend: 'screen' }])
  .png({ compressionLevel: 6 })
  .toFile(out);

console.log('wrote', out, W, H);
