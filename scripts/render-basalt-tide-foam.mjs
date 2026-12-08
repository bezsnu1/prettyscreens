// Aerial hexagonal basalt columns with turquoise tide & lacy sea foam (phone 1440x3120).
// Jittered hexagonal-lattice Voronoi columns with stepped heights, bevelled rims,
// volcanic micro-pitting normals, wet-to-dry roughness transition, Beer-Lambert turquoise-emerald
// water absorption over submerged columns, refracted caustic glints, and multi-scale cellular
// sea foam along the surging wave front and column crevices.
// Usage: node scripts/render-basalt-tide-foam.mjs out.png [scale]
import sharp from 'sharp';

const out = process.argv[2] || 'basalt-tide.png';
const S = Number(process.argv[3] || 1);
const W = Math.round(1440 * S);
const H = Math.round(3120 * S);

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

// ---------- hexagonal Voronoi basalt lattice ----------
const SQ3 = Math.sqrt(3);
const CELL_SCALE = 8.6; // ~8-9 columns across width

function hexCell(u, v) {
  // Convert (u, v) into staggered hex grid space
  const gu = u * CELL_SCALE;
  const gv = v * CELL_SCALE;
  const row0 = Math.floor(gv / (SQ3 * 0.5));
  const col0 = Math.floor(gu);

  let d1 = 1e9, d2 = 1e9;
  let bestCx = 0, bestCy = 0, bestHash = 0;
  let secCx = 0, secCy = 0;

  for (let dr = -2; dr <= 2; dr++) {
    const r = row0 + dr;
    const offset = (r & 1) * 0.5;
    for (let dc = -2; dc <= 2; dc++) {
      const c = col0 + dc;
      const jx = (hash2(c * 17 + 3, r * 31 + 7) - 0.5) * 0.36;
      const jy = (hash2(c * 29 + 11, r * 13 + 5) - 0.5) * 0.36;
      const cx = c + offset + 0.5 + jx;
      const cy = (r + 0.5) * (SQ3 * 0.5) + jy;
      const dx = gu - cx;
      const dy = gv - cy;
      const distSq = dx * dx + dy * dy;
      if (distSq < d1) {
        d2 = d1; secCx = bestCx; secCy = bestCy;
        d1 = distSq; bestCx = cx; bestCy = cy;
        bestHash = hash2(c * 43 + 1, r * 59 + 9);
      } else if (distSq < d2) {
        d2 = distSq; secCx = cx; secCy = cy;
      }
    }
  }
  const sep = Math.hypot(secCx - bestCx, secCy - bestCy) || 1;
  const edgeDist = (d2 - d1) / (2 * sep);
  return { edgeDist, bestHash, cx: bestCx / CELL_SCALE, cy: bestCy / CELL_SCALE };
}

// ---------- lighting ----------
const SUN_L = norm3(0.62, -0.32, 0.71);
const SKY_L = norm3(-0.45, -0.30, 0.84);
const VIEW = [0, 0, 1];

const buf = new Float32Array(W * H * 3);
const AR_H = H / W; // ~2.1667

for (let y = 0; y < H; y++) {
  const py = y / H; // 0..1
  const v = (y / W); // 0..2.1667
  for (let x = 0; x < W; x++) {
    const u = x / W; // 0..1

    // Slight organic warp for natural geological fracture
    const warpX = (fbm(u * 4.0 + 1.2, v * 4.0 + 3.4, 3) - 0.5) * 0.018;
    const warpY = (fbm(u * 4.0 + 7.1, v * 4.0 + 2.8, 3) - 0.5) * 0.018;

    const { edgeDist, bestHash, cx, cy } = hexCell(u + warpX, v + warpY);

    // Macro terrain slope:
    // Top quarter is deeper dark ocean water (calm for clock);
    // Middle-right & lower-middle rises into stepped basalt columns;
    // Bottom 12% drops into dark wet basalt/tide for dock calm.
    const macroSlope = sstep(0.12, 0.72, py) * 0.62 + sstep(0.10, 0.92, u) * 0.32
      - sstep(0.84, 1.0, py) * 0.24;
    const ridgeNoise = fbm(cx * 2.1 + 4.1, cy * 2.1 + 1.7, 3) * 0.36;
    const colBaseH = macroSlope + ridgeNoise + (bestHash - 0.5) * 0.32;

    // Column bevel & crevice drop
    const creviceW = 0.042;
    const bevel = sstep(0.0, creviceW * 2.0, edgeDist);
    const microPit = fbm(u * 42.0, v * 42.0, 4);
    const fineRock = fbm(u * 120.0, v * 120.0, 3);
    const colH = colBaseH - (1 - bevel) * 0.24 + (microPit - 0.5) * 0.028;

    // Surging tide water level with curved wave front
    const waveFront = 0.54
      + Math.sin(u * 4.0 + 0.5) * 0.07
      + (fbm(u * 5.2 + 2.1, v * 5.2 + 8.3, 4) - 0.5) * 0.14;
    const waterDepth = waveFront - colH; // > 0 means submerged

    // Approximate column surface normal
    const eps = 0.0025;
    const bX = sstep(0.0, creviceW * 2.0, hexCell(u + warpX + eps, v + warpY).edgeDist)
             - sstep(0.0, creviceW * 2.0, hexCell(u + warpX - eps, v + warpY).edgeDist);
    const bY = sstep(0.0, creviceW * 2.0, hexCell(u + warpX, v + warpY + eps).edgeDist)
             - sstep(0.0, creviceW * 2.0, hexCell(u + warpX, v + warpY - eps).edgeDist);
    const tiltX = (hash2(Math.round(cx * 100), Math.round(cy * 100)) - 0.5) * 0.18;
    const tiltY = (hash2(Math.round(cy * 100), Math.round(cx * 100)) - 0.5) * 0.18;

    const rnx = -bX * 0.75 - tiltX + (microPit - 0.5) * 0.32 + (fineRock - 0.5) * 0.20;
    const rny = -bY * 0.75 - tiltY + (fbm(u * 42 + 4.3, v * 42 + 9.1, 3) - 0.5) * 0.32;
    const Nrock = norm3(rnx, rny, 1.0);

    // Wetness zone: stone up to 0.16 above waterDepth=0 is dark & wet with specular sheen
    const wetness = 1 - sstep(-0.16, 0.03, -waterDepth);

    // Basalt rock albedo: deep volcanic charcoal-obsidian, near-black when wet
    const rockVar = 0.75 + 0.5 * bestHash;
    const dryAlbedo = [0.028 * rockVar, 0.031 * rockVar, 0.038 * rockVar];
    const wetAlbedo = [0.007 * rockVar, 0.010 * rockVar, 0.014 * rockVar];
    const rAlb = [
      mix(dryAlbedo[0], wetAlbedo[0], wetness),
      mix(dryAlbedo[1], wetAlbedo[1], wetness),
      mix(dryAlbedo[2], wetAlbedo[2], wetness),
    ];

    const ndlSun = Math.max(0, Nrock[0] * SUN_L[0] + Nrock[1] * SUN_L[1] + Nrock[2] * SUN_L[2]);
    const ndlSky = Math.max(0, Nrock[0] * SKY_L[0] + Nrock[1] * SKY_L[1] + Nrock[2] * SKY_L[2]);
    const Hsun = norm3(SUN_L[0] + VIEW[0], SUN_L[1] + VIEW[1], SUN_L[2] + VIEW[2]);
    const ndhSun = Math.max(0, Nrock[0] * Hsun[0] + Nrock[1] * Hsun[1] + Nrock[2] * Hsun[2]);

    const specPow = mix(18, 120, wetness);
    const specAmp = mix(0.03, 0.52, wetness);
    const rockSpec = Math.pow(ndhSun, specPow) * specAmp;

    // Deep crevice ambient occlusion
    const ao = mix(0.10, 1.0, bevel);

    let rockR = rAlb[0] * (0.18 + 1.35 * ndlSun + 0.45 * ndlSky) * ao + rockSpec * 1.0 * bevel * ao;
    let rockG = rAlb[1] * (0.18 + 1.25 * ndlSun + 0.58 * ndlSky) * ao + rockSpec * 0.90 * bevel * ao;
    let rockB = rAlb[2] * (0.18 + 1.10 * ndlSun + 0.85 * ndlSky) * ao + rockSpec * 0.78 * bevel * ao;

    let r = rockR, g = rockG, b = rockB;

    if (waterDepth > 0) {
      // Submerged basalt + Beer-Lambert turquoise-emerald water absorption
      const d = waterDepth;
      // Water surface ripple normals
      const wnx = (fbm(u * 14.0 + 1.1, v * 14.0 + 2.3, 4) - 0.5) * 0.35;
      const wny = (fbm(u * 14.0 + 6.7, v * 14.0 + 4.9, 4) - 0.5) * 0.35;
      const Nwat = norm3(wnx, wny, 1.0);

      // Caustic sparkles on shallow submerged columns
      const caust = Math.pow(clamp(1 - Math.abs(fbm(u * 20, v * 20, 3) - 0.5) * 8, 0, 1), 2)
        * Math.exp(-d * 4.5) * 0.55;

      // Beer-Lambert transmission (red absorbed fast, cyan/emerald penetrates deeper)
      const trR = Math.exp(-d * 9.5);
      const trG = Math.exp(-d * 2.4);
      const trB = Math.exp(-d * 2.1);

      // In-scattered turquoise-emerald water body colour (richer deep teal)
      const scatter = 1 - Math.exp(-d * 4.2);
      const waterBody = [0.006, 0.34, 0.40];

      const subR = (rockR + caust) * trR + waterBody[0] * scatter;
      const subG = (rockG + caust * 1.1) * trG + waterBody[1] * scatter;
      const subB = (rockB + caust * 1.05) * trB + waterBody[2] * scatter;

      // Water surface Fresnel + sun glints
      const Hw = norm3(SUN_L[0] + VIEW[0], SUN_L[1] + VIEW[1], SUN_L[2] + VIEW[2]);
      const ndhW = Math.max(0, Nwat[0] * Hw[0] + Nwat[1] * Hw[1] + Nwat[2] * Hw[2]);
      const wSpec = Math.pow(ndhW, 200) * 1.4 + Math.pow(ndhW, 36) * 0.14;
      const fresW = 0.02 + 0.36 * Math.pow(1 - clamp(Nwat[2], 0, 1), 4);
      const skyRefl = [0.08, 0.28, 0.44];

      r = mix(subR, skyRefl[0], fresW) + wSpec * 1.0;
      g = mix(subG, skyRefl[1], fresW) + wSpec * 0.92;
      b = mix(subB, skyRefl[2], fresW) + wSpec * 0.80;

      // Lacy sea foam along shallow shoreline & pooling in crevices
      const shoreBand = Math.exp(-Math.pow((d - 0.045) / 0.068, 2));
      const creviceFoam = (1 - bevel) * Math.exp(-d * 4.5) * 0.75;
      const foamNoise = fbm(u * 28.0 + 3.1, v * 28.0 + 7.7, 4);
      const lacyCell = 1 - Math.abs(fbm(u * 74.0, v * 74.0, 3) - 0.5) * 4.2;
      const foamMask = clamp(
        (shoreBand * 0.90 + creviceFoam) * sstep(0.46, 0.76, foamNoise + lacyCell * 0.28),
        0,
        1,
      );

      // Foam is warm sunlit cream-white
      r = mix(r, 0.92, foamMask);
      g = mix(g, 0.95, foamMask);
      b = mix(b, 0.94, foamMask);
    }

    // Top quarter (clock zone) and bottom 12% (dock zone) subtly calmed & darkened
    const topCalm = mix(0.45, 1.0, sstep(0.02, 0.26, py));
    const botCalm = mix(1.0, 0.55, sstep(0.86, 1.0, py));
    const zoneVig = topCalm * botCalm;
    const grain = (hash2(x, y) - 0.5) * 0.016;

    const idx = (y * W + x) * 3;
    buf[idx] = Math.max(0, r * zoneVig + grain);
    buf[idx + 1] = Math.max(0, g * zoneVig + grain);
    buf[idx + 2] = Math.max(0, b * zoneVig + grain);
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
