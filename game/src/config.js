// Starfall Frontier — every tuning number, colour and name in one place.
// The world is a fixed 3200x2000 star map; the camera shows a 1280x480 window of it, so no
// rule below depends on the screen size. All art is drawn in code and all sound is synthesised.

export const VIEW = { width: 1280, height: 480 };
export const WORLD = { width: 3200, height: 2000 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One sol of mission time is 90 seconds of play. */
export const SOL_SECONDS = 90;

export const SHIP = {
  radius: 14,
  accel: 260,
  maxSpeed: 340,
  drag: 0.35,
  fuelMax: 100,
  fuelBurn: 1.6,
  hullMax: 100,
  cargoMax: 60,
  startCredits: 40,
};

export const HARVEST = {
  rate: 2.5,
  range: 46,
  relicSeconds: 4,
};

export const SCAN = {
  radius: 720,
  cooldown: 6,
  fuelCost: 2,
};

export const STATION = {
  dockRange: 60,
  fuelPrice: 3,
};

export const HAZARD = {
  beltDamage: 7,
  beltMinSpeed: 60,
  stormDamage: 10,
  flareWarn: 6,
  flarePeriod: 48,
  flareRadius: 620,
  flareDamage: 14,
};

/** What each resource sells for at a station, in credits per unit. */
export const RESOURCES = {
  ferrum: { name: 'Ferrum Ore', price: 2, colour: '#d97b4f' },
  helium: { name: 'Helium-3', price: 4, colour: '#7fd4ff' },
  crystal: { name: 'Star Crystal', price: 6, colour: '#b78cff' },
  bio: { name: 'Bio-gel', price: 5, colour: '#7fe08a' },
  relic: { name: 'Relic Fragment', price: 25, colour: '#ffd76a' },
};

export const SECTORS = [
  { name: 'Ember Reach', x: 0, y: 0, width: 1600, height: 1000 },
  { name: 'Violet Deep', x: 1600, y: 0, width: 1600, height: 1000 },
  { name: 'Glimmer Shoals', x: 0, y: 1000, width: 1600, height: 1000 },
  { name: 'Far Reaches', x: 1600, y: 1000, width: 1600, height: 1000 },
];

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(8, 14, 28, 0.82)',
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
export const BEST_KEY = 'starfall-frontier.best';
