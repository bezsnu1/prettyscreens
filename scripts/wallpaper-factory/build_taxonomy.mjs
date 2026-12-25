#!/usr/bin/env node
/**
 * Deterministic generator for scripts/wallpaper-factory/wallpaper_taxonomy.json.
 * Produces 1,050+ unique, non-repeating, anti-slop wallpaper concepts across
 * 14 macro categories and 5 PrettyScreens screen formats (NO tablets).
 *
 * Usage:
 *   node scripts/wallpaper-factory/build_taxonomy.mjs
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.join(DIR, 'wallpaper_taxonomy.json');

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 76);

export const FORMAT_SPECS = {
  phone_9_16: {
    code: 'phone_9_16',
    label: 'Phone Lock Screen 9:16 (AMOLED & Tall QHD+)',
    aspect_ratio: '9:16',
    numeric_ratio: 0.5625,
    delivery_resolutions: ['1440x2560', '1440x3120', '1290x2796', '1080x1920'],
    master_target: '1440x2560 (or 1440x3120 for 19.5:9 tall phones)',
    orientation: 'portrait',
    composition_lock:
      'MANDATORY LOCK-SCREEN ZONE: Top 25-30% of the vertical frame must remain completely unobstructed, calm, low-contrast negative space (pure #000000 void for AMOLED, or smooth uncluttered sky/mist/wall gradient) so the lock-screen clock, date, and Dynamic Island stay razor-legible. Anchor the hero subject cleanly inside the lower 62% of the frame.',
    qa_zone_rule: { zone: 'top_clock_30pct', max_edge_grad: 9.5, max_strong_edge_pct: 25.0 },
  },
  desktop_16_9: {
    code: 'desktop_16_9',
    label: 'Desktop 4K UHD 16:9',
    aspect_ratio: '16:9',
    numeric_ratio: 1.7778,
    delivery_resolutions: ['3840x2160', '2560x1440', '1920x1080'],
    master_target: '3840x2160 (mastered from >=4K/5K source)',
    orientation: 'landscape',
    composition_lock:
      'Calm left 25% vertical strip for desktop icons with low visual clutter; primary focal point positioned in the center-right or lower-right golden section with natural optical depth and crisp 100%-zoom micro-texture.',
    qa_zone_rule: { zone: 'left_icons_25pct', max_edge_grad: 10.0, max_strong_edge_pct: 25.0 },
  },
  ultrawide_21_9: {
    code: 'ultrawide_21_9',
    label: 'Ultrawide Cinema 21:9',
    aspect_ratio: '21:9',
    numeric_ratio: 2.4,
    delivery_resolutions: ['3840x1600', '3440x1440', '2560x1080'],
    master_target: '3840x1600 (native 21:9 panorama)',
    orientation: 'landscape',
    composition_lock:
      'True sweeping 21:9 cinema framing without vertical stretch; calm left 22% breathing zone for desktop icons, wide leading lines guiding the eye horizontally across the curved display, balanced right-third visual anchor.',
    qa_zone_rule: { zone: 'left_icons_25pct', max_edge_grad: 10.0, max_strong_edge_pct: 25.0 },
  },
  dual_32_9: {
    code: 'dual_32_9',
    label: 'Dual Monitor Super-Ultrawide 32:9',
    aspect_ratio: '32:9',
    numeric_ratio: 3.5556,
    delivery_resolutions: ['5120x1440', '3840x1080'],
    master_target: '5120x1440 (native 32:9 dual-QHD panorama)',
    orientation: 'landscape',
    composition_lock:
      'MANDATORY BEZEL-SAFE CENTER SEAM: Never place the primary focal subject, face, spire, vehicle nose, or central peak on the center 50% vertical seam (x=45%-55%) where dual monitor bezels meet. Use asymmetric dual-anchor balance: place the hero anchor in the left display (x=18%-38%) or right display (x=62%-82%) with a quieter complementary echo on the opposite display, bridged by a level, uninterrupted horizon, water reflection, mist layer, or dark negative space across x=50%.',
    qa_zone_rule: { zone: 'center_bezel_seam_46_54pct', must_avoid_focal_bisection: true },
  },
  triple_48_9: {
    code: 'triple_48_9',
    label: 'Triple Monitor Panoramic 48:9',
    aspect_ratio: '48:9',
    numeric_ratio: 5.3333,
    delivery_resolutions: ['7680x1440', '5760x1080'],
    master_target: '7680x1440 (native 48:9 triple-QHD panorama)',
    orientation: 'landscape',
    composition_lock:
      'MANDATORY DUAL-BEZEL CORRIDORS: Physical monitor seams fall at x=33.3% and x=66.7%. Place the primary hero focal point cleanly inside the center screen (x=39%-61%), flank with expansive atmospheric wing scenery on left (x=0%-29%) and right (x=71%-100%) screens, and keep both bezel corridors (x=30%-36% and x=64%-70%) clear of critical vertical landmarks with a single continuous level horizon.',
    qa_zone_rule: { zone: 'dual_bezel_seams_33_67pct', must_avoid_focal_bisection: true },
  },
};

export const ANTI_SLOP_GUARDRAILS = {
  banned_visual_cliches: [
    'oversaturated cyan-orange or neon magenta-teal HDR puddles',
    'waxy airbrushed plastic surfaces or smeared painterly foliage',
    'floating glowing magic orbs, random sparkles, or sci-fi HUD circles',
    'generic lone hooded cyberpunk figure standing on wet rooftop',
    'deformed text, gibberish signs, fake logos, brand wordmarks, or watermarks',
    'artificial black/white borders, letterbox bars, polaroid frames, or heavy vignettes',
    'repetitive snowy pine forest / generic fjord snow clones (already 101 snowy active wallpapers in catalog)',
    'garish hyper-saturated rainbow gradients with severe RGB channel clipping',
  ],
  mandatory_rendering_directives: [
    'Full-bleed edge-to-edge composition with zero borders, frames, letterboxing, or watermarks',
    'Tactile physical surface micro-detail crisp at 100% pixel zoom without over-sharpened halos',
    'Restrained, editorial color grading with natural tonal roll-off and rich shadow/highlight separation',
    'Zero text, zero numbers, zero logos, zero UI elements, zero distorted human faces or hands',
  ],
  prompt_negative_suffix:
    'No borders, no frames, no letterboxing, no watermarks, no text, no logos, no oversaturated neon HDR, no waxy AI smoothing, no floating glowing artifacts.',
};

export const LIGHTING_STYLES = [
  { id: 'amoled_chiaroscuro_rim', name: 'AMOLED Chiaroscuro Rim Light', directive: 'razor-thin directional rim light carving crisp illuminated edges out of deep pure #000000 obsidian shadow', amoled_friendly: true },
  { id: 'pre_dawn_alpenglow', name: 'Pre-Dawn Alpenglow', directive: 'quiet first light before sunrise brushing upper elevations in soft rose-amber while lower valleys rest in cool slate shadow', amoled_friendly: false },
  { id: 'silver_moonlit_mist', name: 'Silver Moonlit Mist', directive: 'high cool moonlight filtering through thin nocturnal mist with subtle specular highlights and deep velvety blacks', amoled_friendly: true },
  { id: 'raking_low_sun', name: 'Late Afternoon Raking Sun', directive: 'low 12-degree directional sunlight raking horizontally across textured surfaces to cast long geometric shadows', amoled_friendly: false },
  { id: 'architectural_slit_beam', name: 'Architectural Slit Light Beam', directive: 'single sharp volumetric shaft of natural light slicing across dark matte stone or concrete in quiet museum stillness', amoled_friendly: true },
  { id: 'overcast_nordic_softbox', name: 'Nordic Overcast Softbox', directive: 'even diffused high-latitude overcast daylight preserving delicate neutral tonal gradations with zero harsh clipping', amoled_friendly: false },
  { id: 'blue_hour_twilight', name: 'Deep Blue Hour Twilight', directive: 'rich post-sunset cobalt twilight balanced with restrained warm interior or coastal accent pinpoints', amoled_friendly: true },
  { id: 'caustic_optical_refraction', name: 'Studio Caustic Refraction', directive: 'clean physical light passing through thick architectural glass or clear water casting crisp caustic ribbons onto matte surfaces', amoled_friendly: false },
  { id: 'eclipse_corona_backlight', name: 'Eclipse Corona Backlight', directive: 'intense thin silver-gold halo backlighting a dark silhouette against pure black space with zero glare washout', amoled_friendly: true },
  { id: 'monsoon_cloudbreak', name: 'Monsoon Storm Cloudbreak', directive: 'single dramatic break in heavy slate storm clouds spotlighting wet stone and water in crisp natural contrast', amoled_friendly: false },
  { id: 'high_key_linen_diffusion', name: 'High-Key Linen Diffusion', directive: 'soft morning window light through sheer woven linen casting gentle airy shadows on pale warm mineral surfaces', amoled_friendly: false },
  { id: 'subsurface_bioluminescence', name: 'Subtle Subsurface Bioluminescence', directive: 'delicate restrained natural cyan-emerald glow beneath dark still water surrounded by deep pitch-black night', amoled_friendly: true },
  { id: 'sodium_rain_bounce', name: 'Rain-Slicked Amber Bounce', directive: 'muted warm sodium and tungsten street reflections diffusing on wet dark asphalt without garish neon saturation', amoled_friendly: true },
  { id: 'belt_of_venus_dusk', name: 'Belt of Venus Pastel Dusk', directive: 'authentic atmospheric twilight gradient transitioning softly from pale blush peach into cool periwinkle blue', amoled_friendly: false },
  { id: 'gallery_pinpoint_spot', name: 'Museum Pinpoint Spotlight', directive: 'focused overhead museum beam illuminating a solitary sculptural subject inside an expansive true-black void', amoled_friendly: true },
  { id: 'volcanic_ember_underlight', name: 'Muted Ember Underlight', directive: 'deep matte charcoal textures subtly underlit by restrained molten copper-crimson fissures without blowing out highlights', amoled_friendly: true },
  { id: 'golden_desert_long_shadow', name: 'Golden Desert Long Shadow', directive: 'warm arid late-day sun etching razor-clean shadow ridges across wind-sculpted stone and mineral terrain', amoled_friendly: false },
  { id: 'polar_starlight_zenith', name: 'Crisp Polar Starlight', directive: 'ultra-clear dry high-altitude night sky with pinpoint stars and dark silhouetted horizons', amoled_friendly: true },
];

export const COLOR_PALETTES = [
  { id: 'obsidian_mercury', name: 'Obsidian & Liquid Mercury', family: 'black', hex: ['#000000', '#0a0b0e', '#232830', '#9aa5b4', '#e5ebf2'], amoled: true },
  { id: 'void_emerald_pulse', name: 'Void Black & Deep Emerald', family: 'black', hex: ['#000000', '#05140f', '#0d3b2e', '#1f7a5c', '#74c69d'], amoled: true },
  { id: 'pitch_amber_filament', name: 'Pitch Black & Warm Tungsten', family: 'black', hex: ['#000000', '#120c07', '#3b2312', '#c87d32', '#f2c179'], amoled: true },
  { id: 'midnight_cobalt_silver', name: 'Midnight Cobalt & Silver', family: 'blue', hex: ['#060c1a', '#0f2040', '#244575', '#6c8eb8', '#d4e2f2'], amoled: false },
  { id: 'aegean_slate_teal', name: 'Aegean Slate & Mineral Teal', family: 'blue', hex: ['#0c1c24', '#183d4a', '#2e6b78', '#7aaeb3', '#dcebed'], amoled: false },
  { id: 'terracotta_limestone', name: 'Sunbaked Terracotta & Limestone', family: 'orange', hex: ['#2b1710', '#7a3b26', '#b86240', '#d9a482', '#efe4d8'], amoled: false },
  { id: 'burnt_ochre_charcoal', name: 'Burnt Ochre & Charcoal', family: 'orange', hex: ['#141211', '#3b2b20', '#8c5a2b', '#c99352', '#ebd4b0'], amoled: false },
  { id: 'sage_travertine_linen', name: 'Sage Botanical & Travertine', family: 'green', hex: ['#1d261e', '#465947', '#7b8f77', '#c8c4b4', '#edeae1'], amoled: false },
  { id: 'deep_cedar_moss', name: 'Deep Cedar & Rain Moss', family: 'green', hex: ['#09120c', '#183020', '#2e5438', '#5c8260', '#a9c2a4'], amoled: false },
  { id: 'travertine_chalk_minimal', name: 'Warm Travertine & Chalk', family: 'white', hex: ['#5c554c', '#9c9387', '#cbc4b8', '#e6e1d8', '#f5f2ec'], amoled: false },
  { id: 'alabaster_mist_silver', name: 'Alabaster Mist & Pale Silver', family: 'white', hex: ['#4f565e', '#88919c', '#bac2cc', '#dfe4ea', '#f4f6f8'], amoled: false },
  { id: 'brutalist_basalt_ash', name: 'Brutalist Basalt & Ash Gray', family: 'gray', hex: ['#141619', '#32363d', '#5d646e', '#99a0a8', '#d6dadf'], amoled: false },
  { id: 'smoked_titanium_pewter', name: 'Smoked Titanium & Pewter', family: 'gray', hex: ['#0e1014', '#262b33', '#4b535e', '#858e99', '#c7cdd6'], amoled: false },
  { id: 'crimson_obsidian_lacquer', name: 'Crimson Lacquer & Obsidian', family: 'red', hex: ['#040203', '#29080c', '#6e141e', '#b52834', '#e88b8e'], amoled: true },
  { id: 'cinnabar_clay_dusk', name: 'Cinnabar Clay & Desert Dusk', family: 'red', hex: ['#1c0d0d', '#57201e', '#9e3b33', '#cf7361', '#ecc2b3'], amoled: false },
  { id: 'amethyst_dusk_obsidian', name: 'Amethyst Dusk & Obsidian', family: 'purple', hex: ['#040308', '#1c1230', '#442c6b', '#7b5ba6', '#cbb8e6'], amoled: true },
  { id: 'plum_indigo_velvet', name: 'Plum Indigo & Soft Lavender', family: 'purple', hex: ['#110d1f', '#2e224d', '#5c4685', '#9682ba', '#dcd3ed'], amoled: false },
  { id: 'rose_quartz_dawn_silk', name: 'Rose Quartz & Dawn Mist', family: 'pink', hex: ['#2b1c22', '#6b4452', '#b3798c', '#deafb9', '#f5e4e8'], amoled: false },
  { id: 'blush_sandstone_coral', name: 'Blush Sandstone & Muted Coral', family: 'pink', hex: ['#241619', '#6e3d44', '#bf7378', '#e3a8a6', '#f7e1de'], amoled: false },
];

/**
 * 14 Macro Categories — every category maps to an existing PrettyScreens live category
 * (reusing existing site categories per project rules while expanding thematic richness).
 * Each macro category defines 15 distinct core visual subjects × 5 distinct contextual variations
 * = 75 unique scenes per macro category × 14 = 1,050 completely distinct concepts!
 */
export const MACRO_CATEGORIES = [
  {
    id: 'amoled_obsidian_precision',
    name: 'AMOLED Obsidian Precision',
    site_category: 'dark',
    priority_tier: 'P1',
    amoled_default: true,
    target_collections: ['amoled-dark', 'pure-black-amoled-essentials', 'dark-mode-lock-screens', 'modern-minimal-oled-aesthetic'],
    base_tags: ['amoled', 'oled', 'true black', 'dark', 'minimal'],
    lighting_pool: ['amoled_chiaroscuro_rim', 'gallery_pinpoint_spot', 'eclipse_corona_backlight', 'volcanic_ember_underlight'],
    palette_pool: ['obsidian_mercury', 'void_emerald_pulse', 'pitch_amber_filament', 'crimson_obsidian_lacquer', 'amethyst_dusk_obsidian'],
    subjects: [
      'faceted volcanic obsidian monolith',
      'coiled liquid mercury ribbon in zero gravity',
      'thin anodized titanium acoustic wave fins',
      'minimalist eclipse ring floating above dark water',
      'matte black ceramic torus with hairline gold seam',
      'dark smoked crystal prism refracting a single thin beam',
      'black basalt hexagonal columns emerging from pitch void',
      'brushed carbon-weave aerodynamic blade contour',
      'minimalist ferrofluid magnetic spike crest',
      'charred cedar shou sugi ban wood grain ridge',
      'dark slate architectural staircase disappearing into shadow',
      'single translucent jellyfish bell glowing faintly in abyss',
      'razor-thin optical glass hemisphere on black marble',
      'minimalist dark botanical calla lily rim-lit silhouette',
      'precision machined black aluminum turbine vanes',
    ],
    variations: [
      { key: 'micro-edge-study', setting: 'isolated inside an expansive pure #000000 studio void with razor-crisp edge highlights', mood_tag: 'precision' },
      { key: 'mirror-plinth', setting: 'resting above a seamless wet black obsidian plane catching one crisp reflection', mood_tag: 'reflection' },
      { key: 'diagonal-light-cut', setting: 'bisected by a narrow diagonal ribbon of specular light fading smoothly into absolute black', mood_tag: 'chiaroscuro' },
      { key: 'floating-horizon', setting: 'suspended slightly above an ultra-thin luminous horizon line across pure darkness', mood_tag: 'sleek' },
      { key: 'macro-contour-sweep', setting: 'captured in tight macro sweep where 65% of the frame dissolves naturally into pure #000000 void', mood_tag: 'macro' },
    ],
  },
  {
    id: 'brutalist_monolith_architecture',
    name: 'Brutalist & Monolithic Architecture',
    site_category: 'architecture',
    priority_tier: 'P1',
    amoled_default: false,
    target_collections: ['architectural-light-brutalism', 'brutalist-dark-architecture-4k', 'warm-architectural-minimal'],
    base_tags: ['architecture', 'brutalist', 'concrete', 'geometry', 'modern'],
    lighting_pool: ['architectural_slit_beam', 'raking_low_sun', 'overcast_nordic_softbox', 'blue_hour_twilight'],
    palette_pool: ['brutalist_basalt_ash', 'travertine_chalk_minimal', 'terracotta_limestone', 'smoked_titanium_pewter', 'midnight_cobalt_silver'],
    subjects: [
      'cantilevered board-formed concrete museum wing',
      'sunken travertine amphitheater courtyard',
      'monolithic coastal tidal bunker overlooking mist',
      'curved rammed-earth desert pavilion corridor',
      'spiral raw concrete bell tower stairwell',
      'symmetrical colonnade of fluted limestone piers',
      'minimalist cantilevered footbridge over still canal',
      'weathered corten steel gallery facade folds',
      'brutalist concrete botanical conservatory arches',
      'silent sunken reflecting pool framed by granite walls',
      'geometric shadow-casting concrete brise-soleil screen',
      'nordic cliffside lighthouse concrete geometry',
      'monolithic obsidian stone memorial plaza',
      'modernist terraced hillside concrete villa facade',
      'sculptural poured-concrete acoustic concert shell',
    ],
    variations: [
      { key: 'raking-shadow-grid', setting: 'cut by crisp diagonal late-day architectural shadows across raw mineral surfaces', mood_tag: 'shadow' },
      { key: 'quiet-rain-sheen', setting: 'after light rainfall leaving subtle matte reflections along level stone paving', mood_tag: 'rain' },
      { key: 'dawn-mist-frame', setting: 'enveloped in thin pale morning coastal mist softening distant rooflines', mood_tag: 'mist' },
      { key: 'blue-hour-slot', setting: 'at deep blue hour with a single warm architectural window glow inside dark concrete', mood_tag: 'blue hour' },
      { key: 'minimal-sky-crown', setting: 'framed low beneath an expansive cloudless tonal sky emphasizing monumental scale', mood_tag: 'minimal' },
    ],
  },
  {
    id: 'tactile_craft_materials',
    name: 'Tactile Craft & Physical Materials',
    site_category: 'minimal',
    priority_tier: 'P1',
    amoled_default: false,
    target_collections: ['tactile-craft-glass-paper', 'warm-neutral-beige-aesthetic', 'clean-workspace-light', 'minimal-work-desktop'],
    base_tags: ['minimal', 'texture', 'tactile', 'calm', 'aesthetic'],
    lighting_pool: ['high_key_linen_diffusion', 'raking_low_sun', 'caustic_optical_refraction', 'overcast_nordic_softbox'],
    palette_pool: ['travertine_chalk_minimal', 'alabaster_mist_silver', 'sage_travertine_linen', 'rose_quartz_dawn_silk', 'terracotta_limestone'],
    subjects: [
      'layered handmade cotton rag paper deckle-edge reliefs',
      'fluted translucent Murano glass cylinder array',
      'unbleached Belgian raw linen drapery folds',
      'hand-carved travertine stone wave panel',
      'matte unglazed porcelain sculptural vessels',
      'stacked Japanese washi paper translucent sheets',
      'brushed champagne aluminum micro-grooved arcs',
      'fine combed Zen white gravel raked contours',
      'kiln-fired smoked stoneware glaze crackle plane',
      'carved pale cedar joinery interlocking ribs',
      'frosted acrylic architectural louver gradients',
      'terracotta clay extruded architectural louver tiles',
      'pressed botanical lime-plaster stucco wall',
      'honed Carrara marble soft veining strata',
      'pleated matte archival origami ridge field',
    ],
    variations: [
      { key: 'soft-window-caustic', setting: 'bathed in pale morning light throwing clean refractive caustics across tactile grain', mood_tag: 'caustics' },
      { key: 'sculpted-side-relief', setting: 'lit from an extreme low side angle revealing delicate fibrous micro-texture and calm negative space', mood_tag: 'relief' },
      { key: 'calm-monochrome-drift', setting: 'arranged with spacious quiet tonal falloff ideal for clean workspaces and readable icons', mood_tag: 'workspace' },
      { key: 'warm-studio-shadow', setting: 'with soft architectural window-mullion shadows resting diagonally over warm neutral surfaces', mood_tag: 'warm' },
      { key: 'translucent-overlap', setting: 'backlit softly to reveal translucent material layers with smooth, band-free tonal gradients', mood_tag: 'soft' },
    ],
  },
  {
    id: 'sculptural_abstract_optics',
    name: 'Sculptural 3D & Optical Abstract',
    site_category: 'abstract',
    priority_tier: 'P1',
    amoled_default: false,
    target_collections: ['liquid-chrome-glass-textures', 'modern-minimal-oled-aesthetic', 'calm-minimal'],
    base_tags: ['abstract', '3d', 'glass', 'minimal', 'modern'],
    lighting_pool: ['caustic_optical_refraction', 'amoled_chiaroscuro_rim', 'belt_of_venus_dusk', 'gallery_pinpoint_spot'],
    palette_pool: ['amethyst_dusk_obsidian', 'rose_quartz_dawn_silk', 'aegean_slate_teal', 'smoked_titanium_pewter', 'obsidian_mercury'],
    subjects: [
      'interlocking frosted quartz refractive arches',
      'suspended satin-chrome topographic ribbon waves',
      'matte velvet-slate folded geometric tessellation',
      'transparent optical glass lens stack with soft spectral edge',
      'anodized copper-bronze hyperbolic paraboloid curve',
      'sculpted porcelain acoustic ripple monolith',
      'translucent smoked-emerald glass wave sheet',
      'precision machined concentric brass pendulum rings',
      'brushed magnesium matte origami fluid fold',
      'minimalist iridescent pearl-shell optical curve',
      'dark obsidian glass fluted prism cascade',
      'silk-matte blush ceramic parametric dune sculpture',
      'frosted alabaster torus intersecting dark slate plane',
      'fine optical fiber hairline light arcs in matte dark studio',
      'dichroic glass architectural fin casting subtle pastel sheen',
    ],
    variations: [
      { key: 'studio-glass-refraction', setting: 'rendered with physically plausible glass IOR and subtle micro-frosted surface grain', mood_tag: 'optics' },
      { key: 'obsidian-contrast-stage', setting: 'emerging gracefully from a deep matte charcoal backdrop with controlled specular falloff', mood_tag: 'dark' },
      { key: 'pastel-dawn-studio', setting: 'set in a serene airy gallery atmosphere with gentle blush and lavender tonal diffusion', mood_tag: 'pastel' },
      { key: 'architectural-ribbon-sweep', setting: 'sweeping horizontally in wide rhythmic waves that flow smoothly across ultra-wide displays', mood_tag: 'fluid' },
      { key: 'macro-material-tension', setting: 'composed with dramatic asymmetric negative space and crisp geometric silhouettes', mood_tag: 'sculpture' },
    ],
  },
  {
    id: 'deep_cosmos_orbital',
    name: 'Deep Cosmos & Orbital Realism',
    site_category: 'space',
    priority_tier: 'P1',
    amoled_default: true,
    target_collections: ['deep-space-cosmos', 'amoled-dark', 'oled-gaming-desktop-4k'],
    base_tags: ['space', 'cosmos', 'stars', 'amoled', 'night'],
    lighting_pool: ['eclipse_corona_backlight', 'polar_starlight_zenith', 'amoled_chiaroscuro_rim', 'silver_moonlit_mist'],
    palette_pool: ['obsidian_mercury', 'midnight_cobalt_silver', 'amethyst_dusk_obsidian', 'pitch_amber_filament', 'crimson_obsidian_lacquer'],
    subjects: [
      'icy ring-plane arc of a distant gas giant at terminator',
      'crescent earth-like exoplanet atmospheric limb glow',
      'dark molecular dust nebula silhouetted against dense starfield',
      'cratered airless lunar mare horizon under hard solar grazing light',
      'solar eclipse diamond-ring corona over jet-black void',
      'comet ion tail sweeping thinly past deep dark constellation field',
      'minimalist orbital observation cupola framing planetary curvature',
      'binary red-dwarf twilight over fractured methane ice moon',
      'subtle dark-sky Milky Way core rising above desert obsidian ridge',
      'ringed ice giant shadow cutting razor-sharp across its own rings',
      'deep-field distant spiral galaxy suspended in pitch-black expanse',
      'orbital twilight airglow green-gold band over nocturnal continent',
      'asteroid belt dark basalt monolith catching distant pinpoint starlight',
      'quiescent white-dwarf planetary nebula shell with delicate filaments',
      'high-altitude stratosphere horizon curve at the edge of space',
    ],
    variations: [
      { key: 'hard-sci-void', setting: 'composed with realistic astronomical scale, pinpoint crisp stars, and 60%+ pure dark space', mood_tag: 'astronomy' },
      { key: 'terminator-rim-glow', setting: 'focusing on the razor-sharp day-night planetary terminator with subtle atmospheric scattering', mood_tag: 'orbital' },
      { key: 'panoramic-ring-sweep', setting: 'aligned along a sweeping wide celestial arc keeping seams and edges undisturbed', mood_tag: 'panorama' },
      { key: 'deep-amoled-zenith', setting: 'leaving expansive pure #000000 starless void in the upper zone for clean UI readability', mood_tag: 'oled' },
      { key: 'subtle-dust-contrast', setting: 'graded in restrained scientific telescope tones without artificial neon oversaturation', mood_tag: 'nebula' },
    ],
  },
  {
    id: 'kinetic_automotive_editorial',
    name: 'Kinetic Automotive & Industrial Design',
    site_category: 'cars',
    priority_tier: 'P1',
    amoled_default: false,
    target_collections: ['cinematic-night-cars-4k', 'european-street-supercars', 'dual-monitor-cars-night'],
    base_tags: ['cars', 'automotive', 'supercar', 'night', 'editorial'],
    lighting_pool: ['sodium_rain_bounce', 'blue_hour_twilight', 'amoled_chiaroscuro_rim', 'pre_dawn_alpenglow'],
    palette_pool: ['smoked_titanium_pewter', 'obsidian_mercury', 'crimson_obsidian_lacquer', 'midnight_cobalt_silver', 'burnt_ochre_charcoal'],
    subjects: [
      'matte graphite mid-engine coupe silhouette in minimalist concrete tunnel',
      'vintage silver European grand tourer parked along misty coastal cliff road',
      'sculpted forged carbon-fiber aero fender and intake macro contour',
      'minimalist dark studio overhead light tube tracing coupe roofline',
      'rain-beaded dark emerald touring coupe at deserted alpine dam wall',
      'classic air-cooled sports coupe rear louver profile at twilight',
      'widebody track prototype resting on wet pit-lane asphalt at dawn',
      'satin bronze multi-spoke forged wheel and ceramic brake rotor detail',
      'desert salt-flat streamlined speed coupe under clean pastel horizon',
      'modern electric hyper-GT minimalist light bar glowing in dark rain fog',
      'sleek silver shooting-brake parked outside brutalist concrete pavilion',
      'winding mountain viaduct switchback with distant solitary coupe taillights',
      'dark wind-tunnel smoke-stream flowing cleanly over matte coupe silhouette',
      'classic Italian wedge supercar low nose emerging from dark garage',
      'coastal concrete breakwater at blue hour with matte charcoal coupe',
    ],
    variations: [
      { key: 'studio-light-blade', setting: 'lit by one razor-clean overhead softbox strip isolating pure coachwork curvature with zero logos', mood_tag: 'studio' },
      { key: 'wet-asphalt-dusk', setting: 'set on rain-dampened matte dark tarmac with subtle restrained reflections and open twilight sky', mood_tag: 'rain' },
      { key: 'coastal-pass-wide', setting: 'anchored cleanly off-center along an empty scenic road with dramatic atmospheric depth', mood_tag: 'touring' },
      { key: 'amoled-rim-profile', setting: 'carved out of pure black garage shadow by a single crisp metallic rim reflection', mood_tag: 'dark' },
      { key: 'dawn-concrete-minimal', setting: 'contrasted against clean poured architectural concrete under soft cool pre-dawn sky', mood_tag: 'minimal' },
    ],
  },
  {
    id: 'atmospheric_sports_arenas',
    name: 'Atmospheric Sports & Quiet Arenas',
    site_category: 'sports',
    priority_tier: 'P1',
    amoled_default: false,
    target_collections: ['moody-sports-photography-4k', 'calm-minimal', 'dark-mode-lock-screens'],
    base_tags: ['sports', 'arena', 'athletics', 'minimal', 'moody'],
    lighting_pool: ['monsoon_cloudbreak', 'raking_low_sun', 'blue_hour_twilight', 'amoled_chiaroscuro_rim'],
    palette_pool: ['terracotta_limestone', 'aegean_slate_teal', 'brutalist_basalt_ash', 'deep_cedar_moss', 'pitch_amber_filament'],
    subjects: [
      'empty terracotta red-clay tennis court lines in long morning shadow',
      'banked Siberian pine indoor cycling velodrome curve geometry',
      'rain-slicked crimson Olympic running track lanes under stadium mist',
      'solitary carbon racing scull gliding over glassy dawn rowing course',
      'quiet indoor Olympic lap pool lane lines and crisp underwater caustics',
      'dark granite alpine bouldering wall dusted with crisp white chalk marks',
      'misty coastal links golf fairway dune contour at first light',
      'minimalist hardwood basketball court three-point arc in raking shaft light',
      'wet Formula circuit apex curbing in early morning fog without text',
      'steel fencing piste reflected on dark polished arena floor',
      'solitary surfer waiting beyond glassy dark ocean swell at dawn',
      'concrete brutalist skatebowl smooth shadowed transitions at golden hour',
      'suspended gymnastics chalk dust hanging in a narrow gymnasium sunbeam',
      'empty highland grass football pitch under glowing blue-hour floodlights',
      'wind-filled dark carbon racing sail angled over deep slate sea',
    ],
    variations: [
      { key: 'empty-arena-stillness', setting: 'completely empty before sunrise, celebrating crisp architectural geometry and quiet anticipation', mood_tag: 'quiet' },
      { key: 'rain-floodlight-mood', setting: 'under dramatic atmospheric dusk with subtle wet-surface sheen and calm negative sky', mood_tag: 'floodlight' },
      { key: 'overhead-geometric-study', setting: 'seen from an elevated graphic angle turning court or track markings into bold minimalism', mood_tag: 'geometric' },
      { key: 'macro-equipment-shadow', setting: 'highlighting tactile physical materials like clay grain, wood, water ripples, or chalk dust', mood_tag: 'tactile' },
      { key: 'wide-horizon-sweeps', setting: 'framed along continuous horizontal arena lines built for wide multi-monitor setups', mood_tag: 'panoramic' },
    ],
  },
  {
    id: 'coastal_maritime_horizons',
    name: 'Coastal & Maritime Horizons',
    site_category: 'nature',
    priority_tier: 'P2',
    amoled_default: false,
    target_collections: ['dual-monitor-nature-panoramas', 'calm-nature-for-focus', 'nordic-nature'],
    base_tags: ['ocean', 'coast', 'nature', 'calm', 'horizon'],
    lighting_pool: ['pre_dawn_alpenglow', 'belt_of_venus_dusk', 'monsoon_cloudbreak', 'silver_moonlit_mist'],
    palette_pool: ['aegean_slate_teal', 'midnight_cobalt_silver', 'rose_quartz_dawn_silk', 'alabaster_mist_silver', 'void_emerald_pulse'],
    subjects: [
      'low-tide braided silver sandbar channels across wide estuary',
      'towering white Dover chalk sea cliffs above calm slate swell',
      'dark Atlantic basalt sea arch framing calm pastel horizon',
      'translucent turquoise Mediterranean limestone sea cove from above',
      'weathered stone pier extending quietly into mirror-flat sea mist',
      'bioluminescent midnight wave crest lapping onto dark volcanic sand',
      'distant solitary headland lighthouse beam piercing coastal fog',
      'aerial salt-marsh dendritic water channels glowing at dusk',
      'layered Pacific sea stacks receding into silvery marine fog',
      'calm coral atoll ring separating deep indigo abyss from pale lagoon',
      'dark wind-sculpted coastal cypress silhouette overlooking twilight bay',
      'smooth dark pebbles glistening along quiet misty pebble shore',
      'minimalist wooden oyster-farm stakes fading into silver tidal haze',
      'long exposure silky ocean swell meeting dark obsidian rock ledge',
      'far-horizon storm squall curtain over glassy emerald coastal water',
    ],
    variations: [
      { key: 'silky-long-exposure', setting: 'with smooth misted water surface and clean calm upper sky free of busy cloud clutter', mood_tag: 'serene' },
      { key: 'aerial-minimal-pattern', setting: 'viewed from high altitude revealing crisp organic coastal linework and natural palettes', mood_tag: 'aerial' },
      { key: 'twilight-reflection-calm', setting: 'at soft rose-and-indigo dusk with a continuous uninterrupted horizon line', mood_tag: 'twilight' },
      { key: 'storm-silver-drama', setting: 'under moody maritime clouds broken by one crisp band of silver sea light', mood_tag: 'storm' },
      { key: 'nocturnal-oled-swell', setting: 'in quiet moonlit darkness where upper sky and deep water fall cleanly toward pure black', mood_tag: 'night' },
    ],
  },
  {
    id: 'arid_geology_mineral',
    name: 'Arid Geology & Mineral Earth',
    site_category: 'nature',
    priority_tier: 'P1',
    amoled_default: false,
    target_collections: ['warm-golden-hour', 'dual-monitor-nature-panoramas', 'calm-nature-for-focus'],
    base_tags: ['desert', 'geology', 'canyon', 'warm', 'nature'],
    lighting_pool: ['golden_desert_long_shadow', 'raking_low_sun', 'belt_of_venus_dusk', 'polar_starlight_zenith'],
    palette_pool: ['terracotta_limestone', 'burnt_ochre_charcoal', 'cinnabar_clay_dusk', 'blush_sandstone_coral', 'travertine_chalk_minimal'],
    subjects: [
      'wind-carved white gypsum dunes casting crisp indigo shadows',
      'sweeping Namib terracotta S-curve dune spine under pale rose sky',
      'polygonal white salt flat crust mirroring pastel twilight clouds',
      'layered Navajo red sandstone cross-bedded canyon wave wall',
      'ancient volcanic caldera floor ribbed with dark obsidian lava flows',
      'ochre Atacama badlands ridges receding into dry desert haze',
      'minimalist flat-topped red sandstone desert mesa silhouetted at dawn',
      'mineral travertine thermal pools stepping down pale limestone slope',
      'dried desert playa clay mosaic fractured into crisp geometric tiles',
      'weathered granite desert monolith boulders glowing at last light',
      'aerial braided iron-oxide river delta weaving through charcoal silt',
      'blush-pink salt evaporation pans bordered by pale mineral dikes',
      'sculptural wind-eroded yardang chalk ridges across arid basin',
      'deep dark volcanic canyon gorge catching a single amber sunlight ribbon',
      'quiet stone cairn trail across endless ochre steppe plateau',
    ],
    variations: [
      { key: 'razor-dune-shadow', setting: 'divided cleanly between sunlit mineral warmth and cool velvet shadow planes', mood_tag: 'shadow' },
      { key: 'pastel-basin-dawn', setting: 'under an expansive smooth Belt of Venus pastel sky leaving upper frame calm', mood_tag: 'dawn' },
      { key: 'aerial-mineral-strata', setting: 'shot straight down or high oblique revealing geological veins like fine abstract art', mood_tag: 'mineral' },
      { key: 'desert-starlight-void', setting: 'under crystal-clear dry desert night sky transitioning to dark zenith space', mood_tag: 'stars' },
      { key: 'panoramic-mesa-horizon', setting: 'with wide rhythmic desert ridges balancing far-left and far-right screen zones', mood_tag: 'horizon' },
    ],
  },
  {
    id: 'botanical_biophilic_macro',
    name: 'Botanical & Biophilic Macro',
    site_category: 'nature',
    priority_tier: 'P1',
    amoled_default: false,
    target_collections: ['sage-green-botanical-aesthetic', 'calm-nature-for-focus', 'aesthetic-phone-wallpapers'],
    base_tags: ['botanical', 'green', 'macro', 'nature', 'calm'],
    lighting_pool: ['overcast_nordic_softbox', 'amoled_chiaroscuro_rim', 'high_key_linen_diffusion', 'raking_low_sun'],
    palette_pool: ['sage_travertine_linen', 'deep_cedar_moss', 'void_emerald_pulse', 'rose_quartz_dawn_silk', 'travertine_chalk_minimal'],
    subjects: [
      'silvery-blue eucalyptus branch curving softly against warm plaster',
      'unfurling dark emerald fern fiddlehead glistening with fine mist',
      'translucent golden autumn ginkgo fan leaves backlit in quiet air',
      'sculptural dark agave rosette spiral dusted with pale morning dew',
      'velvety emerald moss carpet enveloping ancient wet cedar roots',
      'minimalist Japanese black bamboo culms emerging through pale mist',
      'single blush magnolia petal edge catching warm morning side light',
      'monstera leaf delicate venation architecture in dark botanical shadow',
      'lotus leaf hydrophobic water beads resting like liquid silver spheres',
      'dried pampas and wild oat stalks glowing softly against pale linen fog',
      'dark olive-grove silver foliage shimmering in calm Mediterranean breeze',
      'delicate maidenhair fern fronds floating against deep forest shadow',
      'backlit red Japanese maple branch overhanging quiet dark pond',
      'geometric succulent echeveria leaf tips in cool Nordic studio light',
      'tall coastal sea-grass blades swaying softly in pale morning mist',
    ],
    variations: [
      { key: 'sage-studio-calm', setting: 'against a quiet uncluttered warm plaster or misty backdrop for peaceful daily viewing', mood_tag: 'sage' },
      { key: 'dark-botanical-oled', setting: 'emerging out of deep shadowed foliage fading into true black negative space', mood_tag: 'moody' },
      { key: 'dew-micro-clarity', setting: 'capturing microscopic leaf veins and crystal-clear water beads sharp at 100% zoom', mood_tag: 'dew' },
      { key: 'minimal-negative-space', setting: 'with delicate organic stems entering from one edge leaving 60% calm open space', mood_tag: 'minimal' },
      { key: 'warm-translucent-veins', setting: 'gently backlit so chlorophyll structure glows softly without oversaturated neon greens', mood_tag: 'organic' },
    ],
  },
  {
    id: 'nocturne_urban_cinema',
    name: 'Nocturne Urban & Quiet Cinema',
    site_category: 'architecture',
    priority_tier: 'P1',
    amoled_default: false,
    target_collections: ['moody-rain-night-reflections', 'brutalist-dark-architecture-4k', 'blue-hour'],
    base_tags: ['city', 'night', 'rain', 'architecture', 'cinematic'],
    lighting_pool: ['sodium_rain_bounce', 'blue_hour_twilight', 'monsoon_cloudbreak', 'architectural_slit_beam'],
    palette_pool: ['midnight_cobalt_silver', 'pitch_amber_filament', 'smoked_titanium_pewter', 'plum_indigo_velvet', 'aegean_slate_teal'],
    subjects: [
      'quiet rain-slicked Kyoto cedar alley with single warm paper lantern',
      'deserted European iron tram bridge receding into blue-hour river fog',
      'minimalist glass curtain-wall skyscraper corner catching dusk clouds',
      'empty brutalist concrete metro station vault in warm recessed light',
      'misty coastal suspension bridge cables vanishing into upper night sky',
      'wet cobblestone courtyard framed by dark sandstone arches at midnight',
      'minimalist Tokyo elevated rail curve silhouetted against twilight sky',
      'quiet Nordic harbor brick warehouse reflected in dark canal water',
      'solitary warm lit corner bookstore window along rainy dark avenue',
      'modernist airport concourse steel roof ribs in empty pre-dawn calm',
      'rain-beaded dark train window overlooking blurred distant city amber lights',
      'minimalist white pedestrian overpass spanning empty wet midnight highway',
      'quiet Parisian zinc rooftops emerging through pale silver dawn fog',
      'sleek nocturnal botanical glasshouse glowing softly inside dark park',
      'art-deco limestone tower crown lit warmly beneath deep indigo sky',
    ],
    variations: [
      { key: 'restrained-rain-film', setting: 'graded in refined medium-format film tones without garish cyberpunk magenta-cyan clichés', mood_tag: 'film' },
      { key: 'empty-blue-hour', setting: 'captured in deserted twilight stillness with clean architectural lines and uncluttered sky', mood_tag: 'twilight' },
      { key: 'warm-window-shelter', setting: 'anchoring one modest warm amber refuge against cool rainy slate surroundings', mood_tag: 'cozy' },
      { key: 'panoramic-skyline-mist', setting: 'with calm low-lying fog hiding clutter and creating clean multi-monitor flow', mood_tag: 'fog' },
      { key: 'obsidian-night-architect', setting: 'with deep night sky above offering effortless clock and icon legibility', mood_tag: 'nocturne' },
    ],
  },
  {
    id: 'zen_minimal_interiors',
    name: 'Zen & Minimalist Interiors',
    site_category: 'minimal',
    priority_tier: 'P1',
    amoled_default: false,
    target_collections: ['clean-workspace-light', 'warm-architectural-minimal', 'warm-neutral-beige-aesthetic', 'calm-minimal'],
    base_tags: ['interior', 'minimal', 'warm', 'calm', 'zen'],
    lighting_pool: ['high_key_linen_diffusion', 'raking_low_sun', 'architectural_slit_beam', 'overcast_nordic_softbox'],
    palette_pool: ['travertine_chalk_minimal', 'sage_travertine_linen', 'terracotta_limestone', 'alabaster_mist_silver', 'blush_sandstone_coral'],
    subjects: [
      'traditional Japanese shoji screen lattice casting crisp morning sun grid',
      'sculpted lime-wash arched wall niche with single unglazed ceramic vase',
      'quiet Scandinavian oak desk corner beside frosted rain-streaked window',
      'warm walnut slatted wood screen filtering soft golden afternoon light',
      'minimalist sunken travertine tea room overlooking misty courtyard moss',
      'pale Venetian plaster stairwell curve bathed in diffused skylight glow',
      'quiet sunlit terracotta tile terrace corridor in Mediterranean calm',
      'minimalist gallery bench facing a vast textured chalk-white wall',
      'curved concrete oculus ceiling framing clean blue sky above pale stone',
      'sheer cream linen curtain gently billowing across quiet sunlit alcove',
      'minimalist dark smoked-oak minimalist alcove with soft indirect cove glow',
      'quiet architectural library shelving receding in calm symmetrical rhythm',
      'smooth honed limestone bath sanctuary with tranquil mirror water plane',
      'warm adobe window reveal framing distant calm desert dusk horizon',
      'minimalist studio loft concrete pillar with sharp geometric window shadow',
    ],
    variations: [
      { key: 'morning-window-geometry', setting: 'painted by crisp, slow-moving morning window shadows on warm tactile plaster', mood_tag: 'sunlight' },
      { key: 'quiet-workspace-balance', setting: 'intentionally composed with calm uniform wall zones so desktop icons stay crisp', mood_tag: 'workspace' },
      { key: 'wabi-sabi-materiality', setting: 'celebrating natural wood grain, hand-troweled lime plaster, and serene negative space', mood_tag: 'wabi sabi' },
      { key: 'dusk-cove-warmth', setting: 'softly illuminated by subtle architectural cove warmth as twilight deepens outside', mood_tag: 'warm' },
      { key: 'monochrome-light-study', setting: 'pared back to three serene neutral tones with refined tonal transitions', mood_tag: 'serene' },
    ],
  },
  {
    id: 'high_altitude_atmospherics',
    name: 'High-Altitude & Non-Winter Landscapes',
    site_category: 'nature',
    priority_tier: 'P2',
    amoled_default: false,
    target_collections: ['calm-nature-for-focus', 'dual-monitor-nature-panoramas', 'warm-golden-hour'],
    base_tags: ['landscape', 'mountains', 'mist', 'nature', 'atmosphere'],
    lighting_pool: ['pre_dawn_alpenglow', 'monsoon_cloudbreak', 'belt_of_venus_dusk', 'golden_desert_long_shadow'],
    palette_pool: ['deep_cedar_moss', 'burnt_ochre_charcoal', 'plum_indigo_velvet', 'aegean_slate_teal', 'blush_sandstone_coral'],
    subjects: [
      'emerald terraced highland tea plantations emerging through dawn valley mist',
      'layered blue Appalachian autumn ridges fading into seven atmospheric planes',
      'high volcanic crater lake glowing deep jade inside dark cinder rim',
      'sunlit Mongolian steppe undulating green hills under vast calm sky',
      'misty Sichuan bamboo mountain valley catching first golden sun shafts',
      'ochre Patagonian wind-swept tussock plains under dramatic lenticular clouds',
      'terracotta Andean rainbow-mineral sediment slopes in dry morning air',
      'ancient Scottish heather moorland ridge painted in muted plum twilight',
      'cloud inversion sea rolling silently between dark volcanic island peaks',
      'layered Tuscan cypress hilltops rising above pale golden valley fog',
      'deep emerald Norwegian summer valley waterfall ribbon down dark granite',
      'quiet volcanic black-ash highland plateau braided with glacial melt streams',
      'golden wildflower alpine meadow ridge at sunset with zero snow',
      'misty Azores lush green caldera rim above calm crater lagoon',
      'wind-swept Madeira cliff ridge hovering smoothly above ocean cloud deck',
    ],
    variations: [
      { key: 'seven-layer-haze', setting: 'with receding atmospheric mountain silhouettes separated by crisp mist veils (zero snow)', mood_tag: 'layers' },
      { key: 'cloud-sea-inversion', setting: 'hovering above a smooth uninterrupted cotton cloud inversion ideal for wide monitors', mood_tag: 'clouds' },
      { key: 'storm-sunbeam-spotlight', setting: 'illuminated by one crisp shaft of sun breaking through dark slate highland weather', mood_tag: 'dramatic' },
      { key: 'velvet-dusk-ridge', setting: 'under a calm gradient plum-and-rose dusk sky with unobstructed top space', mood_tag: 'dusk' },
      { key: 'golden-steppe-sweep', setting: 'highlighting long warm afternoon contours stretching seamlessly across the frame', mood_tag: 'golden hour' },
    ],
  },
  {
    id: 'dark_academia_horology_stilllife',
    name: 'Dark Academia, Horology & Tactile Still Life',
    site_category: 'dark',
    priority_tier: 'P1',
    amoled_default: true,
    target_collections: ['dark-academia-cozy-reading', 'amoled-dark', 'quiet-luxury-st-moritz', 'dark-mode-lock-screens'],
    base_tags: ['dark', 'macro', 'luxury', 'amoled', 'minimal'],
    lighting_pool: ['gallery_pinpoint_spot', 'amoled_chiaroscuro_rim', 'architectural_slit_beam', 'sodium_rain_bounce'],
    palette_pool: ['pitch_amber_filament', 'obsidian_mercury', 'burnt_ochre_charcoal', 'crimson_obsidian_lacquer', 'smoked_titanium_pewter'],
    subjects: [
      'mechanical Swiss watch balance wheel and blued steel screws macro',
      'fluted smoked crystal whiskey decanter catching single warm candle rim',
      'antique blackened brass astronomical armillary sphere curve',
      'minimalist matte obsidian chess king resting on dark slate board',
      'vinyl record micro-grooves gleaming with a razor-thin warm tungsten reflection',
      'hand-bound dark leather antique book spines in shadowed oak alcove',
      'solid brass mechanical fountain pen nib catching pinpoint studio highlight',
      'dark roasted espresso crema swirl inside matte charcoal stoneware cup',
      'sculpted dark walnut architectural scale model under museum beam',
      'blackened iron Japanese tetsubin cast-iron kettle texture in soft steam',
      'precision anodized aluminum camera aperture blades closed in dark macro',
      'dark smoked-oak acoustic guitar rosette and bronze string tension macro',
      'sculpted dark graphite polyhedron paperweight on honed basalt desk',
      'vintage brass barometer dial edge softened in deep chiaroscuro shadow',
      'hand-blown dark amber apothecary bottle throwing warm caustic ribbon',
    ],
    variations: [
      { key: 'chiaroscuro-void', setting: 'emerging out of pure #000000 shadow with surgical warm rim light and zero text', mood_tag: 'chiaroscuro' },
      { key: 'quiet-luxury-macro', setting: 'capturing authentic brushed metal, crystal, and stone grain sharp at 100% zoom', mood_tag: 'craft' },
      { key: 'library-twilight-corner', setting: 'anchored in the lower corner with expansive tranquil dark background above', mood_tag: 'academia' },
      { key: 'amber-caustic-ribbon', setting: 'casting one delicate golden refractive streak across dark matte slate', mood_tag: 'amber' },
      { key: 'monochrome-steel-study', setting: 'rendered in crisp cool obsidian and brushed silver tones for sleek OLED setups', mood_tag: 'sleek' },
    ],
  },
];

// Strategic format distribution per 75 scenes in each macro category (sum = 75):
// Weighted toward PrettyScreens' biggest catalog gaps: Phone 9:16 (19), Desktop 4K 16:9 (17),
// Ultrawide 21:9 (14), Dual 32:9 (14), Triple 48:9 (11) -> 75 * 14 = 1,050 unique concepts!
// Total across 14 categories:
//   phone_9_16: 266 | desktop_16_9: 238 | ultrawide_21_9: 196 | dual_32_9: 196 | triple_48_9: 154 => 1,050!
const FORMAT_CYCLE_75 = [
  ...Array(19).fill('phone_9_16'),
  ...Array(17).fill('desktop_16_9'),
  ...Array(14).fill('ultrawide_21_9'),
  ...Array(14).fill('dual_32_9'),
  ...Array(11).fill('triple_48_9'),
];

const FORMAT_TAG_MAP = {
  phone_9_16: ['phone', 'lockscreen'],
  desktop_16_9: ['desktop', '4k'],
  ultrawide_21_9: ['ultrawide', '21x9'],
  dual_32_9: ['dual monitor', '32x9'],
  triple_48_9: ['triple monitor', '48x9'],
};

const FORMAT_SLUG_SUFFIX = {
  phone_9_16: 'phone',
  desktop_16_9: '4k',
  ultrawide_21_9: '21x9',
  dual_32_9: '32x9',
  triple_48_9: '48x9',
};

const SHORT_FRAMING = {
  phone_9_16: '9:16 vertical lock screen: top 25-30% pure unobstructed negative space for clock; subject anchored in lower 62%.',
  desktop_16_9: '16:9 desktop 4K: calm uncluttered left 25% icon strip; primary focal anchor right of center.',
  ultrawide_21_9: '21:9 cinema ultrawide: sweeping panoramic horizon, calm left 22% icon zone, right-third balance.',
  dual_32_9: '32:9 dual-monitor panorama: never bisect hero subject across center 50% bezel seam; dual-anchor left/right with continuous horizon across middle.',
  triple_48_9: '48:9 triple-monitor panorama: hero centered on middle display (39%-61%), both bezel seams (33%/67%) clear of vertical landmarks.',
};

function buildPrompt({ subject, variation, lighting, palette, formatSpec, isAmoled }) {
  const amoledClause = isAmoled
    ? 'True AMOLED OLED: >=55% pure #000000 black void, crisp rim contrast, zero shadow lift.'
    : 'Editorial natural dynamic range, tactile micro-texture sharp at 100% zoom.';

  return `${subject}, ${variation.setting}. Lighting: ${lighting.directive}. Palette: ${palette.name} (${palette.hex.join(', ')}). ${amoledClause} Framing: ${SHORT_FRAMING[formatSpec.code]} Full-bleed edge-to-edge, no borders, no text, no logos, no oversaturated AI HDR slop.`;
}

function generateTaxonomy() {
  const lightingMap = Object.fromEntries(LIGHTING_STYLES.map((l) => [l.id, l]));
  const paletteMap = Object.fromEntries(COLOR_PALETTES.map((p) => [p.id, p]));

  const concepts = [];
  const usedSlugs = new Set();
  const usedHashes = new Set();
  const countsByFormat = {};
  const countsByMacro = {};
  const countsBySiteCat = {};
  const countsByFamily = {};
  let amoledCount = 0;

  let seq = 1;

  for (let mIdx = 0; mIdx < MACRO_CATEGORIES.length; mIdx++) {
    const macro = MACRO_CATEGORIES[mIdx];
    // Deterministic interleaved permutation of the 75 format slots per macro category
    const formatSlots = FORMAT_CYCLE_75.map((fmt, idx) => ({
      fmt,
      sortKey: ((idx * 29 + mIdx * 13) % 75),
    }))
      .sort((a, b) => a.sortKey - b.sortKey)
      .map((x) => x.fmt);

    let localIdx = 0;
    for (let sIdx = 0; sIdx < macro.subjects.length; sIdx++) {
      const subject = macro.subjects[sIdx];
      for (let vIdx = 0; vIdx < macro.variations.length; vIdx++) {
        const variation = macro.variations[vIdx];
        const formatCode = formatSlots[localIdx];
        const formatSpec = FORMAT_SPECS[formatCode];

        // Choose lighting & palette deterministically with rich diversity
        const lightingId = macro.lighting_pool[(sIdx + vIdx * 2 + mIdx) % macro.lighting_pool.length];
        const paletteId = macro.palette_pool[(sIdx * 2 + vIdx + mIdx) % macro.palette_pool.length];
        const lighting = lightingMap[lightingId];
        const palette = paletteMap[paletteId];

        const isAmoled =
          Boolean(macro.amoled_default) ||
          Boolean(palette.amoled) ||
          (formatCode === 'phone_9_16' && lighting.amoled_friendly && palette.family === 'black');

        const baseSlug = slugify(
          `${isAmoled ? 'amoled-' : ''}${subject.split(' ').slice(0, 5).join(' ')}-${variation.key}-${FORMAT_SLUG_SUFFIX[formatCode]}`,
        );
        let slug = baseSlug;
        let bump = 2;
        while (usedSlugs.has(slug)) {
          slug = `${baseSlug.slice(0, 72)}-${bump++}`;
        }
        usedSlugs.add(slug);

        const conceptSignature = `${macro.id}|${subject}|${variation.key}|${formatCode}|${lightingId}|${paletteId}`;
        const conceptHash = crypto.createHash('sha256').update(conceptSignature).digest('hex').slice(0, 16);
        if (usedHashes.has(conceptHash)) {
          throw new Error(`Duplicate concept hash generated: ${conceptSignature}`);
        }
        usedHashes.add(conceptHash);

        const tags = [
          ...new Set([
            ...macro.base_tags,
            variation.mood_tag,
            palette.family,
            ...(isAmoled ? ['amoled'] : []),
            ...FORMAT_TAG_MAP[formatCode],
          ]),
        ].slice(0, 8);

        const prompt = buildPrompt({
          subject,
          variation,
          lighting,
          palette,
          formatSpec,
          isAmoled,
        });

        const id = `WF-${String(seq++).padStart(4, '0')}`;
        concepts.push({
          id,
          slug,
          concept_hash: conceptHash,
          macro_category: macro.id,
          site_category: macro.site_category,
          priority_tier: formatCode === 'triple_48_9' || formatCode === 'ultrawide_21_9' ? 'P0' : macro.priority_tier,
          format: formatCode,
          aspect_ratio: formatSpec.aspect_ratio,
          target_resolution: formatSpec.delivery_resolutions[0],
          orientation: formatSpec.orientation,
          is_amoled: isAmoled,
          min_true_black_pct: isAmoled ? 55 : null,
          lockscreen_safe_top_pct: formatCode === 'phone_9_16' ? '25-30%' : null,
          bezel_safe_rule:
            formatCode === 'dual_32_9'
              ? 'no-focal-subject-across-center-50pct-seam'
              : formatCode === 'triple_48_9'
                ? 'no-focal-subject-across-33pct-and-67pct-seams'
                : null,
          subject,
          variation_key: variation.key,
          setting: variation.setting,
          lighting_id: lightingId,
          palette_id: paletteId,
          color_family: palette.family,
          palette_hex: palette.hex,
          seo_tags: tags,
          target_collections: macro.target_collections,
          prompt,
        });

        countsByFormat[formatCode] = (countsByFormat[formatCode] || 0) + 1;
        countsByMacro[macro.id] = (countsByMacro[macro.id] || 0) + 1;
        countsBySiteCat[macro.site_category] = (countsBySiteCat[macro.site_category] || 0) + 1;
        countsByFamily[palette.family] = (countsByFamily[palette.family] || 0) + 1;
        if (isAmoled) amoledCount++;
        localIdx++;
      }
    }
  }

  return {
    schema_version: '2.0.0',
    generated_at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    site: 'prettyscreens.com',
    generator_engine: 'Nano Banana 3 (Gemini Image Generation)',
    catalog_audit_baseline: {
      active_wallpapers: 786,
      retired_wallpapers: 393,
      total_json_records: 1179,
      active_by_format: {
        desktop_16_9: 336,
        phone_portrait: 322,
        dual_32_9: 80,
        ultrawide_21_9: 48,
        triple_48_9: 0,
      },
      active_by_category: {
        nature: 323,
        minimal: 93,
        architecture: 89,
        dark: 86,
        space: 55,
        abstract: 41,
        motivation: 38,
        cars: 37,
        sports: 24,
      },
      throttled_overused_motifs: ['snowy (101)', 'alpine (38)', 'snow (38)', 'frozen (32)', 'winter (27)', 'fjord (26)', 'christmas (24)'],
    },
    excluded_formats: ['tablet', 'ipad', '4:3', '3:2', 'square-1:1'],
    summary: {
      total_unique_concepts: concepts.length,
      macro_categories_count: MACRO_CATEGORIES.length,
      lighting_styles_count: LIGHTING_STYLES.length,
      color_palettes_count: COLOR_PALETTES.length,
      amoled_concepts_count: amoledCount,
      by_format: countsByFormat,
      by_macro_category: countsByMacro,
      by_site_category: countsBySiteCat,
      by_color_family: countsByFamily,
    },
    formats: FORMAT_SPECS,
    anti_slop_guardrails: ANTI_SLOP_GUARDRAILS,
    lighting_styles: LIGHTING_STYLES,
    color_palettes: COLOR_PALETTES,
    macro_categories: MACRO_CATEGORIES.map(({ subjects, variations, ...meta }) => ({
      ...meta,
      subjects_count: subjects.length,
      variations_count: variations.length,
      total_concepts: subjects.length * variations.length,
    })),
    concepts,
  };
}

const taxonomy = generateTaxonomy();
await fs.writeFile(OUT_FILE, JSON.stringify(taxonomy, null, 2) + '\n', 'utf8');
console.log(
  `✓ Generated ${OUT_FILE}: ${taxonomy.summary.total_unique_concepts} unique concepts across ${taxonomy.summary.macro_categories_count} macro categories`,
);
console.log('By format:', taxonomy.summary.by_format);
console.log('By site_category:', taxonomy.summary.by_site_category);
console.log('By color_family:', taxonomy.summary.by_color_family);
console.log('AMOLED concepts:', taxonomy.summary.amoled_concepts_count);
