// Macro leather basketball in dramatic arena spotlight on a dark glossy hardwood court (phone 1440x3120).
// Analytic 3D sphere intersection with rotated local frame, true spherical great-circle &
// sinusoidal-rib rubber channels with chamfered bevels and chalk-dust crevice catches,
// conformal stereographic hex-lattice pebbled leather bumps with finite-difference normals,
// warm arena overhead spotlight + cool rim fill + court bounce, volumetric spotlight cone with
// chalk dust motes, dark lacquered maple court with soft contact shadow & Fresnel ball reflection,
// calm top quarter (clock) and dark bottom dock zone, ACES tone mapping, bloom, and film grain.
// Usage: node scripts/render-basketball-leather-spotlight.mjs out.png [scale]
import sharp from 'sharp';

const out = process.argv[2] || 'basketball-preview.png';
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

// ---------- scene & camera ----------
// Camera slightly low, looking gently downward at the basketball resting on dark hardwood court.
// Top 25% (clock) = dark arena rafters & subtle spotlight haze.
// Center 33%..77% = basketball sphere.
// Bottom 12% (dock) = shadowed dark lacquered hardwood planks.
const AR_H = H / W; // ~2.1667
const BALL_CX = 0.50;
const BALL_CY = 0.565 * AR_H;
const BALL_R = 0.415; // crisp 83% width presence with breathing room on both sides

// Ball rotation matrix (Euler Y * X * Z) so seams sweep dramatically across the camera-facing dome
const RY = -0.34, RX = 0.28, RZ = 0.36;
const cy = Math.cos(RY), sy = Math.sin(RY);
const cx = Math.cos(RX), sx = Math.sin(RX);
const cz = Math.cos(RZ), sz = Math.sin(RZ);

function toBallLocal(wx, wy, wz) {
  // inverse rotate: first -RY around Y, then -RX around X, then -RZ around Z
  const x1 = wx * cy - wz * sy;
  const z1 = wx * sy + wz * cy;
  const y1 = wy;

  const y2 = y1 * cx + z1 * sx;
  const z2 = -y1 * sx + z1 * cx;
  const x2 = x1;

  const x3 = x2 * cz + y2 * sz;
  const y3 = -x2 * sz + y2 * cz;
  const z3 = z2;
  return [x3, y3, z3];
}

// ---------- spherical basketball seam evaluation ----------
// Returns signed/unsigned distance (in radians on unit sphere) to nearest black rubber channel
function evalSeamDist(lx, ly, lz) {
  // 1. Equator: ly = 0 -> angle = |asin(ly)|
  const dEq = Math.abs(Math.asin(clamp(ly, -1, 1)));
  // 2. Meridian: lx = 0 -> angle = |asin(lx)|
  const dMer = Math.abs(Math.asin(clamp(lx, -1, 1)));

  // 3 & 4. Classic curved basketball side ribs:
  // |lx| = 0.52 - 0.21 * cos(2 * phi) where phi = atan2(ly, lz)
  const phi = Math.atan2(ly, lz);
  const targetX = 0.52 - 0.21 * Math.cos(2 * phi);
  const f = Math.abs(lx) - targetX;
  // Approximate gradient magnitude on the sphere so angular channel width stays uniform
  const r2yz = Math.max(0.08, ly * ly + lz * lz);
  const dTargetDphi = 0.42 * Math.sin(2 * phi);
  const gradMag = Math.hypot(Math.sqrt(r2yz), dTargetDphi / Math.sqrt(r2yz));
  const dRib = Math.abs(f) / gradMag;

  return Math.min(dEq, dMer, dRib);
}

// ---------- conformal stereographic pebble grid ----------
const SQ3 = Math.sqrt(3);
const PEB_SCALE = 46.0; // dense authentic composite-leather micro-pebbles

function evalPebble(lx, ly, lz) {
  // Conformal stereographic projection from back pole (0,0,-1) -> zero distortion on visible face
  const denom = 1.0 + Math.max(-0.85, lz);
  const u = (lx / denom) * PEB_SCALE;
  const v = (ly / denom) * PEB_SCALE;
  // Local scale compensation so pebble physical radius stays uniform toward the limb
  const limbScale = denom * 0.5;

  const row0 = Math.floor(v / (SQ3 * 0.5));
  const col0 = Math.floor(u);

  let bestD = 1e9;
  let bestHash = 0.5;

  for (let dr = -1; dr <= 1; dr++) {
    const r = row0 + dr;
    const off = (r & 1) * 0.5;
    for (let dc = -1; dc <= 1; dc++) {
      const c = col0 + dc;
      const jx = (hash2(c * 19 + 5, r * 37 + 11) - 0.5) * 0.22;
      const jy = (hash2(c * 29 + 3, r * 17 + 7) - 0.5) * 0.22;
      const px = c + off + 0.5 + jx;
      const py = (r + 0.5) * (SQ3 * 0.5) + jy;
      const dx = (u - px) * limbScale;
      const dy = (v - py) * limbScale;
      const d = Math.hypot(dx, dy);
      if (d < bestD) {
        bestD = d;
        bestHash = hash2(c * 43 + 1, r * 61 + 13);
      }
    }
  }

  // Smooth hemispherical dome for each pebble (radius ~ 0.38 in scaled grid units)
  const rad = 0.37;
  const q = clamp(1.0 - (bestD / rad) * (bestD / rad), 0, 1);
  const dome = Math.sqrt(q);
  return { dome, bestHash, edgeGap: clamp((bestD - rad * 0.85) / 0.15, 0, 1) };
}

// Combined height on the unit sphere (channels recessed, pebbles raised)
function evalBallHeight(lx, ly, lz) {
  const seamD = evalSeamDist(lx, ly, lz);
  const chanHalfW = 0.021; // ~5mm channel half-width on standard basketball
  const chanEdge = sstep(chanHalfW * 0.70, chanHalfW * 1.38, seamD); // 0 in channel, 1 on leather

  const peb = evalPebble(lx, ly, lz);
  const microGrain = (fbm(lx * 65 + 2.1, ly * 65 + lz * 65, 3) - 0.5) * 0.08;
  const h = mix(-0.85, peb.dome * (0.86 + 0.28 * peb.bestHash), chanEdge) + microGrain * (0.35 + 0.65 * chanEdge);
  return { h, chanEdge, peb, seamD };
}

// ---------- arena lighting & chalk dust ----------
const KEY_L = norm3(0.54, -0.68, 0.50);  // warm overhead right arena spotlight (note: screen y is down!)
const RIM_L = norm3(-0.74, -0.38, -0.55); // cool steel-blue back-left arena rim light
const BOUNCE_L = norm3(0.0, 0.92, 0.39); // warm floor bounce from bottom
const VIEW = [0, 0, 1];

// Chalk dust motes suspended delicately inside the spotlight cone
let seed = 51423;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

const motes = [];
for (let i = 0; i < 65; i++) {
  motes.push({
    x: 0.14 + rnd() * 0.74,
    y: 0.18 + rnd() * 0.56,
    rad: 0.0010 + rnd() * 0.0022,
    bright: 0.08 + rnd() * 0.22,
  });
}

// Soft defocused distant arena rafter lights (true circular bokeh in top quarter)
const rafterLights = [];
for (let i = 0; i < 7; i++) {
  rafterLights.push({
    x: 0.15 + i * 0.12 + (rnd() - 0.5) * 0.03,
    y: 0.07 + rnd() * 0.11,
    rad: 0.018 + rnd() * 0.014,
    warm: i >= 3,
  });
}

const buf = new Float32Array(W * H * 3);

for (let y = 0; y < H; y++) {
  const py = y / H;
  const wy = py * AR_H;
  for (let x = 0; x < W; x++) {
    const px = x / W;

    // ---------- 1. Arena backdrop + hardwood court floor ----------
    // Deep obsidian-navy arena atmosphere
    let r = 0.005, g = 0.007, b = 0.013;

    // Soft defocused rafter lights (aspect-corrected circular bokeh, dimmed for clock legibility)
    if (py < 0.30) {
      for (let i = 0; i < rafterLights.length; i++) {
        const rl = rafterLights[i];
        const d = Math.hypot(px - rl.x, (py - rl.y) * AR_H);
        if (d < rl.rad * 2.5) {
          const glow = Math.exp(-(d * d) / (rl.rad * rl.rad * 1.3)) * 0.055;
          if (rl.warm) { r += glow * 1.25; g += glow * 0.90; b += glow * 0.55; }
          else { r += glow * 0.55; g += glow * 0.85; b += glow * 1.25; }
        }
      }
    }

    // Diagonal overhead arena spotlight cone sweeping from upper right onto the ball
    const beamU = (px - 0.72) * 0.85 + (py - 0.08) * 0.52;
    const beamPerp = (px - 0.72) * 0.52 - (py - 0.08) * 0.85;
    const along = clamp(beamU + 0.45, 0, 1.2);
    const beamWidth = 0.16 + along * 0.34;
    const beamEnv = Math.exp(-Math.pow(beamPerp / beamWidth, 2)) * sstep(0.02, 0.25, py) * (1 - sstep(0.68, 0.95, py));
    const haze = 0.65 + 0.35 * fbm(px * 4.5 + 1.1, py * 6.5 + 2.3, 3);
    const cone = beamEnv * haze * 0.055;
    r += cone * 1.20;
    g += cone * 0.88;
    b += cone * 0.55;

    // Dark lacquered hardwood basketball court floor (ball rests solidly on the planks at py ~ 0.756)
    const floorHorizon = 0.685;
    if (py > floorHorizon) {
      const fDist = (py - floorHorizon) / (1.0 - floorHorizon);
      const fZ = 1.0 / (0.16 + fDist * 0.84);
      const fX = (px - 0.50) * fZ;

      // Maple plank seams & subtle wood grain
      const plankIdx = Math.floor(fX * 6.5);
      const plankU = (fX * 6.5) - plankIdx;
      const plankJoint = ((fZ * 1.8 + hash2(plankIdx, 7) * 2.0) % 1 + 1) % 1;
      const seamX = Math.min(plankU, 1 - plankU);
      const seamZ = Math.min(plankJoint, 1 - plankJoint);
      const plankSeam = 1 - (1 - sstep(0.0, 0.025, seamX)) * 0.55 - (1 - sstep(0.0, 0.015, seamZ)) * 0.45;
      const woodTone = 0.82 + 0.36 * hash2(plankIdx, Math.floor(fZ * 1.8 + hash2(plankIdx, 7) * 2.0));
      const woodGrain = 0.88 + 0.24 * fbm(fX * 42.0, fZ * 6.0, 3);

      let woodR = 0.095 * woodTone * woodGrain * plankSeam;
      let woodG = 0.048 * woodTone * woodGrain * plankSeam;
      let woodB = 0.022 * woodTone * woodGrain * plankSeam;

      // Spotlight pool on floor + cast shadow toward bottom-left + tight AO contact shadow right under ball
      const floorPool = Math.exp(-Math.pow((px - 0.56) / 0.40, 2) - Math.pow((py - 0.80) / 0.15, 2));
      const contactAO = Math.exp(-Math.pow((px - BALL_CX) / 0.23, 2) - Math.pow((py - 0.758) / 0.022, 2));
      const castShadow = Math.exp(-Math.pow((px - 0.42) / 0.32, 2) - Math.pow((py - 0.772) / 0.036, 2));
      const shadow = clamp(1.0 - 0.94 * contactAO - 0.65 * castShadow * (1 - contactAO), 0.04, 1.0);

      // Subtle warm polyurethane bounce reflection in front of the contact shadow
      const ballRefl = Math.exp(-Math.pow((px - 0.53) / 0.22, 2) - Math.pow((py - 0.825) / 0.048, 2)) * (1 - contactAO);

      const floorBlend = sstep(floorHorizon, floorHorizon + 0.024, py);
      const flR = woodR * (0.06 + 0.86 * floorPool) * shadow + ballRefl * 0.075;
      const flG = woodG * (0.06 + 0.78 * floorPool) * shadow + ballRefl * 0.028;
      const flB = woodB * (0.08 + 0.66 * floorPool) * shadow + ballRefl * 0.010;

      r = mix(r, flR, floorBlend);
      g = mix(g, flG, floorBlend);
      b = mix(b, flB, floorBlend);
    }

    // ---------- 2. Basketball 3D sphere intersection ----------
    const dx = px - BALL_CX;
    const dy = wy - BALL_CY;
    const r2 = dx * dx + dy * dy;
    const R2 = BALL_R * BALL_R;

    if (r2 < R2) {
      const nx0 = dx / BALL_R;
      const ny0 = dy / BALL_R;
      const nz0 = Math.sqrt(Math.max(0, 1.0 - nx0 * nx0 - ny0 * ny0));

      // Anti-aliased sphere limb edge
      const distLimb = Math.sqrt(r2);
      const edgeAA = 1.0 - sstep(BALL_R - 1.5 / W, BALL_R, distLimb);

      const [lx, ly, lz] = toBallLocal(nx0, ny0, nz0);
      const { h, chanEdge, peb } = evalBallHeight(lx, ly, lz);

      // Finite-difference tangent-space surface normal perturbation
      const eps = 0.0022;
      // Tangent basis perpendicular to N0 = (nx0, ny0, nz0)
      const t1 = norm3(nz0, 0, -nx0);
      const t2 = [
        ny0 * t1[2] - nz0 * t1[1],
        nz0 * t1[0] - nx0 * t1[2],
        nx0 * t1[1] - ny0 * t1[0],
      ];
      const [lx1, ly1, lz1] = toBallLocal(nx0 + t1[0] * eps, ny0 + t1[1] * eps, nz0 + t1[2] * eps);
      const [lx2, ly2, lz2] = toBallLocal(nx0 + t2[0] * eps, ny0 + t2[1] * eps, nz0 + t2[2] * eps);
      const dh1 = (evalBallHeight(lx1, ly1, lz1).h - h) / eps;
      const dh2 = (evalBallHeight(lx2, ly2, lz2).h - h) / eps;

      // Scale bump strength gently so pebbles & channel walls catch crisp specular light
      const bump = 0.022;
      const N = norm3(
        nx0 - (t1[0] * dh1 + t2[0] * dh2) * bump,
        ny0 - (t1[1] * dh1 + t2[1] * dh2) * bump,
        nz0 - (t1[2] * dh1 + t2[2] * dh2) * bump,
      );

      // Material albedo: rich cognac-orange pebbled leather vs matte black rubber channels
      const leatherVar = 0.88 + 0.24 * peb.bestHash;
      const wear = fbm(lx * 14 + 3.1, ly * 14 + lz * 14, 3);
      const leatherR = (0.44 + 0.10 * wear) * leatherVar;
      const leatherG = (0.115 + 0.035 * wear) * leatherVar;
      const leatherB = (0.018 + 0.008 * wear) * leatherVar;

      // Chalk dust slightly caught in the beveled channel edge & deep crevices
      const lipMask = Math.exp(-Math.pow((chanEdge - 0.38) / 0.18, 2));
      const chalkNoise = sstep(0.46, 0.76, fbm(lx * 24 + 5.2, ly * 24 + lz * 24, 3));
      const chalk = lipMask * chalkNoise * 0.42;

      const chanR = 0.014, chanG = 0.015, chanB = 0.018;
      let albR = mix(chanR, leatherR, chanEdge);
      let albG = mix(chanG, leatherG, chanEdge);
      let albB = mix(chanB, leatherB, chanEdge);

      albR = mix(albR, 0.42, chalk);
      albG = mix(albG, 0.41, chalk);
      albB = mix(albB, 0.40, chalk);

      // Ambient occlusion in channel trough and pebble valleys
      const chanAO = mix(0.28, 1.0, chanEdge);
      const pebAO = mix(0.76, 1.0, sstep(0.0, 0.45, peb.dome));
      const ao = chanAO * pebAO;

      // Key light (warm overhead arena spot)
      const ndlKey = Math.max(0, N[0] * KEY_L[0] + N[1] * KEY_L[1] + N[2] * KEY_L[2]);
      // Soft wrap diffuse for rich leather subsurface warmth
      const wrapKey = clamp((N[0] * KEY_L[0] + N[1] * KEY_L[1] + N[2] * KEY_L[2] + 0.22) / 1.22, 0, 1);

      // Cool back-left arena rim light
      const ndlRim = Math.max(0, N[0] * RIM_L[0] + N[1] * RIM_L[1] + N[2] * RIM_L[2]);
      const rimFres = Math.pow(1.0 - clamp(nz0, 0, 1), 2.4);

      // Warm hardwood bounce light from below
      const ndlBounce = Math.max(0, N[0] * BOUNCE_L[0] + N[1] * BOUNCE_L[1] + N[2] * BOUNCE_L[2]);

      let ballR = albR * (2.15 * ndlKey + 0.35 * Math.pow(wrapKey, 1.6) + 0.14 * ndlBounce + 0.018) * ao;
      let ballG = albG * (1.85 * ndlKey + 0.26 * Math.pow(wrapKey, 1.8) + 0.09 * ndlBounce + 0.018) * ao;
      let ballB = albB * (1.42 * ndlKey + 0.18 * Math.pow(wrapKey, 2.0) + 0.05 * ndlBounce + 0.025) * ao;

      // Cool blue rim glow along the upper-left edge
      const rimGlow = (0.35 * ndlRim + 0.85 * rimFres * sstep(-0.3, 0.5, -nx0 - ny0 * 0.4)) * ao;
      ballR += rimGlow * 0.16;
      ballG += rimGlow * 0.30;
      ballB += rimGlow * 0.52;

      // Specular highlights on pebble tops (leather sheen) & matte rubber channel
      const Hkey = norm3(KEY_L[0] + VIEW[0], KEY_L[1] + VIEW[1], KEY_L[2] + VIEW[2]);
      const ndhKey = Math.max(0, N[0] * Hkey[0] + N[1] * Hkey[1] + N[2] * Hkey[2]);
      const specPow = mix(18, 62, chanEdge);
      const specAmp = mix(0.06, 0.36, chanEdge) * (0.35 + 0.65 * peb.dome);
      const keySpec = Math.pow(ndhKey, specPow) * specAmp * ao;

      // Rim specular glints on left-side pebble crests
      const Hrim = norm3(RIM_L[0] + VIEW[0], RIM_L[1] + VIEW[1], RIM_L[2] + VIEW[2]);
      const ndhRim = Math.max(0, N[0] * Hrim[0] + N[1] * Hrim[1] + N[2] * Hrim[2]);
      const rimSpec = Math.pow(ndhRim, 36) * 0.28 * chanEdge * ao;

      ballR += keySpec * 1.15 + rimSpec * 0.45;
      ballG += keySpec * 0.92 + rimSpec * 0.68;
      ballB += keySpec * 0.64 + rimSpec * 1.05;

      r = mix(r, ballR, edgeAA);
      g = mix(g, ballG, edgeAA);
      b = mix(b, ballB, edgeAA);
    }

    // ---------- 3. Floating chalk dust motes in the spotlight beam ----------
    if (py > 0.16 && py < 0.76 && beamEnv > 0.22) {
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const mdx = px - m.x;
        const mdy = py - m.y;
        if (Math.abs(mdx) > m.rad * 2.5 || Math.abs(mdy) > m.rad * 2.5) continue;
        const d = Math.hypot(mdx, mdy * AR_H);
        if (d < m.rad * 2.2) {
          const w = Math.exp(-(d * d) / (m.rad * m.rad * 0.9)) * m.bright * beamEnv * 0.35;
          r += w * 1.15;
          g += w * 0.92;
          b += w * 0.65;
        }
      }
    }

    // ---------- 4. Clock & dock calm zones (phone lock screen ergonomics) ----------
    const topCalm = mix(0.62, 1.0, sstep(0.04, 0.25, py));
    const botCalm = mix(1.0, 0.38, sstep(0.84, 0.99, py));
    const zoneVig = topCalm * botCalm;
    const grain = (hash2(x, y) - 0.5) * 0.015;

    const idx = (y * W + x) * 3;
    buf[idx] = Math.max(0, r * zoneVig + grain);
    buf[idx + 1] = Math.max(0, g * zoneVig + grain);
    buf[idx + 2] = Math.max(0, b * zoneVig + grain);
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
  .blur(Math.max(2, Math.round(14 * S)))
  .png()
  .toBuffer();

await rawImg
  .composite([{ input: bloomBuf, blend: 'screen' }])
  .png({ compressionLevel: 6 })
  .toFile(out);

console.log('wrote', out, W, H);
