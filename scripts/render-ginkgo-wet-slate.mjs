// Golden ginkgo biloba leaves on wet dark slate with raindrops (phone 1440x3120).
// Painter-layered fan-shaped ginkgo leaves (polar sector SDF with central cleft, curved petiole,
// radial fan veins, undulation height field, soft contact shadows on slate and lower leaves) +
// non-overlapping spherical ball-lens raindrops (magnified refraction of leaf/slate beneath,
// dark Fresnel rim, sun specular glint, silver TIR crescent, soft drop shadows).
// Usage: node scripts/render-ginkgo-wet-slate.mjs out.png [scale]
import sharp from 'sharp';

const out = process.argv[2] || 'ginkgo-slate.png';
const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S);
const H = Math.round(3120 * S);

// ---------- helpers ----------
let seed = 8821;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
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

// ---------- scene: ginkgo leaves (sorted back-to-front) ----------
// Coords in [0..1] x [0..H/W]
const AR_H = H / W; // ~2.1667
const LEAVES = [
  { cx: 0.24, cy: 0.72, r: 0.34, rot: -2.4, tint: 0.15, cleft: 0.16, span: 1.18 },
  { cx: 0.76, cy: 0.80, r: 0.36, rot: 2.2, tint: 0.35, cleft: 0.14, span: 1.22 },
  { cx: 0.70, cy: 1.48, r: 0.35, rot: 1.6, tint: 0.50, cleft: 0.15, span: 1.15 },
  { cx: 0.26, cy: 1.38, r: 0.33, rot: -1.5, tint: 0.25, cleft: 0.18, span: 1.20 },
  { cx: 0.56, cy: 1.02, r: 0.41, rot: 0.55, tint: 0.80, cleft: 0.17, span: 1.24 },
  { cx: 0.34, cy: 1.06, r: 0.38, rot: -0.75, tint: 0.65, cleft: 0.15, span: 1.20 },
  { cx: 0.50, cy: 1.24, r: 0.42, rot: -0.15, tint: 0.95, cleft: 0.18, span: 1.26 },
];

// Evaluate single ginkgo leaf in local coords (origin at stem base, +Y is leaf axis)
function evalLeaf(leaf, u, v) {
  const dx = u - leaf.cx;
  const dy = v - leaf.cy;
  const cs = Math.cos(-leaf.rot);
  const sn = Math.sin(-leaf.rot);
  const lx = dx * cs - dy * sn;
  const ly = dx * sn + dy * cs;

  // Quick bounding check
  const dist = Math.hypot(lx, ly);
  if (dist > leaf.r * 1.35) return null;

  const ang = Math.atan2(lx, ly); // 0 along +Y, [-PI..PI]
  const absAng = Math.abs(ang);

  // Fan blade: |ang| < span, r from 0.04*R to outer margin
  const wavyMargin = 1.0 + 0.024 * Math.sin(ang * 12.0 + leaf.tint * 6.0)
    + 0.014 * Math.sin(ang * 25.0);
  const cleftDip = leaf.cleft * Math.exp(-(ang * ang) / 0.024);
  const outerR = leaf.r * (wavyMargin - cleftDip);
  const innerR = leaf.r * 0.03;

  // Signed distance to fan sector (slightly curved side edges)
  const dRad = Math.max(dist - outerR, innerR - dist);
  const sideCurve = leaf.span * (0.85 + 0.15 * clamp(dist / leaf.r, 0, 1));
  const dAng = (absAng - sideCurve) * dist;
  const fanSdf = Math.max(dRad, dAng);

  // Curved petiole (stem) extending in -Y from the base
  const stemCurve = Math.sin(ly * 9.0) * 0.010 * clamp(-ly / (leaf.r * 0.4), 0, 1);
  const stemDist = Math.abs(lx - stemCurve) - 0.006 * mix(1.0, 0.55, clamp(-ly / (leaf.r * 0.45), 0, 1));
  const stemSdf = Math.max(stemDist, Math.max(-ly - leaf.r * 0.42, ly - innerR * 1.2));

  const sdf = Math.min(fanSdf, stemSdf);
  if (sdf > 0.045) return null; // outside even shadow margin

  // Radial vein pattern
  const veinFreq = 46.0;
  const veinPhase = ang * veinFreq + Math.sin(dist * 18.0) * 0.35;
  const vein = Math.pow(Math.abs(Math.sin(veinPhase)), 0.35);
  // Subtle fan pleat undulation
  const pleat = Math.sin(ang * 8.0 + leaf.tint * 3.0) * 0.5 + 0.5;

  return {
    sdf,
    distN: clamp(dist / leaf.r, 0, 1),
    angN: clamp(absAng / leaf.span, 0, 1),
    vein,
    pleat,
    lx,
    ly,
  };
}

// ---------- raindrops (spatial grid, non-overlapping) ----------
const DROPS = [];
for (let attempt = 0; attempt < 900 && DROPS.length < 115; attempt++) {
  const u = 0.07 + rnd() * 0.86;
  const py = 0.24 + rnd() * 0.60; // keep clock & dock calm
  const v = py * AR_H;
  const r = 0.009 + Math.pow(rnd(), 2.2) * 0.026;
  let ok = true;
  for (let i = 0; i < DROPS.length; i++) {
    const d = DROPS[i];
    if (Math.hypot(u - d.u, v - d.v) < r + d.r + 0.008) {
      ok = false;
      break;
    }
  }
  if (ok) DROPS.push({ u, v, r });
}

// ---------- lighting ----------
const SUN_L = norm3(0.55, -0.45, 0.70);
const SKY_L = norm3(-0.40, -0.35, 0.85);
const VIEW = [0, 0, 1];

// Sample underlying scene colour (slate + layered leaves) at (u, v)
function sampleScene(u, v) {
  // Wet volcanic slate base
  const slateLayer = fbm(u * 3.8 + 1.4, v * 3.8 + 2.7, 5);
  const slateMicro = fbm(u * 26.0, v * 26.0, 3);
  const dampPool = sstep(0.42, 0.68, fbm(u * 2.4 + 5.1, v * 2.4 + 3.9, 3));

  const snx = (slateLayer - 0.5) * 0.22 + (slateMicro - 0.5) * 0.14;
  const sny = (fbm(u * 3.8 + 8.1, v * 3.8 + 6.2, 4) - 0.5) * 0.22;
  const Ns = norm3(snx, sny, 1.0);

  const ndlS = Math.max(0, Ns[0] * SUN_L[0] + Ns[1] * SUN_L[1] + Ns[2] * SUN_L[2]);
  const ndlK = Math.max(0, Ns[0] * SKY_L[0] + Ns[1] * SKY_L[1] + Ns[2] * SKY_L[2]);
  const Hs = norm3(SUN_L[0] + VIEW[0], SUN_L[1] + VIEW[1], SUN_L[2] + VIEW[2]);
  const ndhS = Math.max(0, Ns[0] * Hs[0] + Ns[1] * Hs[1] + Ns[2] * Hs[2]);
  const wetSpec = Math.pow(ndhS, mix(32, 130, dampPool)) * mix(0.06, 0.34, dampPool);

  const slateAlb = mix(0.024, 0.009, dampPool) * (0.8 + 0.4 * slateLayer);
  let r = slateAlb * 0.72 * (0.22 + 1.1 * ndlS + 0.5 * ndlK) + wetSpec * 0.75;
  let g = slateAlb * 0.96 * (0.24 + 1.05 * ndlS + 0.6 * ndlK) + wetSpec * 0.85;
  let b = slateAlb * 1.28 * (0.28 + 0.95 * ndlS + 0.78 * ndlK) + wetSpec * 0.98;

  // Painter-layer ginkgo leaves
  for (let i = 0; i < LEAVES.length; i++) {
    const leaf = LEAVES[i];
    // Offset slightly toward shadow direction (-SUN_L) for soft contact shadow
    const shEval = evalLeaf(leaf, u - 0.014, v + 0.016);
    if (shEval && shEval.sdf < 0.032) {
      const shMask = 1 - sstep(-0.004, 0.032, shEval.sdf);
      const shDark = 1 - 0.72 * shMask;
      r *= shDark;
      g *= shDark;
      b *= shDark;
    }

    const ev = evalLeaf(leaf, u, v);
    if (!ev || ev.sdf > 0.002) continue;

    const alpha = 1 - sstep(-0.002, 0.002, ev.sdf);

    // Ginkgo gold-to-amber palette (linear RGB, tuned to avoid white blowout)
    const edgeWarm = sstep(0.62, 1.0, ev.distN);
    const baseGold = [
      mix(0.24, 0.38, leaf.tint),
      mix(0.14, 0.23, leaf.tint),
      mix(0.003, 0.008, leaf.tint),
    ];
    const rimAmber = [0.34, 0.09, 0.003];
    const veinDark = 0.76 + 0.24 * ev.vein;

    let lR = mix(baseGold[0], rimAmber[0], edgeWarm * 0.55) * veinDark;
    let lG = mix(baseGold[1], rimAmber[1], edgeWarm * 0.55) * veinDark;
    let lB = mix(baseGold[2], rimAmber[2], edgeWarm * 0.55) * veinDark;

    // Leaf surface normal from veins + fan pleating
    const lnx = (ev.pleat - 0.5) * 0.22 + (ev.vein - 0.5) * 0.18;
    const lny = (ev.distN - 0.5) * 0.14;
    const Nl = norm3(lnx, lny, 1.0);

    const ndlLS = Math.max(0, Nl[0] * SUN_L[0] + Nl[1] * SUN_L[1] + Nl[2] * SUN_L[2]);
    const ndlLK = Math.max(0, Nl[0] * SKY_L[0] + Nl[1] * SKY_L[1] + Nl[2] * SKY_L[2]);
    const Hl = norm3(SUN_L[0] + VIEW[0], SUN_L[1] + VIEW[1], SUN_L[2] + VIEW[2]);
    const ndhL = Math.max(0, Nl[0] * Hl[0] + Nl[1] * Hl[1] + Nl[2] * Hl[2]);
    const waxySpec = Math.pow(ndhL, 58) * 0.065;

    // Subsurface warm glow
    const sss = 0.14;
    const shadedR = lR * (0.18 + sss + 1.05 * ndlLS + 0.30 * ndlLK) + waxySpec * 1.0;
    const shadedG = lG * (0.18 + sss * 0.75 + 0.98 * ndlLS + 0.32 * ndlLK) + waxySpec * 0.88;
    const shadedB = lB * (0.18 + sss * 0.15 + 0.80 * ndlLS + 0.38 * ndlLK) + waxySpec * 0.62;

    r = mix(r, shadedR, alpha);
    g = mix(g, shadedG, alpha);
    b = mix(b, shadedB, alpha);
  }

  return [r, g, b];
}

// ---------- render buffer ----------
const buf = new Float32Array(W * H * 3);

for (let y = 0; y < H; y++) {
  const py = y / H;
  const v = y / W;
  for (let x = 0; x < W; x++) {
    const u = x / W;

    let [r, g, b] = sampleScene(u, v);

    // Raindrops pass (ball-lens refraction + shadow + caustic + Fresnel highlight)
    for (let i = 0; i < DROPS.length; i++) {
      const d = DROPS[i];
      const dx = u - d.u;
      const dy = v - d.v;
      const dist2 = dx * dx + dy * dy;
      if (dist2 > (d.r * 1.7) * (d.r * 1.7)) continue;

      // Drop shadow + focused caustic crescent
      const sdx = u - (d.u - d.r * 0.28);
      const sdy = v - (d.v + d.r * 0.30);
      const sdist = Math.hypot(sdx, sdy);
      if (sdist < d.r * 1.25 && dist2 > d.r * d.r) {
        const sh = 1 - 0.55 * Math.exp(-Math.pow(sdist / (d.r * 0.95), 2));
        const caustic = Math.exp(-Math.pow((sdist - d.r * 0.42) / (d.r * 0.22), 2)) * 0.35;
        r = r * sh + caustic * 0.8;
        g = g * sh + caustic * 0.65;
        b = b * sh + caustic * 0.25;
      }

      if (dist2 < d.r * d.r) {
        const nx = dx / d.r;
        const ny = dy / d.r;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        // Inverted magnified refraction lookup
        const refU = d.u - nx * d.r * 0.55;
        const refV = d.v - ny * d.r * 0.55;
        let [rr, rg, rb] = sampleScene(refU, refV);

        // Dark Fresnel rim + silver TIR crescent opposite sun
        const fres = 0.04 + 0.96 * Math.pow(1 - nz, 4);
        const rimDark = 1 - 0.68 * Math.pow(1 - nz, 2.2);
        const NdL = nx * SUN_L[0] + ny * SUN_L[1] + nz * SUN_L[2];
        const tir = Math.pow(clamp(-NdL, 0, 1), 2.5) * (1 - nz) * 0.85;

        const Hd = norm3(SUN_L[0] + VIEW[0], SUN_L[1] + VIEW[1], SUN_L[2] + VIEW[2]);
        const spec = Math.pow(Math.max(0, nx * Hd[0] + ny * Hd[1] + nz * Hd[2]), 180) * 2.2;

        const edgeAA = sstep(d.r, d.r * 0.94, Math.sqrt(dist2));
        const dropR = rr * rimDark * (1 - fres * 0.3) + tir * 0.9 + spec * 1.0;
        const dropG = rg * rimDark * (1 - fres * 0.3) + tir * 0.92 + spec * 0.96;
        const dropB = rb * rimDark * (1 - fres * 0.3) + tir * 1.0 + spec * 0.88;

        r = mix(r, dropR, edgeAA);
        g = mix(g, dropG, edgeAA);
        b = mix(b, dropB, edgeAA);
        break;
      }
    }

    // Calm dark top quarter (clock) & bottom 12% (dock)
    const topCalm = mix(0.45, 1.0, sstep(0.02, 0.26, py));
    const botCalm = mix(1.0, 0.50, sstep(0.86, 1.0, py));
    const vig = topCalm * botCalm;
    const grain = (hash2(x, y) - 0.5) * 0.015;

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
  .threshold(210)
  .blur(Math.max(2, Math.round(14 * S)))
  .png()
  .toBuffer();

await rawImg
  .composite([{ input: bloomBuf, blend: 'screen' }])
  .png({ compressionLevel: 6 })
  .toFile(out);

console.log('wrote', out, W, H);
