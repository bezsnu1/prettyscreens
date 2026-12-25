#!/usr/bin/env node
/**
 * Seamless multi-panel panoramic stitcher for PrettyScreens Wallpaper Factory.
 * Stitches overlap-outpainted Nano Banana 3 tiles (21:9, 32:9 Dual, 48:9 Triple)
 * using automatic sub-pixel overlap alignment, per-row exposure matching, and
 * smooth C1 cosine feather crossfading across the overlap zone.
 *
 * Usage:
 *   node scripts/wallpaper-factory/stitch_panorama.mjs <left> <right> <output> [--overlap 420] [--ratio 32:9] [--top-bias 0.5]
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

function parseRatio(str) {
  if (!str) return null;
  if (str.includes(':')) {
    const [w, h] = str.split(':').map(Number);
    return w / h;
  }
  return Number(str);
}

/**
 * Stitches two overlapping horizontal panels (left + right) into a single seamless panorama.
 */
export async function stitchHorizontal(
  leftFile,
  rightFile,
  outFile,
  { approxOverlap = 420, targetRatio = null, topBias = 0.5, webpQuality = 92, maxDy = 14, ovWindow = 28 } = {},
) {
  const L = await sharp(leftFile).rotate().removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const R = await sharp(rightFile).rotate().removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const W = L.info.width;
  const H = L.info.height;
  if (R.info.width !== W || R.info.height !== H) {
    throw new Error(`Panel size mismatch: left ${W}x${H} vs right ${R.info.width}x${R.info.height}`);
  }

  let bestScore = Infinity;
  let bestOv = approxOverlap;
  let bestDy = 0;

  const ovMin = Math.max(48, approxOverlap - ovWindow);
  const ovMax = Math.min(W - 48, approxOverlap + ovWindow);

  for (let ov = ovMin; ov <= ovMax; ov += Math.max(1, ovWindow > 6 ? 2 : 1)) {
    for (let dy = -maxDy; dy <= maxDy; dy += Math.max(1, maxDy > 4 ? 2 : 1)) {
      let err = 0;
      let cnt = 0;
      for (let y = 24; y < H - 24; y += 6) {
        const yR = y + dy;
        if (yR < 0 || yR >= H) continue;
        for (let x = 24; x < ov - 24; x += 6) {
          const iL = (y * W + (W - ov + x)) * 3;
          const iR = (yR * W + x) * 3;
          err +=
            Math.abs(L.data[iL] - R.data[iR]) +
            Math.abs(L.data[iL + 1] - R.data[iR + 1]) +
            Math.abs(L.data[iL + 2] - R.data[iR + 2]);
          cnt++;
        }
      }
      const score = err / Math.max(1, cnt);
      if (score < bestScore) {
        bestScore = score;
        bestOv = ov;
        bestDy = dy;
      }
    }
  }

  for (let ov = Math.max(ovMin, bestOv - 3); ov <= Math.min(ovMax, bestOv + 3); ov += 1) {
    for (let dy = Math.max(-maxDy, bestDy - 2); dy <= Math.min(maxDy, bestDy + 2); dy += 1) {
      let err = 0;
      let cnt = 0;
      for (let y = 24; y < H - 24; y += 3) {
        const yR = y + dy;
        if (yR < 0 || yR >= H) continue;
        for (let x = 24; x < ov - 24; x += 3) {
          const iL = (y * W + (W - ov + x)) * 3;
          const iR = (yR * W + x) * 3;
          err +=
            Math.abs(L.data[iL] - R.data[iR]) +
            Math.abs(L.data[iL + 1] - R.data[iR + 1]) +
            Math.abs(L.data[iL + 2] - R.data[iR + 2]);
          cnt++;
        }
      }
      const score = err / Math.max(1, cnt);
      if (score < bestScore) {
        bestScore = score;
        bestOv = ov;
        bestDy = dy;
      }
    }
  }

  const totalW = W + W - bestOv;
  const cropTop = Math.max(0, -bestDy);
  const cropBot = Math.max(0, bestDy);
  const outH = H - cropTop - cropBot;

  // Per-row smooth color offset across the overlap band removes any subtle exposure drift
  const rowDelta = Array.from({ length: outH }, () => [0, 0, 0]);
  const bStart = Math.floor(bestOv * 0.2);
  const bEnd = Math.floor(bestOv * 0.8);
  for (let y = 0; y < outH; y++) {
    const yL = y + cropTop;
    const yR = yL + bestDy;
    let sr = 0, sg = 0, sb = 0, n = 0;
    for (let x = bStart; x < bEnd; x++) {
      const iL = (yL * W + (W - bestOv + x)) * 3;
      const iR = (yR * W + x) * 3;
      sr += L.data[iL] - R.data[iR];
      sg += L.data[iL + 1] - R.data[iR + 1];
      sb += L.data[iL + 2] - R.data[iR + 2];
      n++;
    }
    rowDelta[y] = [sr / Math.max(1, n), sg / Math.max(1, n), sb / Math.max(1, n)];
  }

  const smoothDelta = Array.from({ length: outH }, (_, y) => {
    let sr = 0, sg = 0, sb = 0, n = 0;
    for (let k = Math.max(0, y - 16); k <= Math.min(outH - 1, y + 16); k++) {
      sr += rowDelta[k][0];
      sg += rowDelta[k][1];
      sb += rowDelta[k][2];
      n++;
    }
    return [sr / n, sg / n, sb / n];
  });

  const outBuf = Buffer.alloc(totalW * outH * 3);
  const seamStart = W - bestOv;
  const blendStart = seamStart + Math.floor(bestOv * 0.15);
  const blendEnd = W - Math.floor(bestOv * 0.15);
  const blendSpan = Math.max(1, blendEnd - blendStart);

  for (let y = 0; y < outH; y++) {
    const yL = y + cropTop;
    const yR = yL + bestDy;
    const d = smoothDelta[y];
    for (let x = 0; x < totalW; x++) {
      const oIdx = (y * totalW + x) * 3;
      if (x < blendStart) {
        const iL = (yL * W + x) * 3;
        outBuf[oIdx] = L.data[iL];
        outBuf[oIdx + 1] = L.data[iL + 1];
        outBuf[oIdx + 2] = L.data[iL + 2];
      } else if (x >= blendEnd) {
        const xR = x - seamStart;
        const iR = (yR * W + xR) * 3;
        const decay = Math.max(0, 1 - (x - blendEnd) / 480);
        for (let c = 0; c < 3; c++) {
          outBuf[oIdx + c] = Math.max(0, Math.min(255, Math.round(R.data[iR + c] + d[c] * decay)));
        }
      } else {
        const t = (x - blendStart) / blendSpan;
        const wR = 0.5 - 0.5 * Math.cos(Math.PI * t);
        const wL = 1 - wR;
        const iL = (yL * W + x) * 3;
        const xR = x - seamStart;
        const iR = (yR * W + xR) * 3;
        for (let c = 0; c < 3; c++) {
          const rAdj = Math.max(0, Math.min(255, R.data[iR + c] + d[c]));
          outBuf[oIdx + c] = Math.round(L.data[iL + c] * wL + rAdj * wR);
        }
      }
    }
  }

  let finalW = totalW;
  let finalH = outH;
  if (targetRatio) {
    finalH = Math.round(finalW / targetRatio);
    if (finalH > outH) {
      finalH = outH;
      finalW = Math.min(totalW, Math.round(finalH * targetRatio));
    }
  }
  const extractLeft = Math.max(0, Math.floor((totalW - finalW) / 2));
  const extractTop = Math.max(0, Math.min(outH - finalH, Math.round((outH - finalH) * topBias)));

  let pipeline = sharp(outBuf, { raw: { width: totalW, height: outH, channels: 3 } }).extract({
    left: extractLeft,
    top: extractTop,
    width: finalW,
    height: finalH,
  });

  if (/\.webp$/i.test(outFile)) {
    pipeline = pipeline.webp({ quality: webpQuality, effort: 6 });
  } else if (/\.jpe?g$/i.test(outFile)) {
    pipeline = pipeline.jpeg({ quality: 92, mozjpeg: true });
  } else {
    pipeline = pipeline.png();
  }
  await pipeline.toFile(outFile);

  return {
    output: outFile,
    bestOv,
    bestDy,
    meanRgbErr: +(bestScore / 3).toFixed(2),
    width: finalW,
    height: finalH,
    ratio: +(finalW / finalH).toFixed(4),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const pos = [];
  let approxOverlap = 420;
  let targetRatio = null;
  let topBias = 0.5;
  let maxDy = 14;
  let ovWindow = 28;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--overlap') approxOverlap = Number(args[++i]);
    else if (args[i] === '--ratio') targetRatio = parseRatio(args[++i]);
    else if (args[i] === '--top-bias') topBias = Number(args[++i]);
    else if (args[i] === '--max-dy') maxDy = Number(args[++i]);
    else if (args[i] === '--ov-window') ovWindow = Number(args[++i]);
    else pos.push(args[i]);
  }
  if (pos.length < 3) {
    console.error('Usage: node scripts/wallpaper-factory/stitch_panorama.mjs <left> <right> <output> [--overlap 420] [--ratio 32:9] [--top-bias 0.5] [--max-dy 14] [--ov-window 28]');
    process.exit(1);
  }
  const res = await stitchHorizontal(pos[0], pos[1], pos[2], { approxOverlap, targetRatio, topBias, maxDy, ovWindow });
  console.log(JSON.stringify(res));
}
