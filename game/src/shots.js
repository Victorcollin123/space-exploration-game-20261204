// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from
// a fresh world for a fixed time, steered by a simple autopilot (head for the nearest uncharted
// world, hold still to harvest when close, scan when the cooldown is ready, dock to refuel and
// sell when fuel runs low), so the frame is what a real expedition looks like and the same seed
// always gives the same frame.
import { SHIP, STEP } from './config.js';
import { EVENT_WIN } from './worldgen.js';
import { resetWorld } from './worldgen.js';
import { steerToward, stepWorld } from './physics.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 48;
const END_LIMIT_SECONDS = 1500;
const SAMPLE = STEP;

/** Where to hold while harvesting a body: just outside its edge, on the ship's side of it. */
function standOffPoint(ship, body) {
  const dx = ship.x - body.x;
  const dy = ship.y - body.y;
  const dist = Math.hypot(dx, dy) || 1;
  const standOff = body.r + 34;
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
  const prices = { ferrum: 2, helium: 4, crystal: 6, bio: 5, relic: 25 };
  return Object.entries(state.ship.cargo).reduce((sum, [key, n]) => sum + Math.floor(n) * prices[key], 0);
}

function cargoUsed(state) {
  return Object.values(state.ship.cargo).reduce((sum, n) => sum + n, 0);
}

/** The autopilot's control for this step: what a careful player would do next. */
export function autopilot(state) {
  const ship = state.ship;
  const control = { thrustX: 0, thrustY: 0, harvest: false, scan: false, dock: false };
  const { body: station, dist: stationDist } = nearestStation(state);
  const nearStation = station && stationDist < station.r + 55;

  if (nearStation && (ship.fuel < SHIP.fuelMax - 1 || cargoValue(state) > 0)) {
    control.dock = true;
    const thrust = steerToward(ship, station.x, station.y);
    control.thrustX = thrust.x;
    control.thrustY = thrust.y;
    return control;
  }
  if (ship.fuel < 32 && station) {
    const thrust = steerToward(ship, station.x, station.y);
    control.thrustX = thrust.x;
    control.thrustY = thrust.y;
    return control;
  }
  if (cargoUsed(state) >= SHIP.cargoMax - 1 && cargoValue(state) > 0 && station) {
    const thrust = steerToward(ship, station.x, station.y);
    control.thrustX = thrust.x;
    control.thrustY = thrust.y;
    return control;
  }

  // Harvest first: a minable body in reach is worth stopping for, whether or not it was the
  // target the ship was flying to — otherwise the ship charts a world and flies straight on.
  let harvestBody = null;
  let harvestEdge = Infinity;
  for (const body of state.bodies) {
    if (!body.revealed || !body.resource || body.yieldLeft <= 0) continue;
    const edge = Math.hypot(body.x - ship.x, body.y - ship.y) - body.r;
    if (edge < 120 && edge < harvestEdge) {
      harvestEdge = edge;
      harvestBody = body;
    }
  }
  if (harvestBody && cargoUsed(state) < SHIP.cargoMax - 1) {
    const standOff = standOffPoint(ship, harvestBody);
    const standDist = Math.hypot(standOff.x - ship.x, standOff.y - ship.y);
    if (standDist > 16) {
      const thrust = steerToward(ship, standOff.x, standOff.y);
      control.thrustX = thrust.x;
      control.thrustY = thrust.y;
      return control;
    }
    control.harvest = true;
    return control;
  }

  let target = null;
  let targetDist = Infinity;
  for (const body of state.bodies) {
    if (body.visited || body.kind === 'storm') continue;
    const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (dist < targetDist) {
      targetDist = dist;
      target = body;
    }
  }
  if (!target) return control;

  if (!target.revealed) {
    if (targetDist < 640 && state.scanCooldown <= 0 && ship.fuel > 4) {
      control.scan = true;
      return control;
    }
    const thrust = steerToward(ship, target.x, target.y);
    control.thrustX = thrust.x;
    control.thrustY = thrust.y;
    return control;
  }

  const thrust = steerToward(ship, target.x, target.y);
  control.thrustX = thrust.x;
  control.thrustY = thrust.y;
  return control;
}

/**
 * Set the world to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best expedition result to show.
 */
export function stageShot(name, state) {
  resetWorld(state);
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepWorld(state, { thrustX: 0, thrustY: 0, harvest: false, scan: false, dock: false }, STEP);
    }
    return { screen: SCREEN_TITLE, best: state.charted };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = stepWorld(state, autopilot(state), STEP);
    if (events & EVENT_WIN) break;
    if (state.lost) break;
  }
  if (state.won) return { screen: SCREEN_WIN, best: state.charted };
  if (state.lost) return { screen: SCREEN_OVER, best: state.charted };
  return { screen: SCREEN_PLAY, best: state.charted };
}
