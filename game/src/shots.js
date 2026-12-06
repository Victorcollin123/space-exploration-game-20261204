// shots.js — deterministic screenshot states. The game reads
// ?shot=start|play|mid|end&seed=1 from the URL and renders that state on
// load, so a plain headless-browser screenshot captures each one.
// Staging only sets fields on the state; it never simulates play, so the
// frames are identical on every run. The main loop freezes visual time in
// shot mode, so the staged pulse and flame phases are exactly what renders.

import { SHIP, RULES } from './config.js';

/** The shot name from the page URL, or null for normal play. */
export function shotFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (['start', 'play', 'mid', 'end'].includes(shot)) return shot;
    return null;
  } catch {
    return null;
  }
}

/** The seed from the page URL, defaulting to 1. */
export function seedFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const seed = parseInt(params.get('seed') || '1', 10);
    return Number.isFinite(seed) ? seed : 1;
  } catch {
    return 1;
  }
}

/** Stage a deterministic state for a screenshot. */
export function applyShot(state, shot) {
  if (shot === 'start') stageTitle(state);
  else if (shot === 'play') stageEarlyPlay(state);
  else if (shot === 'mid') stageLatePlay(state);
  else if (shot === 'end') stageComplete(state);
  state.shotMode = true;
}

/**
 * Title screen, ship parked in the open water below the panels.
 * visualTime 11 puts the launch prompt's pulse at full brightness.
 */
function stageTitle(state) {
  state.mode = 'title';
  state.time = 0;
  state.visualTime = 11;
  state.camera.x = 0;
  state.camera.y = 0;
  state.ship.x = 640;
  state.ship.y = 690;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.speed = 0;
  state.ship.angle = -0.6;
}

/** Early play, about a minute in: five worlds charted, first ore aboard. */
function stageEarlyPlay(state) {
  state.mode = 'playing';
  state.time = 64;
  markCharted(state, ['Port Halcyon', 'Ember Giant', 'Brine', 'Ferrum Belt', 'Cinderlock']);
  const brine = findWorld(state, 'Brine');
  state.ship.x = brine.x + 150;
  state.ship.y = brine.y - 120;
  state.ship.vx = 96;
  state.ship.vy = -42;
  state.ship.speed = 105;
  state.ship.angle = -0.42;
  state.ship.thrusting = true;
  state.ship.fuel = 104;
  state.ship.hull = 96;
  state.ship.credits = 86;
  state.ship.cargo = { 'Ferrum': 14, 'Helium-3': 6 };
  state.ship.cargoUsed = 20;
  const azure = findWorld(state, 'Azure');
  state.ship.target = { x: azure.x, y: azure.y };
  state.stats.oreMined = 20;
  state.stats.scans = 2;
  state.scanPulse = { t: 0.25 };
  state.scanMessage = 'SCAN — Azure: Void Salt, 28 units left · 2 hidden signals nearby';
  pushLog(state, 6, 'Expedition launched from Port Halcyon');
  pushLog(state, 14, 'Charted Port Halcyon — Station · Ember Reach');
  pushLog(state, 23, 'Charted Ember Giant — gravity well, pull ring visible');
  pushLog(state, 31, 'Mined 14 Ferrum from Cinderlock');
  pushLog(state, 44, 'Charted Brine — Bio-gel, 26 units left');
  pushLog(state, 52, 'Charted Ferrum Belt — dense rock field, mind the hull');
  pushLog(state, 61, 'Scan complete — Azure holds Void Salt');
  state.nearHint = 'H — Hold to harvest Brine · E — Scan again when ready';
}

/** Late play: 26 of 28 charted, relics 3/4, artifacts 2/3, closing on the Beacon. */
function stageLatePlay(state) {
  state.mode = 'playing';
  state.time = 1540;
  const allBut = ["Whisper Anomaly", 'Vault of Nine'];
  for (const world of state.worlds) {
    if (world.kind === 'beacon') continue;
    if (allBut.includes(world.name)) continue;
    world.charted = true;
    world.detected = true;
    if (world.name === 'Ferrum Belt' || world.name === 'Shatterfield Belt') {
      world.depleted = true;
      world.stock = 0;
    }
  }
  for (const name of ['Derelict Ark Vesper', 'Wreck of the Kestrel', 'Husk of the Lantern']) {
    findWorld(state, name).salvage.done = true;
  }
  for (const name of ['Ruins of Aurel', 'Monoliths of Thren']) {
    findWorld(state, name).salvage.done = true;
  }
  state.relics = ['Vesper Star Chart', 'Kestrel Flight Recorder', 'Lantern Core'];
  state.artifacts = ['Aurel Sun Disk', 'Thren Monolith Shard'];
  const beacon = findWorld(state, 'Far Beacon');
  state.ship.x = beacon.x - 420;
  state.ship.y = beacon.y - 260;
  state.ship.vx = 74;
  state.ship.vy = 38;
  state.ship.speed = 83;
  state.ship.angle = 0.48;
  state.ship.thrusting = true;
  state.ship.fuel = 88;
  state.ship.hull = 91;
  state.ship.credits = 486;
  state.ship.cargo = { 'Xenonite': 22, 'Star Crystal': 18, 'Void Salt': 9, 'Relic Fragments': 6 };
  state.ship.cargoUsed = 55;
  state.ship.target = { x: beacon.x, y: beacon.y };
  state.stats.oreMined = 164;
  state.stats.scans = 19;
  state.stats.creditsEarned = 1210;
  state.stats.salvages = 5;
  state.scanMessage = 'SCAN — The Quiet holds a relic · 2 hidden signals remain in Deep Space';
  state.scanPulse = { t: 0.2 };
  pushLog(state, 1220, 'Sold 41 units of ore for 402 credits at Relay Meridian');
  pushLog(state, 1290, 'Salvaged relic — Lantern Core (a cold light that never went out)');
  pushLog(state, 1360, 'Solar flare scorched Hollow Drift — hull down 8, rode it out');
  pushLog(state, 1420, 'Charted Monoliths of Thren — salvage for an artifact');
  pushLog(state, 1475, 'Salvaged artifact — Thren Monolith Shard');
  pushLog(state, 1490, 'Refined 2 Helium-3 into 18 fuel');
  pushLog(state, 1520, 'Charted The Quiet — anomaly, holds a relic');
  pushLog(state, 1535, 'Course set for the Far Beacon — two signals left in Deep Space');
  state.nearHint = 'Far Beacon ahead — chart the last two hidden worlds, then dock the run';
}

/** The expedition-complete screen with full stats. */
function stageComplete(state) {
  state.mode = 'complete';
  state.time = 2340;
  state.visualTime = 11;
  for (const world of state.worlds) {
    if (world.kind === 'beacon') continue;
    world.charted = true;
    world.detected = true;
  }
  for (const world of state.worlds) {
    if (world.salvage) world.salvage.done = true;
  }
  state.relics = ['Vesper Star Chart', 'Kestrel Flight Recorder', 'Lantern Core', 'Quiet Signal'];
  state.artifacts = ['Aurel Sun Disk', 'Thren Monolith Shard', 'Ninefold Key'];
  state.beaconReached = true;
  state.ship.x = findWorld(state, 'Far Beacon').x - 90;
  state.ship.y = findWorld(state, 'Far Beacon').y - 40;
  state.ship.speed = 0;
  state.ship.fuel = 61;
  state.ship.hull = 76;
  state.ship.credits = 912;
  state.ship.cargo = {};
  state.ship.cargoUsed = 0;
  state.stats.oreMined = 187;
  state.stats.creditsEarned = 1840;
  state.stats.scans = 23;
  state.stats.damageTaken = 24;
  state.stats.salvages = 7;
  state.endStats = {
    charted: RULES.CHART_TARGET,
    relics: RULES.RELIC_TARGET,
    artifacts: RULES.ARTIFACT_TARGET,
    oreMined: 187,
    creditsEarned: 1840,
    scans: 23,
    damageTaken: 24,
    missionTime: 'SOL 16 · 01:30',
  };
  pushLog(state, 2260, 'Salvaged artifact — Ninefold Key (a key with nine teeth)');
  pushLog(state, 2290, 'Charted Vault of Nine — the last hidden cache');
  pushLog(state, 2320, 'Charted Whisper Anomaly — 28 of 28 worlds charted');
  pushLog(state, 2340, 'Far Beacon reached — EXPEDITION COMPLETE');
}

/** Mark a list of worlds charted (and detected). */
function markCharted(state, names) {
  for (const name of names) {
    const world = findWorld(state, name);
    if (world) {
      world.charted = true;
      world.detected = true;
    }
  }
}

/** Find a world by name. */
function findWorld(state, name) {
  return state.worlds.find((w) => w.name === name);
}

/** Append a log entry at a mission time in seconds. */
function pushLog(state, seconds, text) {
  state.log.push({ t: seconds, stamp: stampFor(seconds), text });
}

/** "SOL 3 · 02:14" stamp for a mission time in seconds. */
export function stampFor(seconds) {
  const sol = Math.floor(seconds / 150) + 1;
  const within = Math.floor(seconds % 150);
  const mm = String(Math.floor(within / 60)).padStart(2, '0');
  const ss = String(within % 60).padStart(2, '0');
  return `SOL ${sol} ${mm}:${ss}`;
}

/** Keep the ship's starting values honest for the title backdrop. */
export function resetShipForTitle(state) {
  state.ship.fuel = SHIP.FUEL_MAX;
  state.ship.hull = SHIP.HULL_MAX;
}
