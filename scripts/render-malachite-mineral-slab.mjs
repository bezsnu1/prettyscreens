// Polished natural malachite mineral slab macro (desktop 3840x2160).
// Multi-centre botryoidal growth field (log-sum-exp smooth union of radial lobes with
// domain-warped fBm), multi-frequency mineral banding (emerald, jade, pine, obsidian-green,
// rare azurite-cobalt inclusions), radial fibrous needle chatoyancy (anisotropic silk sheen
// aligned to the growth gradient), glassy polished Fresnel softbox reflection, micro-polish
// relief normals, and subtle film grain.
// Usage: node scripts/render-malachite-mineral-slab.mjs out.png [scale]
import sharp from 'sharp';

const out = process.argv[2] || 'malachite.png';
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

// ---------- botryoidal growth centres ----------
const AR = W / H; // 1.7778
// Centres clustered mostly on right two-thirds so left third stays calmer/darker
const centres = [
  { x: 0.64 * AR, y: 0.48, w: 1.0, phase: 0.2 },
  { x: 0.78 * AR, y: 0.34, w: 0.85, phase: 1.4 },
  { x: 0.54 * AR, y: 0.68, w: 0.90, phase: 2.7 },
  { x: 0.86 * AR, y: 0.66, w: 0.80, phase: 0.9 },
  { x: 0.42 * AR, y: 0.36, w: 0.72, phase: 3.8 },
  { x: 0.30 * AR, y: 0.74, w: 0.65, phase: 4.5 },
  { x: 0.16 * AR, y: 0.46, w: 0.55, phase: 1.9 },
  { x: 0.94 * AR, y: 0.46, w: 0.75, phase: 5.1 },
  { x: 0.66 * AR, y: 0.84, w: 0.70, phase: 2.1 },
  { x: 0.50 * AR, y: 0.18, w: 0.68, phase: 3.1 },
];

// Smooth-min distance to botryoidal growth nuclei + radial angle for fibrous chatoyancy
function evalMalachite(px, py) {
  const warp1 = fbm(px * 2.8 + 1.1, py * 2.8 + 4.3, 4) - 0.5;
  const warp2 = fbm(px * 2.8 + 7.9, py * 2.8 + 2.2, 4) - 0.5;
  const wx = px + warp1 * 0.16;
  const wy = py + warp2 * 0.16;

  // Smooth minimum (smin) over botryoidal centres
  const k = 0.085;
  let sumExp = 0;
  let gradX = 0;
  let gradY = 0;
  let minD = 1e9;
  let nearestAngle = 0;

  for (let i = 0; i < centres.length; i++) {
    const c = centres[i];
    const dx = wx - c.x;
    const dy = wy - c.y;
    const d = Math.hypot(dx, dy) / c.w + 0.0001;
    const e = Math.exp(-d / k);
    sumExp += e;
    const invD = 1 / (d * c.w);
    gradX += e * dx * invD;
    gradY += e * dy * invD;
    if (d < minD) {
      minD = d;
      nearestAngle = Math.atan2(dy, dx);
    }
  }
  const sdist = -k * Math.log(sumExp + 1e-12);
  const gLen = Math.hypot(gradX, gradY) || 1;
  return {
    sdist,
    gx: gradX / gLen,
    gy: gradY / gLen,
    nearestAngle,
    wx,
    wy,
  };
}

// Malachite mineral colour ramp (in linear RGB)
function malachiteColour(t) {
  // t in [0..1]
  const stops = [
    [0.00, 0.002, 0.014, 0.008], // obsidian pine
    [0.20, 0.005, 0.055, 0.026], // deep forest
    [0.42, 0.010, 0.175, 0.078], // rich malachite
    [0.62, 0.022, 0.310, 0.135], // bright emerald
    [0.78, 0.068, 0.410, 0.185], // silky mint-jade (no white blowout)
    [0.88, 0.008, 0.115, 0.054], // dark band edge
    [1.00, 0.003, 0.020, 0.010], // obsidian band
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const u = (t - a[0]) / (b[0] - a[0]);
      return [mix(a[1], b[1], u), mix(a[2], b[2], u), mix(a[3], b[3], u)];
    }
  }
  return [0.004, 0.025, 0.014];
}

// ---------- lighting ----------
const KEY_L = norm3(0.55, -0.42, 0.72);
const FILL_L = norm3(-0.60, 0.25, 0.76);
const VIEW = [0, 0, 1];

const buf = new Float32Array(W * H * 3);

for (let y = 0; y < H; y++) {
  const py = y / H;
  for (let x = 0; x < W; x++) {
    const px = x / H; // [0..AR]

    const { sdist, gx, gy, wx, wy } = evalMalachite(px, py);

    // Multi-scale concentric mineral growth bands
    const fineWarp = (fbm(px * 16.0, py * 16.0, 3) - 0.5) * 0.025;
    const bandCoord = (sdist + fineWarp) * 14.5 + fbm(wx * 4.5, wy * 4.5, 3) * 1.1;
    // Periodic non-linear banding (sharp dark rings + broad emerald zones)
    const wave1 = (Math.sin(bandCoord * Math.PI * 2) * 0.5 + 0.5);
    const wave2 = (Math.sin(bandCoord * Math.PI * 6.0 + 1.2) * 0.5 + 0.5);
    const bandT = clamp(wave1 * 0.72 + wave2 * 0.28, 0, 1);

    let [mR, mG, mB] = malachiteColour(bandT);

    // Occasional deep azurite-cobalt mineral pocket near outer veins
    const azuriteMask = sstep(0.68, 0.86, fbm(wx * 5.2 + 9.4, wy * 5.2 + 3.1, 4))
      * sstep(0.25, 0.65, bandT);
    mR = mix(mR, 0.012, azuriteMask * 0.65);
    mG = mix(mG, 0.140, azuriteMask * 0.65);
    mB = mix(mB, 0.420, azuriteMask * 0.65);

    // Fibrous radial crystal needle texture (chatoyancy / silky luster)
    // High-frequency noise stretched perpendicular to growth gradient (gx, gy)
    const tx = -gy;
    const ty = gx;
    const uFib = (px * gx + py * gy) * 12.0;
    const vFib = (px * tx + py * ty) * 145.0;
    const fiber = fbm(uFib, vFib, 3);
    const chatoyancy = Math.pow(clamp(fiber * 1.15, 0, 1), 2.2);

    // Anisotropic sheen aligned to crystal needles when light hits perpendicular to fibre
    const hKey = norm3(KEY_L[0] + VIEW[0], KEY_L[1] + VIEW[1], KEY_L[2] + VIEW[2]);
    const fibreAlign = 1 - Math.abs(tx * hKey[0] + ty * hKey[1]);
    const silkSheen = Math.pow(clamp(fibreAlign, 0, 1), 5.0) * chatoyancy * 0.26;

    // Polished slab micro-normals (very subtle orange-peel & mineral pit relief)
    const micro = fbm(px * 65.0, py * 65.0, 3);
    const nx = (micro - 0.5) * 0.035 + (fiber - 0.5) * 0.045 * tx;
    const ny = (fbm(px * 65.0 + 4.1, py * 65.0 + 8.3, 3) - 0.5) * 0.035 + (fiber - 0.5) * 0.045 * ty;
    const N = norm3(nx, ny, 1.0);

    const ndlKey = Math.max(0, N[0] * KEY_L[0] + N[1] * KEY_L[1] + N[2] * KEY_L[2]);
    const ndlFill = Math.max(0, N[0] * FILL_L[0] + N[1] * FILL_L[1] + N[2] * FILL_L[2]);

    // Polished glassy lacquer-like specular reflection
    const ndhKey = Math.max(0, N[0] * hKey[0] + N[1] * hKey[1] + N[2] * hKey[2]);
    const glassSpec = Math.pow(ndhKey, 220) * 0.28 + Math.pow(ndhKey, 48) * 0.04;

    let r = mR * (0.24 + 1.15 * ndlKey + 0.38 * ndlFill) + silkSheen * (mR * 1.8 + 0.02) + glassSpec * 1.0;
    let g = mG * (0.24 + 1.15 * ndlKey + 0.40 * ndlFill) + silkSheen * (mG * 1.8 + 0.09) + glassSpec * 0.98;
    let b = mB * (0.24 + 1.08 * ndlKey + 0.46 * ndlFill) + silkSheen * (mB * 1.8 + 0.04) + glassSpec * 0.94;

    // Studio spotlight falloff: bright focal zone on right two-thirds, calm dark left third
    const focalDist = Math.hypot(px - 0.62 * AR, py - 0.50);
    const spot = 0.34 + 0.88 * Math.exp(-(focalDist * focalDist) / 0.55);
    const leftCalm = mix(0.55, 1.0, sstep(0.0, 0.48 * AR, px));
    const vig = spot * leftCalm;
    const grain = (hash2(x, y) - 0.5) * 0.014;

    const idx = (y * W + x) * 3;
    buf[idx] = Math.max(0, r * vig + grain);
    buf[idx + 1] = Math.max(0, g * vig + grain);
    buf[idx + 2] = Math.max(0, b * vig + grain);
  }
}

// ACES-like filmic tone map + sRGB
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
