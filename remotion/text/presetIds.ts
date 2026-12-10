export const PRESET_IDS = [
  'none', 'collage', 'hookBox', 'typewriter', 'placeTag', 'lookLabel', 'stackLines', 'popupBox', 'closingCard',
  'bigWords', 'searchBox', 'beforeAfter', 'placeTitle', 'itemLabel', 'tipLabel', 'priceFire', 'serifTitle',
] as const;
export type PresetId = (typeof PRESET_IDS)[number];
