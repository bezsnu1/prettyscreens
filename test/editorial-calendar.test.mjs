import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  FORMAT_ORDER,
  MONTH_DEFINITIONS,
  buildEditorialCalendar,
} from '../scripts/wallpaper-factory/generate-editorial-calendar.mjs';

const REPO_ROOT = process.cwd();
const BLUEPRINTS_PATH = path.join(REPO_ROOT, 'scripts/wallpaper-factory/bestseller_blueprints.json');
const CATALOG_PATH = path.join(REPO_ROOT, 'scripts/wallpaper-factory/pack_catalog_ready.json');
const CALENDAR_PATH = path.join(REPO_ROOT, 'scripts/wallpaper-factory/editorial_calendar_12m.json');
const GUIDES_DIR = path.join(REPO_ROOT, 'src/content/guides');

const VALID_TOOLS = new Set([
  '/tools/amoled-black-checker/',
  '/tools/lock-screen-preview/',
  '/tools/depth-effect-crop-checker/',
  '/tools/wallpaper-color-palette/',
  '/tools/desktop-icon-organizer/',
  '/tools/screen-resolution/',
  '/tools/dual-monitor-splitter/',
  '/tools/triple-monitor-splitter/',
  '/tools/mac-dual-monitor-wallpaper-splitter/',
  '/tools/vertical-horizontal-wallpaper-splitter/',
  '/tools/stacked-monitor-wallpaper-splitter/',
]);

const VALID_RSS_FEEDS = new Set([
  '/pinterest-phone.xml',
  '/pinterest-dual-ultrawide.xml',
  '/pinterest-matching.xml',
  '/pinterest-amoled.xml',
  '/pinterest-minimal.xml',
  '/pinterest-motivation.xml',
  '/pinterest-nature.xml',
  '/pinterest-cars.xml',
  '/pinterest-space.xml',
  '/pinterest-winter.xml',
  '/pinterest-quiet-luxury.xml',
  '/pinterest-monochrome-ink.xml',
  '/pinterest-gaming.xml',
]);

test('MONTH_DEFINITIONS sums cleanly to 12 months, 5,000 blueprints (416–417/mo), and 250 packs (50 flagship)', () => {
  assert.equal(MONTH_DEFINITIONS.length, 12);
  let totalPacks = 0;
  let totalFlagship = 0;
  let totalBps = 0;
  const fmtTotals = Object.fromEntries(FORMAT_ORDER.map((f) => [f, 0]));

  MONTH_DEFINITIONS.forEach((m, idx) => {
    assert.equal(m.month_number, idx + 1);
    assert.equal(m.month_id, `2027-${String(idx + 1).padStart(2, '0')}`);
    totalPacks += m.pack_quota;
    totalFlagship += m.flagship_quota;
    const monthSum = FORMAT_ORDER.reduce((s, f) => s + m.format_quotas[f], 0);
    assert.ok(monthSum === 416 || monthSum === 417, `${m.month_id} format quotas must sum to 416 or 417, got ${monthSum}`);
    totalBps += monthSum;
    for (const f of FORMAT_ORDER) fmtTotals[f] += m.format_quotas[f];
    for (const t of m.featured_tools) assert.ok(VALID_TOOLS.has(t), `Invalid tool ${t} in ${m.month_id}`);
    for (const r of m.featured_rss_feeds) assert.ok(VALID_RSS_FEEDS.has(r), `Invalid RSS feed ${r} in ${m.month_id}`);
  });

  assert.equal(totalBps, 5000);
  assert.equal(totalPacks, 250);
  assert.equal(totalFlagship, 50);
  assert.deepEqual(fmtTotals, {
    phone_9x16: 1500,
    desktop_16x9: 1250,
    ultrawide_21x9: 900,
    dual_32x9: 900,
    triple_48x9: 450,
  });
});

test('editorial_calendar_12m.json stays deterministically synced with all 5,000 blueprints, 250 packs, and all SEO guides', () => {
  const blueprintsData = JSON.parse(fs.readFileSync(BLUEPRINTS_PATH, 'utf8'));
  const catalogData = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const diskCalendar = JSON.parse(fs.readFileSync(CALENDAR_PATH, 'utf8'));
  const guideSlugs = fs
    .readdirSync(GUIDES_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.replace(/\.md$/, ''))
    .sort();
  assert.ok(guideSlugs.length >= 100, `Expected at least all SEO guides, found ${guideSlugs.length}`);

  const rebuilt = buildEditorialCalendar(blueprintsData, catalogData, guideSlugs);
  assert.deepEqual(diskCalendar, rebuilt, 'editorial_calendar_12m.json must match deterministic generator output');

  assert.equal(diskCalendar.schema_version, '2.0.0');
  assert.equal(diskCalendar.summary.total_months, 12);
  assert.equal(diskCalendar.summary.total_weeks, 48);
  assert.equal(diskCalendar.summary.total_blueprints_scheduled, 5000);
  assert.equal(diskCalendar.summary.total_setup_packs_scheduled, 250);
  assert.equal(diskCalendar.summary.total_flagship_packs_scheduled, 50);
  assert.equal(diskCalendar.summary.total_commercial_packs_scheduled, 200);
  assert.equal(diskCalendar.summary.total_pinterest_pack_pins_scheduled, 500);
  assert.equal(diskCalendar.summary.total_seo_guides_mapped, guideSlugs.length);
  assert.equal(diskCalendar.summary.total_pack_retail_value_usd, 1650);

  const validBpIds = new Set(blueprintsData.blueprints.map((b) => b.id));
  const packToBpIds = new Map(
    catalogData.packs.map((p) => [p.sku, new Set(p.included_resolutions.map((r) => r.blueprint_id))]),
  );
  const validGuideSet = new Set(guideSlugs);

  const scheduledBps = new Set();
  const scheduledPacks = new Set();
  const scheduledGuides = new Set();

  for (const month of diskCalendar.months) {
    assert.ok(
      month.metrics.total_blueprints === 416 || month.metrics.total_blueprints === 417,
      `${month.month_id} must schedule 416 or 417 blueprints`,
    );
    assert.equal(month.weeks.length, 4, `${month.month_id} must contain 4 weekly drops`);

    const monthBpIds = new Set();
    const monthPackSkus = new Set(month.setup_packs.map((p) => p.sku));

    for (const guideHref of month.seo_guides_to_refresh) {
      const slug = guideHref.replace(/^\/guides\//, '').replace(/\/$/, '');
      assert.ok(validGuideSet.has(slug), `Unknown guide ${guideHref} in ${month.month_id}`);
      assert.ok(!scheduledGuides.has(slug), `Duplicate guide ${slug} across months`);
      scheduledGuides.add(slug);
    }

    for (const week of month.weeks) {
      const { monday_seo_hero, wednesday_multimonitor_dev, friday_setup_pack_launch, sunday_amoled_depth_community } =
        week.drops;

      // Verify every Friday pack drops all of its blueprints in that exact same week
      const expectedFridayBps = new Set();
      for (const sku of friday_setup_pack_launch.pack_skus) {
        assert.ok(monthPackSkus.has(sku), `${sku} listed in ${week.label} missing from month manifest`);
        assert.ok(!scheduledPacks.has(sku), `Duplicate pack ${sku} across weeks`);
        scheduledPacks.add(sku);
        for (const bpId of packToBpIds.get(sku)) expectedFridayBps.add(bpId);
      }
      assert.deepEqual(
        new Set(friday_setup_pack_launch.blueprint_ids),
        expectedFridayBps,
        `Friday drop blueprints in ${week.label} must match pack blueprints 1:1`,
      );

      const weekAllIds = [
        ...monday_seo_hero.blueprint_ids,
        ...wednesday_multimonitor_dev.blueprint_ids,
        ...friday_setup_pack_launch.blueprint_ids,
        ...sunday_amoled_depth_community.blueprint_ids,
      ];
      assert.equal(week.total_blueprints, weekAllIds.length, `Week count mismatch in ${week.label}`);
      for (const id of weekAllIds) {
        assert.ok(validBpIds.has(id), `Unknown blueprint ID ${id} in ${week.label}`);
        assert.ok(!scheduledBps.has(id), `Duplicate blueprint ID ${id} scheduled across calendar`);
        scheduledBps.add(id);
        monthBpIds.add(id);
      }
    }

    assert.equal(monthBpIds.size, month.metrics.total_blueprints, `Weekly drops in ${month.month_id} must match month total`);
  }

  assert.equal(scheduledBps.size, 5000);
  assert.equal(scheduledPacks.size, 250);
  assert.equal(scheduledGuides.size, guideSlugs.length);
});
