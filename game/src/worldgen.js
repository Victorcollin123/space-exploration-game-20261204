// worldgen.js — builds the frontier from a seed: six sectors, 28 chartable
// worlds plus the Far Beacon, the starfield, nebulae and belt rocks.
// Positions are hand-placed per sector (a designed map, not a scatter),
// with a small seeded jitter so seed 1 is the canonical chart.

import { MAP, SECTORS, SECTOR_SIZE, RESOURCES } from './config.js';
import { makeRng, rollFloat, rollInt } from './random.js';

// kind, name, sector index, x, y, radius, colour, resource (mineables), stock
// Sector indices: 0 Ember Reach, 1 Violet Deep, 2 Hollow Drift,
//                 3 Glimmer Shoals, 4 Far Reaches, 5 Deep Space.
const CHART = [
  // Ember Reach — the home sector, where the expedition launches.
  ['station', 'Port Halcyon', 0, 420, 380, 46, '#ffd76a', null, 0],
  ['planet', 'Ember Giant', 0, 950, 700, 66, '#ff7a3c', 'Helium-3', 34],
  ['planet', 'Brine', 0, 350, 1050, 40, '#3fae8a', 'Bio-gel', 26],
  ['moon', 'Cinderlock', 0, 1250, 1150, 26, '#b0653a', 'Ferrum', 30],
  ['belt', 'Ferrum Belt', 0, 1300, 350, 58, '#c98f5a', 'Ferrum', 38],
  // Violet Deep — crystal country.
  ['planet', 'Azure', 1, 2050, 450, 44, '#4a90e2', 'Void Salt', 28],
  ['planet', 'Frostfall', 1, 2600, 900, 42, '#cfe8ff', 'Helium-3', 26],
  ['moon', 'Ivo', 1, 2900, 400, 24, '#b678ff', 'Star Crystal', 22],
  ['storm', 'Storm Anvil', 1, 2300, 1250, 74, '#b678ff', null, 0],
  ['derelict', 'Derelict Ark Vesper', 1, 2850, 1300, 30, '#9aa7bd', null, 0],
  // Hollow Drift — xenonite lanes and the last derelict.
  ['planet', 'Sable', 2, 3600, 500, 44, '#5a4a6a', 'Xenonite', 24],
  ['moon', 'Hollowmere', 2, 4500, 450, 24, '#8a7a5a', 'Relic Fragments', 20],
  ['belt', 'Shatterfield Belt', 2, 3900, 1300, 60, '#5affd8', 'Xenonite', 32],
  ['derelict', 'Husk of the Lantern', 2, 4450, 1200, 30, '#9aa7bd', null, 0],
  // Glimmer Shoals — old wreck-fields and a smuggler's stash.
  ['station', 'Anchorage Voss', 3, 500, 2100, 46, '#ffd76a', null, 0],
  ['planet', 'Glimmer Shoals', 3, 900, 2400, 48, '#ffd76a', 'Star Crystal', 30],
  ['moon', 'Rustmoon', 3, 1300, 1950, 26, '#a8542f', 'Ferrum', 28],
  ['ruin', 'Ruins of Aurel', 3, 700, 2900, 34, '#d8c9a3', null, 0],
  ['cache', "Smuggler's Hoard", 3, 1450, 2750, 18, '#8affc1', null, 0],
  // Far Reaches — long hauls, big payoffs.
  ['station', 'Relay Meridian', 4, 2100, 2050, 46, '#ffd76a', null, 0],
  ['planet', 'Pale Gale', 4, 2600, 2400, 46, '#a8c8e8', 'Helium-3', 30],
  ['planet', 'Tideglass', 4, 2950, 1850, 38, '#5ad8c8', 'Void Salt', 24],
  ['derelict', 'Wreck of the Kestrel', 4, 1800, 2800, 30, '#9aa7bd', null, 0],
  ['storm', 'Veil Tempest', 4, 2400, 2950, 72, '#7fd4ff', null, 0],
  // Deep Space — the edge, where the Beacon waits.
  ['ruin', 'Monoliths of Thren', 5, 3600, 2100, 34, '#d8c9a3', null, 0],
  ['anomaly', 'The Quiet', 5, 4200, 1900, 22, '#e8b6ff', null, 0],
  ['anomaly', 'Whisper Anomaly', 5, 4550, 2500, 22, '#b678ff', null, 0],
  ['cache', 'Vault of Nine', 5, 3500, 2800, 18, '#8affc1', null, 0],
];

// The Far Beacon stands apart: it is the destination, not one of the 28.
const BEACON = ['beacon', 'Far Beacon', 5, 4400, 3000, 30, '#ffd76a'];

// What a salvage hold recovers at each wreck, ruin, anomaly and cache.
// Four relics (3 derelicts + The Quiet) and three artifacts (2 ruins + the
// Vault) match the expedition objectives exactly.
const SALVAGE_YIELDS = {
  'Derelict Ark Vesper': { kind: 'relic', item: 'Vesper Star Chart', note: 'a star chart older than the lanes' },
  'Wreck of the Kestrel': { kind: 'relic', item: 'Kestrel Flight Recorder', note: 'its last flight, still warm' },
  'Husk of the Lantern': { kind: 'relic', item: 'Lantern Core', note: 'a cold light that never went out' },
  'The Quiet': { kind: 'relic', item: 'Quiet Signal', note: 'a signal that answers back' },
  'Ruins of Aurel': { kind: 'artifact', item: 'Aurel Sun Disk', note: 'a disk that drinks starlight' },
  'Monoliths of Thren': { kind: 'artifact', item: 'Thren Monolith Shard', note: 'a shard that hums in four tones' },
  'Vault of Nine': { kind: 'artifact', item: 'Ninefold Key', note: 'a key with nine teeth, and 120 credits' },
  'Whisper Anomaly': { kind: 'haul', item: 'Whisper Haul', note: '150 credits and 10 Xenonite, sealed tight' },
  "Smuggler's Hoard": { kind: 'haul', item: "Smuggler's Hoard", note: '200 credits and 12 Star Crystal' },
};

/** Sector record for a map position. */
export function sectorAt(x, y) {
  const col = Math.max(0, Math.min(2, Math.floor(x / SECTOR_SIZE)));
  const row = Math.max(0, Math.min(1, Math.floor(y / SECTOR_SIZE)));
  return SECTORS[row * 3 + col];
}

/** Build the whole frontier for a seed. Returns { worlds, stars, nebulae }. */
export function buildFrontier(seed) {
  const rng = makeRng(seed);
  const worlds = [];

  for (const row of CHART) {
    const [kind, name, sectorIdx, bx, by, radius, color, resource, stock] = row;
    const sector = SECTORS[sectorIdx];
    const jitter = 26;
    worlds.push({
      id: worlds.length,
      kind,
      name,
      sector: sector.name,
      x: Math.round(bx + rollFloat(rng, -jitter, jitter)),
      y: Math.round(by + rollFloat(rng, -jitter, jitter)),
      radius,
      color,
      resource,
      stock,
      maxStock: stock,
      hidden: kind === 'anomaly' || kind === 'cache',
      detected: kind !== 'anomaly' && kind !== 'cache',
      charted: false,
      depleted: false,
      salvage: SALVAGE_YIELDS[name] ? { ...SALVAGE_YIELDS[name], done: false, progress: 0 } : null,
      rocks: kind === 'belt' ? scatterRocks(rng, bx, by, radius) : [],
      spin: rollFloat(rng, 0, Math.PI * 2),
    });
  }

  const beaconRow = BEACON;
  worlds.push({
    id: worlds.length,
    kind: beaconRow[0],
    name: beaconRow[1],
    sector: SECTORS[beaconRow[2]].name,
    x: beaconRow[3],
    y: beaconRow[4],
    radius: beaconRow[5],
    color: beaconRow[6],
    resource: null,
    stock: 0,
    maxStock: 0,
    hidden: false,
    detected: true,
    charted: false,
    depleted: false,
    salvage: null,
    rocks: [],
    spin: 0,
  });

  return {
    worlds,
    stars: scatterStars(rng),
    nebulae: scatterNebulae(rng),
  };
}

/** Drifting rocks inside an asteroid belt. */
function scatterRocks(rng, cx, cy, beltRadius) {
  const rocks = [];
  const count = 42;
  for (let i = 0; i < count; i++) {
    const angle = rollFloat(rng, 0, Math.PI * 2);
    const dist = rollFloat(rng, beltRadius * 0.35, beltRadius * 1.25);
    rocks.push({
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      r: rollFloat(rng, 5, 13),
      vx: rollFloat(rng, -7, 7),
      vy: rollFloat(rng, -7, 7),
      shade: rollInt(rng, 90, 170),
    });
  }
  return rocks;
}

/** Three parallax layers of stars across the whole map. */
function scatterStars(rng) {
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [260, 170, 90][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rollFloat(rng, 0, MAP.WIDTH),
        y: rollFloat(rng, 0, MAP.HEIGHT),
        layer,
        size: rollFloat(rng, 0.6, layer === 2 ? 2.4 : 1.6),
        twinkle: rollFloat(rng, 0, Math.PI * 2),
        warm: rng() < 0.22,
      });
    }
  }
  return stars;
}

/** Soft coloured nebula blobs, one or two per sector. */
function scatterNebulae(rng) {
  const blobs = [];
  const tones = ['#3a2a6e', '#14324a', '#4a2a1a', '#1a4a3a', '#5a2a3a', '#2a3a5a'];
  for (let i = 0; i < SECTORS.length; i++) {
    const s = SECTORS[i];
    const n = rollInt(rng, 1, 2);
    for (let k = 0; k < n; k++) {
      blobs.push({
        x: s.col * SECTOR_SIZE + rollFloat(rng, 250, SECTOR_SIZE - 250),
        y: s.row * SECTOR_SIZE + rollFloat(rng, 250, SECTOR_SIZE - 250),
        r: rollFloat(rng, 320, 560),
        color: tones[i],
      });
    }
  }
  return blobs;
}

/** Resource metadata for a world's yield, or null. */
export function resourceInfo(name) {
  return RESOURCES[name] || null;
}
