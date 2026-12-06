// The screenshot scenes behind ?shot=start|play|mid|end. Each one plays the real rules
// forward from a fresh world for a fixed time, steered by a simple autopilot (head for the
// nearest uncharted world, hold still to mine or salvage when close, scan when the cooldown
// is ready, and run for a station to refuel, sell, refine and patch when fuel or hull runs
// low), so the frame is what a real expedition looks like and the same seed always gives
// the same frame.
import { SHIP, STEP } from './config.js';
import { EVENT_WIN } from './worldgen.js';
import { resetWorld } from './worldgen.js';
import { steerToward, stepWorld } from './physics.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 60;
const MID_SECONDS = 200;
const END_LIMIT_SECONDS = 3600;
const SAMPLE = STEP;

/** Where to hold while mining or salvaging a body: just outside its edge, on the ship's side. */
function standOffPoint(ship, body) {
  const dx = ship.x - body.x;
  const dy = ship.y - body.y;
  const dist = Math.hypot(dx, dy) || 1;
  const standOff = body.r + 36;
  return { x: body.x + (dx / dist) * standOff, y: body.y + (dy / dist) * standOff };
}

function nearestStation(state) {
  let best = null;
  let bestDist = Infinity;
  for (const body of state.bodies) {
    if (body.kind !== 'station') continue;
    const dist = Math.hypot(body.x - state.ship.x, body.y - state.ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = body;
    }
  }
  return { body: best, dist: bestDist };
}

function cargoValue(state) {
  const prices = { ferrum: 2, helium: 4, crystal: 6, bio: 5, voidsalt: 7, xenonite: 12, relic: 25 };
  return Object.entries(state.ship.cargo).reduce((sum, [key, n]) => sum + Math.floor(n) * prices[key], 0);
}

function cargoUsed(state) {
  return Object.values(state.ship.cargo).reduce((sum, n) => sum + n, 0);
}

function flyTo(state, control, tx, ty) {
  const thrust = steerToward(state.ship, tx, ty);
  control.thrustX = thrust.x;
  control.thrustY = thrust.y;
  return control;
}

/** The autopilot's control for this step: what a careful player would do next. */
export function autopilot(state) {
  const ship = state.ship;
  const control = { thrustX: 0, thrustY: 0, harvest: false, scan: false, dock: false, refine: false, repair: false };
  const { body: station, dist: stationDist } = nearestStation(state);
  const nearStation = station && stationDist < station.r + 58;

  if (nearStation) {
    if (ship.fuel < SHIP.fuelMax - 1 || cargoValue(state) > 0) control.dock = true;
    if (ship.fuel < SHIP.fuelMax - 1 && ship.cargo.helium >= 1) control.refine = true;
    if (ship.hull < 85 && ship.cargo.bio >= 1) control.repair = true;
    if (control.dock || control.refine || control.repair) {
      return flyTo(state, control, station.x, station.y);
    }
  }
  if (ship.fuel < 50 && station) return flyTo(state, control, station.x, station.y);
  if (cargoUsed(state) >= SHIP.cargoMax - 1 && cargoValue(state) > 0 && station) {
    return flyTo(state, control, station.x, station.y);
  }

  // Mine or salvage first: a body in reach is worth stopping for, whether or not it was the
  // target the ship was flying to — otherwise the ship charts a world and flies straight on.
  let workBody = null;
  let workEdge = Infinity;
  for (const body of state.bodies) {
    if (!body.revealed || !body.resource || body.yieldLeft <= 0) continue;
    const edge = Math.hypot(body.x - ship.x, body.y - ship.y) - body.r;
    if (edge < 140 && edge < workEdge) {
      workEdge = edge;
      workBody = body;
    }
  }
  if (workBody && cargoUsed(state) < SHIP.cargoMax - 1) {
    const standOff = standOffPoint(ship, workBody);
    const standDist = Math.hypot(standOff.x - ship.x, standOff.y - ship.y);
    if (standDist > 16) return flyTo(state, control, standOff.x, standOff.y);
    control.harvest = true;
    return control;
  }

  // The beacon is the last stop: only head there once everything else is done.
  const beacon = state.bodies.find((b) => b.id === 'beacon');
  const allDone = state.bodies.every((b) => b.kind === 'storm' || b.id === 'beacon' || b.visited);
  if (allDone && beacon && !beacon.visited) return flyTo(state, control, beacon.x, beacon.y);

  let target = null;
  let targetDist = Infinity;
  for (const body of state.bodies) {
    if (body.visited || body.kind === 'storm') continue;
    if (body.id === 'beacon') continue;
    const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (dist < targetDist) {
      targetDist = dist;
      target = body;
    }
  }
  if (!target) return control;

  if (!target.revealed) {
    if (targetDist < 700 && state.scanCooldown <= 0 && ship.fuel > 4) {
      control.scan = true;
      return control;
    }
    return flyTo(state, control, target.x, target.y);
  }

  return flyTo(state, control, target.x, target.y);
}

/**
 * Set the world to the named scene (start, play, mid or end; any other name is start) and
 * return the screen to draw over it and the best expedition result to show.
 */
export function stageShot(name, state) {
  resetWorld(state);
  if (name !== 'play' && name !== 'mid' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepWorld(state, { thrustX: 0, thrustY: 0, harvest: false, scan: false, dock: false, refine: false, repair: false }, STEP);
    }
    return { screen: SCREEN_TITLE, best: state.charted };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'mid' ? MID_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = stepWorld(state, autopilot(state), STEP);
    if (events & EVENT_WIN) break;
    if (state.lost) break;
  }
  if (state.won) return { screen: SCREEN_WIN, best: state.charted };
  if (state.lost) return { screen: SCREEN_OVER, best: state.charted };
  return { screen: SCREEN_PLAY, best: state.charted };
}
