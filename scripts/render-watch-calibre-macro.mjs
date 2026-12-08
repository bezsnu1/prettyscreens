// Mechanical Swiss watch calibre macro — Côtes de Genève bridges, brass gear train,
// balance wheel with hairspring, ruby jewel bearings in gold chatons & heat-blued screws.
// Desktop 3840x2160 native renderer using sharp only.
// Usage: node scripts/render-watch-calibre-macro.mjs out.png [scale]
import sharp from 'sharp';

const out = process.argv[2] || 'watch-calibre-4k.png';
const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S);
const H = Math.round(2160 * S);
const AR = W / H; // 1.7778

// ---------- math & noise helpers ----------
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

// Smooth boolean SDF ops
const sdCircle = (px, py, cx, cy, r) => Math.hypot(px - cx, py - cy) - r;
const sdBox = (px, py, cx, cy, hx, hy, r = 0) => {
  const dx = Math.abs(px - cx) - hx + r;
  const dy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};
const smin = (a, b, k) => {
  const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1);
  return mix(b, a, h) - k * h * (1 - h);
};
const smax = (a, b, k) => -smin(-a, -b, k);

// ---------- movement geometry in [0..AR, 0..1] ----------
// Shift focal cluster into right two-thirds; keep left third dark & calm for desktop icons.
const CAL_CX = 0.65 * AR; // ~1.155
const CAL_CY = 0.51;

// Major component centers
const BAL_X = 0.61 * AR;  // Balance wheel (lower-center-right)
const BAL_Y = 0.57;
const BAL_R = 0.255;

const ESC_X = 0.85 * AR;  // Escape / fourth wheel (upper right)
const ESC_Y = 0.30;
const ESC_R = 0.145;

const THD_X = 0.83 * AR;  // Third wheel (lower right)
const THD_Y = 0.77;
const THD_R = 0.165;

const BAR_X = 0.43 * AR;  // Ratchet / barrel wheel (center-left of calibre)
const BAR_Y = 0.32;
const BAR_R = 0.215;

const CTR_X = 0.64 * AR;  // Center wheel
const CTR_Y = 0.25;
const CTR_R = 0.135;

// Gear SDF: toothed rim + spoked cut-outs + central hub
function evalGear(px, py, cx, cy, r, teeth, spokes, rot, rimW, hubR) {
  const dx = px - cx;
  const dy = py - cy;
  const rad = Math.hypot(dx, dy);
  if (rad > r + 0.04) return 1.0; // fast bounding reject
  const ang = Math.atan2(dy, dx) + rot;

  // Trapezoidal gear teeth profile
  const toothPhase = (ang / (Math.PI * 2)) * teeth;
  const frac = toothPhase - Math.floor(toothPhase);
  const toothEnv = sstep(0.06, 0.22, frac) * (1 - sstep(0.50, 0.66, frac));
  const toothH = (r * 0.085) * toothEnv;
  const outerD = rad - (r - r * 0.04 + toothH);

  // Inner ring cutout leaving spokes
  const innerRimR = r - rimW;
  let spokeD = 1e6;
  if (rad < innerRimR + 0.01 && rad > hubR - 0.01) {
    const stepA = (Math.PI * 2) / spokes;
    const aMod = ((ang % stepA) + stepA) % stepA - stepA * 0.5;
    const spokeHalfW = 0.011 + 0.004 * (1 - rad / r);
    const arcDist = Math.abs(Math.sin(aMod)) * rad - spokeHalfW;
    spokeD = Math.max(arcDist, rad - innerRimR - 0.004);
  }
  const ringD = Math.max(outerD, -(rad - innerRimR));
  const hubD = rad - hubR;
  return Math.min(ringD, Math.min(spokeD, hubD));
}

// Balance wheel SDF with rim poise screws & 4 slender spokes
function evalBalanceWheel(px, py) {
  const dx = px - BAL_X;
  const dy = py - BAL_Y;
  const rad = Math.hypot(dx, dy);
  if (rad > BAL_R + 0.03) return { d: 1.0, isScrew: false, rad, ang: 0 };
  const ang = Math.atan2(dy, dx) + 0.35;

  // Rim ring
  const rimMid = BAL_R - 0.016;
  const rimD = Math.abs(rad - rimMid) - 0.014;

  // 4 spokes
  const stepA = Math.PI * 0.5;
  const aMod = ((ang % stepA) + stepA) % stepA - stepA * 0.5;
  const spokeD = Math.max(Math.abs(Math.sin(aMod)) * rad - 0.0085, rad - rimMid);
  const hubD = rad - 0.044;

  // 12 radial poise screws around outer rim
  const screwPhase = (ang / (Math.PI * 2)) * 12;
  const sIdx = Math.round(screwPhase);
  const sAng = (sIdx / 12) * Math.PI * 2;
  const sx = Math.cos(sAng) * (BAL_R + 0.003);
  const sy = Math.sin(sAng) * (BAL_R + 0.003);
  const rx = dx * Math.cos(-0.35) - dy * Math.sin(-0.35);
  const ry = dx * Math.sin(-0.35) + dy * Math.cos(-0.35);
  const screwD = Math.hypot(rx - sx, ry - sy) - 0.0095;

  const wheelD = Math.min(rimD, Math.min(spokeD, hubD));
  return {
    d: Math.min(wheelD, screwD),
    isScrew: screwD < wheelD,
    rad,
    ang,
  };
}

// Breguet spiral hairspring (Archimedean spiral inside balance wheel)
function evalHairspring(px, py) {
  const dx = px - BAL_X;
  const dy = py - BAL_Y;
  const rad = Math.hypot(dx, dy);
  if (rad < 0.025 || rad > 0.165) return 1.0;
  const ang = Math.atan2(dy, dx);
  const spacing = 0.0115;
  const turns = (rad - 0.028) / spacing;
  const normAng = ((ang / (Math.PI * 2)) + 1) % 1;
  // Nearest winding index
  const k = Math.round(turns - normAng);
  const rTarget = 0.028 + (k + normAng) * spacing;
  if (rTarget < 0.030 || rTarget > 0.158) return 1.0;
  return Math.abs(rad - rTarget) - 0.0018;
}

// Sculpted Bridges SDF (exposing balance wheel & gear apertures)
function evalBridges(px, py) {
  // 1. Main sweeping upper-right barrel & train bridge
  const b1 = sdCircle(px, py, 0.66 * AR, 0.25, 0.31);
  const b1b = sdCircle(px, py, 0.88 * AR, 0.44, 0.25);
  const b1c = sdCircle(px, py, 0.45 * AR, 0.28, 0.19);
  let upperBridge = smin(b1, b1b, 0.09);
  upperBridge = smin(upperBridge, b1c, 0.08);
  // Carve dramatic scalloped viewing apertures for gears
  const cutBal = sdCircle(px, py, BAL_X, BAL_Y, BAL_R + 0.026);
  const cutEsc = sdCircle(px, py, ESC_X + 0.02, ESC_Y + 0.01, 0.105);
  const cutBar = sdCircle(px, py, BAR_X - 0.03, BAR_Y + 0.04, 0.115);
  upperBridge = smax(upperBridge, -cutBal, 0.022);
  upperBridge = smax(upperBridge, -cutEsc, 0.018);
  upperBridge = smax(upperBridge, -cutBar, 0.018);

  // 2. Balance Cock (graceful swan-neck bridge crossing over the balance wheel center)
  // Rotated capsule arm from right anchor (0.86*AR, 0.56) into balance center (BAL_X, BAL_Y)
  const ax = 0.85 * AR, ay = 0.59;
  const bx = BAL_X, by = BAL_Y;
  const abx = bx - ax, aby = by - ay;
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby), 0, 1);
  const armW = mix(0.068, 0.028, sstep(0.1, 0.85, t));
  const cockArm = Math.hypot(px - (ax + abx * t), py - (ay + aby * t)) - armW;
  const cockHead = sdCircle(px, py, BAL_X, BAL_Y, 0.056);
  const cockFoot = sdCircle(px, py, 0.86 * AR, 0.60, 0.095);
  const balanceCock = smin(smin(cockArm, cockHead, 0.02), cockFoot, 0.035);

  // 3. Lower-center curved train bridge (framing lower balance & third wheel)
  const l1 = sdCircle(px, py, 0.48 * AR, 0.82, 0.16);
  const l2 = sdCircle(px, py, 0.68 * AR, 0.89, 0.14);
  let lowerBridge = smin(l1, l2, 0.07);
  lowerBridge = smax(lowerBridge, -sdCircle(px, py, BAL_X, BAL_Y, BAL_R + 0.022), 0.02);
  lowerBridge = smax(lowerBridge, -sdCircle(px, py, THD_X, THD_Y, 0.115), 0.02);

  // Separate bridge IDs so bevel shadows & Côtes de Genève phase look crisp between plates
  let d = upperBridge, id = 1;
  if (balanceCock < d) { d = balanceCock; id = 2; }
  if (lowerBridge < d) { d = lowerBridge; id = 3; }
  return { d, id };
}

// Ruby jewel bearings (in gold chatons) & Heat-blued screws
const JEWELS = [
  { x: BAL_X, y: BAL_Y, r: 0.026, chaton: 0.038, onBridge: true },
  { x: CTR_X, y: CTR_Y, r: 0.023, chaton: 0.035, onBridge: true },
  { x: ESC_X, y: ESC_Y, r: 0.020, chaton: 0.031, onBridge: false },
  { x: THD_X, y: THD_Y, r: 0.022, chaton: 0.033, onBridge: false },
  { x: 0.72 * AR, y: 0.36, r: 0.019, chaton: 0.029, onBridge: true },
];

const SCREWS = [
  { x: 0.86 * AR, y: 0.59, r: 0.026, ang: 0.55 },
  { x: 0.56 * AR, y: 0.17, r: 0.024, ang: -0.40 },
  { x: 0.79 * AR, y: 0.19, r: 0.022, ang: 1.15 },
  { x: 0.42 * AR, y: 0.19, r: 0.021, ang: 0.18 },
  { x: 0.52 * AR, y: 0.84, r: 0.024, ang: -0.95 },
  { x: 0.72 * AR, y: 0.90, r: 0.021, ang: 0.75 },
  { x: 0.92 * AR, y: 0.43, r: 0.022, ang: 1.45 },
];

// ---------- Perlage (circular graining) on mainplate ----------
function evalPerlage(px, py) {
  const spacing = 0.052;
  const rDisc = 0.038;
  const row0 = Math.floor(py / (spacing * 0.866));
  const col0 = Math.floor(px / spacing);
  let bestT = 0;
  let graining = 0;
  let gx = 0, gy = 0;

  for (let dr = -1; dr <= 1; dr++) {
    const r = row0 + dr;
    const off = (r & 1) * 0.5 * spacing;
    for (let dc = -1; dc <= 1; dc++) {
      const c = col0 + dc;
      const cx = c * spacing + off;
      const cy = r * spacing * 0.866;
      const dx = px - cx;
      const dy = py - cy;
      const rad = Math.hypot(dx, dy);
      if (rad < rDisc) {
        const order = hash2(c * 19 + 3, r * 37 + 7);
        if (order > bestT) {
          bestT = order;
          // Concentric abrasive swirl inside the perlage disc
          graining = Math.sin(rad * 1450.0 + order * 6.28) * 0.5
                   + Math.sin(rad * 3100.0) * 0.25;
          const len = rad || 1;
          // Tangent direction of circular polish
          gx = -dy / len;
          gy = dx / len;
        }
      }
    }
  }
  return { graining, gx, gy, hasPerlage: bestT > 0 };
}

// ---------- Lighting & Metallic BRDF ----------
// Warm golden studio softbox key from upper-right, cool sapphire fill from upper-left
const KEY_L = norm3(0.56, -0.44, 0.70);
const FILL_L = norm3(-0.74, -0.32, 0.59);
const VIEW = [0, 0, 1];
const HK = norm3(KEY_L[0] + VIEW[0], KEY_L[1] + VIEW[1], KEY_L[2] + VIEW[2]);
const HF = norm3(FILL_L[0] + VIEW[0], FILL_L[1] + VIEW[1], FILL_L[2] + VIEW[2]);

function shadeMetal(N, T, B, f0, roughU, roughV, shadow = 1.0) {
  const ndlKey = Math.max(0, N[0] * KEY_L[0] + N[1] * KEY_L[1] + N[2] * KEY_L[2]);
  const ndlFill = Math.max(0, N[0] * FILL_L[0] + N[1] * FILL_L[1] + N[2] * FILL_L[2]);

  // Anisotropic Ward-like lobe along tangent T and bitangent B
  const ndhK = Math.max(1e-4, N[0] * HK[0] + N[1] * HK[1] + N[2] * HK[2]);
  const hdtK = HK[0] * T[0] + HK[1] * T[1] + HK[2] * T[2];
  const hdbK = HK[0] * B[0] + HK[1] * B[1] + HK[2] * B[2];
  const expoK = ((hdtK / roughU) ** 2 + (hdbK / roughV) ** 2) / (ndhK * ndhK);
  const specK = Math.exp(-expoK) / (4 * Math.PI * roughU * roughV * Math.sqrt(Math.max(0.05, ndlKey)));

  const ndhF = Math.max(1e-4, N[0] * HF[0] + N[1] * HF[1] + N[2] * HF[2]);
  const hdtF = HF[0] * T[0] + HF[1] * T[1] + HF[2] * T[2];
  const hdbF = HF[0] * B[0] + HF[1] * B[1] + HF[2] * B[2];
  const expoF = ((hdtF / (roughU * 1.4)) ** 2 + (hdbF / (roughV * 1.4)) ** 2) / (ndhF * ndhF);
  const specF = Math.exp(-expoF) / (4 * Math.PI * roughU * roughV * 1.8);

  // Fresnel Schlick
  const ndv = clamp(N[2], 0, 1);
  const fresBase = Math.pow(1 - ndv, 5);

  // Studio softbox environment reflection on polished surfaces
  const rx = -2 * ndv * N[0];
  const ry = -2 * ndv * N[1];
  const softbox = sstep(0.15, 0.85, rx * 0.7 - ry * 0.6 + 0.35) * 0.16;

  const out = [0, 0, 0];
  const keyTint = [1.05, 0.96, 0.84];
  const fillTint = [0.46, 0.66, 1.05];
  for (let c = 0; c < 3; c++) {
    const F = f0[c] + (1 - f0[c]) * fresBase;
    const diff = f0[c] * 0.22 * (0.28 + 0.95 * ndlKey * shadow + 0.50 * ndlFill);
    const spK = F * specK * 0.42 * keyTint[c] * shadow;
    const spF = F * specF * 0.24 * fillTint[c];
    const env = F * softbox * (c === 2 ? 0.95 : 1.0);
    out[c] = diff + spK + spF + env;
  }
  return out;
}

// ---------- Main render loop ----------
const buf = new Float32Array(W * H * 3);
const cocMap = new Float32Array(W * H);

for (let y = 0; y < H; y++) {
  const py = y / H;
  for (let x = 0; x < W; x++) {
    const px = x / H; // [0..AR]

    // Subtle global calibre tilt + focal plane distance for shallow DoF
    // Focus plane centered around (BAL_X, 0.48)
    const fdx = px - 0.66 * AR;
    const fdy = py - 0.47;
    const coc = clamp((Math.hypot(fdx * 0.65, fdy) - 0.22) * 1.45, 0, 1);
    cocMap[y * W + x] = coc;

    // Micro grain
    const fineNoise = (hash2(x, y) - 0.5) * 0.014;

    // 1. Evaluate layers
    const bridge = evalBridges(px, py);
    const bal = evalBalanceWheel(px, py);
    const hairD = evalHairspring(px, py);

    const dEsc = evalGear(px, py, ESC_X, ESC_Y, ESC_R, 20, 5, 0.18, 0.022, 0.036);
    const dThd = evalGear(px, py, THD_X, THD_Y, THD_R, 28, 5, 0.62, 0.024, 0.042);
    const dCtr = evalGear(px, py, CTR_X, CTR_Y, CTR_R, 24, 6, 0.40, 0.020, 0.035);
    const dBar = sdCircle(px, py, BAR_X, BAR_Y, BAR_R); // Solid sunray-brushed ratchet wheel

    // Check jewel bearings & screws
    let hitJewel = null;
    for (let i = 0; i < JEWELS.length; i++) {
      const j = JEWELS[i];
      const d = Math.hypot(px - j.x, py - j.y);
      if (d < j.chaton + 0.008) {
        hitJewel = { ...j, dist: d };
        break;
      }
    }
    let hitScrew = null;
    for (let i = 0; i < SCREWS.length; i++) {
      const sc = SCREWS[i];
      const d = Math.hypot(px - sc.x, py - sc.y);
      if (d < sc.r + 0.006) {
        hitScrew = { ...sc, dist: d };
        break;
      }
    }

    // Shadow occlusion cast onto lower layers by bridges & wheels
    const bridgeShadow = sstep(-0.002, 0.022, bridge.d); // 0 right under bridge edge, 1 away
    const cockShadow = sstep(-0.002, 0.018, Math.hypot(px - BAL_X, py - BAL_Y) - 0.056);

    let col = [0, 0, 0];

    // ---------- Layer decision (top-down) ----------
    // A. Jewel bearing + gold chaton
    if (hitJewel && (hitJewel.onBridge || bridge.d > 0.002)) {
      const { x: jx, y: jy, r: jr, chaton, dist } = hitJewel;
      const dx = px - jx, dy = py - jy;
      const nx = dx / Math.max(1e-5, dist);
      const ny = dy / Math.max(1e-5, dist);

      if (dist < jr) {
        // Polished synthetic ruby dome (refractive + internal crimson glow + bright specular)
        const u = dist / jr;
        const domeZ = Math.sqrt(Math.max(0.05, 1 - u * u * 0.72));
        const RN = norm3(nx * u * 0.75, ny * u * 0.75, domeZ);
        const ndlK = Math.max(0, RN[0] * KEY_L[0] + RN[1] * KEY_L[1] + RN[2] * KEY_L[2]);
        const ndhK = Math.max(0, RN[0] * HK[0] + RN[1] * HK[1] + RN[2] * HK[2]);
        const spec = Math.pow(ndhK, 140) * 2.8 + Math.pow(ndhK, 28) * 0.45;
        // Internal ruby depth glow (brighter near opposite rim from key light, classic gem caustic)
        const caustic = Math.pow(clamp(-nx * KEY_L[0] - ny * KEY_L[1], 0, 1), 2.2) * (0.45 + 0.55 * u);
        const coreSink = 1 - 0.55 * Math.exp(-((u * 3.4) ** 2)); // central pivot hole
        const rubyR = (0.28 + 0.95 * ndlK + 1.35 * caustic) * coreSink + spec * 1.1;
        const rubyG = (0.015 + 0.05 * ndlK + 0.14 * caustic) * coreSink + spec * 0.78;
        const rubyB = (0.08 + 0.16 * ndlK + 0.36 * caustic) * coreSink + spec * 0.92;
        col = [rubyR, rubyG, rubyB];
      } else if (dist < chaton) {
        // 18k Gold bevelled chaton setting
        const t = (dist - jr) / (chaton - jr);
        const bevel = Math.sin(t * Math.PI);
        const N = norm3(nx * (t - 0.5) * 1.1, ny * (t - 0.5) * 1.1, 0.85);
        const T = norm3(-ny, nx, 0);
        const B = norm3(nx, ny, 0);
        col = shadeMetal(N, T, B, [1.0, 0.74, 0.24], 0.14, 0.36, 1.0);
        col[0] *= 0.85 + 0.35 * bevel;
        col[1] *= 0.85 + 0.35 * bevel;
        col[2] *= 0.85 + 0.35 * bevel;
      } else {
        // Countersunk polished rhodium jewel sink bevel
        const N = norm3(-nx * 0.55, -ny * 0.55, 0.83);
        const T = norm3(-ny, nx, 0);
        const B = norm3(nx, ny, 0);
        col = shadeMetal(N, T, B, [0.76, 0.80, 0.86], 0.10, 0.28, 0.78);
      }
    }
    // B. Heat-blued steel screw (on bridge)
    else if (hitScrew && bridge.d < 0.002) {
      const { x: sx, y: sy, r: sr, ang: sAng, dist } = hitScrew;
      const dx = px - sx, dy = py - sy;
      const u = dist / sr;
      if (dist < sr) {
        // Rotate into screw slot frame
        const ca = Math.cos(sAng), sa = Math.sin(sAng);
        const lx = dx * ca + dy * sa;
        const ly = -dx * sa + dy * ca;
        const inSlot = Math.abs(ly) < sr * 0.15;
        const chamferRim = sstep(0.82, 0.98, u);
        const nx = (dx / Math.max(1e-5, dist)) * chamferRim * 0.45;
        const ny = (dy / Math.max(1e-5, dist)) * chamferRim * 0.45;
        const N = norm3(nx, ny, 1.0);
        const T = [ca, sa, 0];
        const B = [-sa, ca, 0];
        if (inSlot) {
          // Dark chamfered screw slot
          const slotDepth = 0.22 + 0.35 * (Math.abs(ly) / (sr * 0.15));
          col = shadeMetal(N, T, B, [0.06, 0.16, 0.52], 0.18, 0.32, slotDepth);
        } else {
          // Glossy cobalt heat-blued steel head
          col = shadeMetal(N, T, B, [0.14, 0.40, 0.96], 0.10, 0.16, 1.0);
        }
      } else {
        // Countersunk bevel pocket
        const nx = -(dx / Math.max(1e-5, dist)) * 0.55;
        const ny = -(dy / Math.max(1e-5, dist)) * 0.55;
        const N = norm3(nx, ny, 0.84);
        col = shadeMetal(N, [-ny, nx, 0], [nx, ny, 0], [0.72, 0.76, 0.82], 0.12, 0.28, 0.72);
      }
    }
    // C. Sculpted Bridges with Côtes de Genève & 45° Anglage bevels
    else if (bridge.d < 0.0025) {
      const eps = 0.0012;
      const gx = evalBridges(px + eps, py).d - evalBridges(px - eps, py).d;
      const gy = evalBridges(px, py + eps).d - evalBridges(px, py - eps).d;
      const gl = Math.hypot(gx, gy) || 1;
      const ex = gx / gl, ey = gy / gl;

      // Anglage bevel along bridge edges (width ~0.0075)
      const bevelBand = 1 - sstep(0.0, 0.0075, -bridge.d);
      const aa = 1 - sstep(-0.0012, 0.0018, bridge.d);

      // Côtes de Genève vertical bands with curved abrasive arc striation
      const stripeW = 0.058;
      const stripeCoord = (px + py * 0.22 + bridge.id * 0.017) / stripeW;
      const stripeIdx = Math.floor(stripeCoord);
      const stripeU = stripeCoord - stripeIdx - 0.5; // [-0.5..0.5]
      // Curved abrasive sweep inside each Geneva stripe
      const arcPhase = Math.hypot(stripeU * stripeW, (py % 0.08) - 0.04) * 2600.0;
      const stripeMicro = Math.sin(arcPhase) * 0.045 + (fbm(px * 180, py * 180, 2) - 0.5) * 0.025;
      // Subtle alternating phase tilt per stripe makes the bands shimmer distinctly
      const bandTilt = (stripeIdx & 1 ? 1 : -1) * 0.05 + stripeU * 0.11;

      const nx = mix(bandTilt + stripeMicro, ex * 0.68, bevelBand);
      const ny = mix(stripeMicro * 0.5, ey * 0.68, bevelBand);
      const N = norm3(nx, ny, 1.0);
      const T = norm3(-ey * bevelBand + (1 - bevelBand) * 0.92, ex * bevelBand + (1 - bevelBand) * 0.38, 0);
      const B = norm3(-T[1], T[0], 0);

      // Dark anthracite-rhodium bridge with bright mirror anglage bevel
      const f0Bridge = bevelBand > 0.3
        ? [0.88, 0.90, 0.95] // mirror polished steel bevel
        : [0.28 + 0.04 * (stripeIdx & 1), 0.31 + 0.04 * (stripeIdx & 1), 0.36 + 0.05 * (stripeIdx & 1)];
      const roughU = mix(0.14, 0.06, bevelBand);
      const roughV = mix(0.42, 0.09, bevelBand);
      col = shadeMetal(N, T, B, f0Bridge, roughU, roughV, 1.0);

      // Anti-aliased transition at outer edge
      if (aa < 0.99) {
        const bgShade = [0.03, 0.035, 0.045];
        col[0] = mix(bgShade[0], col[0], aa);
        col[1] = mix(bgShade[1], col[1], aa);
        col[2] = mix(bgShade[2], col[2], aa);
      }
    }
    // D. Balance Wheel & Hairspring
    else if (bal.d < 0.002) {
      const eps = 0.001;
      const gx = evalBalanceWheel(px + eps, py).d - evalBalanceWheel(px - eps, py).d;
      const gy = evalBalanceWheel(px, py + eps).d - evalBalanceWheel(px, py - eps).d;
      const gl = Math.hypot(gx, gy) || 1;
      const bevel = 1 - sstep(0.0, 0.004, -bal.d);
      const N = norm3((gx / gl) * bevel * 0.55, (gy / gl) * bevel * 0.55, 1.0);
      const dx = px - BAL_X, dy = py - BAL_Y;
      const rad = Math.hypot(dx, dy) || 1;
      const T = norm3(-dy / rad, dx / rad, 0);
      const B = norm3(dx / rad, dy / rad, 0);
      const f0 = bal.isScrew ? [1.0, 0.78, 0.36] : [0.98, 0.72, 0.24];
      const sh = 0.40 + 0.60 * Math.min(bridgeShadow, cockShadow);
      col = shadeMetal(N, T, B, f0, 0.12, 0.28, sh);
    }
    else if (hairD < 0.0012 && Math.hypot(px - BAL_X, py - BAL_Y) < 0.165) {
      const dx = px - BAL_X, dy = py - BAL_Y;
      const rad = Math.hypot(dx, dy) || 1;
      const N = norm3((dx / rad) * 0.35, (dy / rad) * 0.35, 0.93);
      const T = norm3(-dy / rad, dx / rad, 0);
      const B = norm3(dx / rad, dy / rad, 0);
      // Gleaming blued-steel Breguet hairspring
      col = shadeMetal(N, T, B, [0.22, 0.52, 0.98], 0.10, 0.22, 0.45 + 0.55 * bridgeShadow);
    }
    // E. Brass & Rhodium Gear Train + Sunray Ratchet Wheel
    else if (dEsc < 0.002 || dThd < 0.002 || dCtr < 0.002) {
      let cx = ESC_X, cy = ESC_Y, gd = dEsc, isGold = true;
      if (dThd < gd) { cx = THD_X; cy = THD_Y; gd = dThd; isGold = true; }
      if (dCtr < gd) { cx = CTR_X; cy = CTR_Y; gd = dCtr; isGold = false; }
      const dx = px - cx, dy = py - cy;
      const rad = Math.hypot(dx, dy) || 1;
      const brush = Math.sin(rad * 1900.0) * 0.03;
      const bevel = 1 - sstep(0.0, 0.0035, -gd);
      const N = norm3((dx / rad) * (brush + bevel * 0.4), (dy / rad) * (brush + bevel * 0.4), 1.0);
      const T = norm3(-dy / rad, dx / rad, 0);
      const B = norm3(dx / rad, dy / rad, 0);
      const f0 = isGold ? [0.96, 0.68, 0.22] : [0.78, 0.80, 0.85];
      col = shadeMetal(N, T, B, f0, 0.14, 0.34, 0.38 + 0.62 * bridgeShadow);
    }
    else if (dBar < 0.002) {
      // Sunray spiral-brushed ratchet wheel
      const dx = px - BAR_X, dy = py - BAR_Y;
      const rad = Math.hypot(dx, dy) || 1;
      const ang = Math.atan2(dy, dx);
      const snail = Math.sin(rad * 220.0 + ang * 8.0) * 0.06;
      const teethRim = sstep(BAR_R - 0.015, BAR_R, rad);
      const N = norm3((dx / rad) * (snail + teethRim * 0.45), (dy / rad) * (snail + teethRim * 0.45), 1.0);
      const T = norm3(-dy / rad, dx / rad, 0);
      const B = norm3(dx / rad, dy / rad, 0);
      col = shadeMetal(N, T, B, [0.58, 0.61, 0.66], 0.14, 0.42, 0.42 + 0.58 * bridgeShadow);
    }
    // F. Recessed Rhodium Mainplate with Perlage & Calm Left Third
    else {
      // Circular aperture cut for the dark matte balance recess
      const balRecess = 1 - sstep(BAL_R - 0.02, BAL_R + 0.03, Math.hypot(px - BAL_X, py - BAL_Y));
      const { graining, gx, gy, hasPerlage } = evalPerlage(px, py);
      const microBead = (fbm(px * 220, py * 220, 3) - 0.5) * 0.06;

      // Calm fade on the far-left third so desktop icons stay crisp and uncluttered
      const leftCalm = sstep(0.18 * AR, 0.44 * AR, px);
      const pStrength = (hasPerlage ? (1 - balRecess * 0.85) : 0) * mix(0.25, 1.0, leftCalm);

      const nx = gx * graining * 0.08 * pStrength + microBead;
      const ny = gy * graining * 0.08 * pStrength + microBead * 0.8;
      const N = norm3(nx, ny, 1.0);
      const T = hasPerlage ? norm3(gx, gy, 0) : [1, 0, 0];
      const B = [-T[1], T[0], 0];

      // Deep gunmetal obsidian mainplate
      const f0Plate = mix(0.06, 0.14, (1 - balRecess) * leftCalm);
      const sh = 0.25 + 0.75 * bridgeShadow;
      col = shadeMetal(N, T, B, [f0Plate, f0Plate * 1.06, f0Plate * 1.18], 0.26, 0.42, sh);
    }

    // Studio spotlight vignette keeping left third & outer corners atmospheric and dark
    const spotDist = Math.hypot((px - CAL_CX) * 0.72, py - CAL_CY);
    const spotlight = 0.30 + 0.92 * Math.exp(-(spotDist * spotDist) / 0.44);
    const leftEdgeFade = mix(0.32, 1.0, sstep(0.02 * AR, 0.46 * AR, px));
    const vig = spotlight * leftEdgeFade;

    const idx = (y * W + x) * 3;
    buf[idx]     = Math.max(0, col[0] * vig + fineNoise);
    buf[idx + 1] = Math.max(0, col[1] * vig + fineNoise);
    buf[idx + 2] = Math.max(0, col[2] * vig + fineNoise);
  }
}

// Filmic ACES tone-mapping + sRGB gamma
const rgb8 = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H * 3; i++) {
  const x = buf[i] * 1.12;
  const mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  const srgb = Math.pow(clamp(mapped, 0, 1), 1 / 2.2);
  rgb8[i] = Math.round(srgb * 255);
}

// Shallow depth-of-field blend (using sharp Gaussian blur for out-of-focus regions)
const sharpBase = sharp(rgb8, { raw: { width: W, height: H, channels: 3 } });
const blurRadius = Math.max(1.2, 11.0 * S);
const blurredRaw = await sharpBase.clone().blur(blurRadius).raw().toBuffer();

for (let p = 0; p < W * H; p++) {
  const t = cocMap[p];
  if (t > 0.01) {
    const i = p * 3;
    rgb8[i]     = Math.round(mix(rgb8[i],     blurredRaw[i],     t));
    rgb8[i + 1] = Math.round(mix(rgb8[i + 1], blurredRaw[i + 1], t));
    rgb8[i + 2] = Math.round(mix(rgb8[i + 2], blurredRaw[i + 2], t));
  }
}

// Subtle optical bloom on specular highlights & ruby jewels
const dofImg = sharp(rgb8, { raw: { width: W, height: H, channels: 3 } });
const bloomBuf = await dofImg
  .clone()
  .threshold(205)
  .blur(Math.max(2, Math.round(16 * S)))
  .png()
  .toBuffer();

await dofImg
  .composite([{ input: bloomBuf, blend: 'screen' }])
  .png({ compressionLevel: 6 })
  .toFile(out);

console.log('wrote', out, W, H);
