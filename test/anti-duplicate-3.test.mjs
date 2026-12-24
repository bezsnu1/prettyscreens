import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  checkSimilarity,
  computeSignature,
  countSharedSpecificTokens,
  extractSpecificTokens,
  signatureDistanceDetail,
} from '../scripts/similar-check.mjs';

/**
 * Generates a synthetic 3-band landscape PNG buffer (top sky, middle horizon, bottom foreground)
 * with subtle texture so dHash differs slightly while palette + 3-band layout stay close or distinct.
 */
async function makeBandedImage({ top, mid, bot, seed = 0, w = 240, h = 120 }) {
  const buf = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    const band = y < h / 3 ? top : y < (2 * h) / 3 ? mid : bot;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 3;
      const wave = Math.round(Math.sin((x + seed * 17) * 0.23) * 14 + Math.cos((y + seed * 11) * 0.31) * 10);
      buf[idx] = Math.max(0, Math.min(255, band[0] + wave));
      buf[idx + 1] = Math.max(0, Math.min(255, band[1] + wave));
      buf[idx + 2] = Math.max(0, Math.min(255, band[2] + wave));
    }
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
}

test('GENERIC_SLUG_TOKENS excludes triple and 48x9 so unrelated 48:9 panoramas do not trigger hybridFail', () => {
  assert.equal(extractSpecificTokens('kyoto-bamboo-forest-triple-48x9').includes('triple'), false);
  assert.equal(extractSpecificTokens('kyoto-bamboo-forest-triple-48x9').includes('48x9'), false);
  const shared = countSharedSpecificTokens(
    'kyoto-bamboo-forest-triple-48x9',
    'sahara-red-dunes-triple-48x9',
  );
  assert.deepEqual(shared, []);
});

test('computeSignature produces 27-value bandColors/bandColorsFlip and normalized 18-bin hsvHist (sum ~ 1.0)', async () => {
  const img = await makeBandedImage({
    top: [30, 40, 120],
    mid: [210, 110, 60],
    bot: [20, 25, 45],
    seed: 1,
  });
  const sig = await computeSignature(img);

  assert.equal(sig.bandColors.length, 27);
  assert.equal(sig.bandColorsFlip.length, 27);
  assert.equal(sig.hsvHist.length, 18);

  const histSum = sig.hsvHist.reduce((acc, v) => acc + v, 0);
  assert.ok(histSum >= 0.99 && histSum <= 1.01, `Expected hsvHist sum ~ 1.0, got ${histSum}`);
});

test('Anti-Duplicate 3.0 flags same-mood-and-layout queue clones with palette-layout FAIL and passes distinct scenes', async () => {
  // Two different city-dusk-over-water compositions (same violet-amber-navy 3-band mood, different wave phase/structure)
  const duskA = await makeBandedImage({
    top: [45, 38, 105],
    mid: [215, 115, 72],
    bot: [26, 32, 68],
    seed: 1,
  });
  const duskB = await makeBandedImage({
    top: [48, 41, 110],
    mid: [208, 110, 76],
    bot: [28, 35, 72],
    seed: 9,
  });

  // Completely different scene: sunlit terracotta tennis court vs misty emerald forest
  const sunnyCourt = await makeBandedImage({
    top: [125, 185, 235],
    mid: [195, 95, 60],
    bot: [175, 85, 55],
    seed: 3,
  });
  const mistyForest = await makeBandedImage({
    top: [185, 200, 195],
    mid: [38, 82, 54],
    bot: [22, 54, 36],
    seed: 5,
  });

  const [sigA, sigB, sigCourt, sigForest] = await Promise.all([
    computeSignature(duskA),
    computeSignature(duskB),
    computeSignature(sunnyCourt),
    computeSignature(mistyForest),
  ]);

  const duskDetail = signatureDistanceDetail(sigA, sigB);
  const diffDetail = signatureDistanceDetail(sigCourt, sigForest);

  assert.ok(duskDetail.paletteDist < 0.24, `Expected low paletteDist for dusk clones, got ${duskDetail.paletteDist}`);
  assert.ok(duskDetail.bandDist < 0.075, `Expected low bandDist for dusk clones, got ${duskDetail.bandDist}`);
  assert.ok(diffDetail.paletteDist > 0.5, `Expected high paletteDist for distinct scenes, got ${diffDetail.paletteDist}`);
  assert.ok(diffDetail.bandDist > 0.2, `Expected high bandDist for distinct scenes, got ${diffDetail.bandDist}`);

  // Clone in pending queue -> FAIL with palette-layout reason naming palette & band
  const dupRes = await checkSimilarity(duskB, {
    candidateName: 'doha-west-bay-twilight-triple-48x9',
    catalog: [{ slug: 'chicago-lakefront-twilight-dual-32x9', source: 'pending', orientation: 'landscape', sig: sigA }],
  });
  assert.equal(dupRes.status, 'FAIL');
  assert.equal(dupRes.tooSimilar, true);
  assert.equal(dupRes.closest?.failKind, 'palette-layout');
  assert.match(dupRes.reason || '', /palette\s+0\.\d+/i);
  assert.match(dupRes.reason || '', /band\s+0\.\d+/i);

  // Distinct scene (sunny court vs misty forest + dusk city) -> clean PASS
  const passRes = await checkSimilarity(sunnyCourt, {
    candidateName: 'clay-tennis-court-cypress-sunlight-4k',
    catalog: [
      { slug: 'chicago-lakefront-twilight-dual-32x9', source: 'pending', orientation: 'landscape', sig: sigA },
      { slug: 'misty-emerald-pine-forest-morning-4k', source: 'inbox', orientation: 'landscape', sig: sigForest },
    ],
  });
  assert.equal(passRes.status, 'PASS');
  assert.equal(passRes.tooSimilar, false);
});
