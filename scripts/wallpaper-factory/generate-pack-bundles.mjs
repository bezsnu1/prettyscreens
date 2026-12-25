#!/usr/bin/env node
// Automated Multi-Device Setup Pack Bundler & Storefront Catalog Generator for PrettyScreens.com
// Reads scripts/wallpaper-factory/bestseller_blueprints.json (250 setup packs) and outputs
// scripts/wallpaper-factory/pack_catalog_ready.json (plus optional local ZIP-ready staging folders).

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

export const DEFAULT_INPUT_PATH = path.join(__dirname, 'bestseller_blueprints.json');
export const DEFAULT_OUTPUT_PATH = path.join(__dirname, 'pack_catalog_ready.json');

export const PHOTO_CLAIM_RE =
  /\bphotographed\b|\bthis photo(?:graph)?\b|\breal photo(?:graph)?\b|\bshot on\b|\bcaptured (?:on|with) (?:a |an )?(?:camera|film|drone|dslr)\b/i;

export const CANONICAL_CATEGORY_HREF = {
  dark: '/dark/',
  minimal: '/minimal/',
  abstract: '/category/abstract/',
  architecture: '/category/architecture/',
  cars: '/category/cars/',
  motivation: '/category/motivation/',
  nature: '/category/nature/',
  space: '/category/space/',
  sports: '/category/sports/',
};

export const FORMAT_LABELS = {
  phone_9x16: {
    short: 'Phone 9:16',
    device: 'iPhone & Android OLED',
    master: '1440×3120',
    folder: '01-Phone-1440x3120',
    note: 'Clean top 34% clock zone for iOS 26/27 Liquid Glass & Android lock screens',
  },
  desktop_16x9: {
    short: 'Desktop 4K 16:9',
    device: '4K Desktop & Laptop',
    master: '3840×2160',
    folder: '02-Desktop-4K-3840x2160',
    note: 'Calm left 25%–30% shortcut column & smooth bottom taskbar/Dock zone',
  },
  ultrawide_21x9: {
    short: 'Ultrawide 21:9',
    device: '34"–38" Curved & QD-OLED',
    master: '3840×1600',
    folder: '03-Ultrawide-21x9-3840x1600',
    note: 'Native 2.4:1 sweep (supersamples cleanly to 3440×1440 & 2560×1080)',
  },
  dual_32x9: {
    short: 'Dual Monitor 32:9',
    device: '49" Super-Ultrawide & 2×1440p',
    master: '5120×1440',
    folder: '04-Dual-32x9-5120x1440',
    note: 'Bezel-safe center seam (44%–56%) + pre-split Left & Right 2560×1440 PNGs',
  },
  triple_48x9: {
    short: 'Triple Monitor 48:9',
    device: '3×1440p & 3×1080p Cockpit',
    master: '7680×1440',
    folder: '05-Triple-48x9-7680x1440',
    note: 'Bezel-safe 33%/66% seams + pre-split Left/Center/Right 2560×1440 & 1920×1080 PNGs',
  },
};

export const PERSONAL_USE_LICENSE = {
  license_id: 'prettyscreens-personal-multi-device-v1',
  name: 'PrettyScreens Personal Multi-Device License (v1.0)',
  filename: 'LICENSE-PERSONAL.txt',
  summary:
    'Unlimited personal use across all phones, laptops, monitors, and multi-screen workstations you own. Commercial resale, file redistribution, NFT minting, print-on-demand, and AI dataset redistribution are strictly prohibited.',
  permitted_uses: [
    'Install on unlimited personal devices you personally own (smartphones, laptops, 4K desktops, ultrawide, dual-monitor, and triple-monitor setups).',
    'Crop, split, or apply local blur/tint adjustments for personal Lock Screen, Home Screen, Always-On Display, or multi-monitor alignment.',
    'Feature passively on your own screens inside non-commercial desk-setup photos, YouTube/TikTok workspace tours, or Reddit battlestation posts (crediting prettyscreens.com is appreciated).',
  ],
  prohibited_uses: [
    'Reselling, sublicensing, or redistributing the original or modified wallpaper files (paid or free) on Gumroad, Etsy, Telegram, Discord packs, wallpaper apps, or public repositories.',
    'Using the artwork for commercial merchandise, physical prints for sale, client branding, book/album covers, or SaaS/app bundled assets without a separate written commercial license.',
    'Minting as NFTs or packaging into third-party AI training or stock-asset datasets.',
  ],
  contact: 'contact@prettyscreens.com',
  website: 'https://prettyscreens.com/terms/',
};

export const BUNDLE_UPSELL_TIERS = [
  {
    tier_id: 'bundle-3-pack-mix',
    name: 'Curated 3-Pack Setup Bundle (Pick Any 3)',
    price_usd: 15,
    price_display: '$15',
    compare_at_usd: 21,
    savings_pct: 29,
    channels: ['Lemon Squeezy', 'Ko-fi'],
    positioning: 'Ideal checkout upsell for desk-setup enthusiasts rotating daylight + night OLED + weekend packs.',
  },
  {
    tier_id: 'bundle-50-flagship-collection',
    name: 'Complete 50-Pack Flagship Collection (250 Masters, All 5 Formats)',
    price_usd: 69,
    price_display: '$69',
    compare_at_usd: 450,
    savings_pct: 85,
    channels: ['Lemon Squeezy', 'Ko-fi'],
    positioning: 'All 50 flagship 5-format packs (Phone 9:16 through Triple 48:9) in one studio archive.',
  },
  {
    tier_id: 'bundle-250-studio-vault',
    name: 'PrettyScreens Complete 250-Pack Studio Vault (950 Native Masters)',
    price_usd: 149,
    price_display: '$149',
    compare_at_usd: 1650,
    savings_pct: 91,
    channels: ['Lemon Squeezy'],
    positioning: 'Anchor lifetime archive unlocking all 250 Multi-Device Setup Packs, pre-split bezel sets, and HEX desk palettes.',
  },
];

const SWATCH_ROLES = ['Deep Base / Background', 'Shadow Depth', 'Midtone Surface', 'Primary Accent', 'Soft Highlight'];

export function hexToRgb(hex) {
  const clean = String(hex).trim().replace(/^#/, '');
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) {
    throw new Error(`Invalid HEX color: ${hex}`);
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return { r, g, b };
}

export function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return Number((0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)).toFixed(4));
}

export function computePackPricing(pack) {
  const count = Number(pack.format_count ?? pack.formats?.length ?? 3);
  if (count >= 5 || pack.pack_tier === 'flagship_5_format') {
    return {
      currency: 'USD',
      tier_label: '5-Format Flagship Complete Setup Pack',
      launch_price_usd: 7,
      regular_price_usd: 9,
      kofi_pwyw_min_usd: 6,
      price_display_launch: '$7',
      price_display_regular: '$9',
      kofi_pwyw_label: '$6+ (Pay What You Want)',
      recommended_discount_code: 'SETUP20',
      pricing_rationale:
        'Flagship 5-format anchor under the $10 psychological barrier — covers Phone, 4K, 21:9, 32:9, and 48:9 plus pre-split bezel masters.',
    };
  }
  if (count === 4) {
    return {
      currency: 'USD',
      tier_label: '4-Format Multi-Device Setup Pack',
      launch_price_usd: 5,
      regular_price_usd: 7,
      kofi_pwyw_min_usd: 4,
      price_display_launch: '$5',
      price_display_regular: '$7',
      kofi_pwyw_label: '$4+ (Pay What You Want)',
      recommended_discount_code: 'SETUP20',
      pricing_rationale:
        'High-conversion mid-tier ($5 launch / $7 regular) covering Phone + 4K + 21:9 + Dual 32:9 setups.',
    };
  }
  return {
    currency: 'USD',
    tier_label: '3-Format Focused Setup Pack',
    launch_price_usd: 4,
    regular_price_usd: 5,
    kofi_pwyw_min_usd: 3,
    price_display_launch: '$4',
    price_display_regular: '$5',
    kofi_pwyw_label: '$3+ (Pay What You Want)',
    recommended_discount_code: 'SETUP20',
    pricing_rationale:
      'Low-friction impulse entry tier ($3+ on Ko-fi / $4–$5 on Lemon Squeezy) built for first-time buyers and multi-pack cart adds.',
  };
}

export function buildPaletteSpec(pack) {
  const hexes = pack.palette_hex || [];
  const swatches = hexes.map((rawHex, idx) => {
    const hex = rawHex.toUpperCase();
    const rgb = hexToRgb(hex);
    return {
      index: idx + 1,
      role: SWATCH_ROLES[idx] || `Accent ${idx + 1}`,
      hex,
      rgb: [rgb.r, rgb.g, rgb.b],
      rgb_css: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
      luminance: relativeLuminance(hex),
    };
  });

  const accentHex = (pack.desk_rgb_accent || swatches[3]?.hex || swatches[swatches.length - 1]?.hex || '#88C0D0').toUpperCase();
  const accentRgb = hexToRgb(accentHex);

  const cssVariables = [
    ':root {',
    ...swatches.map((s) => `  --ps-color-${s.index}: ${s.hex}; /* ${s.role} */`),
    `  --ps-desk-accent: ${accentHex};`,
    '}',
  ].join('\n');

  const copyBlockLines = [
    `# ${pack.pack_name} — Desk & OS Color Sync Palette`,
    `# Source: https://prettyscreens.com`,
    '',
    ...swatches.map((s) => `${s.role.padEnd(23, ' ')} : ${s.hex}  (${s.rgb_css})`),
    '',
    `Govee / Philips Hue / WLED Accent : ${accentHex}  (R:${accentRgb.r} G:${accentRgb.g} B:${accentRgb.b})`,
    `Windows 11 / macOS Accent Swatch  : ${accentHex}`,
    `OLED True-Black Mode              : ${pack.is_amoled ? 'YES (Verified >=55% #000000)' : 'NO (Matte Low-Glare Calibration)'}`,
  ];

  return {
    swatches,
    desk_rgb_accent: accentHex,
    desk_rgb_triplet: [accentRgb.r, accentRgb.g, accentRgb.b],
    govee_wled_hue_hex: accentHex,
    windows_accent_hex: accentHex,
    css_variables: cssVariables,
    copy_block_plain: copyBlockLines.join('\n'),
  };
}

export function buildIncludedResolutions(pack, bpMap, formatSpecs) {
  const items = [];
  for (const ref of pack.blueprints) {
    const bp = bpMap.get(ref.id);
    const fmt = ref.format;
    const label = FORMAT_LABELS[fmt];
    const spec = formatSpecs?.[fmt];
    items.push({
      blueprint_id: ref.id,
      slug: ref.slug,
      title: bp?.title ?? ref.slug,
      format: fmt,
      format_label: label.short,
      device_target: label.device,
      master_resolution: ref.resolution,
      aspect_ratio: spec?.aspect_ratio ?? bp?.aspect_ratio ?? '',
      derived_resolutions: spec?.derived_downloads ?? [],
      composition_note: label.note,
      ios_depth_effect_ready: Boolean(bp?.ios_depth_effect_ready),
      is_amoled: Boolean(bp?.is_amoled),
      amoled_black_target_pct: bp?.amoled_black_target_pct ?? (pack.is_amoled ? 70 : 0),
    });
  }
  return items;
}

export function buildZipManifest(pack, resolutions) {
  const files = [];
  for (const r of resolutions) {
    const folder = FORMAT_LABELS[r.format].folder;
    files.push(`${folder}/${r.slug}-${r.master_resolution}.png`);
    if (r.format === 'phone_9x16') {
      files.push(`${folder}/${r.slug}-home-screen-blur-1440x3120.png`);
    }
    if (r.format === 'dual_32x9') {
      files.push(`${folder}/pre-split-bezel-safe/${r.slug}-01-left-2560x1440.png`);
      files.push(`${folder}/pre-split-bezel-safe/${r.slug}-02-right-2560x1440.png`);
    }
    if (r.format === 'triple_48x9') {
      files.push(`${folder}/pre-split-bezel-safe/${r.slug}-01-left-2560x1440.png`);
      files.push(`${folder}/pre-split-bezel-safe/${r.slug}-02-center-2560x1440.png`);
      files.push(`${folder}/pre-split-bezel-safe/${r.slug}-03-right-2560x1440.png`);
      files.push(`${folder}/pre-split-1080p/${r.slug}-5760x1080-span.png`);
    }
  }
  files.push('00-Palette-and-License/palette.json');
  files.push('00-Palette-and-License/DESK-SYNC-HEX.txt');
  files.push(`00-Palette-and-License/${PERSONAL_USE_LICENSE.filename}`);
  files.push('00-Palette-and-License/README-SETUP.txt');

  return {
    zip_filename: `prettyscreens-${pack.pack_id}.zip`,
    total_files: files.length,
    master_image_count: resolutions.length,
    bonus_asset_count: files.length - resolutions.length,
    files,
  };
}

export function resolveFunnelLinks(pack, resolutions) {
  const leadRes =
    resolutions.find((r) => r.format === 'phone_9x16') ||
    resolutions.find((r) => r.format === 'desktop_16x9') ||
    resolutions[0];

  const categoryHub = CANONICAL_CATEGORY_HREF[pack.category] || '/minimal/';
  const hasPhone = pack.formats.includes('phone_9x16');
  const hasDual = pack.formats.includes('dual_32x9');
  const hasTriple = pack.formats.includes('triple_48x9');
  const hasDepth = resolutions.some((r) => r.ios_depth_effect_ready);

  let primaryTool = '/tools/wallpaper-color-palette/';
  let secondaryTool = '/tools/desktop-icon-organizer/';
  let primaryGuide = '/guides/minimalist-desk-setup-wallpaper-matching/';

  if (pack.is_amoled) {
    primaryTool = '/tools/amoled-black-checker/';
    secondaryTool = hasTriple
      ? '/tools/triple-monitor-splitter/'
      : hasDual
        ? '/tools/dual-monitor-splitter/'
        : '/tools/lock-screen-preview/';
    primaryGuide = hasPhone
      ? '/guides/best-true-black-amoled-wallpapers-battery-life/'
      : '/guides/calibrate-oled-wallpapers-true-black-zero-burn-in/';
  } else if (hasTriple) {
    primaryTool = '/tools/triple-monitor-splitter/';
    secondaryTool = '/tools/dual-monitor-splitter/';
    primaryGuide = '/guides/dual-vs-triple-monitor-wallpaper-setup-guide/';
  } else if (hasDepth) {
    primaryTool = '/tools/depth-effect-crop-checker/';
    secondaryTool = '/tools/lock-screen-preview/';
    primaryGuide = '/guides/iphone-16-17-pro-lock-screen-depth-effect-guide/';
  } else if (hasDual) {
    primaryTool = '/tools/dual-monitor-splitter/';
    secondaryTool = '/tools/wallpaper-color-palette/';
    primaryGuide = '/guides/5120x1440-super-ultrawide-setup-scaling-guide/';
  }

  return {
    free_lead_magnet_slug: leadRes.slug,
    free_lead_magnet_format: leadRes.format,
    free_lead_magnet_url: `https://prettyscreens.com/wallpaper/${leadRes.slug}/`,
    category_hub_url: categoryHub,
    primary_tool_url: primaryTool,
    secondary_tool_url: secondaryTool,
    primary_guide_url: primaryGuide,
  };
}

function cleanBaseTitle(packName) {
  return packName.replace(/\s+[—–-]\s+.*$/, '').trim();
}

function clampSentence(text, minLen, maxLen) {
  let out = text.replace(/\s+/g, ' ').trim();
  if (out.length > maxLen) {
    out = out.slice(0, maxLen - 1).replace(/\s+\S*$/, '').replace(/[,;:\-–—]+$/, '') + '.';
  }
  if (!/[.!?]$/.test(out)) out += '.';
  if (out.length < minLen) {
    out = `${out} Instant lossless PNG download with desk HEX palette.`;
  }
  return out;
}

export function buildStorefrontListings(pack, resolutions, pricing, palette, zipManifest, funnel) {
  const baseName = cleanBaseTitle(pack.pack_name);
  const fmtNames = resolutions.map((r) => `${r.format_label} (${r.master_resolution})`);
  const hasPhone = pack.formats.includes('phone_9x16');
  const hasDual = pack.formats.includes('dual_32x9');
  const hasTriple = pack.formats.includes('triple_48x9');
  const hasDepth = resolutions.some((r) => r.ios_depth_effect_ready);

  const seoMetaTitle = `${baseName} — ${pack.format_count}-Screen Setup Pack`.slice(0, 60);
  const resHighlight =
    pack.format_count >= 5
      ? 'Phone 9:16 to Triple 48:9'
      : hasTriple
        ? '4K, Dual 32:9 & Triple 48:9'
        : hasDual && hasPhone
          ? 'Phone, 4K & Dual 32:9'
          : resolutions.map((r) => r.format_label).join(', ');
  const amoledClause = pack.is_amoled ? 'verified #000000 OLED blacks' : 'matte anti-glare craft';
  const rawMetaDesc = `${baseName} pack: ${pack.format_count} lossless PNG masters (${resHighlight}), ${amoledClause}, HEX desk palette, and personal license.`;
  const seoMetaDescription = clampSentence(rawMetaDesc, 120, 158);

  const specLines = resolutions.map(
    (r) => `- **${r.format_label} (\`${r.master_resolution}\` PNG):** ${r.title} — ${r.composition_note}.`,
  );
  const bonusLines = [];
  if (hasPhone) {
    bonusLines.push('- **Pre-Blurred Phone Home Screen PNG (`1440×3120`):** Softly blurred companion so app icons and widgets stay effortlessly readable.');
  }
  if (hasDual) {
    bonusLines.push('- **Pre-Split Dual Monitor Files (`2× 2560×1440` PNG):** Bezel-safe Left & Right crops ready for macOS Spaces and Windows 11 Fill mode.');
  }
  if (hasTriple) {
    bonusLines.push('- **Pre-Split Triple Monitor Files (`3× 2560×1440` + `5760×1080` PNG):** Ready for 3-screen cockpits with clean 33% and 66% bezel transitions.');
  }
  bonusLines.push(
    `- **Desk Lighting & OS Color Sync Pack (\`palette.json\` + \`DESK-SYNC-HEX.txt\`):** Exact swatches (${palette.swatches
      .map((s) => `\`${s.hex}\``)
      .join(', ')}) + recommended Govee / Philips Hue / WLED accent \`${palette.desk_rgb_accent}\`.`,
  );
  bonusLines.push(`- **${PERSONAL_USE_LICENSE.name} (\`${PERSONAL_USE_LICENSE.filename}\`):** Unlimited personal devices you own.`);

  const lsMarkdown = [
    `# ${pack.pack_name}`,
    '',
    `${pack.theme}. Engineered natively across **${pack.format_count} matched screen aspect ratios**—zero lazy crops, zero stretched panoramas, and zero synthetic plastic AI glare.`,
    '',
    '## What You Get Inside the Instant ZIP Download',
    ...specLines,
    '',
    '### Included Multi-Device Extras',
    ...bonusLines,
    '',
    '## Built UI-First (Zero AI Slop)',
    hasPhone
      ? `- **Lock Screen Clock Clarity:** Top 34% kept clean and calm for iOS 26/27 Liquid Glass and Android clock digits${hasDepth ? ' — plus calibrated 30%–36% silhouette framing for iPhone Depth Effect' : ''}.`
      : '- **Desktop Icon Safety:** Left 25%–30% kept calm and low-frequency so desktop shortcuts stay sharp.',
    pack.is_amoled
      ? '- **Verified OLED True Black (`#000000`):** Mastered for >=55% pure pixel-off `#000000` coverage with zero washed-out dark-gray haze in dark rooms.'
      : '- **Banding-Free 100% Acuity:** Tactile real-world micro-grain and calm tonal roll-off exported in lossless 4:4:4 PNG to bypass Windows 11 JPEG re-compression.',
    hasDual || hasTriple
      ? '- **Bezel-Safe Seam Geometry:** Focal anchors stay strictly clear of physical 50% (dual) and 33%/66% (triple) monitor frames.'
      : '- **Native Aspect Framing:** Every ratio is composed individually so nothing gets cropped awkwardly.',
    '',
    '## Desk RGB & Terminal Palette',
    '```text',
    palette.copy_block_plain,
    '```',
    '',
    '## License & Delivery',
    `Instant **${zipManifest.zip_filename}** download (${zipManifest.total_files} files). Covered by the **${PERSONAL_USE_LICENSE.name}** — unlimited personal phones, laptops, and desktop rigs you own. Free single-format preview & local browser framing tools available at [prettyscreens.com](https://prettyscreens.com).`,
  ].join('\n');

  const kofiMarkdown = [
    `**${pack.pack_name}** — ${pack.theme}.`,
    '',
    `Upgrade your entire desk and phone in one cohesive look with **${pack.format_count} native lossless PNG masters** (${fmtNames.join(' · ')}) plus bonus pre-split monitor crops${hasPhone ? ', a pre-blurred Home Screen companion' : ''}, and exact HEX codes (\`${palette.desk_rgb_accent}\` desk accent) for Govee, WLED, Hue, and Windows/macOS theming.`,
    '',
    `**Files included (${zipManifest.total_files} files in ZIP):**`,
    ...specLines,
    '',
    `Every purchase directly supports ad-light, watermark-free releases and free browser tools on **prettyscreens.com** (${funnel.primary_tool_url}). Personal use across all devices you own.`,
  ].join('\n');

  const storefrontTags = [
    ...new Set([
      pack.category,
      pack.target_color_family,
      pack.is_amoled ? 'amoled' : 'minimalist',
      '4k-wallpaper-pack',
      'multi-device-setup',
      hasDual ? 'dual-monitor-5120x1440' : null,
      hasTriple ? 'triple-monitor-7680x1440' : null,
      hasPhone ? 'iphone-lock-screen' : null,
    ].filter(Boolean)),
  ];

  return {
    seo_meta_title: seoMetaTitle,
    seo_meta_description: seoMetaDescription,
    lemon_squeezy: {
      product_name: pack.pack_name,
      tagline: `${pack.format_count} native lossless masters (${resolutions.map((r) => r.format_label).join(' + ')}) + HEX desk sync palette`,
      short_description: seoMetaDescription,
      markdown_description: lsMarkdown,
      tags: storefrontTags,
      variant_options: [
        {
          name: `Single Pack (${pack.format_count} Formats + Extras)`,
          launch_price_usd: pricing.launch_price_usd,
          regular_price_usd: pricing.regular_price_usd,
        },
        {
          name: 'Curated 3-Pack Bundle (Pick Any 3 Setup Packs)',
          launch_price_usd: 15,
          regular_price_usd: 21,
        },
      ],
    },
    kofi: {
      shop_title: `${baseName} (${pack.format_count}-Format Setup Pack)`,
      summary: `${pack.format_count} native lossless PNGs (${resolutions.map((r) => r.master_resolution).join(', ')}) + HEX desk palette.`,
      markdown_description: kofiMarkdown,
      pwyw_note: `Suggested minimum ${pricing.kofi_pwyw_label} — or unlock all 50 Flagship Packs in our $69 Collector Bundle.`,
    },
  };
}

const BOARD_BY_CLUSTER = {
  amoled: 'AMOLED True Black Wallpapers (Phone & OLED Desktop)',
  triple: 'Triple & Dual Monitor Battlestation Wallpapers (32:9 & 48:9)',
  dual: 'Dual Monitor & Ultrawide Desk Setup Wallpapers',
  depth: 'iPhone Lock Screen & Depth Effect Wallpapers',
  architecture: 'Minimalist Architecture & Quiet Luxury Desk Setups',
  nature: 'Calm Nature & Evergreen 4K Wallpapers',
  abstract: 'Liquid Glass, Fluted Glass & Modern Abstract Wallpapers',
  space: 'Minimalist Space & Astronomy 4K OLED Wallpapers',
  cars: 'Automotive & Motorsport 4K Desk Wallpapers',
};

export function buildPinterestPins(pack, sku, resolutions, palette, pricing, funnel) {
  const baseName = cleanBaseTitle(pack.pack_name);
  const hasPhone = pack.formats.includes('phone_9x16');
  const hasDual = pack.formats.includes('dual_32x9');
  const hasTriple = pack.formats.includes('triple_48x9');
  const hasDepth = resolutions.some((r) => r.ios_depth_effect_ready);
  const fmtList = resolutions.map((r) => r.master_resolution).join(' · ');

  const board1 = pack.is_amoled
    ? BOARD_BY_CLUSTER.amoled
    : hasTriple
      ? BOARD_BY_CLUSTER.triple
      : BOARD_BY_CLUSTER[pack.category] || BOARD_BY_CLUSTER.architecture;

  const board2 = hasDepth
    ? BOARD_BY_CLUSTER.depth
    : hasDual || hasTriple
      ? BOARD_BY_CLUSTER.dual
      : BOARD_BY_CLUSTER.architecture;

  const pin1Title = `${baseName} — Cohesive ${pack.format_count}-Screen Desk & ${hasPhone ? 'Phone' : 'Rig'} Setup Pack`.slice(0, 98);
  const pin1Desc = `${pack.theme}. Match your entire workstation with ${pack.format_count} native lossless PNG masters (${fmtList}), ${
    pack.is_amoled ? 'verified true #000000 OLED blacks, ' : 'calm low-glare matte tones, '
  }plus copyable desk RGB HEX code ${palette.desk_rgb_accent}. Grab the free single-screen preview on PrettyScreens.com or unlock the full pack (${pricing.price_display_launch}).`;

  let pin2Title;
  let pin2Desc;
  if (hasPhone && pack.is_amoled) {
    pin2Title = `${baseName} True Black #000000 AMOLED Lock Screen + Matching 4K Desk`;
    pin2Desc = `Tired of fake dark-gray phone backgrounds glowing at night? ${baseName} is calibrated for true pixel-off #000000 OLED black with a clean top 34% clock zone, pre-blurred Home Screen companion, and matching wide desktop ratios (${fmtList}). Verify black % free on PrettyScreens.com.`;
  } else if (hasPhone && hasDepth) {
    pin2Title = `${baseName} iPhone Depth Effect Lock Screen + Clean 4K Desk Set`;
    pin2Desc = `Framed for clean 30%–36% iOS Depth Effect clock overlap and clutter-free left desktop shortcuts. ${baseName} includes ${pack.format_count} matched lossless PNGs (${fmtList}) and HEX swatch ${palette.desk_rgb_accent} for effortless desk lighting sync. Preview free on PrettyScreens.com.`;
  } else if (hasTriple) {
    pin2Title = `${baseName} Native 7680×1440 Triple Monitor & 5120×1440 Dual Setup`;
    pin2Desc = `Zero bezel-cut focal subjects! ${baseName} is composed natively for 48:9 triple-monitor cockpits (7680×1440), 32:9 dual screens (5120×1440), and 4K 16:9 desktops with pre-split PNGs and accent HEX ${palette.desk_rgb_accent}. Split any panorama free on PrettyScreens.com.`;
  } else if (hasDual) {
    pin2Title = `${baseName} Bezel-Safe 5120×1440 Dual Monitor & ${hasPhone ? 'Phone' : '4K'} Palette`;
    pin2Desc = `Engineered with a calm bezel-free center seam (44%–56%) so two 27-inch monitors never slice the focal subject. ${baseName} bundles ${pack.format_count} lossless PNG formats (${fmtList}) plus desk accent ${palette.desk_rgb_accent}. Download free preview at PrettyScreens.com.`;
  } else {
    pin2Title = `${baseName} Minimalist 4K Desk Palette (${palette.desk_rgb_accent} Accent)`;
    pin2Desc = `Cohesive ${pack.format_count}-screen minimalist suite (${fmtList}) with calm left-third desktop icon clearance and exact HEX codes (${palette.swatches
      .slice(0, 3)
      .map((s) => s.hex)
      .join(', ')}) for Govee, WLED, and terminal themes. Explore free at PrettyScreens.com.`;
  }

  const baseHashtags = [
    '#desksetup',
    '#4kwallpaper',
    pack.is_amoled ? '#amoledwallpaper' : '#minimalistdesk',
    hasTriple ? '#triplemonitor' : hasDual ? '#dualmonitor' : '#ultrawide',
    hasPhone ? '#iphonelockscreen' : '#battlestation',
    `#${pack.category}aesthetic`,
  ];

  return [
    {
      pin_id: `${sku}-PIN-1`,
      angle: 'setup-pack-hero',
      aspect_ratio: '2:3 (1000×1500)',
      pin_title: pin1Title,
      pin_description: pin1Desc,
      alt_text: `${baseName} multi-device setup pack preview showing matched ${resolutions.map((r) => r.format_label).join(', ')} screens with ${palette.desk_rgb_accent} accent lighting.`,
      target_board: board1,
      destination_url: funnel.free_lead_magnet_url,
      hashtags: baseHashtags,
    },
    {
      pin_id: `${sku}-PIN-2`,
      angle: hasPhone && pack.is_amoled ? 'amoled-lock-screen' : hasTriple ? 'triple-bezel-safe' : hasDual ? 'dual-bezel-safe' : 'desk-palette',
      aspect_ratio: '2:3 (1000×1500)',
      pin_title: pin2Title.slice(0, 98),
      pin_description: pin2Desc,
      alt_text: `${baseName} close-up screen framing highlighting clean UI clearance and ${pack.target_color_family} palette swatches (${palette.swatches.map((s) => s.hex).join(', ')}).`,
      target_board: board2,
      destination_url: `https://prettyscreens.com${funnel.primary_tool_url}`,
      hashtags: [...new Set([...baseHashtags.slice(0, 4), '#workspaceinspo', '#cleanminimal'])],
    },
  ];
}

export function assignLaunchWave(commercialIdx, pack, flagshipCount = 50, totalPacks = 250) {
  if (pack.pack_tier === 'flagship_5_format') return 1;
  const waveSize = Math.ceil(totalPacks / 4);
  const w1CommercialSlots = Math.max(0, waveSize - flagshipCount);
  if (commercialIdx < w1CommercialSlots) return 1;
  const rest = commercialIdx - w1CommercialSlots;
  if (rest < waveSize) return 2;
  if (rest < waveSize * 2) return 3;
  return 4;
}

export function renderLicenseText(pack) {
  return [
    '====================================================================',
    `  ${PERSONAL_USE_LICENSE.name}`,
    `  Product: ${pack.pack_name} (${pack.sku})`,
    '  Publisher: PrettyScreens (https://prettyscreens.com)',
    '====================================================================',
    '',
    'THANK YOU FOR SUPPORTING INDEPENDENT, ZERO-AI-SLOP WALLPAPER CRAFT!',
    '',
    '1. PERMITTED USES (PERSONAL MULTI-DEVICE)',
    ...PERSONAL_USE_LICENSE.permitted_uses.map((u, i) => `   ${i + 1}. ${u}`),
    '',
    '2. PROHIBITED USES',
    ...PERSONAL_USE_LICENSE.prohibited_uses.map((u, i) => `   ${i + 1}. ${u}`),
    '',
    '3. COMMERCIAL LICENSING & SUPPORT',
    `   Questions or custom team/commercial licensing: ${PERSONAL_USE_LICENSE.contact}`,
    `   Full site terms: ${PERSONAL_USE_LICENSE.website}`,
    '',
  ].join('\n');
}

export function renderSetupReadme(entry) {
  return [
    `${entry.pack_name} (${entry.sku})`,
    '====================================================================',
    `Archive: ${entry.zip_manifest.zip_filename}`,
    `Theme: ${entry.theme}`,
    `Formats included: ${entry.format_count} native lossless PNG masters`,
    '',
    'QUICK SETUP TIPS',
    '1. Phone (iOS / Android):',
    '   - Set the sharp 1440×3120 PNG on your Lock Screen (do not screenshot).',
    '   - Set the included pre-blurred Home Screen PNG behind your app icons for effortless legibility.',
    '   - Verify iPhone Depth Effect framing anytime at https://prettyscreens.com/tools/depth-effect-crop-checker/',
    '',
    '2. Desktop 4K / Ultrawide 21:9:',
    '   - Use Fill (Windows 11) or Fill Screen (macOS). Lossless PNG avoids Windows 85% JPEG re-compression.',
    '',
    '3. Dual 32:9 (5120×1440) & Triple 48:9 (7680×1440):',
    '   - On single 49" 32:9 monitors: apply the full 5120×1440 PNG in Fill mode.',
    '   - On separate monitors or macOS: use the files inside pre-split-bezel-safe/ and assign each display individually.',
    '   - Need a custom bezel gap or mixed vertical+horizontal crop? Use https://prettyscreens.com/tools/dual-monitor-splitter/',
    '',
    '4. Desk RGB Lighting Sync:',
    '   - Open DESK-SYNC-HEX.txt or palette.json for exact Govee / Philips Hue / WLED / Windows Accent HEX values.',
    '',
    `Included files (${entry.zip_manifest.total_files}):`,
    ...entry.zip_manifest.files.map((f) => `  - ${f}`),
    '',
  ].join('\n');
}

export function buildPackCatalog(sourceData) {
  if (!sourceData || !Array.isArray(sourceData.setup_packs) || !Array.isArray(sourceData.blueprints)) {
    throw new Error('Invalid bestseller_blueprints.json structure: missing setup_packs or blueprints');
  }

  const bpMap = new Map(sourceData.blueprints.map((bp) => [bp.id, bp]));
  const formatSpecs = sourceData.format_specifications || {};
  const packs = [];

  const seenSkus = new Set();
  const seenIds = new Set();
  const seenStoreTitles = new Set();
  const seenPinTitles = new Set();

  const totalPacks = sourceData.setup_packs.length;
  const flagshipCount = sourceData.setup_packs.filter((p) => p.pack_tier === 'flagship_5_format').length;
  let commercialRank = 0;

  sourceData.setup_packs.forEach((pack, idx) => {
    const sku = `PS-PACK-${String(idx + 1).padStart(2, '0')}`;
    const pricing = computePackPricing(pack);
    const palette = buildPaletteSpec(pack);
    const resolutions = buildIncludedResolutions(pack, bpMap, formatSpecs);
    const zipManifest = buildZipManifest(pack, resolutions);
    const funnel = resolveFunnelLinks(pack, resolutions);
    const listings = buildStorefrontListings(pack, resolutions, pricing, palette, zipManifest, funnel);
    const pinterestPins = buildPinterestPins(pack, sku, resolutions, palette, pricing, funnel);
    const launchWave = assignLaunchWave(pack.pack_tier === 'flagship_5_format' ? -1 : commercialRank++, pack, flagshipCount, totalPacks);

    // Integrity assertions
    if (seenSkus.has(sku)) throw new Error(`Duplicate SKU: ${sku}`);
    if (seenIds.has(pack.pack_id)) throw new Error(`Duplicate pack_id: ${pack.pack_id}`);
    if (seenStoreTitles.has(listings.lemon_squeezy.product_name.toLowerCase())) {
      throw new Error(`Duplicate storefront title: ${listings.lemon_squeezy.product_name}`);
    }
    if (pricing.launch_price_usd < 3 || pricing.regular_price_usd > 9) {
      throw new Error(`Price out of $3–$9 range for ${pack.pack_id}`);
    }
    if (PHOTO_CLAIM_RE.test(listings.seo_meta_description) || PHOTO_CLAIM_RE.test(listings.lemon_squeezy.markdown_description)) {
      throw new Error(`PHOTO_CLAIM violation in storefront copy for ${pack.pack_id}`);
    }
    for (const pin of pinterestPins) {
      const key = pin.pin_title.toLowerCase();
      if (seenPinTitles.has(key)) throw new Error(`Duplicate Pinterest pin title: ${pin.pin_title}`);
      if (PHOTO_CLAIM_RE.test(pin.pin_description)) throw new Error(`PHOTO_CLAIM violation in pin ${pin.pin_id}`);
      seenPinTitles.add(key);
    }

    seenSkus.add(sku);
    seenIds.add(pack.pack_id);
    seenStoreTitles.add(listings.lemon_squeezy.product_name.toLowerCase());

    packs.push({
      sku,
      pack_id: pack.pack_id,
      pack_tier: pack.pack_tier,
      launch_wave: launchWave,
      pack_name: pack.pack_name,
      theme: pack.theme,
      category: pack.category,
      target_color_family: pack.target_color_family,
      priority_tier: pack.priority_tier,
      is_amoled: Boolean(pack.is_amoled),
      ios_depth_effect_ready: resolutions.some((r) => r.ios_depth_effect_ready),
      format_count: pack.format_count,
      formats: [...pack.formats],
      storefront_channels: ['Lemon Squeezy', 'Ko-fi'],
      pricing,
      included_resolutions: resolutions,
      zip_manifest: zipManifest,
      palette,
      license: {
        license_id: PERSONAL_USE_LICENSE.license_id,
        name: PERSONAL_USE_LICENSE.name,
        filename: PERSONAL_USE_LICENSE.filename,
        summary: PERSONAL_USE_LICENSE.summary,
      },
      storefront: listings,
      pinterest_pins: pinterestPins,
      funnel,
    });
  });

  const sumLaunch = packs.reduce((s, p) => s + p.pricing.launch_price_usd, 0);
  const sumRegular = packs.reduce((s, p) => s + p.pricing.regular_price_usd, 0);
  const countBy = (fn) => packs.reduce((acc, p) => {
    const k = String(fn(p));
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});

  return {
    schema_version: '4.0.0',
    generated_at: '2026-12-25',
    source_blueprints_version: sourceData.schema_version || '6.0.0',
    storefront_brand: 'PrettyScreens',
    storefront_url: 'https://prettyscreens.com',
    summary: {
      total_packs: packs.length,
      flagship_5_format_packs: packs.filter((p) => p.pack_tier === 'flagship_5_format').length,
      commercial_3_4_format_packs: packs.filter((p) => p.pack_tier === 'commercial_3_4_format').length,
      total_master_blueprints_bundled: packs.reduce((s, p) => s + p.included_resolutions.length, 0),
      total_zip_files_across_catalog: packs.reduce((s, p) => s + p.zip_manifest.total_files, 0),
      total_pinterest_pins_ready: packs.reduce((s, p) => s + p.pinterest_pins.length, 0),
      amoled_packs: packs.filter((p) => p.is_amoled).length,
      ios_depth_effect_packs: packs.filter((p) => p.ios_depth_effect_ready).length,
      price_range_usd: { min: 3, max: 9 },
      avg_launch_price_usd: Number((sumLaunch / packs.length).toFixed(2)),
      avg_regular_price_usd: Number((sumRegular / packs.length).toFixed(2)),
      total_individual_catalog_value_usd: sumRegular,
      by_format_count: countBy((p) => p.format_count),
      by_launch_wave: countBy((p) => `wave_${p.launch_wave}`),
      by_category: countBy((p) => p.category),
    },
    personal_use_license: PERSONAL_USE_LICENSE,
    bundle_upsell_tiers: BUNDLE_UPSELL_TIERS,
    packs,
  };
}

export async function emitPackScaffolds(catalog, targetDir) {
  await fs.mkdir(targetDir, { recursive: true });
  let writtenFolders = 0;
  let writtenFiles = 0;

  for (const entry of catalog.packs) {
    const folder = path.join(targetDir, `${entry.sku.toLowerCase()}-${entry.pack_id}`);
    const metaDir = path.join(folder, '00-Palette-and-License');
    const storeDir = path.join(folder, '_storefront-copy');
    await fs.mkdir(metaDir, { recursive: true });
    await fs.mkdir(storeDir, { recursive: true });

    const writes = [
      [path.join(metaDir, PERSONAL_USE_LICENSE.filename), renderLicenseText(entry)],
      [path.join(metaDir, 'README-SETUP.txt'), renderSetupReadme(entry)],
      [path.join(metaDir, 'DESK-SYNC-HEX.txt'), entry.palette.copy_block_plain + '\n'],
      [path.join(metaDir, 'palette.json'), JSON.stringify({ sku: entry.sku, pack_id: entry.pack_id, ...entry.palette }, null, 2) + '\n'],
      [path.join(storeDir, 'LEMON-SQUEEZY-LISTING.md'), entry.storefront.lemon_squeezy.markdown_description + '\n'],
      [path.join(storeDir, 'KOFI-LISTING.md'), entry.storefront.kofi.markdown_description + '\n'],
      [path.join(storeDir, 'PINTEREST-PINS.json'), JSON.stringify(entry.pinterest_pins, null, 2) + '\n'],
      [path.join(storeDir, 'MANIFEST.json'), JSON.stringify(entry.zip_manifest, null, 2) + '\n'],
    ];

    for (const [filePath, content] of writes) {
      await fs.writeFile(filePath, content, 'utf8');
      writtenFiles++;
    }
    writtenFolders++;
  }

  return { writtenFolders, writtenFiles };
}

function parseCliArgs(argv) {
  const opts = {
    input: DEFAULT_INPUT_PATH,
    output: DEFAULT_OUTPUT_PATH,
    emitDir: null,
    dryRun: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--input' && argv[i + 1]) opts.input = path.resolve(argv[++i]);
    else if (arg === '--output' && argv[i + 1]) opts.output = path.resolve(argv[++i]);
    else if (arg === '--emit-dir' && argv[i + 1]) opts.emitDir = path.resolve(argv[++i]);
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '-h' || arg === '--help') opts.help = true;
  }
  return opts;
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(
      [
        'Usage: node scripts/wallpaper-factory/generate-pack-bundles.mjs [options]',
        '',
        'Options:',
        '  --input <path>     Source blueprints JSON (default: scripts/wallpaper-factory/bestseller_blueprints.json)',
        '  --output <path>    Output catalog JSON (default: scripts/wallpaper-factory/pack_catalog_ready.json)',
        '  --emit-dir <dir>   Optional local staging folder to write per-pack LICENSE/README/HEX/Storefront files',
        '  --dry-run          Validate and print summary without writing files',
      ].join('\n'),
    );
    return;
  }

  const raw = await fs.readFile(opts.input, 'utf8');
  const sourceData = JSON.parse(raw);
  const catalog = buildPackCatalog(sourceData);

  console.log('PACK CATALOG SUMMARY:', JSON.stringify(catalog.summary, null, 2));

  if (!opts.dryRun) {
    await fs.mkdir(path.dirname(opts.output), { recursive: true });
    await fs.writeFile(opts.output, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
    console.log(`✓ Wrote ${catalog.packs.length} storefront-ready packs to ${path.relative(REPO_ROOT, opts.output)}`);
    if (opts.emitDir) {
      const res = await emitPackScaffolds(catalog, opts.emitDir);
      console.log(`✓ Emitted ${res.writtenFolders} pack scaffolds (${res.writtenFiles} files) to ${opts.emitDir}`);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error('✗ Bundler failed:', err.message);
    process.exit(1);
  });
}
