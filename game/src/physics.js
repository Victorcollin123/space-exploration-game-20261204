// Physics and rules: thrust with drift and inertia, gravity wells around gas giants, fuel
// burn, mining, salvaging relics and artifacts, scanning, docking and the station economy,
// hazards (asteroid belts, ion storms, solar flares) and the win/lose checks. No drawing and
// no browser in here — step() advances one fixed step and returns what happened as bit flags.
import { HARVEST, HAZARD, RESOURCES, SCAN, SHIP, STATION, WORLD } from './config.js';
import { ARTIFACT_IDS, CHARTABLE, EVENT_ARTIFACT, EVENT_DAMAGE, EVENT_DISCOVER, EVENT_DOCK, EVENT_HARVEST, EVENT_LOSE, EVENT_REFINE, EVENT_RELIC, EVENT_SCAN, EVENT_WIN, RELIC_IDS, cargoUsed, logEntry, sectorAt } from './worldgen.js';
import { buyFuel, holdHasRoom, patchHull, refineHelium, sellCargo, stationInReach } from './economy.js';

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  return speed;
}

function nearestBodyOfKind(state, kind) {
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const body of state.bodies) {
    if (kind && body.kind !== kind) continue;
    const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = body;
    }
  }
  return { body: best, dist: bestDist };
}

function hurtHull(state, amount, cause) {
  const ship = state.ship;
  if (ship.invulnerable > 0 || state.won || state.lost) return 0;
  ship.hull = Math.max(0, ship.hull - amount);
  state.damageTaken += amount;
  if (state.elapsed - state.lastDamageLog > 4) {
    state.lastDamageLog = state.elapsed;
    logEntry(state, `${cause} — hull ${Math.round(ship.hull)}%.`);
  }
  return EVENT_DAMAGE;
}

/** Steer toward a point: returns a thrust vector, braking as the ship closes in. */
export function steerToward(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 12) return { x: 0, y: 0 };
  const speed = Math.hypot(ship.vx, ship.vy);
  const want = Math.min(SHIP.maxSpeed, 60 + dist * 0.55);
  const wantVx = (dx / dist) * want;
  const wantVy = (dy / dist) * want;
  const ax = wantVx - ship.vx;
  const ay = wantVy - ship.vy;
  const len = Math.hypot(ax, ay);
  if (len < 1) return { x: 0, y: 0 };
  return { x: ax / len, y: ay / len };
}

function applyThrust(ship, tx, ty, dt) {
  if ((tx === 0 && ty === 0) || ship.fuel <= 0) {
    ship.thrusting = false;
    return;
  }
  const len = Math.hypot(tx, ty) || 1;
  ship.vx += (tx / len) * SHIP.accel * dt;
  ship.vy += (ty / len) * SHIP.accel * dt;
  ship.angle = Math.atan2(ty, tx);
  ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
  ship.thrusting = true;
}

function pullGravity(state, dt) {
  const ship = state.ship;
  for (const body of state.bodies) {
    if (!body.gravity) continue;
    const dx = body.x - ship.x;
    const dy = body.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < HAZARD.gravityRadius && dist > body.r + 20) {
      const strength = HAZARD.gravityPull * (1 - dist / HAZARD.gravityRadius);
      ship.vx += (dx / dist) * strength * dt;
      ship.vy += (dy / dist) * strength * dt;
    }
  }
}

function checkDiscovery(state) {
  const ship = state.ship;
  let events = 0;
  for (const body of state.bodies) {
    if (body.visited || !body.revealed || body.kind === 'storm') continue;
    const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (dist < body.r + 60) {
      body.visited = true;
      state.charted += 1;
      logEntry(state, `Charted ${body.name} (${sectorAt(body.x, body.y)}) — ${body.blurb}`);
      events |= EVENT_DISCOVER;
    }
  }
  return events;
}

function finishSalvage(state, target) {
  const ship = state.ship;
  target.yieldLeft = 0;
  target.salvageProgress = 0;
  if (target.resource === 'relic') {
    ship.cargo.relic += 1;
    state.relics += 1;
    state.mined += 1;
    logEntry(state, `Recovered a Relic Fragment at ${target.name} (${state.relics}/${RELIC_IDS.length}).`);
    return EVENT_RELIC | EVENT_HARVEST;
  }
  state.artifacts += 1;
  state.mined += 1;
  logEntry(state, `Recovered an Artifact at ${target.name} (${state.artifacts}/${ARTIFACT_IDS.length}).`);
  return EVENT_ARTIFACT | EVENT_HARVEST;
}

function runHarvest(state, harvesting, dt) {
  const ship = state.ship;
  ship.harvesting = false;
  ship.harvestTarget = null;
  if (!harvesting || state.won || state.lost) return 0;
  let target = null;
  let targetEdge = Infinity;
  for (const body of state.bodies) {
    if (!body.revealed || !body.resource || body.yieldLeft <= 0) continue;
    const edge = Math.hypot(body.x - ship.x, body.y - ship.y) - body.r;
    if (edge < HARVEST.range && edge < targetEdge) {
      targetEdge = edge;
      target = body;
    }
  }
  if (!target) return 0;
  ship.harvesting = true;
  ship.harvestTarget = target;
  if (!holdHasRoom(ship)) return 0;
  if (target.resource === 'relic' || target.resource === 'artifact') {
    target.salvageProgress += dt;
    if (target.salvageProgress >= HARVEST.salvageSeconds) return finishSalvage(state, target);
    return 0;
  }
  const amount = HARVEST.rate * dt;
  const taken = Math.min(amount, target.yieldLeft, SHIP.cargoMax - cargoUsed(ship));
  target.yieldLeft -= taken;
  ship.cargo[target.resource] += taken;
  state.mined += taken;
  if (target.yieldLeft <= 0) {
    logEntry(state, `${target.name} is mined out — ${RESOURCES[target.resource].name} exhausted here.`);
  }
  return EVENT_HARVEST;
}

function runScan(state) {
  const ship = state.ship;
  let events = 0;
  let found = 0;
  for (const body of state.bodies) {
    if (body.revealed) continue;
    const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (dist < SCAN.radius) {
      body.revealed = true;
      found += 1;
      logEntry(state, `Scan found ${body.name} (${sectorAt(body.x, body.y)}) — ${body.blurb}`);
      events |= EVENT_DISCOVER;
    }
  }
  if (found === 0) {
    const unvisited = state.bodies.filter((b) => b.revealed && !b.visited);
    if (unvisited.length > 0) {
      let best = unvisited[0];
      let bestDist = Infinity;
      for (const body of unvisited) {
        const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
        if (dist < bestDist) {
          bestDist = dist;
          best = body;
        }
      }
      const resource = best.resource ? ` — ${RESOURCES[best.resource].name} there` : '';
      logEntry(state, `Scan clear. Nearest uncharted world: ${best.name}, ${Math.round(bestDist)} km out${resource}.`);
    } else {
      logEntry(state, 'Scan clear. Every known world is charted.');
    }
  }
  state.pings.push({ x: ship.x, y: ship.y, r: 0, max: SCAN.radius });
  state.scans += 1;
  return events | EVENT_SCAN;
}

function runDock(state) {
  const reached = stationInReach(state);
  if (!reached) return 0;
  let events = 0;
  if (sellCargo(state, reached.station.name) > 0) events |= EVENT_DOCK;
  if (buyFuel(state, reached.station.name) > 0) events |= EVENT_DOCK;
  return events;
}

function runRefine(state) {
  const reached = stationInReach(state);
  if (!reached) return 0;
  return refineHelium(state) > 0 ? EVENT_REFINE : 0;
}

function runRepair(state) {
  const reached = stationInReach(state);
  if (!reached) return 0;
  return patchHull(state) > 0 ? EVENT_DOCK : 0;
}

function runHazards(state, dt) {
  const ship = state.ship;
  let events = 0;
  const speed = Math.hypot(ship.vx, ship.vy);
  for (const belt of state.bodies.filter((b) => b.kind === 'belt')) {
    if (Math.hypot(belt.x - ship.x, belt.y - ship.y) < belt.r && speed > HAZARD.beltMinSpeed) {
      events |= hurtHull(state, HAZARD.beltDamage * (speed / SHIP.maxSpeed) * dt, `${belt.name} debris strikes the hull`);
    }
  }
  for (const storm of state.bodies.filter((b) => b.kind === 'storm')) {
    if (Math.hypot(storm.x - ship.x, storm.y - ship.y) < storm.r) {
      events |= hurtHull(state, HAZARD.stormDamage * dt, `${storm.name} static burns the hull`);
    }
  }
  state.flareTimer -= dt;
  const giant = state.bodies.find((b) => b.id === 'ember-giant');
  if (state.flareTimer < HAZARD.flareWarn && !state.flareWarned) {
    state.flareWarned = true;
    logEntry(state, 'Solar flare warning — Ember Giant is about to erupt. Clear the area.');
  }
  if (state.flareTimer <= 0) {
    state.flareTimer = HAZARD.flarePeriod + (state.flareSeed() * 16);
    state.flareWarned = false;
    state.pings.push({ x: giant.x, y: giant.y, r: 0, max: HAZARD.flareRadius, flare: true });
    if (Math.hypot(giant.x - ship.x, giant.y - ship.y) < HAZARD.flareRadius) {
      events |= hurtHull(state, HAZARD.flareDamage, 'Solar flare from Ember Giant scorches the hull');
    } else {
      logEntry(state, 'A solar flare washes over Ember Giant. You were clear of it.');
    }
  }
  return events;
}

function checkEnd(state) {
  const ship = state.ship;
  if (state.won || state.lost) return 0;
  if (ship.hull <= 0) {
    state.lost = true;
    state.loseReason = 'Hull destroyed';
    logEntry(state, 'Hull destroyed. The expedition ends here.');
    return EVENT_LOSE;
  }
  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 5) {
    const { dist } = nearestBodyOfKind(state, 'station');
    if (dist > 400) {
      state.lost = true;
      state.loseReason = 'Stranded — out of fuel, far from any station';
      logEntry(state, 'Out of fuel, drifting far from any station. The expedition ends here.');
      return EVENT_LOSE;
    }
  }
  const beacon = state.bodies.find((b) => b.id === 'beacon');
  const relicsDone = RELIC_IDS.every((id) => state.bodies.find((b) => b.id === id).yieldLeft === 0);
  const artifactsDone = ARTIFACT_IDS.every((id) => state.bodies.find((b) => b.id === id).yieldLeft === 0);
  if (state.charted >= CHARTABLE.length && relicsDone && artifactsDone && beacon.visited) {
    state.won = true;
    logEntry(state, 'Expedition complete — every world charted, every relic and artifact home, the Far Beacon reached.');
    return EVENT_WIN;
  }
  return 0;
}

/**
 * One fixed step. `control` is { thrustX, thrustY, harvest, scan, dock, refine, repair } —
 * from the player's keys and mouse, or from the screenshot autopilot. Returns event bit flags.
 */
export function stepWorld(state, control, dt) {
  const ship = state.ship;
  if (state.won || state.lost) return 0;
  let events = 0;
  state.elapsed += dt;
  if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
  if (state.scanCooldown > 0) state.scanCooldown = Math.max(0, state.scanCooldown - dt);

  applyThrust(ship, control.thrustX, control.thrustY, dt);
  pullGravity(state, dt);
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  clampSpeed(ship);
  ship.x = Math.min(WORLD.width - 20, Math.max(20, ship.x + ship.vx * dt));
  ship.y = Math.min(WORLD.height - 20, Math.max(20, ship.y + ship.vy * dt));
  if ((ship.x <= 20 || ship.x >= WORLD.width - 20) && Math.abs(ship.vx) > 40) ship.vx *= -0.4;
  if ((ship.y <= 20 || ship.y >= WORLD.height - 20) && Math.abs(ship.vy) > 40) ship.vy *= -0.4;

  for (const ping of state.pings) ping.r += dt * 460;
  state.pings = state.pings.filter((ping) => ping.r < ping.max);

  events |= checkDiscovery(state);
  events |= runHarvest(state, control.harvest, dt);
  if (control.scan && state.scanCooldown <= 0 && ship.fuel > SCAN.fuelCost) {
    ship.fuel -= SCAN.fuelCost;
    state.scanCooldown = SCAN.cooldown;
    events |= runScan(state);
  }
  if (control.dock) events |= runDock(state);
  if (control.refine) events |= runRefine(state);
  if (control.repair) events |= runRepair(state);
  events |= runHazards(state, dt);
  events |= checkEnd(state);
  return events;
}
