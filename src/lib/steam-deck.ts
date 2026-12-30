/**
 * Wallpapers picked by hand for the Steam Deck (1280×800), in page order. The first one is the cover.
 * The number says which part of the picture the 16:10 cut keeps: 50 is the middle, 100 the right edge.
 * The same wallpapers carry the `steam-deck` tag (test/steam-deck.test.mjs keeps both lists equal).
 */
export const STEAM_DECK_PICKS: Readonly<Record<string, number>> = {
  'white-sailboat-deep-blue-sea-aerial-wake-4k': 50,
  'amoled-moonlit-black-desert-dunes-4k': 50,
  'red-alpine-train-stone-viaduct-autumn-forest-4k': 100,
  'vacuum-tube-amp-amber-glow-oled-4k': 100,
  'humpback-whale-breaching-snowy-coastal-mountains-4k': 50,
  'cozy-library-green-lamp-rainy-arched-window-4k': 50,
  'glowing-sandstone-slot-canyon-orange-curves-4k': 50,
  'total-solar-eclipse-corona-mountain-silhouette-4k': 50,
  'hot-air-balloons-misty-river-valley-sunrise-4k': 100,
  'cyberpunk-rainy-seoul-crimson-reflections-night-4k': 50,
  'washi-indigo-crane-gold-leaf-4k': 50,
  'mount-fuji-mirror-reflection-pastel-twilight': 50,
  'face-on-spiral-galaxy-blue-arms-golden-core-4k': 50,
  'snowy-fjord-cabins-green-purple-aurora-4k': 100,
  'aerial-ring-island-turquoise-lagoon-deep-ocean-4k': 50,
  'lava-river-black-rocks-milky-way-night-4k': 50,
  'snowboarder-backcountry-powder-pine-forest-4k': 50,
  'glowing-blue-earth-horizon-orbit': 50,
  'supercell-storm-purple-lightning-golden-prairie-dusk-4k': 50,
  'mossy-stone-stairs-misty-forest-shrine-gate-4k': 50,
  'empty-outdoor-basketball-court-amber-sunset-4k': 50,
  'lighthouse-basalt-headland-winter-storm-blue-hour-4k': 50,
};

export const STEAM_DECK_TAG = 'steam-deck';
export const STEAM_DECK_SIZE = { w: 1280, h: 800 } as const;
/** Pixels left out at the bottom of the 3840×2160 file: some pictures have a bright line there. */
export const STEAM_DECK_TRIM_BOTTOM = 20;

const ORDER = Object.keys(STEAM_DECK_PICKS);

/** Sort weight for the device page: the first pick gets the highest number. */
export const steamDeckPriority = (id: string): number => {
  const i = ORDER.indexOf(id);
  return i < 0 ? 0 : ORDER.length - i;
};
