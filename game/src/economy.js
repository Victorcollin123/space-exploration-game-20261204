// economy.js — the station economy: selling cargo, buying fuel, hull
// repairs, and the two field conversions (refine Helium-3 into fuel,
// patch hull with Bio-gel). Each action returns a log line for the
// discovery log, or null when it cannot run.

import { SHIP, ECONOMY, RESOURCES } from './config.js';

/** Credits value of everything currently in the hold. */
export function cargoValue(ship) {
  let total = 0;
  for (const [name, qty] of Object.entries(ship.cargo)) {
    total += (RESOURCES[name]?.price || 0) * qty;
  }
  return total;
}

/** Sell every unit in the hold at a station. */
export function sellAllCargo(state) {
  const ship = state.ship;
  if (ship.cargoUsed <= 0) return null;
  const value = cargoValue(ship);
  const units = ship.cargoUsed;
  ship.cargo = {};
  ship.cargoUsed = 0;
  ship.credits += value;
  state.stats.creditsEarned += value;
  return `Sold ${units} units of ore for ${value} credits`;
}

/** Fill the fuel tank at a station, paying per unit. Buys what credits allow. */
export function buyFuel(state) {
  const ship = state.ship;
  const missing = SHIP.FUEL_MAX - ship.fuel;
  if (missing <= 0) return 'Fuel tank already full';
  const afford = Math.floor(ship.credits / ECONOMY.FUEL_UNIT_COST);
  const buy = Math.min(missing, afford);
  if (buy <= 0) return 'Not enough credits for fuel';
  ship.fuel += buy;
  ship.credits -= buy * ECONOMY.FUEL_UNIT_COST;
  return `Bought ${buy} fuel for ${buy * ECONOMY.FUEL_UNIT_COST} credits`;
}

/** Repair the hull at a station, paying per point. Repairs what credits allow. */
export function repairHull(state) {
  const ship = state.ship;
  const missing = SHIP.HULL_MAX - ship.hull;
  if (missing <= 0) return 'Hull already at full strength';
  const afford = Math.floor(ship.credits / ECONOMY.HULL_UNIT_COST);
  const fix = Math.min(missing, afford);
  if (fix <= 0) return 'Not enough credits for repairs';
  ship.hull += fix;
  ship.credits -= fix * ECONOMY.HULL_UNIT_COST;
  return `Repaired ${fix} hull for ${fix * ECONOMY.HULL_UNIT_COST} credits`;
}

/** Refine Helium-3 into fuel anywhere (field conversion, key F). */
export function refineFuel(state) {
  const ship = state.ship;
  const have = ship.cargo['Helium-3'] || 0;
  if (have < ECONOMY.REFINE_HELIUM_COST) return 'Need 2 Helium-3 to refine fuel';
  if (ship.fuel >= SHIP.FUEL_MAX) return 'Fuel tank already full';
  ship.cargo['Helium-3'] -= ECONOMY.REFINE_HELIUM_COST;
  if (ship.cargo['Helium-3'] <= 0) delete ship.cargo['Helium-3'];
  ship.cargoUsed -= ECONOMY.REFINE_HELIUM_COST;
  ship.fuel = Math.min(SHIP.FUEL_MAX, ship.fuel + ECONOMY.REFINE_FUEL_GAIN);
  return `Refined 2 Helium-3 into ${ECONOMY.REFINE_FUEL_GAIN} fuel`;
}

/** Patch hull plate with Bio-gel anywhere (field conversion, key G). */
export function patchHull(state) {
  const ship = state.ship;
  const have = ship.cargo['Bio-gel'] || 0;
  if (have < ECONOMY.PATCH_BIOGEL_COST) return 'Need 2 Bio-gel to patch the hull';
  if (ship.hull >= SHIP.HULL_MAX) return 'Hull already at full strength';
  ship.cargo['Bio-gel'] -= ECONOMY.PATCH_BIOGEL_COST;
  if (ship.cargo['Bio-gel'] <= 0) delete ship.cargo['Bio-gel'];
  ship.cargoUsed -= ECONOMY.PATCH_BIOGEL_COST;
  ship.hull = Math.min(SHIP.HULL_MAX, ship.hull + ECONOMY.PATCH_HULL_GAIN);
  return `Patched ${ECONOMY.PATCH_HULL_GAIN} hull with 2 Bio-gel`;
}

/** Apply a salvage yield to the ship and stats. Returns the log line. */
export function applySalvage(state, world) {
  const yield_ = world.salvage;
  const ship = state.ship;
  if (yield_.kind === 'relic') {
    state.relics.push(yield_.item);
    state.stats.salvages += 1;
    return `Salvaged relic — ${yield_.item} (${yield_.note})`;
  }
  if (yield_.kind === 'artifact') {
    state.artifacts.push(yield_.item);
    state.stats.salvages += 1;
    if (world.name === 'Vault of Nine') {
      ship.credits += 120;
      state.stats.creditsEarned += 120;
    }
    return `Salvaged artifact — ${yield_.item} (${yield_.note})`;
  }
  // Haul: credits and ore straight into the hold and purse.
  if (world.name === 'Whisper Anomaly') {
    ship.credits += 150;
    state.stats.creditsEarned += 150;
    addOre(state, 'Xenonite', 10);
    return 'Salvaged the Whisper Haul — 150 credits and 10 Xenonite';
  }
  ship.credits += 200;
  state.stats.creditsEarned += 200;
  addOre(state, 'Star Crystal', 12);
  return "Salvaged the Smuggler's Hoard — 200 credits and 12 Star Crystal";
}

/** Add ore to the hold if there is room; overflow is lost to the void. */
function addOre(state, resource, qty) {
  const room = SHIP.CARGO_MAX - state.ship.cargoUsed;
  const take = Math.min(qty, Math.max(0, room));
  if (take <= 0) return;
  state.ship.cargo[resource] = (state.ship.cargo[resource] || 0) + take;
  state.ship.cargoUsed += take;
}
