// The chart itself: six sectors, twenty-seven named bodies — planets, moons, three stations,
// two asteroid belts, two storms, three derelicts, two ruins, two hidden anomalies, two hidden
// caches and the Far Beacon — plus the seeded starfield and nebulae behind them. The layout is
// placed by hand, so the map is a designed place and not noise; only the decorative stars,
// nebulae and belt rocks use the seed.
import { RESOURCES, SECTORS, SHIP, WORLD } from './config.js';

/**
 * Every body on the chart. `hidden` bodies exist but stay invisible until a scan finds them.
 * `pattern` tells the renderer how the surface reads: bands, craters, rings, swirls or glow.
 * `yield` is how many units of `resource` can be mined there; relic and artifact bodies are
 * salvaged instead, one prize each, by holding H beside them.
 */
export const BODY_DEFS = [
  { id: 'halcyon', name: 'Port Halcyon', kind: 'station', sector: 'Ember Reach', x: 320, y: 320, r: 48, blurb: 'Fuel, trade and repairs. Your expedition starts here.' },
  { id: 'cinder', name: 'Cinder', kind: 'planet', sector: 'Ember Reach', x: 700, y: 560, r: 72, resource: 'ferrum', yield: 16, colour: '#c65b2e', pattern: 'craters', blurb: 'A scorched foundry world, rich in Ferrum Ore.' },
  { id: 'ashmoon', name: 'Ashmoon', kind: 'moon', sector: 'Ember Reach', x: 1020, y: 260, r: 36, resource: 'helium', yield: 12, colour: '#9fb4c8', pattern: 'craters', blurb: 'A pale moon with cold traps of Helium-3.' },
  { id: 'ferrum-belt', name: 'Ferrum Belt', kind: 'belt', sector: 'Ember Reach', x: 1080, y: 680, r: 130, resource: 'ferrum', yield: 22, colour: '#8a6a4a', pattern: 'rocks', blurb: 'A grinding belt of iron rock. Fast flight here shreds hull.' },
  { id: 'verdant', name: 'Verdant', kind: 'planet', sector: 'Ember Reach', x: 560, y: 150, r: 82, resource: 'bio', yield: 14, colour: '#4da96b', pattern: 'swirls', blurb: 'A green world dripping with Bio-gel.' },
  { id: 'brine', name: 'Brine', kind: 'planet', sector: 'Violet Deep', x: 1560, y: 300, r: 66, resource: 'voidsalt', yield: 12, colour: '#e8e0c8', pattern: 'bands', blurb: 'Salt flats under a thin sky. Void Salt crusts the shore.' },
  { id: 'kestrel', name: 'Wreck of the Kestrel', kind: 'derelict', sector: 'Violet Deep', x: 1900, y: 600, r: 30, resource: 'relic', yield: 1, colour: '#ffd76a', blurb: 'A dead survey ship. Something still glints in the hold.' },
  { id: 'azure', name: 'Azure', kind: 'planet', sector: 'Violet Deep', x: 2150, y: 340, r: 78, resource: 'crystal', yield: 14, colour: '#3f8fd2', pattern: 'swirls', blurb: 'An ocean world where Star Crystal grows like coral.' },
  { id: 'frostfall', name: 'Frostfall', kind: 'moon', sector: 'Violet Deep', x: 2300, y: 640, r: 40, resource: 'helium', yield: 12, colour: '#cfe8ff', pattern: 'craters', blurb: 'An ice moon, venting Helium-3 from its cracks.' },
  { id: 'tern', name: 'Relay Station Tern', kind: 'station', sector: 'Violet Deep', x: 2050, y: 120, r: 46, blurb: 'A lonely relay. Fuel, trade and repairs, far from home.' },
  { id: 'glimmer', name: 'Glimmer Shoals', kind: 'planet', sector: 'Glimmer Shoals', x: 2720, y: 320, r: 74, resource: 'crystal', yield: 14, colour: '#5ec8c0', pattern: 'bands', blurb: 'Shallow seas of glass. Star Crystal under the waves.' },
  { id: 'ivo', name: 'Ivo', kind: 'moon', sector: 'Glimmer Shoals', x: 3100, y: 580, r: 34, resource: 'helium', yield: 10, colour: '#b8c8e8', pattern: 'craters', blurb: 'A small moon, humming with trapped Helium-3.' },
  { id: 'rustmoon', name: 'Rustmoon', kind: 'moon', sector: 'Glimmer Shoals', x: 3300, y: 240, r: 38, resource: 'ferrum', yield: 12, colour: '#a85a3a', pattern: 'craters', blurb: 'A rust-red moon, its craters full of Ferrum Ore.' },
  { id: 'aurel', name: 'Ruins of Aurel', kind: 'ruin', sector: 'Glimmer Shoals', x: 2900, y: 660, r: 32, resource: 'artifact', yield: 1, colour: '#e8a7ff', blurb: 'Broken arches older than any chart. An artifact waits in the dust.' },
  { id: 'ember-giant', name: 'Ember Giant', kind: 'planet', sector: 'Far Reaches', x: 700, y: 1150, r: 112, resource: 'crystal', yield: 18, colour: '#d2543a', pattern: 'rings', gravity: true, blurb: 'A gas giant hugging its star. Solar flares scour this space, and its pull drags ships in.' },
  { id: 'ion-storm', name: 'Ion Storm', kind: 'storm', sector: 'Far Reaches', x: 350, y: 1450, r: 135, colour: '#b78cff', blurb: 'Charged weather. It eats hull and scrambles the scanner.' },
  { id: 'singing', name: 'The Singing Anomaly', kind: 'anomaly', sector: 'Far Reaches', x: 1050, y: 1420, r: 28, resource: 'relic', yield: 1, colour: '#e8a7ff', hidden: true, blurb: 'It hums in a key no instrument knows. A relic hides inside.' },
  { id: 'pell', name: 'Pell', kind: 'planet', sector: 'Far Reaches', x: 950, y: 1000, r: 64, resource: 'bio', yield: 12, colour: '#7fb84d', pattern: 'swirls', blurb: 'A marsh world. Bio-gel pools in the shallows.' },
  { id: 'karst', name: 'Karst', kind: 'planet', sector: 'Hollow Verge', x: 1500, y: 1150, r: 70, resource: 'xenonite', yield: 10, colour: '#ff9ad5', pattern: 'craters', blurb: 'Pink crystal badlands. Xenonite, the rarest ore on the chart.' },
  { id: 'shatter-belt', name: 'Shatter Belt', kind: 'belt', sector: 'Hollow Verge', x: 1900, y: 1400, r: 120, resource: 'xenonite', yield: 8, colour: '#6a5a8a', pattern: 'rocks', blurb: 'A shattered world, still falling apart. Xenonite glints in the shards.' },
  { id: 'vesper', name: 'Derelict Ark Vesper', kind: 'derelict', sector: 'Hollow Verge', x: 2150, y: 1050, r: 34, resource: 'relic', yield: 1, colour: '#ffd76a', blurb: 'A generation ark, silent for a century. Its vault is still sealed.' },
  { id: 'mire', name: 'Outpost Mire', kind: 'station', sector: 'Hollow Verge', x: 1750, y: 950, r: 46, blurb: 'A muddy little outpost. Fuel, trade and repairs at the edge of the Verge.' },
  { id: 'monolith', name: 'Basalt Monolith', kind: 'ruin', sector: 'The Pale', x: 2700, y: 1150, r: 30, resource: 'artifact', yield: 1, colour: '#e8a7ff', blurb: 'A single black stone, warm to the touch. An artifact hums inside it.' },
  { id: 'tarn', name: 'Tarn', kind: 'planet', sector: 'The Pale', x: 3050, y: 1400, r: 68, resource: 'xenonite', yield: 10, colour: '#c77dff', pattern: 'bands', blurb: 'A violet world. Xenonite veins run under its ice.' },
  { id: 'pale-gale', name: 'Pale Gale', kind: 'storm', sector: 'The Pale', x: 3350, y: 1100, r: 130, colour: '#9fd4ff', blurb: 'A cold gale of charged dust. It strips hull paint and patience alike.' },
  { id: 'quiet', name: 'The Quiet', kind: 'anomaly', sector: 'The Pale', x: 2900, y: 1750, r: 28, resource: 'artifact', yield: 1, colour: '#e8a7ff', hidden: true, blurb: 'A patch of space where the stars go silent. Something waits in the quiet.' },
  { id: 'hoard', name: "Smuggler's Hoard", kind: 'cache', sector: 'The Pale', x: 3300, y: 1700, r: 26, resource: 'xenonite', yield: 14, colour: '#ff9ad5', hidden: true, blurb: "A smuggler's stash, buried in the dark. Only a scan finds it." },
  { id: 'veiled', name: 'The Veiled Cache', kind: 'cache', sector: 'Far Reaches', x: 420, y: 1750, r: 26, resource: 'crystal', yield: 18, colour: '#b78cff', hidden: true, blurb: "A smuggler's cache, buried in the dark. Only a scan finds it." },
  { id: 'hollow-comet', name: 'The Hollow Comet', kind: 'derelict', sector: 'Far Reaches', x: 700, y: 1850, r: 30, resource: 'relic', yield: 1, colour: '#ffd76a', blurb: 'A comet with a door in it. Someone built a vault inside.' },
  { id: 'beacon', name: 'The Far Beacon', kind: 'beacon', sector: 'The Pale', x: 3550, y: 1950, r: 42, blurb: 'The end of the chart. Reach it with the expedition complete.' },
];

/** Bodies that count toward "chart all worlds". Storms are weather, not worlds. */
export const CHARTABLE = BODY_DEFS.filter((b) => b.kind !== 'storm');
export const RELIC_IDS = BODY_DEFS.filter((b) => b.resource === 'relic').map((b) => b.id);
export const ARTIFACT_IDS = BODY_DEFS.filter((b) => b.resource === 'artifact').map((b) => b.id);

export const EVENT_DISCOVER = 1;
export const EVENT_HARVEST = 2;
export const EVENT_RELIC = 4;
export const EVENT_SCAN = 8;
export const EVENT_DAMAGE = 16;
export const EVENT_WIN = 32;
export const EVENT_LOSE = 64;
export const EVENT_DOCK = 128;
export const EVENT_ARTIFACT = 256;
export const EVENT_REFINE = 512;

function makeStars(random) {
  const stars = [];
  for (let i = 0; i < 640; i += 1) {
    stars.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      r: 0.6 + random() * 1.7,
      twinkle: random() * Math.PI * 2,
      warm: random() < 0.25,
    });
  }
  return stars;
}

function makeNebulae(random) {
  const nebulae = [];
  const hues = ['#1c2a55', '#3a1c55', '#123a3a', '#552a1c', '#2a1c3a', '#1c3a2a'];
  for (let i = 0; i < 12; i += 1) {
    nebulae.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      r: 280 + random() * 340,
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
    salvageProgress: 0,
    rocks: def.kind === 'belt' ? Array.from({ length: 54 }, (_, i) => ({
      angle: (i / 54) * Math.PI * 2,
      dist: 0.3 + ((i * 37) % 100) / 100 * 0.65,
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
    flareTimer: 40,
    flareWarned: false,
    scanCooldown: 0,
    pings: [],
    course: null,
    won: false,
    lost: false,
    loseReason: '',
    charted: 0,
    relics: 0,
    artifacts: 0,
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
    x: 320, y: 400, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, hull: SHIP.hullMax,
    cargo: { ferrum: 0, helium: 0, crystal: 0, bio: 0, voidsalt: 0, xenonite: 0, relic: 0 },
    credits: SHIP.startCredits,
    thrusting: false, harvesting: false, harvestTarget: null, invulnerable: 0,
  };
  state.bodies = makeBodies();
  state.log = [];
  state.elapsed = 0;
  state.flareTimer = 40;
  state.flareWarned = false;
  state.scanCooldown = 0;
  state.pings = [];
  state.course = null;
  state.won = false;
  state.lost = false;
  state.loseReason = '';
  state.charted = 0;
  state.relics = 0;
  state.artifacts = 0;
  state.creditsEarned = 0;
  state.mined = 0;
  state.scans = 0;
  state.damageTaken = 0;
  state.lastDamageLog = -99;
}

/** Mission clock: "SOL 3 · 12:41" from elapsed seconds. */
export function missionClock(elapsed) {
  const sol = 1 + Math.floor(elapsed / 100);
  const within = elapsed % 100;
  const mm = String(Math.floor(within / 60)).padStart(2, '0');
  const ss = String(Math.floor(within % 60)).padStart(2, '0');
  return `SOL ${sol} · ${mm}:${ss}`;
}

export function cargoUsed(ship) {
  return Object.values(ship.cargo).reduce((sum, n) => sum + n, 0);
}

export function cargoValue(ship) {
  return Object.entries(ship.cargo).reduce((sum, [key, n]) => sum + Math.floor(n) * RESOURCES[key].price, 0);
}

export function logEntry(state, text) {
  state.log.push({ clock: missionClock(state.elapsed), text });
  if (state.log.length > 48) state.log.shift();
}

export function sectorAt(x, y) {
  for (const sector of SECTORS) {
    if (x >= sector.x && x < sector.x + sector.width && y >= sector.y && y < sector.y + sector.height) return sector.name;
  }
  return 'Deep Space';
}
