// The station economy: selling cargo, buying fuel, refining Helium-3 into fuel and patching
// hull with Bio-gel. Every function here is pure arithmetic on the ship plus a log line —
// the physics step decides when the ship is docked, this file decides what the trade is worth.

import { RESOURCES, SHIP, STATION } from './config.js';
import { cargoUsed, logEntry } from './worldgen.js';

/** The nearest station and how far the ship is from its edge, or null when none is close. */
export function stationInReach(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const body of state.bodies) {
    if (body.kind !== 'station') continue;
    const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = body;
    }
  }
  if (!best || bestDist > best.r + STATION.dockRange) return null;
  return { station: best, dist: bestDist };
}

/** Sell everything in the hold. Returns the credits earned. */
export function sellCargo(state, stationName) {
  const ship = state.ship;
  const earned = Object.entries(ship.cargo).reduce((sum, [key, n]) => sum + Math.floor(n) * RESOURCES[key].price, 0);
  if (earned <= 0) return 0;
  for (const key of Object.keys(ship.cargo)) ship.cargo[key] = 0;
  ship.credits += earned;
  state.creditsEarned += earned;
  logEntry(state, `Sold the hold at ${stationName} for ${earned} credits.`);
  return earned;
}

/** Fill the tank as far as the credits stretch. Returns the fuel bought. */
export function buyFuel(state, stationName) {
  const ship = state.ship;
  const need = SHIP.fuelMax - ship.fuel;
  if (need <= 0.5) return 0;
  const affordable = Math.min(need, ship.credits * STATION.fuelPerCredit);
  if (affordable <= 0) {
    logEntry(state, `${stationName}: no credits for fuel. Sell cargo or refine Helium-3.`);
    return 0;
  }
  const cost = Math.ceil(affordable / STATION.fuelPerCredit);
  ship.fuel += affordable;
  ship.credits -= cost;
  logEntry(state, `Refuelled at ${stationName} — ${Math.round(ship.fuel)} fuel for ${cost} credits.`);
  return affordable;
}

/**
 * Refine Helium-3 into fuel, one unit at a time, until the tank is full or the Helium-3 runs
 * out. No credits change hands: the ore is the payment.
 */
export function refineHelium(state) {
  const ship = state.ship;
  const room = SHIP.fuelMax - ship.fuel;
  if (room <= 0.5 || ship.cargo.helium < 1) return 0;
  const units = Math.min(Math.floor(ship.cargo.helium), Math.floor(room / STATION.refineFuelPerHelium));
  if (units <= 0) return 0;
  ship.cargo.helium -= units;
  ship.fuel += units * STATION.refineFuelPerHelium;
  logEntry(state, `Refined ${units} Helium-3 into ${units * STATION.refineFuelPerHelium} fuel.`);
  return units;
}

/** Patch the hull with Bio-gel, one unit at a time, until the hull is whole or the gel runs out. */
export function patchHull(state) {
  const ship = state.ship;
  const damage = SHIP.hullMax - ship.hull;
  if (damage <= 0.5 || ship.cargo.bio < 1) return 0;
  const units = Math.min(Math.floor(ship.cargo.bio), Math.ceil(damage / STATION.repairHullPerBio));
  if (units <= 0) return 0;
  ship.cargo.bio -= units;
  ship.hull = Math.min(SHIP.hullMax, ship.hull + units * STATION.repairHullPerBio);
  logEntry(state, `Patched ${units * STATION.repairHullPerBio} hull with ${units} Bio-gel — hull ${Math.round(ship.hull)}%.`);
  return units;
}

/** What the hold is carrying, as "Ferrum 12 · Crystal 8" for the HUD. */
export function cargoSummary(ship) {
  return Object.entries(ship.cargo)
    .filter(([, n]) => n >= 1)
    .map(([key, n]) => `${RESOURCES[key].short} ${Math.floor(n)}`)
    .join(' · ');
}

/** Whether the hold has room for more of anything. */
export function holdHasRoom(ship) {
  return cargoUsed(ship) < SHIP.cargoMax;
}
