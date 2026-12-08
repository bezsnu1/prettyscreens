// Kintsugi black ceramic & 24k gold lacquer seams macro (desktop 3840x2160).
// Domain-warped shard fracture network on a wheel-thrown glazed stoneware vessel,
// per-shard micro-tilt and bevelled edges, finite-difference glaze & turning-ring normals,
// raised 24k gold urushi lacquer seams with brushed metallic anisotropy, softbox reflection,
// shallow depth-of-field blur, and subtle film grain.
// Usage: node scripts/render-kintsugi-ceramic-gold.mjs out.png [scale]
import sharp from 'sharp';

const out = process.argv[2] || 'kintsugi.png';
const S = Number(process.argv[3] || 1);
const W = Math.round(3840 * S);
const H = Math.round(2160 * S);

// ---------- helpers ----------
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
function fbm(x, y, oct = 5) {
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

// ---------- scene geometry ----------
// Main kintsugi impact hub on the right-thirds point, keeping left third calm for desktop icons.
const HUB_X = 0.63;
const HUB_Y = 0.50;

// Seeded Voronoi shards around the plate surface in normalized [0..W/H, 0..1] coords
const AR = W / H;
const shards = [];
let rng = 4219;
const rnd = () => ((rng = (rng * 1664525 + 1013904223) >>> 0) / 4294967296);

// Place a cluster of organic shards near the impact hub, plus larger shards outward
for (let i = 0; i < 28; i++) {
  const ang = (i / 28) * Math.PI * 2 + (rnd() - 0.5) * 0.25;
  const ring = i < 7 ? 0.11 + rnd() * 0.12 : i < 17 ? 0.28 + rnd() * 0.18 : 0.55 + rnd() * 0.35;
  const sx = HUB_X * AR + Math.cos(ang) * ring * 1.15;
  const sy = HUB_Y + Math.sin(ang) * ring * 0.85;
  shards.push({
    x: sx,
    y: sy,
    h: (rnd() - 0.5) * 0.012,
    tx: (rnd() - 0.5) * 0.032,
    ty: (rnd() - 0.5) * 0.032,
    tone: (rnd() - 0.5) * 0.025,
    isFocal: ring < 0.55,
  });
}
// Anchor shard right at the hub
shards.push({
  x: HUB_X * AR + 0.03,
  y: HUB_Y - 0.02,
  h: 0.004,
  tx: 0.015,
  ty: -0.012,
  tone: 0.01,
  isFocal: true,
});

// Evaluate domain-warped Voronoi for (px, py) in [0..AR, 0..1]
function evalShard(px, py) {
  // Organic fracture wobble
  const wx = px + (fbm(px * 4.5 + 1.3, py * 4.5 + 2.7, 4) - 0.5) * 0.075
                + (fbm(px * 18.0, py * 18.0, 3) - 0.5) * 0.014;
  const wy = py + (fbm(px * 4.5 + 8.1, py * 4.5 + 5.4, 4) - 0.5) * 0.075
                + (fbm(px * 18.0 + 3.2, py * 18.0 + 7.1, 3) - 0.5) * 0.014;

  let d1 = 1e9, d2 = 1e9;
  let id1 = 0, id2 = 0;
  for (let i = 0; i < shards.length; i++) {
    const s = shards[i];
    const dx = wx - s.x;
    const dy = wy - s.y;
    const d2sq = dx * dx + dy * dy;
    if (d2sq < d1) {
      d2 = d1; id2 = id1;
      d1 = d2sq; id1 = i;
    } else if (d2sq < d2) {
      d2 = d2sq; id2 = i;
    }
  }
  const s1 = shards[id1];
  const s2 = shards[id2];
  const sep = Math.hypot(s2.x - s1.x, s2.y - s1.y) || 1;
  // Exact perpendicular distance to the Voronoi bisector (eliminates blobby junctions)
  const edgeDist = (d2 - d1) / (2 * sep);
  return { edgeDist, id1, id2, wx, wy };
}

// ---------- lighting ----------
// Warm grazing studio key light from upper-right, cool fill from upper-left
const KEY_L = norm3(0.58, -0.45, 0.68);
const FILL_L = norm3(-0.70, -0.35, 0.62);
const VIEW = [0, 0, 1];

// Render buffer (linear float RGB)
const buf = new Float32Array(W * H * 3);

// Plate centre (subtle curved dish profile, centre slightly right of middle)
const PLATE_CX = 0.58 * AR;
const PLATE_CY = 0.52;

for (let y = 0; y < H; y++) {
  const py = y / H;
  for (let x = 0; x < W; x++) {
    const px = (x / H); // [0..AR]

    // Ceramic dish curvature + wheel-thrown concentric rings
    const rx = px - PLATE_CX;
    const ry = py - PLATE_CY;
    const rad = Math.hypot(rx, ry);
    const dishSlopeX = rx * 0.18;
    const dishSlopeY = ry * 0.18;

    // Concentric turning grooves
    const ringPhase = rad * 135.0 + fbm(px * 8, py * 8, 2) * 1.4;
    const ringVal = Math.sin(ringPhase) * 0.5 + Math.sin(ringPhase * 2.3) * 0.2;

    // Shard evaluation
    const { edgeDist, id1 } = evalShard(px, py);
    const sh = shards[id1];

    // Gold seam width varies naturally (thicker near hub, tapering outward)
    const hubDist = Math.hypot(px - HUB_X * AR, py - HUB_Y);
    const seamWidth = mix(0.0085, 0.0038, sstep(0.05, 0.85, hubDist))
      * (0.85 + 0.35 * fbm(px * 14.0, py * 14.0, 3));

    // Fade out far-left cracks so left third stays calm & uncluttered
    const leftCalm = sstep(0.16 * AR, 0.40 * AR, px);
    const effectiveEdge = edgeDist / Math.max(0.22, leftCalm);

    // Gold seam mask & raised bead profile
    const goldMask = 1 - sstep(seamWidth * 0.70, seamWidth * 1.15, effectiveEdge);
    const beadT = clamp(1 - effectiveEdge / (seamWidth * 1.05), 0, 1);
    const beadHeight = Math.sqrt(Math.max(0, 1 - (1 - beadT) * (1 - beadT))) * 0.018;

    // Secondary fine gold-dusted hairline cracks near hub
    const hairlineMask = (1 - sstep(seamWidth * 1.15, seamWidth * 1.9, effectiveEdge))
      * sstep(0.52, 0.78, fbm(px * 26, py * 26, 3))
      * (1 - sstep(0.15, 0.65, hubDist));

    // Glaze micro-texture & mineral flecks
    const glazeN = fbm(px * 22.0, py * 22.0, 4);
    const microN = fbm(px * 95.0, py * 95.0, 3);
    const fineGrain = (hash2(x, y) - 0.5) * 0.018;

    // Approximate surface normal via analytic derivatives + micro perturbations
    const ringSlope = Math.cos(ringPhase) * 0.022;
    const rLen = rad || 1;
    let nx = -dishSlopeX - sh.tx - (rx / rLen) * ringSlope + (glazeN - 0.5) * 0.06 + (microN - 0.5) * 0.04;
    let ny = -dishSlopeY - sh.ty - (ry / rLen) * ringSlope + (fbm(px * 22 + 5.2, py * 22 + 1.7, 3) - 0.5) * 0.06;
    let nz = 1.0;

    // Gold bead normal tilts smoothly away from the crack centreline
    if (goldMask > 0.01) {
      // Finite-difference normal of the edge distance field
      const eps = 0.0012;
      const ex = evalShard(px + eps, py).edgeDist - evalShard(px - eps, py).edgeDist;
      const ey = evalShard(px, py + eps).edgeDist - evalShard(px, py - eps).edgeDist;
      const gLen = Math.hypot(ex, ey) || 1;
      const gx = ex / gLen;
      const gy = ey / gLen;
      const brush = (fbm(px * 120, py * 120, 2) - 0.5) * 0.14;
      const beadTilt = (1 - beadT) * 0.55;
      nx = mix(nx, -gx * beadTilt + brush, goldMask);
      ny = mix(ny, -gy * beadTilt + brush * 0.7, goldMask);
    }

    const N = norm3(nx, ny, nz);

    // Ceramic base albedo: deep midnight-indigo / iron-black tenmoku glaze with cobalt-teal mottling
    const mineral = sstep(0.54, 0.84, fbm(px * 10.0 + 3.1, py * 10.0 + 9.4, 4));
    let cR = 0.022 + sh.tone * 0.25 + mineral * 0.014 + ringVal * 0.003;
    let cG = 0.032 + sh.tone * 0.25 + mineral * 0.036 + ringVal * 0.004;
    let cB = 0.056 + sh.tone * 0.25 + mineral * 0.072 + ringVal * 0.007;

    // Ceramic lighting (diffuse + glossy glaze specular + Fresnel softbox)
    const ndlKey = Math.max(0, N[0] * KEY_L[0] + N[1] * KEY_L[1] + N[2] * KEY_L[2]);
    const ndlFill = Math.max(0, N[0] * FILL_L[0] + N[1] * FILL_L[1] + N[2] * FILL_L[2]);

    const Hk = norm3(KEY_L[0] + VIEW[0], KEY_L[1] + VIEW[1], KEY_L[2] + VIEW[2]);
    const ndhKey = Math.max(0, N[0] * Hk[0] + N[1] * Hk[1] + N[2] * Hk[2]);
    const specCer = Math.pow(ndhKey, 54) * 0.22 + Math.pow(ndhKey, 180) * 0.36;

    const fres = 0.04 + 0.96 * Math.pow(1 - clamp(N[2], 0, 1), 5);
    const cerR = cR * (0.30 + 1.35 * ndlKey + 0.45 * ndlFill) + specCer * 1.05 * (1 + fres * 2);
    const cerG = cG * (0.30 + 1.28 * ndlKey + 0.55 * ndlFill) + specCer * 0.96 * (1 + fres * 2);
    const cerB = cB * (0.30 + 1.18 * ndlKey + 0.72 * ndlFill) + specCer * 0.90 * (1 + fres * 2);

    // 24k Gold lacquer shading (rich warm metallic specular + crimson-urushi under-glow at seam edge)
    const goldBase = [1.0, 0.70, 0.16];
    const goldShadow = [0.46, 0.22, 0.02];
    const specGoldWide = Math.pow(ndhKey, 20) * 1.15;
    const specGoldSharp = Math.pow(ndhKey, 140) * 2.1;
    const Hf = norm3(FILL_L[0] + VIEW[0], FILL_L[1] + VIEW[1], FILL_L[2] + VIEW[2]);
    const ndhFill = Math.max(0, N[0] * Hf[0] + N[1] * Hf[1] + N[2] * Hf[2]);
    const specGoldFill = Math.pow(ndhFill, 26) * 0.30;

    // Gold rim glow along the raised bead crest
    const crestGlow = Math.pow(beadT, 1.4) * 0.22;
    const gR = goldShadow[0] * (0.38 + 0.85 * ndlKey) + goldBase[0] * (specGoldWide + crestGlow) + 1.0 * specGoldSharp + 0.45 * specGoldFill;
    const gG = goldShadow[1] * (0.38 + 0.85 * ndlKey) + goldBase[1] * (specGoldWide + crestGlow) + 0.82 * specGoldSharp + 0.42 * specGoldFill;
    const gB = goldShadow[2] * (0.38 + 0.85 * ndlKey) + goldBase[2] * (specGoldWide + crestGlow) + 0.38 * specGoldSharp + 0.35 * specGoldFill;

    const totalGold = clamp(goldMask + hairlineMask * 0.65, 0, 1);

    // Dark contact shadow right along the gold seam edge on the ceramic
    const seamShadow = 1 - 0.45 * (1 - sstep(seamWidth * 0.9, seamWidth * 2.2, effectiveEdge)) * (1 - goldMask);

    let r = mix(cerR * seamShadow, gR, totalGold);
    let g = mix(cerG * seamShadow, gG, totalGold);
    let b = mix(cerB * seamShadow, gB, totalGold);

    // Warm studio spotlight falloff centred near the hub, keeping left third deep & calm
    const spot = 0.26 + 0.92 * Math.exp(-(hubDist * hubDist) / 0.42);
    const leftVignette = mix(0.58, 1.0, sstep(0.0, 0.52 * AR, px));
    const vig = spot * leftVignette;

    r = r * vig + fineGrain * (1 - totalGold * 0.5);
    g = g * vig + fineGrain * (1 - totalGold * 0.5);
    b = b * vig + fineGrain * (1 - totalGold * 0.5);

    const idx = (y * W + x) * 3;
    buf[idx] = Math.max(0, r);
    buf[idx + 1] = Math.max(0, g);
    buf[idx + 2] = Math.max(0, b);
  }
}

// ACES-like filmic tone map + sRGB conversion
const rgb8 = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H * 3; i++) {
  const x = buf[i];
  const mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  const srgb = Math.pow(clamp(mapped, 0, 1), 1 / 2.2);
  rgb8[i] = Math.round(srgb * 255);
}

// Subtle optical bloom on gold highlights using sharp
const rawImg = sharp(rgb8, { raw: { width: W, height: H, channels: 3 } });
const bloomBuf = await rawImg
  .clone()
  .threshold(195)
  .blur(Math.max(2, Math.round(18 * S)))
  .png()
  .toBuffer();

await rawImg
  .composite([{ input: bloomBuf, blend: 'screen' }])
  .png({ compressionLevel: 6 })
  .toFile(out);

console.log('wrote', out, W, H);
