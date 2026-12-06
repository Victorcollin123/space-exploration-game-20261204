// config.js — every tunable number and lookup table for Starfall Frontier II.
// One place holds the balance so a tweak here retunes the whole expedition.

export const VIEW = Object.freeze({ WIDTH: 1280, HEIGHT: 800 });

export const MAP = Object.freeze({ WIDTH: 4800, HEIGHT: 3200 });

// The six sectors tile the map in a 3 x 2 grid, each 1600 x 1600.
export const SECTORS = Object.freeze([
  { name: 'Ember Reach',   col: 0, row: 0, tint: '#ff9a3c', blurb: 'Burning giants and first light' },
  { name: 'Violet Deep',   col: 1, row: 0, tint: '#b678ff', blurb: 'Cold violet dark, rich in crystal' },
  { name: 'Hollow Drift',  col: 2, row: 0, tint: '#7fd4ff', blurb: 'Silent lanes between dead stars' },
  { name: 'Glimmer Shoals', col: 0, row: 1, tint: '#ffd76a', blurb: 'Shallow glitter, old wreck-fields' },
  { name: 'Far Reaches',   col: 1, row: 1, tint: '#8affc1', blurb: 'Thin wind, long hauls, big payoffs' },
  { name: 'Deep Space',    col: 2, row: 1, tint: '#ff7d9c', blurb: 'The edge. The Beacon waits here.' },
]);

export const SECTOR_SIZE = 1600;

export const SHIP = Object.freeze({
  FUEL_MAX: 120,
  HULL_MAX: 100,
  CARGO_MAX: 80,
  CREDITS_START: 50,
  THRUST_ACCEL: 175,      // px per second squared while a thrust key is held
  DRAG: 0.32,             // exponential velocity damping per second
  MAX_SPEED: 305,
  TURN_RATE: 7.5,         // radians per second the nose chases the velocity
  FUEL_BURN: 2.4,         // fuel per second of thrust
  START_X: 420,           // parked just below Port Halcyon, clear of its hull
  START_Y: 500,
});

// Seven resources. price is what a station pays per unit.
export const RESOURCES = Object.freeze({
  'Ferrum':          { price: 3,  color: '#c98f5a', blurb: 'Shipwright iron, always in demand' },
  'Helium-3':        { price: 6,  color: '#8fe3ff', blurb: 'Light gas; refines into fuel' },
  'Star Crystal':    { price: 12, color: '#e8b6ff', blurb: 'Grown in deep cold, worth a fortune' },
  'Bio-gel':         { price: 8,  color: '#7dff9a', blurb: 'Living salve; patches hull plate' },
  'Void Salt':       { price: 5,  color: '#dfe6ff', blurb: 'Bitter crystals from dead seas' },
  'Xenonite':        { price: 15, color: '#5affd8', blurb: 'Alien alloy, rare and restless' },
  'Relic Fragments': { price: 20, color: '#ffd76a', blurb: 'Shards of something older than us' },
});

export const ECONOMY = Object.freeze({
  FUEL_UNIT_COST: 1,       // credits per unit of fuel bought at a station
  HULL_UNIT_COST: 1,       // credits per hull point repaired at a station
  REFINE_HELIUM_COST: 2,   // Helium-3 units spent per refine
  REFINE_FUEL_GAIN: 18,    // fuel gained per refine
  PATCH_BIOGEL_COST: 2,    // Bio-gel units spent per patch
  PATCH_HULL_GAIN: 25,     // hull gained per patch
});

export const RULES = Object.freeze({
  CHART_RANGE: 260,        // extra range beyond a world's radius that charts it
  HARVEST_RANGE: 70,       // extra range beyond a world's radius that allows mining
  HARVEST_RATE: 2.0,       // ore units per second while holding H
  DOCK_RANGE: 80,          // extra range beyond a station's radius that allows docking
  SALVAGE_RANGE: 60,       // extra range beyond a wreck's radius that allows salvage
  SALVAGE_TIME: 4.0,       // seconds holding still to finish a salvage
  SALVAGE_MAX_SPEED: 42,   // ship must be slower than this to salvage
  SCAN_COOLDOWN: 6,        // seconds between scans
  SCAN_RANGE: 950,         // scan names the nearest world inside this range
  SCAN_REVEAL: 620,        // scan reveals hidden worlds inside this range
  STORM_DRAIN: 3.0,        // hull per second inside an ion storm
  FLARE_PERIOD: 82,        // seconds between solar flares
  FLARE_WARN: 9,           // seconds of warning before a flare burns
  FLARE_BURN: 6,           // seconds a flare burns
  FLARE_DRAIN: 2.6,        // hull per second while exposed to a flare
  COLLIDE_SPEED: 118,      // impacts faster than this hurt the hull
  ROCK_HIT: 4,             // hull lost per asteroid impact
  IMPACT_COOLDOWN: 0.45,   // seconds of grace after any impact
  GIANT_PULL_RADIUS: 540,  // Ember Giant's gravity well
  GIANT_PULL: 96,          // peak pull acceleration at the giant's edge
  CHART_TARGET: 28,        // worlds to chart for the expedition
  RELIC_TARGET: 4,         // relics to recover
  ARTIFACT_TARGET: 3,      // artifacts to recover
  SOL_LENGTH: 150,         // mission seconds per SOL
});

export const WORLD_KINDS = Object.freeze({
  station:  { label: 'Station',  chartText: 'dock and trade' },
  planet:   { label: 'Planet',   chartText: 'mineable world' },
  moon:     { label: 'Moon',     chartText: 'mineable world' },
  belt:     { label: 'Belt',     chartText: 'mineable asteroid field' },
  storm:    { label: 'Ion Storm', chartText: 'hazard — drains hull' },
  derelict: { label: 'Derelict', chartText: 'salvage for a relic' },
  ruin:     { label: 'Ruins',    chartText: 'salvage for an artifact' },
  anomaly:  { label: 'Anomaly',  chartText: 'hidden — scan to find' },
  cache:    { label: 'Cache',    chartText: 'hidden — scan to find' },
  beacon:   { label: 'Far Beacon', chartText: 'the final destination' },
});

export const PALETTE = Object.freeze({
  space: '#04060d',
  panel: 'rgba(8, 14, 28, 0.82)',
  panelEdge: '#2a3d5c',
  text: '#dfe8ff',
  dim: '#8fa3c4',
  gold: '#ffd76a',
  green: '#7dff9a',
  red: '#ff6b7a',
  cyan: '#8fe3ff',
  amber: '#ff9a3c',
});
