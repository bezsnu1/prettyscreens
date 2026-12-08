// Cremona Violin Soundboard, Carved F-Hole, Maple Bridge & Wound Strings Macro (Phone 1440x3120).
// Quarter-sawn Sitka spruce growth rings + subtle medullary silking, inlaid 3-ply purfling,
// Cremona arched belly heightfield, hand-carved bevelled F-hole over shadowed resonance chamber,
// rich cognac-chestnut oil varnish with soft studio clearcoat, carved maple bridge, ebony fittings,
// four fine helically-wound metallic strings with cast shadows & shallow depth of field.
// Usage: node scripts/render-violin-fhole-macro.mjs out.png [scale]
import sharp from 'sharp';

const out = process.argv[2] || 'violin-fhole-phone.png';
const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S);
const H = Math.round(3120 * S);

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

function sdQuadBezier(px, py, ax, ay, bx, by, cx, cy) {
  let best = 1e9, bestT = 0;
  const STEPS = 18;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const it = 1 - t;
    const qx = it * it * ax + 2 * it * t * bx + t * t * cx;
    const qy = it * it * ay + 2 * it * t * by + t * t * cy;
    const d = Math.hypot(px - qx, py - qy);
    if (d < best) { best = d; bestT = t; }
  }
  const t0 = Math.max(0, bestT - 1 / STEPS);
  const t1 = Math.min(1, bestT + 1 / STEPS);
  for (let i = 0; i <= 8; i++) {
    const t = mix(t0, t1, i / 8);
    const it = 1 - t;
    const qx = it * it * ax + 2 * it * t * bx + t * t * cx;
    const qy = it * it * ay + 2 * it * t * by + t * t * cy;
    const d = Math.hypot(px - qx, py - qy);
    if (d < best) { best = d; bestT = t; }
  }
  return { d: best, t: bestT };
}

function sdCapsule(px, py, ax, ay, bx, by, r) {
  const abx = bx - ax, aby = by - ay;
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby), 0, 1);
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t)) - r;
}

function sdRoundBox(px, py, cx, cy, hx, hy, r) {
  const dx = Math.abs(px - cx) - hx + r;
  const dy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

const smin = (a, b, k) => {
  const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1);
  return mix(b, a, h) - k * h * (1 - h);
};

// ---------- Coordinate transform ----------
// Subtle angle (-7 deg) so the treble bout + carved f-hole + strings fill the middle gracefully
const ANG = -0.12;
const CA = Math.cos(ANG), SA = Math.sin(ANG);

function toViolinSpace(px, py) {
  const dx = px - 0.45;
  const dy = py - 1.15;
  return {
    vx: dx * CA - dy * SA + 0.45,
    vy: dx * SA + dy * CA + 1.15,
  };
}

// ---------- Violin Body Outline (C-bout sits gracefully OUTSIDE the F-hole!) ----------
// Centerline at vx = 0.22; F-hole spans vx ~ 0.50..0.68; C-bout waist edge sits at vx ~ 0.80,
// widening smoothly into upper bout (~1.06) and lower bout (~1.16)
function violinEdgeX(vy) {
  const upperBout = 0.58 * Math.exp(-(((vy - 0.44) / 0.34) ** 2));
  const lowerBout = 0.72 * Math.exp(-(((vy - 1.66) / 0.44) ** 2));
  const cWaist = -0.18 * Math.exp(-(((vy - 1.04) / 0.22) ** 2));
  return 0.77 + upperBout + lowerBout + cWaist;
}

function evalBodyDist(vx, vy) {
  const edgeX = violinEdgeX(vy);
  const eps = 0.01;
  const slope = (violinEdgeX(vy + eps) - violinEdgeX(vy - eps)) / (2 * eps);
  return (vx - edgeX) / Math.sqrt(1 + slope * slope);
}

// Carved Treble F-hole inside soundboard around (vx=0.58, vy=1.18)
function evalFHole(vx, vy) {
  const q1 = sdQuadBezier(vx, vy, 0.54, 0.83, 0.49, 1.01, 0.60, 1.18);
  const q2 = sdQuadBezier(vx, vy, 0.60, 1.18, 0.71, 1.35, 0.64, 1.55);
  const w1 = mix(0.015, 0.034, Math.sin(q1.t * Math.PI));
  const w2 = mix(0.034, 0.016, Math.cos((q2.t - 0.5) * Math.PI) * 0.5 + 0.5);
  const stem1 = q1.d - w1;
  const stem2 = q2.d - w2;

  const upperEye = Math.hypot(vx - 0.568, vy - 0.835) - 0.040;
  const lowerEye = Math.hypot(vx - 0.605, vy - 1.545) - 0.050;
  const upperHook = sdCapsule(vx, vy, 0.54, 0.83, 0.568, 0.835, 0.013);
  const lowerHook = sdCapsule(vx, vy, 0.64, 1.55, 0.605, 1.545, 0.015);

  const nickIn  = sdCapsule(vx, vy, 0.595, 1.176, 0.548, 1.186, 0.0050);
  const nickOut = sdCapsule(vx, vy, 0.605, 1.176, 0.654, 1.166, 0.0050);

  let d = Math.min(stem1, stem2);
  d = smin(d, upperEye, 0.013);
  d = smin(d, lowerEye, 0.013);
  d = Math.min(d, Math.min(upperHook, lowerHook));
  d = Math.min(d, Math.min(nickIn, nickOut));
  return d;
}

// Tapered Ebony Fingerboard with gentle rounded lower corners
function evalFingerboard(vx, vy) {
  const halfW = mix(0.082, 0.142, clamp(vy / 1.06, 0, 1));
  return sdRoundBox(vx, vy, 0.22, 0.48, halfW, 0.57, 0.016);
}

// Tapered Ebony Tailpiece rising from bottom
function evalTailpiece(vx, vy) {
  const halfW = mix(0.105, 0.062, clamp((vy - 1.72) / 0.45, 0, 1));
  return sdRoundBox(vx, vy, 0.22, 2.02, halfW, 0.30, 0.018);
}

// Sculpted Maple Bridge across vy = 1.36 with curved upper crown
function evalBridge(vx, vy) {
  const u = (vx - 0.22) / 0.16;
  const archY = 1.352 + 0.015 * u * u;
  const halfH = mix(0.025, 0.017, Math.min(1, u * u));
  const d = sdRoundBox(vx, vy, 0.22, archY, 0.162, halfH, 0.008);
  const ankleL = Math.hypot(vx - 0.125, vy - 1.366) - 0.010;
  const ankleR = Math.hypot(vx - 0.315, vy - 1.366) - 0.010;
  return Math.max(d, -Math.min(ankleL, ankleR));
}

// Four delicate helically-wound metallic strings (G, D, A, E)
const STRINGS = [
  { x0: 0.155, x1: 0.142, r: 0.0085, mat: 'silver', coilFreq: 760.0 },
  { x0: 0.200, x1: 0.198, r: 0.0072, mat: 'silver', coilFreq: 880.0 },
  { x0: 0.245, x1: 0.254, r: 0.0060, mat: 'bronze', coilFreq: 1020.0 },
  { x0: 0.290, x1: 0.310, r: 0.0048, mat: 'gold',   coilFreq: 1180.0 },
];

// ---------- Lighting & Rich Studio Reflections ----------
const KEY_L = norm3(0.58, -0.40, 0.71);
const FILL_L = norm3(-0.76, -0.22, 0.61);
const VIEW = [0, 0, 1];
const HK = norm3(KEY_L[0] + VIEW[0], KEY_L[1] + VIEW[1], KEY_L[2] + VIEW[2]);

function sampleStageEnv(rx, ry, rz) {
  let r = 0.010, g = 0.012, b = 0.022;
  // Soft diffused overhead warm studio softbox (smooth gaussian falloff, no harsh stripe!)
  const dWarm = ((rx - 0.38) / 0.42) ** 2 + ((ry + 0.32) / 0.45) ** 2;
  const warmSoft = Math.exp(-dWarm) * sstep(0.05, 0.55, rz);
  r += warmSoft * 1.45;
  g += warmSoft * 1.05;
  b += warmSoft * 0.62;

  // Cool midnight stage fill on upper left
  const dCool = ((rx + 0.55) / 0.45) ** 2 + ((ry + 0.15) / 0.45) ** 2;
  const coolSoft = Math.exp(-dCool) * sstep(0.05, 0.55, rz);
  r += coolSoft * 0.18;
  g += coolSoft * 0.38;
  b += coolSoft * 0.85;

  return [r, g, b];
}

// ---------- Main render loop ----------
const buf = new Float32Array(W * H * 3);
const cocMap = new Float32Array(W * H);

for (let y = 0; y < H; y++) {
  const pyNorm = y / H;
  const py = y / W;
  for (let x = 0; x < W; x++) {
    const px = x / W;

    const { vx, vy } = toViolinSpace(px, py);

    // Shallow macro DoF centered around the F-hole waist & bridge/strings
    const fDist = Math.hypot((vx - 0.44) * 1.05, (vy - 1.22) * 0.68);
    const coc = clamp((fDist - 0.36) * 1.15, 0, 1);
    cocMap[y * W + x] = coc;

    const fineNoise = (hash2(x, y) - 0.5) * 0.009;

    const bodyD = evalBodyDist(vx, vy);
    const fholeD = evalFHole(vx, vy);
    const fbD = evalFingerboard(vx, vy);
    const tpD = evalTailpiece(vx, vy);
    const brD = evalBridge(vx, vy);

    // Check strings & compute cast shadows onto belly/fingerboard
    let hitStr = null;
    let strShadow = 1.0;
    if (vx > 0.08 && vx < 0.40 && vy < 1.78) {
      for (let i = 0; i < STRINGS.length; i++) {
        const s = STRINGS[i];
        const sx = mix(s.x0, s.x1, clamp(vy / 1.36, 0, 1));
        const dx = vx - sx;
        if (Math.abs(dx) < s.r) {
          hitStr = { ...s, dx, u: dx / s.r };
          break;
        }
        const strH = vy < 1.05 ? 0.012 : mix(0.020, 0.044, clamp((vy - 1.05) / 0.31, 0, 1));
        const shX = sx - KEY_L[0] * strH * 1.05;
        const shDist = Math.abs(vx - shX);
        const shSoft = s.r + strH * 0.28;
        if (shDist < shSoft * 1.8) {
          strShadow = Math.min(strShadow, sstep(s.r * 0.4, shSoft * 1.7, shDist) * 0.72 + 0.28);
        }
      }
    }

    // Bridge cast shadow toward lower-left on spruce belly
    let brShadow = 1.0;
    if (brD > 0 && brD < 0.055) {
      const shBr = evalBridge(vx + KEY_L[0] * 0.028, vy + KEY_L[1] * 0.028);
      if (shBr < 0.015) {
        brShadow = sstep(-0.008, 0.015, shBr) * 0.65 + 0.35;
      }
    }
    const totalOverlaySh = strShadow * brShadow;

    let col = [0, 0, 0];

    // ---------- A. Wound Metallic String ----------
    if (hitStr) {
      const { u, mat, coilFreq } = hitStr;
      const nz = Math.sqrt(Math.max(0.05, 1 - u * u));
      const coil = Math.sin((vy + u * 0.006) * coilFreq) * 0.36;
      const N = norm3(u * 0.88, coil, nz);
      const ndlK = Math.max(0, dot3(N, KEY_L));
      const ndlF = Math.max(0, dot3(N, FILL_L));
      const ndhK = Math.max(0, dot3(N, HK));
      const spec = Math.pow(ndhK, 48) * 0.85 + Math.pow(ndhK, 160) * 1.15;
      const f0 = mat === 'gold'
        ? [0.98, 0.74, 0.26]
        : mat === 'bronze'
          ? [0.92, 0.54, 0.22]
          : [0.84, 0.86, 0.90];
      const ndv = Math.max(0.05, N[2]);
      const R = norm3(2 * ndv * N[0] - VIEW[0], 2 * ndv * N[1] - VIEW[1], 2 * ndv * N[2] - VIEW[2]);
      const env = sampleStageEnv(R[0], R[1], R[2]);
      col = [
        f0[0] * (0.14 + 0.65 * ndlK + 0.30 * ndlF + env[0] * 0.6) + spec * 1.05,
        f0[1] * (0.14 + 0.65 * ndlK + 0.30 * ndlF + env[1] * 0.6) + spec * 0.95,
        f0[2] * (0.14 + 0.65 * ndlK + 0.30 * ndlF + env[2] * 0.6) + spec * 0.82,
      ];
    }
    // ---------- B. Outside Violin Body (Dark Velvet Case / Stage Shadow) ----------
    else if (bodyD > 0.002) {
      const dropAO = sstep(0.002, 0.065, bodyD);
      const nCloth = (fbm(px * 45, py * 45, 3) - 0.5) * 0.012;
      col = [
        (0.010 + nCloth) * (0.35 + 0.65 * dropAO),
        (0.013 + nCloth) * (0.35 + 0.65 * dropAO),
        (0.024 + nCloth) * (0.35 + 0.65 * dropAO),
      ];
    }
    // ---------- C. Ebony Fingerboard & Tailpiece ----------
    else if (fbD < 0 || tpD < 0) {
      const d = fbD < 0 ? fbD : tpD;
      const bevel = 1 - sstep(0, 0.014, -d);
      const edgeDir = vx > 0.22 ? 1 : -1;
      const woodGrain = (fbm(vx * 180, vy * 24, 3) - 0.5) * 0.035;
      const N = norm3(edgeDir * bevel * 0.55 + woodGrain, (vy > 1.03 && fbD < 0 ? 0.50 * bevel : 0), 1.0);
      const ndlK = Math.max(0, dot3(N, KEY_L));
      const ndhK = Math.max(0, dot3(N, HK));
      const spec = Math.pow(ndhK, 42) * 0.45 + Math.pow(ndhK, 140) * 0.72;
      col = [
        0.028 * (0.30 + 0.90 * ndlK) * totalOverlaySh + spec * 1.0,
        0.022 * (0.30 + 0.90 * ndlK) * totalOverlaySh + spec * 0.85,
        0.020 * (0.30 + 0.90 * ndlK) * totalOverlaySh + spec * 0.68,
      ];
    }
    // ---------- D. Carved Maple Bridge ----------
    else if (brD < 0) {
      const bevel = 1 - sstep(0, 0.007, -brD);
      const fleck = fbm(vx * 95, vy * 150, 3);
      const N = norm3((fleck - 0.5) * 0.14, -0.32 - bevel * 0.35, 0.92);
      const ndlK = Math.max(0, dot3(N, KEY_L));
      const ndhK = Math.max(0, dot3(N, HK));
      const spec = Math.pow(ndhK, 30) * 0.22;
      col = [
        mix(0.46, 0.78, fleck) * (0.32 + 0.95 * ndlK) * strShadow + spec,
        mix(0.28, 0.52, fleck) * (0.32 + 0.95 * ndlK) * strShadow + spec * 0.82,
        mix(0.12, 0.24, fleck) * (0.32 + 0.95 * ndlK) * strShadow + spec * 0.60,
      ];
    }
    // ---------- E. Inside Carved F-Hole (Acoustic Resonance Chamber) ----------
    else if (fholeD < 0) {
      const wallW = 0.013;
      if (-fholeD < wallW) {
        const eps = 0.0012;
        const gx = evalFHole(vx + eps, vy) - evalFHole(vx - eps, vy);
        const gy = evalFHole(vx, vy + eps) - evalFHole(vx, vy - eps);
        const gl = Math.hypot(gx, gy) || 1;
        const N = norm3(-(gx / gl) * 0.86, -(gy / gl) * 0.86, 0.50);
        const ndlK = Math.max(0, dot3(N, KEY_L));
        const ringBand = Math.sin(vx * 340 + fbm(vx * 14, vy * 8, 3) * 1.8) * 0.5 + 0.5;
        const spCol = [mix(0.72, 0.95, ringBand), mix(0.48, 0.74, ringBand), mix(0.20, 0.36, ringBand)];
        const depthFade = 1 - (-fholeD / wallW) * 0.58;
        col = [
          spCol[0] * (0.18 + 1.30 * ndlK) * depthFade,
          spCol[1] * (0.18 + 1.30 * ndlK) * depthFade,
          spCol[2] * (0.18 + 1.30 * ndlK) * depthFade,
        ];
      } else {
        const backLight = Math.exp(-((vx - 0.60) ** 2 + (vy - 1.24) ** 2) / 0.045) * 0.12;
        const innerGrain = Math.sin(vx * 240 + fbm(vx * 10, vy * 6, 2) * 2.0) * 0.010;
        col = [
          0.022 + backLight * 0.85 + innerGrain,
          0.010 + backLight * 0.40 + innerGrain * 0.5,
          0.006 + backLight * 0.16,
        ];
      }
    }
    // ---------- F. Arched Cremona Sitka Spruce Soundboard + Purfling + Deep Cognac-Amber Oil Varnish ----------
    else {
      const edgeDist = -bodyD;
      // Smooth C-infinity Cremona arching profile (no derivative crease!) + subtle edge fluting channel
      const archFn = (e) => {
        const ee = Math.max(0, e);
        return 0.18 * (1 - Math.exp(-((ee / 0.24) ** 1.45))) - Math.exp(-(((ee - 0.032) / 0.022) ** 2)) * 0.010;
      };
      const eps = 0.0025;
      const archNx = -(archFn(-evalBodyDist(vx + eps, vy)) - archFn(-evalBodyDist(vx - eps, vy))) / (2 * eps);
      const archNy = -(archFn(-evalBodyDist(vx, vy + eps)) - archFn(-evalBodyDist(vx, vy - eps))) / (2 * eps);

      // Quarter-sawn Sitka spruce vertical annual growth rings (straight natural grain)
      const grainWarp = (fbm(vx * 4.5, vy * 0.75, 2) - 0.5) * 0.012;
      const spacingDrift = (fbm(vx * 9.0 + 4.2, vy * 0.6, 2) - 0.5) * 0.85;
      const ringCoord = (vx - 0.22 + grainWarp) * 88.0 + spacingDrift;
      const ringPhase = ringCoord - Math.floor(ringCoord);
      const latewood = Math.exp(-(((ringPhase - 0.80) / 0.14) ** 2)) * (0.76 + 0.24 * fbm(vx * 14, vy * 3, 2));

      // Natural organic broken medullary rays (irregular horizontal silk chatoyancy, zero grid moire)
      const rayField = fbm(vx * 18.0 + 1.7, vy * 52.0 + 5.3, 3);
      const bearClaw = sstep(0.48, 0.82, fbm(vx * 7.5 + 3.1, vy * 10.5 + 1.4, 3));
      const crossSilk = 0.88 + 0.14 * (rayField - 0.5) * (0.4 + 0.6 * bearClaw);

      // Inlaid 3-ply Purfling (ebony-maple-ebony) along outer edge
      const pDist = Math.abs(edgeDist - 0.032);
      let purfBlack = 0, purfMaple = 0;
      if (pDist < 0.0072) {
        if (pDist < 0.0022) purfMaple = 1 - sstep(0.0014, 0.0022, pDist);
        else purfBlack = 1 - sstep(0.0058, 0.0072, pDist);
      }

      // Rich Cremona burnt-cognac & amber-chestnut wood + oil varnish tones
      let wR = mix(0.76, 0.32, latewood) * crossSilk;
      let wG = mix(0.32, 0.085, latewood) * crossSilk;
      let wB = mix(0.068, 0.014, latewood) * crossSilk;

      wR = mix(wR, 0.86, purfMaple); wG = mix(wG, 0.72, purfMaple); wB = mix(wB, 0.44, purfMaple);
      wR = mix(wR, 0.03, purfBlack); wG = mix(wG, 0.02, purfBlack); wB = mix(wB, 0.015, purfBlack);

      // Deep shaded Cremona antiquing along edges and upper/lower corners
      const patina = sstep(0.01, 0.22, edgeDist);
      const antiquing = mix(0.24, 1.08, patina) * (0.86 + 0.26 * fbm(vx * 4.5 + 2.2, vy * 4.5 + 8.1, 3));
      const varnishR = wR * antiquing;
      const varnishG = wG * antiquing * 0.82;
      const varnishB = wB * antiquing * 0.54;

      // Very subtle powdery rosin dusting only near bowing zone
      const rosinZone = Math.exp(-(((vx - 0.24) / 0.10) ** 2 + ((vy - 1.20) / 0.08) ** 2));
      const rosinSpeck = sstep(0.54, 0.86, fbm(vx * 85, vy * 85, 3)) * rosinZone * 0.065;

      // Smooth arched normal + subtle grain depression (realistic gentle 15mm Cremona arch slope)
      const grainBump = (latewood - 0.25) * 0.018;
      const varnishRipple = (fbm(vx * 16, vy * 16, 2) - 0.5) * 0.014;
      const N = norm3(archNx * 0.62 + grainBump + varnishRipple, archNy * 0.62 + varnishRipple * 0.8, 1.0);

      const ndlK = Math.max(0, dot3(N, KEY_L));
      const ndlF = Math.max(0, dot3(N, FILL_L));
      const ndv = Math.max(0.05, dot3(N, VIEW));
      const R = norm3(2 * ndv * N[0] - VIEW[0], 2 * ndv * N[1] - VIEW[1], 2 * ndv * N[2] - VIEW[2]);
      const env = sampleStageEnv(R[0], R[1], R[2]);
      const fres = 0.04 + 0.96 * Math.pow(1 - ndv, 5);
      const ndhK = Math.max(0, dot3(N, HK));
      const clearSpec = Math.pow(ndhK, 24) * 0.12 + Math.pow(ndhK, 90) * 0.18;

      const fbAO = fbD > 0 ? sstep(0.0, 0.024, fbD) * 0.65 + 0.35 : 1.0;
      const totalSh = totalOverlaySh * fbAO;

      const sss = Math.pow(clamp(ndlK, 0, 1), 1.5) * 0.14;
      col = [
        mix(varnishR * (0.14 + 0.95 * ndlK * totalSh + 0.18 * ndlF + sss), 0.84, rosinSpeck) + (fres * env[0] * 0.45 + clearSpec * 1.05) * totalSh,
        mix(varnishG * (0.12 + 0.88 * ndlK * totalSh + 0.20 * ndlF + sss * 0.45), 0.76, rosinSpeck) + (fres * env[1] * 0.45 + clearSpec * 0.82) * totalSh,
        mix(varnishB * (0.10 + 0.82 * ndlK * totalSh + 0.34 * ndlF + sss * 0.15), 0.66, rosinSpeck) + (fres * env[2] * 0.45 + clearSpec * 0.56) * totalSh,
      ];
    }

    // Phone lock-screen framing: calm dramatic dark spotlight keeping top ~25% (clock) & bottom ~12% (dock) dark & legible
    const spotBell = Math.exp(-(((px - 0.50) / 0.48) ** 2 + ((pyNorm - 0.56) / 0.27) ** 2));
    const topCalm = mix(0.11, 1.0, sstep(0.12, 0.38, pyNorm));
    const botCalm = mix(0.16, 1.0, 1 - sstep(0.80, 0.96, pyNorm));
    const vig = (0.18 + 0.92 * spotBell) * topCalm * botCalm;

    const idx = (y * W + x) * 3;
    buf[idx]     = Math.max(0, col[0] * vig + fineNoise);
    buf[idx + 1] = Math.max(0, col[1] * vig + fineNoise);
    buf[idx + 2] = Math.max(0, col[2] * vig + fineNoise);
  }
}

// ACES filmic tone map + sRGB
const rgb8 = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H * 3; i++) {
  const x = buf[i] * 1.20;
  const mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  const srgb = Math.pow(clamp(mapped, 0, 1), 1 / 2.2);
  rgb8[i] = Math.round(srgb * 255);
}

// Shallow depth-of-field blend
const sharpBase = sharp(rgb8, { raw: { width: W, height: H, channels: 3 } });
const blurredRaw = await sharpBase.clone().blur(Math.max(1.2, 10.0 * S)).raw().toBuffer();

for (let p = 0; p < W * H; p++) {
  const t = cocMap[p];
  if (t > 0.01) {
    const i = p * 3;
    rgb8[i]     = Math.round(mix(rgb8[i],     blurredRaw[i],     t));
    rgb8[i + 1] = Math.round(mix(rgb8[i + 1], blurredRaw[i + 1], t));
    rgb8[i + 2] = Math.round(mix(rgb8[i + 2], blurredRaw[i + 2], t));
  }
}

// Subtle warm optical bloom
const dofImg = sharp(rgb8, { raw: { width: W, height: H, channels: 3 } });
const bloomBuf = await dofImg
  .clone()
  .threshold(238)
  .blur(Math.max(2, Math.round(12 * S)))
  .png()
  .toBuffer();

await dofImg
  .composite([{ input: bloomBuf, blend: 'screen' }])
  .png({ compressionLevel: 6 })
  .toFile(out);

console.log('wrote', out, W, H);
