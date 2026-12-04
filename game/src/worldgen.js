// World generation: the star map itself. Four sectors, sixteen named bodies — planets, moons,
// stations, an asteroid belt, a storm, two hidden sites and the Far Beacon — plus the seeded
// starfield and nebulae behind them. The layout is fixed by hand (so the map is a designed
// place, not noise); only the decorative stars and drifting dust use the seed.
import { RESOURCES, SECTORS, SHIP, WORLD } from './config.js';

/** Every body on the map. `hidden` bodies exist but do not draw until a scan reveals them. */
export const BODY_DEFS = [
  { id: 'halcyon', name: 'Port Halcyon', kind: 'station', sector: 'Ember Reach', x: 300, y: 300, r: 46, blurb: 'Fuel and trade. Your expedition starts here.' },
  { id: 'cinder', name: 'Cinder', kind: 'planet', sector: 'Ember Reach', x: 720, y: 520, r: 70, resource: 'ferrum', yield: 14, colour: '#c65b2e', blurb: 'A scorched foundry world, rich in Ferrum Ore.' },
  { id: 'ashmoon', name: 'Ashmoon', kind: 'moon', sector: 'Ember Reach', x: 980, y: 260, r: 34, resource: 'helium', yield: 10, colour: '#9fb4c8', blurb: 'Pale moon, cold traps of Helium-3.' },
  { id: 'ferrum-belt', name: 'Ferrum Belt', kind: 'belt', sector: 'Ember Reach', x: 1180, y: 720, r: 120, resource: 'ferrum', yield: 20, colour: '#8a6a4a', blurb: 'A grinding belt of iron rock. Fast flight here shreds hull.' },
  { id: 'verdant', name: 'Verdant', kind: 'planet', sector: 'Ember Reach', x: 1420, y: 320, r: 80, resource: 'bio', yield: 12, colour: '#4da96b', blurb: 'A green world dripping with Bio-gel.' },
  { id: 'kestrel', name: 'Wreck of the Kestrel', kind: 'relic', sector: 'Violet Deep', x: 1780, y: 560, r: 30, resource: 'relic', yield: 1, colour: '#ffd76a', blurb: 'A dead survey ship. Something still glints in the hold.' },
  { id: 'azure', name: 'Azure', kind: 'planet', sector: 'Violet Deep', x: 2150, y: 340, r: 76, resource: 'crystal', yield: 12, colour: '#3f8fd2', blurb: 'An ocean world where Star Crystal grows like coral.' },
  { id: 'frostfall', name: 'Frostfall', kind: 'moon', sector: 'Violet Deep', x: 2520, y: 620, r: 38, resource: 'helium', yield: 10, colour: '#cfe8ff', blurb: 'An ice moon, venting Helium-3 from its cracks.' },
  { id: 'tern', name: 'Relay Station Tern', kind: 'station', sector: 'Violet Deep', x: 2720, y: 240, r: 44, blurb: 'A lonely relay. Fuel and trade, far from home.' },
  { id: 'ember-giant', name: 'Ember Giant', kind: 'planet', sector: 'Far Reaches', x: 2050, y: 1300, r: 110, resource: 'crystal', yield: 16, colour: '#d2543a', blurb: 'A gas giant hugging its star. Solar flares scour this space.' },
  { id: 'ion-storm', name: 'Ion Storm', kind: 'storm', sector: 'Far Reaches', x: 1650, y: 1520, r: 130, colour: '#b78cff', blurb: 'Charged weather. It eats hull and scrambles the scanner.' },
  { id: 'singing', name: 'The Singing Anomaly', kind: 'anomaly', sector: 'Far Reaches', x: 2350, y: 1620, r: 28, resource: 'relic', yield: 1, colour: '#e8a7ff', hidden: true, blurb: 'It hums in a key no instrument knows. A relic hides inside.' },
  { id: 'beacon', name: 'The Far Beacon', kind: 'beacon', sector: 'Far Reaches', x: 2920, y: 1760, r: 40, blurb: 'The end of the chart. Reach it with the expedition complete.' },
  { id: 'glimmer', name: 'Glimmer Shoals', kind: 'planet', sector: 'Glimmer Shoals', x: 700, y: 1400, r: 72, resource: 'crystal', yield: 12, colour: '#5ec8c0', blurb: 'Shallow seas of glass. Star Crystal under the waves.' },
  { id: 'hollow-comet', name: 'The Hollow Comet', kind: 'relic', sector: 'Glimmer Shoals', x: 1120, y: 1680, r: 30, resource: 'relic', yield: 1, colour: '#ffd76a', blurb: 'A comet with a door in it. Someone built a vault inside.' },
  { id: 'veiled', name: 'The Veiled Cache', kind: 'cache', sector: 'Glimmer Shoals', x: 480, y: 1750, r: 26, resource: 'crystal', yield: 18, colour: '#b78cff', hidden: true, blurb: 'A smuggler’s cache, buried in the dark. Only a scan finds it.' },
];

/** Bodies that count toward "chart all worlds". The Ion Storm is weather, not a world. */
export const CHARTABLE = BODY_DEFS.filter((b) => b.kind !== 'storm');
export const RELIC_IDS = ['kestrel', 'hollow-comet', 'singing'];

export const EVENT_DISCOVER = 1;
export const EVENT_HARVEST = 2;
export const EVENT_RELIC = 4;
export const EVENT_SCAN = 8;
export const EVENT_DAMAGE = 16;
export const EVENT_WIN = 32;
export const EVENT_LOSE = 64;
export const EVENT_DOCK = 128;

function makeStars(random) {
  const stars = [];
  for (let i = 0; i < 520; i += 1) {
    stars.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      r: 0.6 + random() * 1.6,
      twinkle: random() * Math.PI * 2,
      warm: random() < 0.25,
    });
  }
  return stars;
}

function makeNebulae(random) {
  const nebulae = [];
  const hues = ['#1c2a55', '#3a1c55', '#123a3a', '#552a1c'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      r: 260 + random() * 320,
      colour: hues[i % hues.length],
    });
  }
  return nebulae;
}

function makeBodies() {
  return BODY_DEFS.map((def) => ({
    ...def,
    yieldLeft: def.yield ?? 0,
    visited: false,
    revealed: !def.hidden,
    harvestProgress: 0,
    rocks: def.kind === 'belt' ? Array.from({ length: 42 }, (_, i) => ({
      angle: (i / 42) * Math.PI * 2,
      dist: 0.35 + ((i * 37) % 100) / 100 * 0.6,
      size: 3 + ((i * 13) % 9),
    })) : [],
  }));
}

export function createWorld(random) {
  const state = {
    ship: null,
    bodies: [],
    stars: makeStars(random),
    nebulae: makeNebulae(random),
    log: [],
    elapsed: 0,
    flareTimer: 0,
    flareWarned: false,
    scanCooldown: 0,
    pings: [],
    course: null,
    won: false,
    lost: false,
    loseReason: '',
    charted: 0,
    relics: 0,
    creditsEarned: 0,
    mined: 0,
    scans: 0,
    damageTaken: 0,
    lastDamageLog: -99,
    flareSeed: random,
  };
  resetWorld(state);
  return state;
}

export function resetWorld(state) {
  state.ship = {
    x: 300, y: 380, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, hull: SHIP.hullMax,
    cargo: { ferrum: 0, helium: 0, crystal: 0, bio: 0, relic: 0 },
    credits: SHIP.startCredits,
    thrusting: false, harvesting: false, harvestTarget: null, invulnerable: 0,
  };
  state.bodies = makeBodies();
  state.log = [];
  state.elapsed = 0;
  state.flareTimer = 34;
  state.flareWarned = false;
  state.scanCooldown = 0;
  state.pings = [];
  state.course = null;
  state.won = false;
  state.lost = false;
  state.loseReason = '';
  state.charted = 0;
  state.relics = 0;
  state.creditsEarned = 0;
  state.mined = 0;
  state.scans = 0;
  state.damageTaken = 0;
  state.lastDamageLog = -99;
}

/** Mission clock: "SOL 3 · 12:41" from elapsed seconds. */
export function missionClock(elapsed) {
  const sol = 1 + Math.floor(elapsed / 90);
  const within = elapsed % 90;
  const mm = String(Math.floor(within / 60)).padStart(2, '0');
  const ss = String(Math.floor(within % 60)).padStart(2, '0');
  return `SOL ${sol} · ${mm}:${ss}`;
}

export function cargoUsed(ship) {
  return Object.values(ship.cargo).reduce((sum, n) => sum + n, 0);
}

export function cargoValue(ship) {
  return Object.entries(ship.cargo).reduce((sum, [key, n]) => sum + n * RESOURCES[key].price, 0);
}

export function logEntry(state, text) {
  state.log.push({ clock: missionClock(state.elapsed), text });
  if (state.log.length > 40) state.log.shift();
}

export function sectorAt(x, y) {
  for (const sector of SECTORS) {
    if (x >= sector.x && x < sector.x + sector.width && y >= sector.y && y < sector.y + sector.height) return sector.name;
  }
  return 'Deep Space';
}
