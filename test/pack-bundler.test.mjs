import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  BUNDLE_UPSELL_TIERS,
  PERSONAL_USE_LICENSE,
  PHOTO_CLAIM_RE,
  buildPackCatalog,
  buildPaletteSpec,
  buildZipManifest,
  computePackPricing,
  emitPackScaffolds,
  hexToRgb,
  relativeLuminance,
  renderLicenseText,
  renderSetupReadme,
} from '../scripts/wallpaper-factory/generate-pack-bundles.mjs';

const REPO_ROOT = process.cwd();
const BLUEPRINTS_PATH = path.join(REPO_ROOT, 'scripts/wallpaper-factory/bestseller_blueprints.json');
const CATALOG_PATH = path.join(REPO_ROOT, 'scripts/wallpaper-factory/pack_catalog_ready.json');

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
  '/create/',
]);

const VALID_CAT_HUBS = new Set([
  '/dark/',
  '/minimal/',
  '/category/abstract/',
  '/category/architecture/',
  '/category/cars/',
  '/category/motivation/',
  '/category/nature/',
  '/category/space/',
  '/category/sports/',
]);

test('computePackPricing keeps every pack format tier strictly inside the $3–$9 range', () => {
  const p3 = computePackPricing({ format_count: 3, pack_tier: 'commercial_3_4_format' });
  const p4 = computePackPricing({ format_count: 4, pack_tier: 'commercial_3_4_format' });
  const p5 = computePackPricing({ format_count: 5, pack_tier: 'flagship_5_format' });

  for (const p of [p3, p4, p5]) {
    assert.ok(p.kofi_pwyw_min_usd >= 3 && p.kofi_pwyw_min_usd <= 9);
    assert.ok(p.launch_price_usd >= 3 && p.launch_price_usd <= 9);
    assert.ok(p.regular_price_usd >= p.launch_price_usd && p.regular_price_usd <= 9);
  }
  assert.ok(p3.regular_price_usd < p4.regular_price_usd && p4.regular_price_usd < p5.regular_price_usd);
});

test('hexToRgb, relativeLuminance, and buildPaletteSpec output accurate RGB & copyable sync blocks', () => {
  assert.deepEqual(hexToRgb('#000000'), { r: 0, g: 0, b: 0 });
  assert.deepEqual(hexToRgb('#E8A85A'), { r: 232, g: 168, b: 90 });
  assert.equal(relativeLuminance('#000000'), 0);
  assert.equal(relativeLuminance('#FFFFFF'), 1);
  assert.throws(() => hexToRgb('#ZZZZZZ'), /Invalid HEX/);

  const pal = buildPaletteSpec({
    pack_name: 'Obsidian Fluted Amber — Complete Setup Pack',
    palette_hex: ['#000000', '#0B0A0C', '#B8621B', '#E8A85A', '#F4D5A6'],
    desk_rgb_accent: '#E8A85A',
    is_amoled: true,
  });

  assert.equal(pal.swatches.length, 5);
  assert.equal(pal.swatches[0].hex, '#000000');
  assert.equal(pal.swatches[0].luminance, 0);
  assert.equal(pal.desk_rgb_accent, '#E8A85A');
  assert.deepEqual(pal.desk_rgb_triplet, [232, 168, 90]);
  assert.match(pal.css_variables, /--ps-desk-accent: #E8A85A;/);
  assert.match(pal.copy_block_plain, /Govee \/ Philips Hue \/ WLED Accent : #E8A85A/);
});

test('buildZipManifest includes Home Screen blur, bezel splits, palette, license, and setup readme', () => {
  const manifest = buildZipManifest(
    { pack_id: 'pack-demo-5fmt' },
    [
      { slug: 'demo-phone', format: 'phone_9x16', master_resolution: '1440x3120' },
      { slug: 'demo-4k', format: 'desktop_16x9', master_resolution: '3840x2160' },
      { slug: 'demo-21x9', format: 'ultrawide_21x9', master_resolution: '3840x1600' },
      { slug: 'demo-32x9', format: 'dual_32x9', master_resolution: '5120x1440' },
      { slug: 'demo-48x9', format: 'triple_48x9', master_resolution: '7680x1440' },
    ],
  );

  assert.equal(manifest.zip_filename, 'prettyscreens-pack-demo-5fmt.zip');
  assert.equal(manifest.master_image_count, 5);
  assert.ok(manifest.files.some((f) => f.includes('home-screen-blur-1440x3120.png')));
  assert.ok(manifest.files.some((f) => f.includes('01-left-2560x1440.png')));
  assert.ok(manifest.files.some((f) => f.includes('02-right-2560x1440.png')));
  assert.ok(manifest.files.some((f) => f.includes('02-center-2560x1440.png')));
  assert.ok(manifest.files.some((f) => f.includes('5760x1080-span.png')));
  assert.ok(manifest.files.includes('00-Palette-and-License/palette.json'));
  assert.ok(manifest.files.includes('00-Palette-and-License/DESK-SYNC-HEX.txt'));
  assert.ok(manifest.files.includes(`00-Palette-and-License/${PERSONAL_USE_LICENSE.filename}`));
  assert.ok(manifest.files.includes('00-Palette-and-License/README-SETUP.txt'));
  assert.equal(manifest.total_files, manifest.files.length);
});

test('pack_catalog_ready.json stays deterministically synced with all 150 Setup Packs and passes SEO/funnel/uniqueness invariants', () => {
  const sourceData = JSON.parse(fs.readFileSync(BLUEPRINTS_PATH, 'utf8'));
  const diskCatalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const rebuiltCatalog = buildPackCatalog(sourceData);

  assert.deepEqual(diskCatalog, rebuiltCatalog, 'pack_catalog_ready.json must match deterministic output of generate-pack-bundles.mjs');
  assert.equal(diskCatalog.schema_version, '3.0.0');
  assert.equal(diskCatalog.summary.total_packs, 150);
  assert.equal(diskCatalog.summary.flagship_5_format_packs, 30);
  assert.equal(diskCatalog.summary.commercial_3_4_format_packs, 120);
  assert.equal(diskCatalog.summary.total_master_blueprints_bundled, 570);
  assert.equal(diskCatalog.summary.total_pinterest_pins_ready, 300);
  assert.deepEqual(diskCatalog.summary.by_launch_wave, { wave_1: 38, wave_2: 38, wave_3: 38, wave_4: 36 });
  assert.deepEqual(diskCatalog.summary.price_range_usd, { min: 3, max: 9 });
  assert.equal(diskCatalog.bundle_upsell_tiers.length, BUNDLE_UPSELL_TIERS.length);

  const guideSlugs = new Set(
    fs.readdirSync(path.join(REPO_ROOT, 'src/content/guides')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')),
  );

  const seenSkus = new Set();
  const seenStoreTitles = new Set();
  const seenPinTitles = new Set();

  for (const pack of diskCatalog.packs) {
    assert.match(pack.sku, /^PS-PACK-\d{2,3}$/);
    assert.ok(!seenSkus.has(pack.sku), `Duplicate SKU: ${pack.sku}`);
    seenSkus.add(pack.sku);

    assert.ok(pack.pricing.kofi_pwyw_min_usd >= 3 && pack.pricing.regular_price_usd <= 9, `Price out of $3-$9 bounds on ${pack.sku}`);
    assert.ok(pack.pricing.launch_price_usd <= pack.pricing.regular_price_usd, `Launch > regular price on ${pack.sku}`);

    // SEO metadata & storefront copy checks
    assert.ok(pack.storefront.seo_meta_title.length >= 25 && pack.storefront.seo_meta_title.length <= 60, `SEO title length on ${pack.sku}`);
    assert.ok(pack.storefront.seo_meta_description.length >= 120 && pack.storefront.seo_meta_description.length <= 160, `SEO desc length on ${pack.sku}`);
    assert.ok(!seenStoreTitles.has(pack.storefront.lemon_squeezy.product_name.toLowerCase()), `Duplicate storefront title on ${pack.sku}`);
    seenStoreTitles.add(pack.storefront.lemon_squeezy.product_name.toLowerCase());

    assert.doesNotMatch(pack.storefront.seo_meta_description, PHOTO_CLAIM_RE, `PHOTO_CLAIM in SEO desc on ${pack.sku}`);
    assert.doesNotMatch(pack.storefront.lemon_squeezy.markdown_description, PHOTO_CLAIM_RE, `PHOTO_CLAIM in Lemon Squeezy copy on ${pack.sku}`);
    assert.doesNotMatch(pack.storefront.kofi.markdown_description, PHOTO_CLAIM_RE, `PHOTO_CLAIM in Ko-fi copy on ${pack.sku}`);

    // Palette & License checks
    assert.ok(pack.palette.swatches.length >= 4, `Palette swatches missing on ${pack.sku}`);
    assert.match(pack.palette.desk_rgb_accent, /^#[0-9A-F]{6}$/, `Invalid accent HEX on ${pack.sku}`);
    assert.equal(pack.license.license_id, PERSONAL_USE_LICENSE.license_id);
    assert.ok(renderLicenseText(pack).includes('PERMITTED USES'));
    assert.ok(renderSetupReadme(pack).includes(pack.zip_manifest.zip_filename));

    // Funnel URL checks (zero broken/non-canonical links)
    assert.ok(VALID_CAT_HUBS.has(pack.funnel.category_hub_url), `Invalid category hub on ${pack.sku}: ${pack.funnel.category_hub_url}`);
    assert.ok(VALID_TOOLS.has(pack.funnel.primary_tool_url), `Invalid primary tool on ${pack.sku}: ${pack.funnel.primary_tool_url}`);
    assert.ok(VALID_TOOLS.has(pack.funnel.secondary_tool_url), `Invalid secondary tool on ${pack.sku}: ${pack.funnel.secondary_tool_url}`);
    const guideSlug = pack.funnel.primary_guide_url.replace(/^\/guides\//, '').replace(/\/$/, '');
    assert.ok(guideSlugs.has(guideSlug), `Broken primary guide link on ${pack.sku}: ${pack.funnel.primary_guide_url}`);

    // Pinterest Pin Kit checks (2 unique pins per pack)
    assert.equal(pack.pinterest_pins.length, 2, `${pack.sku} must have 2 Pinterest pins`);
    for (const pin of pack.pinterest_pins) {
      assert.ok(pin.pin_title.length >= 25 && pin.pin_title.length <= 100, `Pin title length on ${pin.pin_id}`);
      assert.ok(pin.pin_description.length >= 160 && pin.pin_description.length <= 500, `Pin desc length on ${pin.pin_id}`);
      assert.doesNotMatch(pin.pin_description, PHOTO_CLAIM_RE, `PHOTO_CLAIM in pin ${pin.pin_id}`);
      assert.ok(!seenPinTitles.has(pin.pin_title.toLowerCase()), `Duplicate pin title: ${pin.pin_title}`);
      seenPinTitles.add(pin.pin_title.toLowerCase());
    }
  }
});

test('emitPackScaffolds materializes complete staging folders and cleans up cleanly', async () => {
  const diskCatalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const miniCatalog = { ...diskCatalog, packs: diskCatalog.packs.slice(0, 2) };
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'ps-pack-bundler-'));
  try {
    const res = await emitPackScaffolds(miniCatalog, tmpDir);
    assert.equal(res.writtenFolders, 2);
    assert.equal(res.writtenFiles, 16);

    const firstFolder = path.join(tmpDir, `ps-pack-01-${miniCatalog.packs[0].pack_id}`);
    const licenseTxt = await fsp.readFile(path.join(firstFolder, '00-Palette-and-License', 'LICENSE-PERSONAL.txt'), 'utf8');
    const lsMd = await fsp.readFile(path.join(firstFolder, '_storefront-copy', 'LEMON-SQUEEZY-LISTING.md'), 'utf8');
    const pinsJson = JSON.parse(await fsp.readFile(path.join(firstFolder, '_storefront-copy', 'PINTEREST-PINS.json'), 'utf8'));

    assert.match(licenseTxt, /PrettyScreens Personal Multi-Device License/);
    assert.match(lsMd, /What You Get Inside the Instant ZIP Download/);
    assert.equal(pinsJson.length, 2);
  } finally {
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});
