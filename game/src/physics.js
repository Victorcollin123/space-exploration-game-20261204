// physics.js — ship motion: directional thrust and drift, the Ember Giant's
// gravity well, world and rock collisions, and the range checks for
// harvesting, docking and salvage. Pure functions over the game state.

import { MAP, SHIP, RULES } from './config.js';

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Clamp a value into [min, max]. */
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Step the ship one frame. `thrust` is {x, y} in -1..1 from the keys or the
 * autopilot; `dt` is seconds. Burns fuel, applies drag and gravity, and
 * keeps the ship inside the map.
 */
export function stepShip(state, thrust, dt) {
  const ship = state.ship;
  const mag = Math.hypot(thrust.x, thrust.y);

  if (mag > 0.01 && ship.fuel > 0 && !ship.docked) {
    const nx = thrust.x / Math.max(1, mag);
    const ny = thrust.y / Math.max(1, mag);
    ship.vx += nx * SHIP.THRUST_ACCEL * dt;
    ship.vy += ny * SHIP.THRUST_ACCEL * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.FUEL_BURN * dt);
    ship.thrusting = true;
  } else {
    ship.thrusting = false;
  }

  applyGiantPull(state, dt);

  const damp = Math.exp(-SHIP.DRAG * dt);
  ship.vx *= damp;
  ship.vy *= damp;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP.MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP.MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft map edge: bounce off the frontier's border instead of leaving it.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > MAP.WIDTH - 20) { ship.x = MAP.WIDTH - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > MAP.HEIGHT - 20) { ship.y = MAP.HEIGHT - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // The nose chases the direction of travel, so drift reads as drift.
  if (speed > 24) {
    const target = Math.atan2(ship.vy, ship.vx);
    let diff = target - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += clamp(diff, -SHIP.TURN_RATE * dt, SHIP.TURN_RATE * dt);
  }

  ship.speed = speed;
}

/** The Ember Giant drags the ship toward it inside its pull ring. */
function applyGiantPull(state, dt) {
  const giant = state.worlds.find((w) => w.name === 'Ember Giant');
  if (!giant) return;
  const ship = state.ship;
  const d = distance(ship.x, ship.y, giant.x, giant.y);
  if (d < RULES.GIANT_PULL_RADIUS && d > giant.radius + 6) {
    const falloff = 1 - (d - giant.radius) / (RULES.GIANT_PULL_RADIUS - giant.radius);
    const pull = RULES.GIANT_PULL * falloff * falloff;
    ship.vx += ((giant.x - ship.x) / d) * pull * dt;
    ship.vy += ((giant.y - ship.y) / d) * pull * dt;
    state.giantPull = falloff;
  } else {
    state.giantPull = 0;
  }
}

/**
 * Bounce the ship off solid worlds (planets, moons, stations, the beacon).
 * Returns hull damage taken, 0 when there was no hard impact.
 */
export function collideWorlds(state) {
  const ship = state.ship;
  let damage = 0;
  if (state.impactCooldown > 0) return 0;
  for (const world of state.worlds) {
    if (world.kind === 'storm' || world.kind === 'belt') continue;
    if (world.hidden && !world.detected) continue;
    const d = distance(ship.x, ship.y, world.x, world.y);
    const edge = world.radius + 9;
    if (d < edge && d > 0.01) {
      const nx = (ship.x - world.x) / d;
      const ny = (ship.y - world.y) / d;
      const into = ship.vx * nx + ship.vy * ny;
      ship.x = world.x + nx * edge;
      ship.y = world.y + ny * edge;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
        const speed = Math.hypot(ship.vx, ship.vy);
        if (speed > RULES.COLLIDE_SPEED) {
          damage = Math.round((speed - RULES.COLLIDE_SPEED) / 14);
          state.impactCooldown = RULES.IMPACT_COOLDOWN;
        }
      }
    }
  }
  return damage;
}

/** Drift the belt rocks and bounce the ship off any it touches. Returns damage. */
export function collideRocks(state, dt) {
  const ship = state.ship;
  let damage = 0;
  for (const world of state.worlds) {
    if (world.kind !== 'belt') continue;
    for (const rock of world.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      const dx = rock.x - world.x;
      const dy = rock.y - world.y;
      const dist = Math.hypot(dx, dy);
      if (dist > world.radius * 1.3) {
        rock.vx = -rock.vx;
        rock.vy = -rock.vy;
      }
      if (state.impactCooldown > 0) continue;
      const d = distance(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.r + 8 && d > 0.01) {
        const nx = (ship.x - rock.x) / d;
        const ny = (ship.y - rock.y) / d;
        ship.vx = nx * 130;
        ship.vy = ny * 130;
        damage = RULES.ROCK_HIT;
        state.impactCooldown = RULES.IMPACT_COOLDOWN;
      }
    }
  }
  return damage;
}

/** Nearest world within `range` of the ship, or null. Hidden worlds count only once detected. */
export function nearestWorld(state, range, kinds) {
  let best = null;
  let bestD = range;
  for (const world of state.worlds) {
    if (kinds && !kinds.includes(world.kind)) continue;
    if (world.hidden && !world.detected) continue;
    const d = distance(state.ship.x, state.ship.y, world.x, world.y) - world.radius;
    if (d < bestD) {
      bestD = d;
      best = world;
    }
  }
  return best;
}

/** True when the ship is close enough to dock at a station. */
export function dockableStation(state) {
  return nearestWorld(state, RULES.DOCK_RANGE, ['station']);
}

/** True when the ship is close enough to mine a world. */
export function mineableWorld(state) {
  const world = nearestWorld(state, RULES.HARVEST_RANGE, ['planet', 'moon', 'belt']);
  if (!world || world.depleted || world.stock <= 0) return null;
  return world;
}

/** True when the ship is close enough to run a salvage hold. */
export function salvageableWorld(state) {
  const world = nearestWorld(state, RULES.SALVAGE_RANGE, ['derelict', 'ruin', 'anomaly', 'cache']);
  if (!world || !world.salvage || world.salvage.done) return null;
  return world;
}

/** True when the ship is inside an ion storm. */
export function insideStorm(state) {
  for (const world of state.worlds) {
    if (world.kind !== 'storm') continue;
    if (distance(state.ship.x, state.ship.y, world.x, world.y) < world.radius) return world;
  }
  return null;
}

/**
 * Harvest ore from a world for one frame. Returns units taken (0 when the
 * hold is full, the world is dry, or the ship is out of range).
 */
export function harvestTick(state, world, dt) {
  const ship = state.ship;
  const room = SHIP.CARGO_MAX - ship.cargoUsed;
  if (room <= 0 || world.stock <= 0) return 0;
  const want = RULES.HARVEST_RATE * dt;
  const take = Math.min(want, room, world.stock);
  state.harvestCarry = (state.harvestCarry || 0) + take;
  world.stock -= take;
  if (world.stock <= 0) {
    world.stock = 0;
    world.depleted = true;
  }
  // Bank whole units as they accumulate so the cargo count stays integral.
  const whole = Math.floor(state.harvestCarry);
  if (whole > 0) {
    state.harvestCarry -= whole;
    ship.cargo[world.resource] = (ship.cargo[world.resource] || 0) + whole;
    ship.cargoUsed += whole;
    state.stats.oreMined += whole;
    return whole;
  }
  return 0;
}
