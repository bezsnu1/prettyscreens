// Precision Swiss mechanical watch calibre macro — 3D tilted camera, HDR studio softbox reflections,
// dark ruthenium Cotes de Geneve bridges with mirror-polished 45-deg anglage, sunray-brushed ratchet,
// involute brass gear train, balance wheel with razor-thin Breguet hairspring, ruby chatons,
// heat-blued screws, real cast shadows & shallow depth of field.
// Desktop 3840x2160 native renderer using sharp only.
// Usage: node scripts/render-watch-calibre-macro.mjs out.png [scale]
import sharp from 'sharp';

const out = process.argv[2] || 'watch-calibre-4k.png';
const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S);
const H = Math.round(2160 * S);
const AR = W / H; // 1.7778

// ---------- math & noise ----------
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm3 = (x, y, z) => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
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
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}

// ---------- SDF primitives ----------
const sdCircle = (px, py, cx, cy, r) => Math.hypot(px - cx, py - cy) - r;
const sdSeg = (px, py, ax, ay, bx, by, r) => {
  const abx = bx - ax, aby = by - ay;
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby), 0, 1);
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t)) - r;
};
const smin = (a, b, k) => {
  const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1);
  return mix(b, a, h) - k * h * (1 - h);
};
const smax = (a, b, k) => -smin(-a, -b, k);

// ---------- Movement layout (centered in right two-thirds, radius 0.62) ----------
// In calibre local coords (cx, cy) around (0, 0), radius ~0.64
const CAL_R = 0.63;
const BAL_X = -0.02, BAL_Y = 0.14, BAL_R = 0.275;
const ESC_X = 0.30,  ESC_Y = -0.22, ESC_R = 0.145;
const THD_X = 0.32,  THD_Y = 0.25,  THD_R = 0.165;
const CTR_X = 0.00,  CTR_Y = -0.27, CTR_R = 0.145;
const BAR_X = -0.34, BAR_Y = -0.14, BAR_R = 0.235;
const SEC_X = -0.29, SEC_Y = 0.26,  SEC_R = 0.135;

// Gear SDF: crisp involute-like teeth, bevelled spokes, hub
function evalGear(px, py, cx, cy, r, teeth, spokes, rot, rimW, hubR) {
  const dx = px - cx, dy = py - cy;
  const rad = Math.hypot(dx, dy);
  if (rad > r + 0.025) return 1.0;
  const ang = Math.atan2(dy, dx) + rot;

  const toothPhase = (ang / (Math.PI * 2)) * teeth;
  const frac = toothPhase - Math.floor(toothPhase);
  const toothEnv = sstep(0.08, 0.22, frac) * (1 - sstep(0.48, 0.62, frac));
  const toothH = (r * 0.082) * toothEnv;
  const outerD = rad - (r - r * 0.042 + toothH);

  const innerRimR = r - rimW;
  let spokeD = 1e6;
  if (rad < innerRimR + 0.008 && rad > hubR - 0.008) {
    const stepA = (Math.PI * 2) / spokes;
    const aMod = ((ang % stepA) + stepA) % stepA - stepA * 0.5;
    const spokeHalfW = 0.0095 + 0.0035 * (1 - rad / r);
    const arcDist = Math.abs(Math.sin(aMod)) * rad - spokeHalfW;
    spokeD = Math.max(arcDist, rad - innerRimR - 0.003);
  }
  const ringD = Math.max(outerD, -(rad - innerRimR));
  const hubD = rad - hubR;
  return Math.min(ringD, Math.min(spokeD, hubD));
}

// Balance wheel SDF with 16 tiny gold timing screws & 4 bevelled spokes
function evalBalanceWheel(px, py) {
  const dx = px - BAL_X, dy = py - BAL_Y;
  const rad = Math.hypot(dx, dy);
  if (rad > BAL_R + 0.022) return { d: 1.0, isScrew: false, rad };
  const ang = Math.atan2(dy, dx) + 0.42;

  const rimMid = BAL_R - 0.015;
  const rimD = Math.abs(rad - rimMid) - 0.013;

  const stepA = Math.PI * 0.5;
  const aMod = ((ang % stepA) + stepA) % stepA - stepA * 0.5;
  const spokeD = Math.max(Math.abs(Math.sin(aMod)) * rad - 0.0075, rad - rimMid);
  const hubD = rad - 0.040;

  // 16 fine timing screws around rim (protruding clearly on outer circumference)
  const sIdx = Math.round((ang / (Math.PI * 2)) * 16);
  const sAng = (sIdx / 16) * Math.PI * 2 - 0.42;
  const screwD = Math.hypot(dx - Math.cos(sAng) * (BAL_R + 0.004), dy - Math.sin(sAng) * (BAL_R + 0.004)) - 0.0082;

  const wheelD = Math.min(rimD, Math.min(spokeD, hubD));
  return { d: Math.min(wheelD, screwD), isScrew: screwD < wheelD, rad };
}

// Razor-thin Breguet spiral hairspring (13 turns)
function evalHairspring(px, py) {
  const dx = px - BAL_X, dy = py - BAL_Y;
  const rad = Math.hypot(dx, dy);
  if (rad < 0.030 || rad > 0.175) return 1.0;
  const ang = Math.atan2(dy, dx);
  const spacing = 0.0105;
  const turns = (rad - 0.032) / spacing;
  const normAng = ((ang / (Math.PI * 2)) + 1) % 1;
  const k = Math.round(turns - normAng);
  const rTarget = 0.032 + (k + normAng) * spacing;
  if (rTarget < 0.033 || rTarget > 0.168) return 1.0;
  return Math.abs(rad - rTarget) - 0.0014;
}

// Precision architectural calibre bridges (clipped cleanly inside calibre boundary)
function evalBridges(px, py) {
  const calInner = sdCircle(px, py, 0, 0, CAL_R - 0.055);
  const calBezelCut = sdCircle(px, py, 0, 0, CAL_R - 0.068);

  // 1. Upper Three-Quarter / Train Bridge: sweeping concentric outer rim with crisp cutout arcs
  const halfUpper = py + 0.05 - px * 0.16; // angled split line across calibre
  let upper = Math.max(calInner, halfUpper);
  // Cut dramatic viewing windows for balance wheel, barrel ratchet, and escape wheel
  upper = smax(upper, -sdCircle(px, py, BAL_X, BAL_Y, BAL_R + 0.025), 0.018);
  upper = smax(upper, -sdCircle(px, py, BAR_X - 0.03, BAR_Y + 0.04, 0.155), 0.018);
  upper = smax(upper, -sdCircle(px, py, ESC_X + 0.04, ESC_Y + 0.02, 0.102), 0.016);
  // Small bridge tongue reaching to center wheel jewel
  const ctrTab = sdSeg(px, py, 0.05, -0.38, CTR_X, CTR_Y, 0.062);
  upper = smin(upper, ctrTab, 0.022);

  // 2. Balance Cock (graceful tapered swan-neck bridge from right perimeter to balance jewel)
  const ax = 0.44, ay = 0.06;
  const bx = BAL_X, by = BAL_Y;
  const abx = bx - ax, aby = by - ay;
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby), 0, 1);
  const armW = mix(0.062, 0.028, sstep(0.15, 0.85, t));
  const cockArm = Math.hypot(px - (ax + abx * t), py - (ay + aby * t)) - armW;
  const cockHead = sdCircle(px, py, BAL_X, BAL_Y, 0.054);
  const cockFoot = Math.max(calInner, sdCircle(px, py, 0.47, 0.04, 0.16));
  const balanceCock = smin(smin(cockArm, cockHead, 0.016), cockFoot, 0.025);

  // 3. Lower Escapement / Third Wheel Bridge (clean arc framing bottom-right & bottom-left)
  const lowerArc = Math.max(calInner, -(py - 0.16 - px * 0.22));
  let lower = smax(lowerArc, -sdCircle(px, py, BAL_X, BAL_Y, BAL_R + 0.025), 0.016);
  lower = smax(lower, -sdCircle(px, py, THD_X, THD_Y, 0.110), 0.015);
  lower = smax(lower, -sdCircle(px, py, SEC_X, SEC_Y, 0.088), 0.015);
  // Keep within movement perimeter
  lower = Math.max(lower, calBezelCut);

  let d = upper, id = 1;
  if (balanceCock < d) { d = balanceCock; id = 2; }
  if (lower < d) { d = lower; id = 3; }
  return { d, id };
}

// Ruby jewels in gold chatons & Heat-blued screws
const JEWELS = [
  { x: BAL_X, y: BAL_Y, r: 0.024, chaton: 0.036, onBridge: true },
  { x: CTR_X, y: CTR_Y, r: 0.021, chaton: 0.032, onBridge: true },
  { x: ESC_X, y: ESC_Y, r: 0.019, chaton: 0.029, onBridge: false },
  { x: THD_X, y: THD_Y, r: 0.021, chaton: 0.031, onBridge: false },
  { x: SEC_X, y: SEC_Y, r: 0.019, chaton: 0.028, onBridge: false },
  { x: 0.16,  y: -0.14, r: 0.018, chaton: 0.027, onBridge: true },
];

const SCREWS = [
  { x: 0.43,  y: 0.05,  r: 0.025, ang: 0.62 },
  { x: 0.49,  y: -0.05, r: 0.020, ang: -0.35 },
  { x: -0.08, y: -0.44, r: 0.023, ang: 1.10 },
  { x: 0.20,  y: -0.40, r: 0.022, ang: -0.82 },
  { x: 0.42,  y: -0.31, r: 0.021, ang: 0.25 },
  { x: -0.14, y: 0.47,  r: 0.022, ang: 0.90 },
  { x: 0.14,  y: 0.48,  r: 0.022, ang: -0.50 },
  { x: -0.36, y: 0.41,  r: 0.020, ang: 1.35 },
];

// ---------- Perlage (circular graining on baseplate) ----------
function evalPerlage(px, py) {
  const spacing = 0.048;
  const rDisc = 0.035;
  const row0 = Math.floor(py / (spacing * 0.866));
  const col0 = Math.floor(px / spacing);
  let bestT = 0, graining = 0, gx = 0, gy = 0;

  for (let dr = -1; dr <= 1; dr++) {
    const r = row0 + dr;
    const off = (r & 1) * 0.5 * spacing;
    for (let dc = -1; dc <= 1; dc++) {
      const c = col0 + dc;
      const cx = c * spacing + off;
      const cy = r * spacing * 0.866;
      const dx = px - cx, dy = py - cy;
      const rad = Math.hypot(dx, dy);
      if (rad < rDisc) {
        const order = hash2(c * 19 + 3, r * 37 + 7);
        if (order > bestT) {
          bestT = order;
          graining = Math.sin(rad * 1650.0 + order * 6.28) * 0.55
                   + Math.sin(rad * 3300.0) * 0.25;
          const len = rad || 1;
          gx = -dy / len;
          gy = dx / len;
        }
      }
    }
  }
  return { graining, gx, gy, hasPerlage: bestT > 0 };
}

// ---------- Analytic Heightfield (for crisp directional cast shadows & AO) ----------
function sampleLayerHeight(px, py) {
  const calD = sdCircle(px, py, 0, 0, CAL_R);
  if (calD > 0) return 0.055; // outer brushed steel case ring
  const br = evalBridges(px, py);
  if (br.d < 0) return 0.048;
  const bal = evalBalanceWheel(px, py);
  if (bal.d < 0) return 0.022;
  const dG = Math.min(
    evalGear(px, py, ESC_X, ESC_Y, ESC_R, 20, 5, 0.22, 0.020, 0.034),
    evalGear(px, py, THD_X, THD_Y, THD_R, 28, 5, 0.65, 0.022, 0.038),
    evalGear(px, py, CTR_X, CTR_Y, CTR_R, 24, 6, 0.40, 0.019, 0.033),
    evalGear(px, py, SEC_X, SEC_Y, SEC_R, 22, 5, 0.12, 0.018, 0.032),
    sdCircle(px, py, BAR_X, BAR_Y, BAR_R)
  );
  if (dG < 0) return 0.012;
  return 0.0;
}

// ---------- HDR Studio Environment Map (creates real metallic contrast!) ----------
const KEY_DIR = norm3(0.55, -0.45, 0.70);
const FILL_DIR = norm3(-0.72, -0.35, 0.60);

function sampleStudioEnv(rx, ry, rz) {
  // Base deep midnight-navy dark studio room
  let r = 0.012, g = 0.020, b = 0.040;

  // Overhead-right warm golden-cream softbox
  const sbU = rx * 0.85 - ry * 0.35;
  const sbV = rz - 0.45;
  const warmBox = sstep(0.18, 0.48, sbU) * (1 - sstep(0.78, 0.96, sbU))
                * sstep(-0.10, 0.15, sbV) * (1 - sstep(0.45, 0.65, sbV));
  r += warmBox * 3.0;
  g += warmBox * 2.40;
  b += warmBox * 1.65;

  // Secondary sharp warm amber rim strip on far right
  const rimStrip = Math.exp(-(((rx - 0.78) / 0.14) ** 2)) * sstep(0.05, 0.45, rz);
  r += rimStrip * 1.45;
  g += rimStrip * 0.96;
  b += rimStrip * 0.46;

  // Cool sapphire-blue softbox fill on upper left
  const coolBox = sstep(0.20, 0.60, -rx * 0.85 - ry * 0.30) * sstep(0.10, 0.55, rz);
  r += coolBox * 0.32;
  g += coolBox * 0.64;
  b += coolBox * 1.35;

  // Crisp bright overhead highlight spot
  const dotK = Math.max(0, rx * KEY_DIR[0] + ry * KEY_DIR[1] + rz * KEY_DIR[2]);
  const hot = Math.pow(dotK, 36) * 2.5;
  r += hot * 1.10;
  g += hot * 0.95;
  b += hot * 0.74;

  return [r, g, b];
}

// Anisotropic conductor BRDF using multi-sample studio env reflection along tangent T
function shadeConductor(N, T, B, V, f0, roughU, roughV, shadow = 1.0, ao = 1.0) {
  const ndv = Math.max(0.04, dot3(N, V));
  // Reflect view vector across normal
  const R0 = norm3(2 * ndv * N[0] - V[0], 2 * ndv * N[1] - V[1], 2 * ndv * N[2] - V[2]);

  // Sample anisotropic streak across studio env (5 taps along brushed tangent spread)
  let envR = 0, envG = 0, envB = 0;
  const spreadT = roughU * 1.8;
  const spreadB = roughV * 1.8;
  const offsets = [-1.0, -0.45, 0.0, 0.45, 1.0];
  const weights = [0.12, 0.22, 0.32, 0.22, 0.12];
  for (let k = 0; k < 5; k++) {
    const o = offsets[k];
    const rx = R0[0] + T[0] * o * spreadT + B[0] * (o * 0.35) * spreadB;
    const ry = R0[1] + T[1] * o * spreadT + B[1] * (o * 0.35) * spreadB;
    const rz = Math.max(0.02, R0[2] + T[2] * o * spreadT);
    const rn = norm3(rx, ry, rz);
    const e = sampleStudioEnv(rn[0], rn[1], rn[2]);
    envR += e[0] * weights[k];
    envG += e[1] * weights[k];
    envB += e[2] * weights[k];
  }

  // Sharp micro-highlight lobe from key light
  const H = norm3(KEY_DIR[0] + V[0], KEY_DIR[1] + V[1], KEY_DIR[2] + V[2]);
  const ndh = Math.max(1e-4, dot3(N, H));
  const hdt = dot3(H, T), hdb = dot3(H, B);
  const expo = ((hdt / Math.max(0.03, roughU)) ** 2 + (hdb / Math.max(0.03, roughV)) ** 2) / (ndh * ndh);
  const specPeak = Math.exp(-expo) * (0.45 / Math.max(0.04, Math.sqrt(roughU * roughV))) * shadow;

  const fres = Math.pow(1 - ndv, 5);
  const ndlK = Math.max(0, dot3(N, KEY_DIR));
  const ndlF = Math.max(0, dot3(N, FILL_DIR));

  const out = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const F = f0[c] + (1 - f0[c]) * fres;
    const baseDiff = f0[c] * 0.08 * (0.25 + 0.90 * ndlK * shadow + 0.45 * ndlF) * ao;
    const envCol = [envR, envG, envB][c];
    const specCol = specPeak * [1.05, 0.95, 0.80][c];
    out[c] = baseDiff + F * (envCol * (0.30 + 0.70 * shadow) * ao + specCol);
  }
  return out;
}

// ---------- 3D Tilted Camera Setup ----------
// Calibre lies in z=0 plane; camera looks down at ~20-deg tilt so left third is deeper/softer
const TILT = 0.32; // ~18 degrees
const cosT = Math.cos(TILT), sinT = Math.sin(TILT);
// View vector in calibre local space
const VIEW_LOCAL = norm3(0.14, -sinT, cosT);

// Map pixel (x, y) to calibre local coords (px, py) with perspective foreshortening
function screenToCalibre(x, y) {
  const sx = x / H - 0.65 * AR; // center calibre around x = 65% width
  const sy = y / H - 0.51;
  // Perspective plane intersection
  const camD = 2.6;
  const denom = camD - sy * sinT;
  const px = (sx * camD) / denom;
  const py = (sy * cosT * camD) / denom;
  const depth = (sy * sinT); // negative at top (farther), positive at bottom (nearer)
  return { px, py, depth };
}

// ---------- Main render loop ----------
const buf = new Float32Array(W * H * 3);
const cocMap = new Float32Array(W * H);

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const { px, py } = screenToCalibre(x, y);

    // Shallow macro DoF centered around the balance wheel / swan-neck cock
    const focusDist = Math.hypot((px - 0.06) * 0.72, py - 0.04);
    const coc = clamp((focusDist - 0.24) * 1.45, 0, 1);
    cocMap[y * W + x] = coc;

    const fineNoise = (hash2(x, y) - 0.5) * 0.008;
    const calD = sdCircle(px, py, 0, 0, CAL_R);

    let col = [0, 0, 0];

    // Outside movement case (rich deep midnight-navy brushed slate studio backdrop)
    if (calD > 0.045) {
      const nSlate = (fbm(px * 16, py * 16, 3) - 0.5) * 0.018;
      const brush = (fbm(px * 30 - py * 20, py * 140 + px * 80, 2) - 0.5) * 0.025;
      const N = norm3(nSlate + brush, nSlate * 0.7, 1.0);
      col = shadeConductor(N, [0.8, -0.6, 0], [0.6, 0.8, 0], VIEW_LOCAL, [0.014, 0.022, 0.046], 0.34, 0.48, 0.65, 0.70);
    }
    // Outer brushed steel & warm champagne-bronze movement bezel / case ring
    else if (calD > -0.055) {
      const rad = Math.hypot(px, py) || 1;
      const uRing = clamp((calD + 0.055) / 0.10, 0, 1);
      const rimProfile = Math.sin(uRing * Math.PI);
      const outerDrop = sstep(0.015, 0.045, calD);
      const ringGrad = Math.cos(uRing * Math.PI) * 0.45;
      const brush = (fbm(Math.atan2(py, px) * 18.0, rad * 420.0, 2) - 0.5) * 0.035;
      const N = norm3((px / rad) * (ringGrad + brush), (py / rad) * (ringGrad + brush), 1.0);
      const T = norm3(-py / rad, px / rad, 0);
      const B = norm3(px / rad, py / rad, 0);
      const isInnerBevel = uRing < 0.22;
      const f0Ring = isInnerBevel ? [0.85, 0.87, 0.92] : [0.46, 0.49, 0.56];
      col = shadeConductor(N, T, B, VIEW_LOCAL, f0Ring, 0.12, 0.34, 1 - 0.60 * outerDrop, 0.78 + 0.22 * rimProfile);
    }
    // Inside the mechanical watch movement
    else {
      const bridge = evalBridges(px, py);
      const bal = evalBalanceWheel(px, py);
      const hairD = evalHairspring(px, py);

      const dEsc = evalGear(px, py, ESC_X, ESC_Y, ESC_R, 20, 5, 0.22, 0.020, 0.034);
      const dThd = evalGear(px, py, THD_X, THD_Y, THD_R, 28, 5, 0.65, 0.022, 0.038);
      const dCtr = evalGear(px, py, CTR_X, CTR_Y, CTR_R, 24, 6, 0.40, 0.019, 0.033);
      const dSec = evalGear(px, py, SEC_X, SEC_Y, SEC_R, 22, 5, 0.12, 0.018, 0.032);
      const dBar = sdCircle(px, py, BAR_X, BAR_Y, BAR_R);

      let hitJewel = null;
      for (let i = 0; i < JEWELS.length; i++) {
        const j = JEWELS[i];
        const d = Math.hypot(px - j.x, py - j.y);
        if (d < j.chaton + 0.008) { hitJewel = { ...j, dist: d }; break; }
      }
      let hitScrew = null;
      for (let i = 0; i < SCREWS.length; i++) {
        const sc = SCREWS[i];
        const d = Math.hypot(px - sc.x, py - sc.y);
        if (d < sc.r + 0.006) { hitScrew = { ...sc, dist: d }; break; }
      }

      // Compute cast shadow from higher layers along KEY_DIR
      const myH = (bridge.d < 0) ? 0.048 : (bal.d < 0 ? 0.022 : (Math.min(dEsc, dThd, dCtr, dSec, dBar) < 0 ? 0.012 : 0.0));
      let shadow = 1.0;
      if (myH < 0.045) {
        for (let st = 1; st <= 4; st++) {
          const dStep = st * 0.011;
          const occH = sampleLayerHeight(px + KEY_DIR[0] * dStep, py + KEY_DIR[1] * dStep);
          if (occH > myH + dStep * 0.45) {
            shadow -= 0.22;
          }
        }
        shadow = clamp(shadow, 0.14, 1.0);
      }

      // Crevice AO near bridge edges
      const bridgeEdgeAO = bridge.d > 0 ? sstep(0.0, 0.024, bridge.d) * 0.72 + 0.28 : 1.0;

      // A. Ruby Jewel Bearing in 18k Gold Chaton
      if (hitJewel && (hitJewel.onBridge || bridge.d > 0.002)) {
        const { x: jx, y: jy, r: jr, chaton, dist } = hitJewel;
        const dx = px - jx, dy = py - jy;
        const nx = dx / Math.max(1e-5, dist), ny = dy / Math.max(1e-5, dist);

        if (dist < jr) {
          // Deep pigeon-blood synthetic ruby dome
          const u = dist / jr;
          const domeZ = Math.sqrt(Math.max(0.05, 1 - u * u * 0.78));
          const RN = norm3(nx * u * 0.85, ny * u * 0.85, domeZ);
          const ndv = Math.max(0.05, dot3(RN, VIEW_LOCAL));
          const R = norm3(2 * ndv * RN[0] - VIEW_LOCAL[0], 2 * ndv * RN[1] - VIEW_LOCAL[1], 2 * ndv * RN[2] - VIEW_LOCAL[2]);
          const env = sampleStudioEnv(R[0], R[1], R[2]);
          const fres = 0.07 + 0.93 * Math.pow(1 - ndv, 5);
          // Rich crimson internal refraction crescent on opposite side of light
          const internalGlow = Math.pow(clamp(-nx * KEY_DIR[0] - ny * KEY_DIR[1] + 0.15, 0, 1), 1.9) * (0.35 + 0.65 * u);
          const pivotDark = 1 - 0.62 * Math.exp(-((u * 3.5) ** 2));
          col = [
            (0.18 + 1.65 * internalGlow) * pivotDark + env[0] * fres * 0.95,
            (0.005 + 0.04 * internalGlow) * pivotDark + env[1] * fres * 0.90,
            (0.035 + 0.22 * internalGlow) * pivotDark + env[2] * fres * 0.95,
          ];
        } else if (dist < chaton) {
          const t = (dist - jr) / (chaton - jr);
          const N = norm3(nx * (t - 0.45) * 1.15, ny * (t - 0.45) * 1.15, 0.86);
          const T = norm3(-ny, nx, 0), B = norm3(nx, ny, 0);
          col = shadeConductor(N, T, B, VIEW_LOCAL, [1.0, 0.74, 0.26], 0.08, 0.22, 1.0, 0.95);
        } else {
          // Mirror-chamfered rhodium jewel sink
          const N = norm3(-nx * 0.68, -ny * 0.68, 0.73);
          const T = norm3(-ny, nx, 0), B = norm3(nx, ny, 0);
          col = shadeConductor(N, T, B, VIEW_LOCAL, [0.80, 0.84, 0.90], 0.07, 0.16, 0.85, 0.78);
        }
      }
      // B. Heat-blued steel screw
      else if (hitScrew && bridge.d < 0.002) {
        const { x: sx, y: sy, r: sr, ang: sAng, dist } = hitScrew;
        const dx = px - sx, dy = py - sy;
        const u = dist / sr;
        if (dist < sr) {
          const ca = Math.cos(sAng), sa = Math.sin(sAng);
          const ly = -dx * sa + dy * ca;
          const inSlot = Math.abs(ly) < sr * 0.14;
          const rimTilt = sstep(0.78, 0.98, u) * 0.55;
          const nx = (dx / Math.max(1e-5, dist)) * rimTilt;
          const ny = (dy / Math.max(1e-5, dist)) * rimTilt;
          const N = norm3(nx, ny, 1.0);
          if (inSlot) {
            const slotAO = 0.15 + 0.30 * (Math.abs(ly) / (sr * 0.14));
            col = shadeConductor(N, [ca, sa, 0], [-sa, ca, 0], VIEW_LOCAL, [0.05, 0.14, 0.48], 0.18, 0.28, slotAO, slotAO);
          } else {
            col = shadeConductor(N, [ca, sa, 0], [-sa, ca, 0], VIEW_LOCAL, [0.12, 0.38, 0.96], 0.07, 0.12, 1.0, 0.95);
          }
        } else {
          const nx = -(dx / Math.max(1e-5, dist)) * 0.62;
          const ny = -(dy / Math.max(1e-5, dist)) * 0.62;
          col = shadeConductor(norm3(nx, ny, 0.78), [-ny, nx, 0], [nx, ny, 0], VIEW_LOCAL, [0.76, 0.80, 0.86], 0.08, 0.18, 0.75, 0.72);
        }
      }
      // C. Dark Ruthenium Bridges with Cotes de Geneve & 45-deg Anglage
      else if (bridge.d < 0.002) {
        const eps = 0.0012;
        const gx = evalBridges(px + eps, py).d - evalBridges(px - eps, py).d;
        const gy = evalBridges(px, py + eps).d - evalBridges(px, py - eps).d;
        const gl = Math.hypot(gx, gy) || 1;
        const ex = gx / gl, ey = gy / gl;

        const bevelBand = 1 - sstep(0.0, 0.0075, -bridge.d);

        // Cotes de Geneve vertical bands with smooth sweeping satin arc shading (no aliasing moire)
        const stripeW = 0.056;
        const stripeCoord = (px + py * 0.16 + bridge.id * 0.02) / stripeW;
        const stripeIdx = Math.floor(stripeCoord);
        const stripeU = stripeCoord - stripeIdx - 0.5;
        // Smooth curved satin sweep per stripe + fine directional grain
        const arcY = (py + stripeIdx * 0.037) * 14.0;
        const arcSweep = Math.sin(arcY * Math.PI * 2 + stripeU * 2.2) * 0.032;
        const fineGrain = (fbm(px * 95 + stripeIdx * 7.1, py * 320, 2) - 0.5) * 0.038;
        const bandPhase = (stripeIdx & 1 ? 0.055 : -0.055) + stripeU * 0.22;

        const nx = mix(bandPhase + arcSweep + fineGrain, ex * 0.74, bevelBand);
        const ny = mix(arcSweep * 0.6 + fineGrain * 0.4, ey * 0.74, bevelBand);
        const N = norm3(nx, ny, 1.0);
        const T = norm3(-ey * bevelBand + (1 - bevelBand) * 0.94, ex * bevelBand + (1 - bevelBand) * 0.34, 0);
        const B = norm3(-T[1], T[0], 0);

        // Mirror-bright silver anglage edge vs deep indigo-ruthenium Cotes de Geneve
        const f0 = bevelBand > 0.25
          ? [0.92, 0.93, 0.97]
          : (stripeIdx & 1 ? [0.20, 0.24, 0.32] : [0.14, 0.17, 0.24]);
        const rU = mix(0.11, 0.05, bevelBand);
        const rV = mix(0.38, 0.07, bevelBand);
        col = shadeConductor(N, T, B, VIEW_LOCAL, f0, rU, rV, 1.0, 0.95);
      }
      // D. Balance Wheel & Razor-Thin Breguet Hairspring
      else if (bal.d < 0.0018) {
        const eps = 0.001;
        const gx = evalBalanceWheel(px + eps, py).d - evalBalanceWheel(px - eps, py).d;
        const gy = evalBalanceWheel(px, py + eps).d - evalBalanceWheel(px, py - eps).d;
        const gl = Math.hypot(gx, gy) || 1;
        const bevel = 1 - sstep(0.0, 0.0038, -bal.d);
        const dx = px - BAL_X, dy = py - BAL_Y;
        const rad = Math.hypot(dx, dy) || 1;
        const N = norm3((gx / gl) * bevel * 0.58, (gy / gl) * bevel * 0.58, 1.0);
        const T = norm3(-dy / rad, dx / rad, 0);
        const B = norm3(dx / rad, dy / rad, 0);
        const f0 = bal.isScrew ? [1.0, 0.78, 0.34] : [0.98, 0.70, 0.22];
        col = shadeConductor(N, T, B, VIEW_LOCAL, f0, 0.09, 0.24, shadow, bridgeEdgeAO);
      }
      else if (hairD < 0.0010 && Math.hypot(px - BAL_X, py - BAL_Y) < 0.175) {
        const dx = px - BAL_X, dy = py - BAL_Y;
        const rad = Math.hypot(dx, dy) || 1;
        const N = norm3((dx / rad) * 0.38, (dy / rad) * 0.38, 0.92);
        const T = norm3(-dy / rad, dx / rad, 0);
        const B = norm3(dx / rad, dy / rad, 0);
        col = shadeConductor(N, T, B, VIEW_LOCAL, [0.22, 0.54, 1.0], 0.08, 0.18, shadow, bridgeEdgeAO);
      }
      // E. Brass & Rhodium Gear Train + Sunray Ratchet Wheel
      else if (dEsc < 0.0018 || dThd < 0.0018 || dCtr < 0.0018 || dSec < 0.0018) {
        let cx = ESC_X, cy = ESC_Y, gd = dEsc, isGold = true;
        if (dThd < gd) { cx = THD_X; cy = THD_Y; gd = dThd; isGold = true; }
        if (dCtr < gd) { cx = CTR_X; cy = CTR_Y; gd = dCtr; isGold = false; }
        if (dSec < gd) { cx = SEC_X; cy = SEC_Y; gd = dSec; isGold = true; }
        const dx = px - cx, dy = py - cy;
        const rad = Math.hypot(dx, dy) || 1;
        const brush = Math.sin(rad * 2100.0) * 0.045;
        const bevel = 1 - sstep(0.0, 0.0032, -gd);
        const N = norm3((dx / rad) * (brush + bevel * 0.45), (dy / rad) * (brush + bevel * 0.45), 1.0);
        const T = norm3(-dy / rad, dx / rad, 0);
        const B = norm3(dx / rad, dy / rad, 0);
        const f0 = isGold ? [0.98, 0.68, 0.20] : [0.74, 0.78, 0.84];
        col = shadeConductor(N, T, B, VIEW_LOCAL, f0, 0.11, 0.32, shadow, bridgeEdgeAO);
      }
      else if (dBar < 0.0018) {
        // Sunray spiral-brushed ratchet wheel with fine radial snailing
        const dx = px - BAR_X, dy = py - BAR_Y;
        const rad = Math.hypot(dx, dy) || 1;
        const ang = Math.atan2(dy, dx);
        const snail = Math.sin(rad * 140.0 + ang * 12.0) * 0.075 + (fbm(ang * 14, rad * 180, 2) - 0.5) * 0.04;
        const bevel = sstep(BAR_R - 0.012, BAR_R, rad);
        const N = norm3((dx / rad) * (snail + bevel * 0.50), (dy / rad) * (snail + bevel * 0.50), 1.0);
        const T = norm3(-dy / rad, dx / rad, 0);
        const B = norm3(dx / rad, dy / rad, 0);
        col = shadeConductor(N, T, B, VIEW_LOCAL, [0.72, 0.66, 0.58], 0.10, 0.36, shadow, bridgeEdgeAO);
      }
      // F. Dark Recessed Rhodium Mainplate with Perlage
      else {
        const balPocket = 1 - sstep(BAL_R - 0.01, BAL_R + 0.03, Math.hypot(px - BAL_X, py - BAL_Y));
        const { graining, gx, gy, hasPerlage } = evalPerlage(px, py);
        const microBead = (fbm(px * 260, py * 260, 3) - 0.5) * 0.08;
        const pStr = hasPerlage ? (1 - balPocket * 0.85) : 0;
        const N = norm3(gx * graining * 0.11 * pStr + microBead, gy * graining * 0.11 * pStr + microBead * 0.7, 1.0);
        const T = hasPerlage ? norm3(gx, gy, 0) : [1, 0, 0];
        const B = [-T[1], T[0], 0];
        const f0P = mix(0.08, 0.03, balPocket);
        col = shadeConductor(N, T, B, VIEW_LOCAL, [f0P, f0P * 1.06, f0P * 1.18], 0.18, 0.34, shadow, bridgeEdgeAO);
      }
    }

    // Calm dark gradient on the left third for desktop icons
    const pxScreen = x / H;
    const leftCalm = mix(0.24, 1.0, sstep(0.05 * AR, 0.44 * AR, pxScreen));
    const vigDist = Math.hypot((pxScreen - 0.65 * AR) * 0.68, y / H - 0.50);
    const spotVig = 0.25 + 0.85 * Math.exp(-(vigDist * vigDist) / 0.55);
    const vig = leftCalm * spotVig;

    const idx = (y * W + x) * 3;
    buf[idx]     = Math.max(0, col[0] * vig + fineNoise);
    buf[idx + 1] = Math.max(0, col[1] * vig + fineNoise);
    buf[idx + 2] = Math.max(0, col[2] * vig + fineNoise);
  }
}

// ACES filmic tone map + sRGB
const rgb8 = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H * 3; i++) {
  const x = buf[i] * 1.25;
  const mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  const srgb = Math.pow(clamp(mapped, 0, 1), 1 / 2.2);
  rgb8[i] = Math.round(srgb * 255);
}

// Shallow depth-of-field blend
const sharpBase = sharp(rgb8, { raw: { width: W, height: H, channels: 3 } });
const blurredRaw = await sharpBase.clone().blur(Math.max(1.2, 9.5 * S)).raw().toBuffer();

for (let p = 0; p < W * H; p++) {
  const t = cocMap[p];
  if (t > 0.01) {
    const i = p * 3;
    rgb8[i]     = Math.round(mix(rgb8[i],     blurredRaw[i],     t));
    rgb8[i + 1] = Math.round(mix(rgb8[i + 1], blurredRaw[i + 1], t));
    rgb8[i + 2] = Math.round(mix(rgb8[i + 2], blurredRaw[i + 2], t));
  }
}

// Subtle optical bloom on specular bevels & ruby highlights
const dofImg = sharp(rgb8, { raw: { width: W, height: H, channels: 3 } });
const bloomBuf = await dofImg
  .clone()
  .threshold(205)
  .blur(Math.max(2, Math.round(14 * S)))
  .png()
  .toBuffer();

await dofImg
  .composite([{ input: bloomBuf, blend: 'screen' }])
  .png({ compressionLevel: 6 })
  .toFile(out);

console.log('wrote', out, W, H);
