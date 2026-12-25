import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  R2_PRICING,
  calculateR2MonthlyCostUsd,
  classifyAssetFile,
  classifyWallpaperFormat,
  renderAuditMarkdown,
  runAssetBudgetAudit,
} from '../scripts/wallpaper-factory/asset_budget_audit.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const RETIRED = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'retired.json'), 'utf8')));

test('classifyAssetFile and classifyWallpaperFormat accurately categorize all PrettyScreens variants', () => {
  assert.deepEqual(classifyAssetFile('thumb.avif'), { role: 'thumb.avif', group: 'ui-avif', ext: 'avif' });
  assert.deepEqual(classifyAssetFile('preview.webp'), { role: 'preview.webp', group: 'ui-webp', ext: 'webp' });
  assert.deepEqual(classifyAssetFile('detail-2400.avif'), { role: 'detail-2400.avif', group: 'ui-avif', ext: 'avif' });
  assert.deepEqual(classifyAssetFile('hero-1200.avif'), { role: 'hero-1200.avif', group: 'ui-avif', ext: 'avif' });
  assert.deepEqual(classifyAssetFile('pin.jpg'), { role: 'pin.jpg', group: 'pinterest-pin', ext: 'jpg' });
  assert.deepEqual(classifyAssetFile('alpine-4k-original.jpg'), { role: 'download:original', group: 'download', ext: 'jpg' });
  assert.deepEqual(classifyAssetFile('alpine-4k-3840x2160.jpg'), { role: 'download:3840x2160', group: 'download', ext: 'jpg' });

  assert.equal(classifyWallpaperFormat({ width: 3840, height: 2160, orientation: 'landscape' }), 'Desktop 4K UHD (16:9)');
  assert.equal(classifyWallpaperFormat({ width: 3840, height: 1600, orientation: 'landscape' }), 'Ultrawide (21:9)');
  assert.equal(classifyWallpaperFormat({ width: 5120, height: 1440, orientation: 'landscape' }), 'Dual Monitor (32:9)');
  assert.equal(classifyWallpaperFormat({ width: 7680, height: 1440, orientation: 'landscape' }), 'Triple Monitor (48:9)');
  assert.equal(classifyWallpaperFormat({ width: 1440, height: 3120, orientation: 'portrait' }), 'Phone Portrait (9:16 / QHD+)');
});

test('calculateR2MonthlyCostUsd enforces 10 GB Free Tier ($0) and $0.015/GB overage', () => {
  assert.equal(calculateR2MonthlyCostUsd(0), 0);
  assert.equal(calculateR2MonthlyCostUsd(R2_PRICING.freeTierBytesDecimal), 0);
  assert.equal(calculateR2MonthlyCostUsd(20_000_000_000), 0.15);
  assert.equal(calculateR2MonthlyCostUsd(110_000_000_000), 1.5);
});

test('runAssetBudgetAudit audits all active + retired wallpapers with exact accounting and valid Markdown report', () => {
  const expectedActive = fs
    .readdirSync(path.join(ROOT, 'src', 'content', 'wallpapers'))
    .filter((f) => f.endsWith('.json') && !RETIRED.has(f.replace(/\.json$/, ''))).length;
  assert.ok(expectedActive >= 786, `Expected >=786 active wallpapers, got ${expectedActive}`);

  const report = runAssetBudgetAudit(ROOT);

  assert.equal(report.counts.activeWallpapers, expectedActive);
  assert.equal(report.counts.retiredWallpapers, RETIRED.size);
  assert.equal(report.counts.orphanSlugs, 0);
  assert.equal(
    report.storage.activeTotalBytes + report.storage.retiredTotalBytes + report.storage.orphanTotalBytes,
    report.storage.totalR2Bytes,
    'Storage buckets must sum exactly to total R2 bytes',
  );
  assert.ok(report.storage.freeTierUsedPctDecimal > 10 && report.storage.freeTierUsedPctDecimal < 50);

  // Empirical AVIF vs WebP savings on the real active corpus
  assert.equal(report.empiricalCompression.thumbPairs, expectedActive);
  assert.equal(report.empiricalCompression.previewPairs, expectedActive);
  assert.ok(report.empiricalCompression.thumbAvifSavingsPct > 15, 'AVIF thumbs should beat WebP by >15%');
  assert.ok(report.empiricalCompression.previewAvifSavingsPct > 25, 'AVIF previews should beat WebP by >25%');

  // Monotonic capacity gain across optimization tiers
  assert.equal(report.scenarios.length, 5);
  for (let i = 1; i < report.scenarios.length; i++) {
    assert.ok(
      report.scenarios[i].maxActiveIn10GbFreeTier > report.scenarios[i - 1].maxActiveIn10GbFreeTier,
      `Scenario ${i} should fit more wallpapers in 10 GB free tier than scenario ${i - 1}`,
    );
  }

  // Markdown report exists and contains core sections
  const md = renderAuditMarkdown(report);
  assert.ok(md.includes('Cloudflare R2 Free Tier (10 GB'));
  assert.ok(md.includes(String(expectedActive)));
  assert.ok(fs.existsSync(path.join(ROOT, 'AG_R2_CAPACITY_AUDIT.md')));
});
