import { paintWithFilter } from '../lib/canvas-filter.ts';
import { computeCoverCrop } from '../lib/lock-screen-math.ts';
import type {
  ResizerFillMode,
  ResizerFormat,
  ResizerLayoutSuccess,
  ResizerMatColor,
} from '../lib/wallpaper-resizer-math.ts';
import { releaseCanvas } from '../lib/tool-hardening.ts';

// Local pure helpers kept self-contained inside the lazy renderer chunk so Rollup never emits
// a circular back-import into the wallpaper-resizer entry chunk (which caused cold-start ESM deadlock).
function clampBlurPct(n: number | undefined): number {
  if (n === undefined || !Number.isFinite(n)) return 3;
  return Math.max(0, Math.min(8, Math.round(n * 2) / 2));
}

function clampDimPct(n: number | undefined): number {
  if (n === undefined || !Number.isFinite(n)) return 25;
  return Math.max(0, Math.min(70, Math.round(n / 5) * 5));
}

function computeBoundedDimensions(
  w: number,
  h: number,
  maxEdge = 1280,
  maxPixels = 1_000_000,
): { width: number; height: number } {
  const sw = Math.max(1, Math.round(w));
  const sh = Math.max(1, Math.round(h));
  let scale = 1;
  const longSide = Math.max(sw, sh);
  if (longSide > maxEdge) scale = Math.min(scale, maxEdge / longSide);
  const pixels = sw * sh;
  if (pixels > maxPixels) scale = Math.min(scale, Math.sqrt(maxPixels / pixels));
  return {
    width: Math.max(1, Math.floor(sw * scale)),
    height: Math.max(1, Math.floor(sh * scale)),
  };
}

function smoothstep(t: number): number {
  const c = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

function extractDominantColors(rgba: Uint8ClampedArray, maxColors = 5): string[] {
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const prev = buckets.get(key);
    if (prev) {
      prev.count++;
      prev.r += r;
      prev.g += g;
      prev.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }
  const sorted = [...buckets.entries()].sort((a, b) => b[1].count - a[1].count || a[0] - b[0]);
  const out: string[] = [];
  const seen = new Set<string>(['#000000']);
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();
  for (const [, bucket] of sorted) {
    const hex = `#${toHex(bucket.r / bucket.count)}${toHex(bucket.g / bucket.count)}${toHex(bucket.b / bucket.count)}`;
    if (seen.has(hex)) continue;
    seen.add(hex);
    out.push(hex);
    if (out.length >= maxColors) break;
  }
  return out;
}

export type DrawableSource = CanvasImageSource & { width: number; height: number };

export interface ResizerFillOptions {
  mode: ResizerFillMode;
  blurPct: number;
  dimPct: number;
  solidColor: string;
  matColor: ResizerMatColor;
}

export interface EdgeSamples {
  /** 64 RGB triples (length 64 * 3) along each border, smoothed by 5-neighbor box. */
  topSmooth: Uint8ClampedArray;
  bottomSmooth: Uint8ClampedArray;
  leftSmooth: Uint8ClampedArray;
  rightSmooth: Uint8ClampedArray;
  /** Exact border pixels along the small sample canvas (length sampleW * 3 or sampleH * 3). */
  topExact: Uint8ClampedArray;
  bottomExact: Uint8ClampedArray;
  leftExact: Uint8ClampedArray;
  rightExact: Uint8ClampedArray;
  sampleW: number;
  sampleH: number;
  topMean: [number, number, number];
  bottomMean: [number, number, number];
  leftMean: [number, number, number];
  rightMean: [number, number, number];
  corners: {
    tl: [number, number, number];
    tr: [number, number, number];
    bl: [number, number, number];
    br: [number, number, number];
  };
}

export interface SourceAnalysis {
  hasTransparency: boolean;
  palette: string[];
  edges: EdgeSamples;
}

const PROFILE_SAMPLES = 64;

function smoothRgbProfile(raw: Float32Array, count: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(count * 3);
  for (let i = 0; i < count; i++) {
    let r = 0;
    let g = 0;
    let b = 0;
    let n = 0;
    for (let k = -2; k <= 2; k++) {
      const idx = Math.max(0, Math.min(count - 1, i + k)) * 3;
      r += raw[idx];
      g += raw[idx + 1];
      b += raw[idx + 2];
      n++;
    }
    out[i * 3] = Math.round(r / n);
    out[i * 3 + 1] = Math.round(g / n);
    out[i * 3 + 2] = Math.round(b / n);
  }
  return out;
}

function sampleLinearRgb(buf: Uint8ClampedArray, count: number, u: number): [number, number, number] {
  const clamped = u <= 0 ? 0 : u >= 1 ? 1 : u;
  const pos = clamped * (count - 1);
  const i0 = Math.floor(pos);
  const i1 = Math.min(count - 1, i0 + 1);
  const f = pos - i0;
  const a = i0 * 3;
  const b = i1 * 3;
  return [
    buf[a] + (buf[b] - buf[a]) * f,
    buf[a + 1] + (buf[b + 1] - buf[a + 1]) * f,
    buf[a + 2] + (buf[b + 2] - buf[a + 2]) * f,
  ];
}

/**
 * Inspects a small working copy of the source once per image: checks transparency, extracts up to
 * 5 dominant photo colors (64x64 flattened on #000000), and precomputes the 4-edge gradient profiles.
 */
export function analyzeSourceForResizer(source: DrawableSource): SourceAnalysis {
  // 1. Transparency & 64x64 palette sample
  const palCanvas = document.createElement('canvas');
  palCanvas.width = 64;
  palCanvas.height = 64;
  const pctx = palCanvas.getContext('2d', { willReadFrequently: true });
  let hasTransparency = false;
  let palette: string[] = [];

  if (pctx) {
    pctx.clearRect(0, 0, 64, 64);
    pctx.imageSmoothingEnabled = true;
    pctx.imageSmoothingQuality = 'high';
    pctx.drawImage(source, 0, 0, 64, 64);
    const rawData = pctx.getImageData(0, 0, 64, 64).data;
    for (let i = 3; i < rawData.length; i += 4) {
      if (rawData[i] < 254) {
        hasTransparency = true;
        break;
      }
    }
    // Flatten onto #000000 before palette sampling per spec §4
    pctx.globalCompositeOperation = 'destination-over';
    pctx.fillStyle = '#000000';
    pctx.fillRect(0, 0, 64, 64);
    pctx.globalCompositeOperation = 'source-over';
    const flatData = pctx.getImageData(0, 0, 64, 64).data;
    palette = extractDominantColors(flatData, 5);
  }
  releaseCanvas(palCanvas);

  // 2. Bounded edge sample canvas (longer side <= 256 px, opaque over #000000)
  const dims = computeBoundedDimensions(source.width || 1, source.height || 1, 256, 65536);
  const sw = Math.max(2, dims.width);
  const sh = Math.max(2, dims.height);
  const edgeCanvas = document.createElement('canvas');
  edgeCanvas.width = sw;
  edgeCanvas.height = sh;
  const ectx = edgeCanvas.getContext('2d', { willReadFrequently: true });

  const fallbackEdges: EdgeSamples = {
    topSmooth: new Uint8ClampedArray(PROFILE_SAMPLES * 3),
    bottomSmooth: new Uint8ClampedArray(PROFILE_SAMPLES * 3),
    leftSmooth: new Uint8ClampedArray(PROFILE_SAMPLES * 3),
    rightSmooth: new Uint8ClampedArray(PROFILE_SAMPLES * 3),
    topExact: new Uint8ClampedArray(sw * 3),
    bottomExact: new Uint8ClampedArray(sw * 3),
    leftExact: new Uint8ClampedArray(sh * 3),
    rightExact: new Uint8ClampedArray(sh * 3),
    sampleW: sw,
    sampleH: sh,
    topMean: [0, 0, 0],
    bottomMean: [0, 0, 0],
    leftMean: [0, 0, 0],
    rightMean: [0, 0, 0],
    corners: { tl: [0, 0, 0], tr: [0, 0, 0], bl: [0, 0, 0], br: [0, 0, 0] },
  };

  if (!ectx) {
    releaseCanvas(edgeCanvas);
    return { hasTransparency, palette, edges: fallbackEdges };
  }

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, sw, sh);
  ectx.imageSmoothingEnabled = true;
  ectx.imageSmoothingQuality = 'high';
  ectx.drawImage(source, 0, 0, sw, sh);
  const px = ectx.getImageData(0, 0, sw, sh).data;
  releaseCanvas(edgeCanvas);

  const depthY = Math.max(1, Math.round(sh * 0.02));
  const depthX = Math.max(1, Math.round(sw * 0.02));

  const readPx = (x: number, y: number): [number, number, number] => {
    const idx = (y * sw + x) * 4;
    return [px[idx], px[idx + 1], px[idx + 2]];
  };

  const topExact = new Uint8ClampedArray(sw * 3);
  const bottomExact = new Uint8ClampedArray(sw * 3);
  for (let x = 0; x < sw; x++) {
    const t = readPx(x, 0);
    const b = readPx(x, sh - 1);
    topExact[x * 3] = t[0];
    topExact[x * 3 + 1] = t[1];
    topExact[x * 3 + 2] = t[2];
    bottomExact[x * 3] = b[0];
    bottomExact[x * 3 + 1] = b[1];
    bottomExact[x * 3 + 2] = b[2];
  }

  const leftExact = new Uint8ClampedArray(sh * 3);
  const rightExact = new Uint8ClampedArray(sh * 3);
  for (let y = 0; y < sh; y++) {
    const l = readPx(0, y);
    const r = readPx(sw - 1, y);
    leftExact[y * 3] = l[0];
    leftExact[y * 3 + 1] = l[1];
    leftExact[y * 3 + 2] = l[2];
    rightExact[y * 3] = r[0];
    rightExact[y * 3 + 1] = r[1];
    rightExact[y * 3 + 2] = r[2];
  }

  const sampleHorizontalBand = (yStart: number, yEnd: number) => {
    const raw = new Float32Array(PROFILE_SAMPLES * 3);
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (let s = 0; s < PROFILE_SAMPLES; s++) {
      const x0 = Math.floor((s * sw) / PROFILE_SAMPLES);
      const x1 = Math.max(x0 + 1, Math.floor(((s + 1) * sw) / PROFILE_SAMPLES));
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let y = yStart; y < yEnd; y++) {
        for (let x = x0; x < x1; x++) {
          const idx = (y * sw + x) * 4;
          r += px[idx];
          g += px[idx + 1];
          b += px[idx + 2];
          n++;
        }
      }
      raw[s * 3] = r / n;
      raw[s * 3 + 1] = g / n;
      raw[s * 3 + 2] = b / n;
      sumR += raw[s * 3];
      sumG += raw[s * 3 + 1];
      sumB += raw[s * 3 + 2];
    }
    return {
      smooth: smoothRgbProfile(raw, PROFILE_SAMPLES),
      mean: [sumR / PROFILE_SAMPLES, sumG / PROFILE_SAMPLES, sumB / PROFILE_SAMPLES] as [number, number, number],
    };
  };

  const sampleVerticalBand = (xStart: number, xEnd: number) => {
    const raw = new Float32Array(PROFILE_SAMPLES * 3);
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (let s = 0; s < PROFILE_SAMPLES; s++) {
      const y0 = Math.floor((s * sh) / PROFILE_SAMPLES);
      const y1 = Math.max(y0 + 1, Math.floor(((s + 1) * sh) / PROFILE_SAMPLES));
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = xStart; x < xEnd; x++) {
          const idx = (y * sw + x) * 4;
          r += px[idx];
          g += px[idx + 1];
          b += px[idx + 2];
          n++;
        }
      }
      raw[s * 3] = r / n;
      raw[s * 3 + 1] = g / n;
      raw[s * 3 + 2] = b / n;
      sumR += raw[s * 3];
      sumG += raw[s * 3 + 1];
      sumB += raw[s * 3 + 2];
    }
    return {
      smooth: smoothRgbProfile(raw, PROFILE_SAMPLES),
      mean: [sumR / PROFILE_SAMPLES, sumG / PROFILE_SAMPLES, sumB / PROFILE_SAMPLES] as [number, number, number],
    };
  };

  const topBand = sampleHorizontalBand(0, depthY);
  const bottomBand = sampleHorizontalBand(sh - depthY, sh);
  const leftBand = sampleVerticalBand(0, depthX);
  const rightBand = sampleVerticalBand(sw - depthX, sw);

  return {
    hasTransparency,
    palette,
    edges: {
      topSmooth: topBand.smooth,
      bottomSmooth: bottomBand.smooth,
      leftSmooth: leftBand.smooth,
      rightSmooth: rightBand.smooth,
      topExact,
      bottomExact,
      leftExact,
      rightExact,
      sampleW: sw,
      sampleH: sh,
      topMean: topBand.mean,
      bottomMean: bottomBand.mean,
      leftMean: leftBand.mean,
      rightMean: rightBand.mean,
      corners: {
        tl: readPx(0, 0),
        tr: readPx(sw - 1, 0),
        bl: readPx(0, sh - 1),
        br: readPx(sw - 1, sh - 1),
      },
    },
  };
}

/**
 * Renders Smart Edge Gradient purely in visible bands & corners without allocating a full-output ImageData buffer.
 */
function renderSmartEdgeGradient(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  fx: number,
  fy: number,
  fw: number,
  fh: number,
  edges: EdgeSamples,
  isPortraitTarget: boolean,
): void {
  const S = Math.min(outW, outH);
  const blendDist = Math.max(1, Math.round(0.04 * S));
  const topDarken = isPortraitTarget ? 0.72 : 0.82; // 28% dark on portrait top, 18% otherwise
  const stdDarken = 0.82; // 18% darkened

  const topTarget: [number, number, number] = [
    edges.topMean[0] * topDarken,
    edges.topMean[1] * topDarken,
    edges.topMean[2] * topDarken,
  ];
  const bottomTarget: [number, number, number] = [
    edges.bottomMean[0] * stdDarken,
    edges.bottomMean[1] * stdDarken,
    edges.bottomMean[2] * stdDarken,
  ];
  const leftTarget: [number, number, number] = [
    edges.leftMean[0] * stdDarken,
    edges.leftMean[1] * stdDarken,
    edges.leftMean[2] * stdDarken,
  ];
  const rightTarget: [number, number, number] = [
    edges.rightMean[0] * stdDarken,
    edges.rightMean[1] * stdDarken,
    edges.rightMean[2] * stdDarken,
  ];

  // Work in bounded band strips (<= 1024px wide/tall per strip) scaled cleanly to target coordinates.
  const drawHorizontalBand = (
    destX: number,
    destY: number,
    bandW: number,
    bandH: number,
    exact: Uint8ClampedArray,
    exactCount: number,
    smooth: Uint8ClampedArray,
    targetMean: [number, number, number],
    fromBottomUp: boolean,
  ) => {
    if (bandW <= 0 || bandH <= 0) return;
    const stripW = Math.min(bandW, 512);
    const stripH = Math.min(bandH, 512);
    const off = document.createElement('canvas');
    off.width = stripW;
    off.height = stripH;
    const octx = off.getContext('2d', { willReadFrequently: true });
    if (!octx) {
      releaseCanvas(off);
      return;
    }
    const img = octx.createImageData(stripW, stripH);
    const data = img.data;

    const exactRow = new Float32Array(stripW * 3);
    const smoothRow = new Float32Array(stripW * 3);
    for (let x = 0; x < stripW; x++) {
      const u = stripW > 1 ? x / (stripW - 1) : 0.5;
      const e = sampleLinearRgb(exact, exactCount, u);
      const sm = sampleLinearRgb(smooth, PROFILE_SAMPLES, u);
      exactRow[x * 3] = e[0];
      exactRow[x * 3 + 1] = e[1];
      exactRow[x * 3 + 2] = e[2];
      smoothRow[x * 3] = sm[0];
      smoothRow[x * 3 + 1] = sm[1];
      smoothRow[x * 3 + 2] = sm[2];
    }

    for (let y = 0; y < stripH; y++) {
      const distIdx = fromBottomUp ? stripH - 1 - y : y;
      const distPx = stripH > 1 ? (distIdx / (stripH - 1)) * Math.max(0, bandH - 1) : 0;
      const tEdge = distIdx === 0 ? 0 : smoothstep(distPx / blendDist);
      const tDepth = distIdx === 0 ? 0 : smoothstep(bandH > 1 ? distPx / (bandH - 1) : 0);

      const rowBase = y * stripW * 4;
      for (let x = 0; x < stripW; x++) {
        const i3 = x * 3;
        const baseR = exactRow[i3] + (smoothRow[i3] - exactRow[i3]) * tEdge;
        const baseG = exactRow[i3 + 1] + (smoothRow[i3 + 1] - exactRow[i3 + 1]) * tEdge;
        const baseB = exactRow[i3 + 2] + (smoothRow[i3 + 2] - exactRow[i3 + 2]) * tEdge;

        const p = rowBase + x * 4;
        data[p] = Math.round(baseR + (targetMean[0] - baseR) * tDepth);
        data[p + 1] = Math.round(baseG + (targetMean[1] - baseG) * tDepth);
        data[p + 2] = Math.round(baseB + (targetMean[2] - baseB) * tDepth);
        data[p + 3] = 255;
      }
    }

    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(off, 0, 0, stripW, stripH, destX, destY, bandW, bandH);
    releaseCanvas(off);
  };

  const drawVerticalBand = (
    destX: number,
    destY: number,
    bandW: number,
    bandH: number,
    exact: Uint8ClampedArray,
    exactCount: number,
    smooth: Uint8ClampedArray,
    targetMean: [number, number, number],
    fromRightLeft: boolean,
  ) => {
    if (bandW <= 0 || bandH <= 0) return;
    const stripW = Math.min(bandW, 512);
    const stripH = Math.min(bandH, 512);
    const off = document.createElement('canvas');
    off.width = stripW;
    off.height = stripH;
    const octx = off.getContext('2d', { willReadFrequently: true });
    if (!octx) {
      releaseCanvas(off);
      return;
    }
    const img = octx.createImageData(stripW, stripH);
    const data = img.data;

    const exactCol = new Float32Array(stripH * 3);
    const smoothCol = new Float32Array(stripH * 3);
    for (let y = 0; y < stripH; y++) {
      const v = stripH > 1 ? y / (stripH - 1) : 0.5;
      const e = sampleLinearRgb(exact, exactCount, v);
      const sm = sampleLinearRgb(smooth, PROFILE_SAMPLES, v);
      exactCol[y * 3] = e[0];
      exactCol[y * 3 + 1] = e[1];
      exactCol[y * 3 + 2] = e[2];
      smoothCol[y * 3] = sm[0];
      smoothCol[y * 3 + 1] = sm[1];
      smoothCol[y * 3 + 2] = sm[2];
    }

    for (let x = 0; x < stripW; x++) {
      const distIdx = fromRightLeft ? stripW - 1 - x : x;
      const distPx = stripW > 1 ? (distIdx / (stripW - 1)) * Math.max(0, bandW - 1) : 0;
      const tEdge = distIdx === 0 ? 0 : smoothstep(distPx / blendDist);
      const tDepth = distIdx === 0 ? 0 : smoothstep(bandW > 1 ? distPx / (bandW - 1) : 0);

      for (let y = 0; y < stripH; y++) {
        const i3 = y * 3;
        const baseR = exactCol[i3] + (smoothCol[i3] - exactCol[i3]) * tEdge;
        const baseG = exactCol[i3 + 1] + (smoothCol[i3 + 1] - exactCol[i3 + 1]) * tEdge;
        const baseB = exactCol[i3 + 2] + (smoothCol[i3 + 2] - exactCol[i3 + 2]) * tEdge;

        const p = (y * stripW + x) * 4;
        data[p] = Math.round(baseR + (targetMean[0] - baseR) * tDepth);
        data[p + 1] = Math.round(baseG + (targetMean[1] - baseG) * tDepth);
        data[p + 2] = Math.round(baseB + (targetMean[2] - baseB) * tDepth);
        data[p + 3] = 255;
      }
    }

    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(off, 0, 0, stripW, stripH, destX, destY, bandW, bandH);
    releaseCanvas(off);
  };

  const drawCorner = (
    destX: number,
    destY: number,
    cw: number,
    ch: number,
    cornerRgb: [number, number, number],
    horizSmoothRgb: [number, number, number],
    vertSmoothRgb: [number, number, number],
    horizTarget: [number, number, number],
    vertTarget: [number, number, number],
    anchorRight: boolean,
    anchorBottom: boolean,
  ) => {
    if (cw <= 0 || ch <= 0) return;
    const sw = Math.min(cw, 256);
    const sh = Math.min(ch, 256);
    const off = document.createElement('canvas');
    off.width = sw;
    off.height = sh;
    const octx = off.getContext('2d', { willReadFrequently: true });
    if (!octx) {
      releaseCanvas(off);
      return;
    }
    const img = octx.createImageData(sw, sh);
    const data = img.data;

    for (let y = 0; y < sh; y++) {
      const iy = anchorBottom ? sh - 1 - y : y;
      const dyPx = sh > 1 ? (iy / (sh - 1)) * Math.max(0, ch - 1) : 0;
      const tEdgeY = iy === 0 ? 0 : smoothstep(dyPx / blendDist);
      const tDepthY = iy === 0 ? 0 : smoothstep(ch > 1 ? dyPx / (ch - 1) : 0);
      const baseYR = cornerRgb[0] + (horizSmoothRgb[0] - cornerRgb[0]) * tEdgeY;
      const baseYG = cornerRgb[1] + (horizSmoothRgb[1] - cornerRgb[1]) * tEdgeY;
      const baseYB = cornerRgb[2] + (horizSmoothRgb[2] - cornerRgb[2]) * tEdgeY;
      const extYR = baseYR + (horizTarget[0] - baseYR) * tDepthY;
      const extYG = baseYG + (horizTarget[1] - baseYG) * tDepthY;
      const extYB = baseYB + (horizTarget[2] - baseYB) * tDepthY;

      for (let x = 0; x < sw; x++) {
        const ix = anchorRight ? sw - 1 - x : x;
        const dxPx = sw > 1 ? (ix / (sw - 1)) * Math.max(0, cw - 1) : 0;
        const tEdgeX = ix === 0 ? 0 : smoothstep(dxPx / blendDist);
        const tDepthX = ix === 0 ? 0 : smoothstep(cw > 1 ? dxPx / (cw - 1) : 0);
        const baseXR = cornerRgb[0] + (vertSmoothRgb[0] - cornerRgb[0]) * tEdgeX;
        const baseXG = cornerRgb[1] + (vertSmoothRgb[1] - cornerRgb[1]) * tEdgeX;
        const baseXB = cornerRgb[2] + (vertSmoothRgb[2] - cornerRgb[2]) * tEdgeX;
        const extXR = baseXR + (vertTarget[0] - baseXR) * tDepthX;
        const extXG = baseXG + (vertTarget[1] - baseXG) * tDepthX;
        const extXB = baseXB + (vertTarget[2] - baseXB) * tDepthX;

        const sumDist = dxPx + dyPx;
        const wHoriz = sumDist > 0 ? dyPx / sumDist : 0.5;
        const wVert = 1 - wHoriz;

        const p = (y * sw + x) * 4;
        data[p] = Math.round(extYR * wHoriz + extXR * wVert);
        data[p + 1] = Math.round(extYG * wHoriz + extXG * wVert);
        data[p + 2] = Math.round(extYB * wHoriz + extXB * wVert);
        data[p + 3] = 255;
      }
    }

    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(off, 0, 0, sw, sh, destX, destY, cw, ch);
    releaseCanvas(off);
  };

  const rightX = fx + fw;
  const bottomY = fy + fh;
  const rightW = Math.max(0, outW - rightX);
  const bottomH = Math.max(0, outH - bottomY);

  // Side bands
  drawHorizontalBand(fx, 0, fw, fy, edges.topExact, edges.sampleW, edges.topSmooth, topTarget, true);
  drawHorizontalBand(fx, bottomY, fw, bottomH, edges.bottomExact, edges.sampleW, edges.bottomSmooth, bottomTarget, false);
  drawVerticalBand(0, fy, fx, fh, edges.leftExact, edges.sampleH, edges.leftSmooth, leftTarget, true);
  drawVerticalBand(rightX, fy, rightW, fh, edges.rightExact, edges.sampleH, edges.rightSmooth, rightTarget, false);

  // Four corners
  const topLeftSmooth = sampleLinearRgb(edges.topSmooth, PROFILE_SAMPLES, 0);
  const topRightSmooth = sampleLinearRgb(edges.topSmooth, PROFILE_SAMPLES, 1);
  const bottomLeftSmooth = sampleLinearRgb(edges.bottomSmooth, PROFILE_SAMPLES, 0);
  const bottomRightSmooth = sampleLinearRgb(edges.bottomSmooth, PROFILE_SAMPLES, 1);
  const leftTopSmooth = sampleLinearRgb(edges.leftSmooth, PROFILE_SAMPLES, 0);
  const leftBottomSmooth = sampleLinearRgb(edges.leftSmooth, PROFILE_SAMPLES, 1);
  const rightTopSmooth = sampleLinearRgb(edges.rightSmooth, PROFILE_SAMPLES, 0);
  const rightBottomSmooth = sampleLinearRgb(edges.rightSmooth, PROFILE_SAMPLES, 1);

  drawCorner(0, 0, fx, fy, edges.corners.tl, topLeftSmooth, leftTopSmooth, topTarget, leftTarget, true, true);
  drawCorner(rightX, 0, rightW, fy, edges.corners.tr, topRightSmooth, rightTopSmooth, topTarget, rightTarget, false, true);
  drawCorner(0, bottomY, fx, bottomH, edges.corners.bl, bottomLeftSmooth, leftBottomSmooth, bottomTarget, leftTarget, true, false);
  drawCorner(rightX, bottomY, rightW, bottomH, edges.corners.br, bottomRightSmooth, rightBottomSmooth, bottomTarget, rightTarget, false, false);
}

/**
 * Renders blurred backdrop via <= 1 MP scratch canvas with >= 3*sigma edge padding so blur
 * never darkens or bleeds transparent edges inward, then applies black dim overlay.
 */
function renderBlurredBackdrop(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  backdropSource: DrawableSource,
  blurPct: number,
  dimPct: number,
  shortSide: number,
): void {
  const sigmaOut = (clampBlurPct(blurPct) * shortSide) / 100;
  const dimAlpha = clampDimPct(dimPct) / 100;

  const crop = computeCoverCrop(backdropSource.width, backdropSource.height, outW, outH, 100, 0, 0);

  if (sigmaOut <= 0.1) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(backdropSource, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);
  } else {
    // Bounded <= 1 MP scratch canvas with >= 3*sigma padded border (repeating edge pixels)
    const baseDims = computeBoundedDimensions(outW, outH, 960, 750_000);
    const scaleRatio = baseDims.width / outW;
    const sigmaSmall = Math.max(0.5, sigmaOut * scaleRatio);
    const pad = Math.min(180, Math.max(4, Math.ceil(sigmaSmall * 3)));

    const padW = baseDims.width + pad * 2;
    const padH = baseDims.height + pad * 2;

    const paddedSrc = document.createElement('canvas');
    paddedSrc.width = padW;
    paddedSrc.height = padH;
    const psCtx = paddedSrc.getContext('2d', { willReadFrequently: true });

    const blurred = document.createElement('canvas');
    blurred.width = padW;
    blurred.height = padH;
    const bCtx = blurred.getContext('2d', { willReadFrequently: true });

    if (psCtx && bCtx) {
      psCtx.fillStyle = '#000000';
      psCtx.fillRect(0, 0, padW, padH);
      psCtx.imageSmoothingEnabled = true;
      psCtx.imageSmoothingQuality = 'high';
      // Draw center image
      psCtx.drawImage(backdropSource, crop.sx, crop.sy, crop.sw, crop.sh, pad, pad, baseDims.width, baseDims.height);
      // Repeat 1-px outer edges into pad margins (prevents dark/transparent blur borders)
      psCtx.drawImage(paddedSrc, pad, pad, baseDims.width, 1, pad, 0, baseDims.width, pad);
      psCtx.drawImage(paddedSrc, pad, pad + baseDims.height - 1, baseDims.width, 1, pad, pad + baseDims.height, baseDims.width, pad);
      psCtx.drawImage(paddedSrc, pad, 0, 1, padH, 0, 0, pad, padH);
      psCtx.drawImage(paddedSrc, pad + baseDims.width - 1, 0, 1, padH, pad + baseDims.width, 0, pad, padH);

      bCtx.fillStyle = '#000000';
      bCtx.fillRect(0, 0, padW, padH);
      paintWithFilter(bCtx, `blur(${sigmaSmall.toFixed(2)}px)`, padW, padH, (cx) => {
        cx.drawImage(paddedSrc, 0, 0, padW, padH);
      });

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(blurred, pad, pad, baseDims.width, baseDims.height, 0, 0, outW, outH);
    } else {
      ctx.drawImage(backdropSource, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);
    }

    releaseCanvas(paddedSrc);
    releaseCanvas(blurred);
  }

  if (dimAlpha > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${dimAlpha})`;
    ctx.fillRect(0, 0, outW, outH);
  }
}

export interface RenderCompositionOptions {
  canvas: HTMLCanvasElement;
  /** Output pixel dimensions of this render (full WxH for export, scaled down proportionally for preview). */
  renderW: number;
  renderH: number;
  layout: ResizerLayoutSuccess;
  /** Crisp image to draw inside rect F (export-resolution bitmap on export, preview bitmap on preview). */
  photoSource: DrawableSource;
  /** Lightweight <= 1 MP source copy for backdrop blur (keeps RAM strictly bounded). */
  backdropSource: DrawableSource;
  analysis: SourceAnalysis;
  fill: ResizerFillOptions;
}

/**
 * Shared Canvas 2D renderer used identically for live preview and full-resolution export.
 */
export function renderResizerComposition(opts: RenderCompositionOptions): void {
  const { canvas, renderW, renderH, layout, photoSource, backdropSource, analysis, fill } = opts;
  const W = Math.max(1, Math.round(renderW));
  const H = Math.max(1, Math.round(renderH));
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }

  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const scaleX = W / layout.targetW;
  const scaleY = H / layout.targetH;
  const fx = Math.round(layout.frame.x * scaleX);
  const fy = Math.round(layout.frame.y * scaleY);
  const fw = Math.max(1, Math.min(W - fx, Math.round(layout.frame.w * scaleX)));
  const fh = Math.max(1, Math.min(H - fy, Math.round(layout.frame.h * scaleY)));

  // 1. Opaque base (never transparent)
  const baseColor = fill.mode === 'gallery-frame' ? fill.matColor : '#000000';
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, W, H);

  // 2. Background fill behind/around the photo
  if (layout.hasAnyGap) {
    if (fill.mode === 'edge-gradient') {
      renderSmartEdgeGradient(ctx, W, H, fx, fy, fw, fh, analysis.edges, layout.targetH > layout.targetW);
    } else if (fill.mode === 'blur-backdrop') {
      renderBlurredBackdrop(ctx, W, H, backdropSource, fill.blurPct, fill.dimPct, Math.min(W, H));
    } else if (fill.mode === 'solid-color') {
      ctx.fillStyle = /^#[0-9a-f]{6}$/i.test(fill.solidColor) ? fill.solidColor : '#000000';
      ctx.fillRect(0, 0, W, H);
    }
    // gallery-frame already filled with matColor above
  }

  // 3. Flatten transparent source onto #000000 (or matColor in gallery-frame) right behind rect F
  if (analysis.hasTransparency) {
    ctx.fillStyle = fill.mode === 'gallery-frame' ? fill.matColor : '#000000';
    ctx.fillRect(fx, fy, fw, fh);
  }

  // 4. Crisp, uncropped full photo drawn into F
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photoSource, 0, 0, photoSource.width, photoSource.height, fx, fy, fw, fh);

  // 5. Gallery frame 1-px outer hairline in contrasting color at 16% opacity
  if (fill.mode === 'gallery-frame') {
    ctx.strokeStyle = fill.matColor === '#F7F6F2' ? 'rgba(23, 23, 23, 0.16)' : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    // Draw strictly outside F (0.5px offset centers a 1px stroke on the outer perimeter pixel)
    const ox = fx - 0.5;
    const oy = fy - 0.5;
    const ow = fw + 1;
    const oh = fh + 1;
    ctx.strokeRect(ox, oy, ow, oh);
  }
}

/**
 * Generates the blurred Home Screen companion from an already-rendered sharp Lock composition canvas.
 * Uses a bounded <= 1 MP intermediate copy with sigma = 2.5% * S + 15% black dim, then draws onto targetCanvas.
 */
export function renderBlurredHomeFromCanvas(sourceLockCanvas: HTMLCanvasElement, targetCanvas: HTMLCanvasElement): void {
  const outW = targetCanvas.width;
  const outH = targetCanvas.height;
  const tctx = targetCanvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!tctx) throw new Error('Canvas 2D context unavailable');

  const small = computeBoundedDimensions(outW, outH, 960, 750_000);
  const scaleRatio = small.width / outW;
  const sigmaOut = 0.025 * Math.min(outW, outH);
  const sigmaSmall = Math.max(1, sigmaOut * scaleRatio);
  const pad = Math.min(160, Math.max(4, Math.ceil(sigmaSmall * 3)));
  const padW = small.width + pad * 2;
  const padH = small.height + pad * 2;

  const padded = document.createElement('canvas');
  padded.width = padW;
  padded.height = padH;
  const pctx = padded.getContext('2d', { willReadFrequently: true });

  const blurred = document.createElement('canvas');
  blurred.width = padW;
  blurred.height = padH;
  const bctx = blurred.getContext('2d', { willReadFrequently: true });

  if (!pctx || !bctx) {
    releaseCanvas(padded);
    releaseCanvas(blurred);
    throw new Error('Canvas 2D context unavailable');
  }

  pctx.fillStyle = '#000000';
  pctx.fillRect(0, 0, padW, padH);
  pctx.imageSmoothingEnabled = true;
  pctx.imageSmoothingQuality = 'high';
  pctx.drawImage(sourceLockCanvas, 0, 0, sourceLockCanvas.width, sourceLockCanvas.height, pad, pad, small.width, small.height);
  pctx.drawImage(padded, pad, pad, small.width, 1, pad, 0, small.width, pad);
  pctx.drawImage(padded, pad, pad + small.height - 1, small.width, 1, pad, pad + small.height, small.width, pad);
  pctx.drawImage(padded, pad, 0, 1, padH, 0, 0, pad, padH);
  pctx.drawImage(padded, pad + small.width - 1, 0, 1, padH, pad + small.width, 0, pad, padH);

  bctx.fillStyle = '#000000';
  bctx.fillRect(0, 0, padW, padH);
  paintWithFilter(bctx, `blur(${sigmaSmall.toFixed(2)}px)`, padW, padH, (cx) => {
    cx.drawImage(padded, 0, 0, padW, padH);
  });

  tctx.fillStyle = '#000000';
  tctx.fillRect(0, 0, outW, outH);
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(blurred, pad, pad, small.width, small.height, 0, 0, outW, outH);
  tctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
  tctx.fillRect(0, 0, outW, outH);

  releaseCanvas(padded);
  releaseCanvas(blurred);
}

/**
 * Verifies canvas pixel readability (detects lost/OOM/tainted context), encodes Blob with exact MIME check.
 */
export async function encodeVerifiedCanvasBlob(canvas: HTMLCanvasElement, format: ResizerFormat): Promise<Blob> {
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!ctx) throw new Error('Canvas context lost');
  // Sample 1x1 pixel to verify readable, non-tainted backing store
  const sample = ctx.getImageData(0, 0, 1, 1);
  if (!sample || sample.data.length !== 4) {
    throw new Error('Canvas pixel probe failed');
  }

  const expectedMime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const quality = format === 'jpg' ? 0.92 : undefined;

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), expectedMime, quality);
  });

  if (!blob || blob.size <= 0) {
    throw new Error('Empty export blob');
  }
  if (blob.type !== expectedMime) {
    throw new Error(`Unexpected export MIME: got ${blob.type}, expected ${expectedMime}`);
  }
  return blob;
}
