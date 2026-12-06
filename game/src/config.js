// Starfall Frontier II — every tuning number, name and colour in one place.
// The chart is a fixed 3600 x 2400 map; the camera shows a 1280 x 720 window of it, so no
// rule below depends on the screen size. All pictures are drawn in code, all sound is
// synthesised, and nothing here ever touches the network.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3600, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display does. */
export const STEP = 1 / 60;

/** One sol of mission time is 100 seconds of play. */
export const SOL_SECONDS = 100;

export const SHIP = {
  radius: 14,
  accel: 280,
  maxSpeed: 360,
  drag: 0.32,
  fuelMax: 120,
  fuelBurn: 1.5,
  hullMax: 100,
  cargoMax: 80,
  startCredits: 50,
};

export const HARVEST = {
  rate: 3,
  range: 52,
  salvageSeconds: 5,
};

export const SCAN = {
  radius: 780,
  cooldown: 6,
  fuelCost: 2,
};

export const STATION = {
  dockRange: 64,
  fuelPerCredit: 3,
  refineFuelPerHelium: 6,
  repairHullPerBio: 8,
};

export const HAZARD = {
  beltDamage: 8,
  beltMinSpeed: 60,
  stormDamage: 11,
  flareWarn: 6,
  flarePeriod: 52,
  flareRadius: 640,
  flareDamage: 15,
  gravityRadius: 420,
  gravityPull: 46,
};

/**
 * Seven cargoes, each with its own job. Ferrum, Helium-3, Star Crystal, Bio-gel, Void Salt
 * and Xenonite are mined and sold; Helium-3 also refines into fuel at a station and Bio-gel
 * also patches hull there. Relic Fragments and Artifacts are the expedition's real prizes.
 */
export const RESOURCES = {
  ferrum: { name: 'Ferrum Ore', short: 'Ferrum', price: 2, colour: '#d97b4f', use: 'sells' },
  helium: { name: 'Helium-3', short: 'Helium-3', price: 4, colour: '#7fd4ff', use: 'refines to fuel' },
  crystal: { name: 'Star Crystal', short: 'Crystal', price: 6, colour: '#b78cff', use: 'sells' },
  bio: { name: 'Bio-gel', short: 'Bio-gel', price: 5, colour: '#7fe08a', use: 'patches hull' },
  voidsalt: { name: 'Void Salt', short: 'Void Salt', price: 7, colour: '#e8e0c8', use: 'sells' },
  xenonite: { name: 'Xenonite', short: 'Xenonite', price: 12, colour: '#ff9ad5', use: 'sells' },
  relic: { name: 'Relic Fragment', short: 'Relic', price: 25, colour: '#ffd76a', use: 'expedition prize' },
};

export const SECTORS = [
  { name: 'Ember Reach', x: 0, y: 0, width: 1200, height: 800 },
  { name: 'Violet Deep', x: 1200, y: 0, width: 1200, height: 800 },
  { name: 'Glimmer Shoals', x: 2400, y: 0, width: 1200, height: 800 },
  { name: 'Far Reaches', x: 0, y: 800, width: 1200, height: 800 },
  { name: 'Hollow Verge', x: 1200, y: 800, width: 1200, height: 800 },
  { name: 'The Pale', x: 2400, y: 800, width: 1200, height: 800 },
];

export const PALETTE = {
  backdrop: '#04060e',
  panel: 'rgba(7, 13, 26, 0.84)',
  panelEdge: '#2a3a5c',
  text: '#e8eef7',
  muted: '#93a3bd',
  accent: '#ffd76a',
  fuel: '#ffb347',
  hull: '#7fe08a',
  danger: '#ff5d5d',
  scan: '#7fd4ff',
  course: '#ffd76a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best expedition result is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-frontier-2.best';
