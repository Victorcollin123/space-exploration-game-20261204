// main.js — the game loop and state machine for Starfall Frontier II.
// Owns the game state, wires input to physics and economy, runs the
// chart/scan/salvage/flare systems, and decides win and loss.

import { VIEW, MAP, SHIP, RULES, SECTORS } from './config.js';
import { buildFrontier, sectorAt } from './worldgen.js';
import {
  stepShip, collideWorlds, collideRocks, distance, clamp,
  nearestWorld, dockableStation, mineableWorld, salvageableWorld, insideStorm,
  harvestTick,
} from './physics.js';
import { sellAllCargo, buyFuel, repairHull, refineFuel, patchHull, applySalvage } from './economy.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { drawScene, drawTitle, drawComplete, drawFailed, drawPaused } from './render.js';
import { drawHud } from './hud.js';
import { shotFromUrl, seedFromUrl, applyShot, stampFor } from './shots.js';

/** Build a fresh expedition state for a seed. */
export function createGame(seed) {
  const frontier = buildFrontier(seed);
  const state = {
    seed,
    mode: 'title',
    time: 0,
    visualTime: 0,
    sol: 1,
    solClock: '00:00',
    worlds: frontier.worlds,
    stars: frontier.stars,
    nebulae: frontier.nebulae,
    ship: {
      x: SHIP.START_X,
      y: SHIP.START_Y,
      vx: 0,
      vy: 0,
      angle: 0,
      speed: 0,
      fuel: SHIP.FUEL_MAX,
      hull: SHIP.HULL_MAX,
      credits: SHIP.CREDITS_START,
      cargo: {},
      cargoUsed: 0,
      thrusting: false,
      target: null,
      docked: null,
    },
    log: [],
    relics: [],
    artifacts: [],
    beaconReached: false,
    beaconHintLogged: false,
    stats: { oreMined: 0, creditsEarned: 0, scans: 0, salvages: 0, damageTaken: 0 },
    scan: { cooldown: 0 },
    scanMessage: '',
    scanMessageT: 0,
    scanPulse: null,
    flare: { next: RULES.FLARE_PERIOD, warning: false, warnT: 0, burning: false, burnT: 0, sector: null, count: 0 },
    camera: { x: 0, y: 0 },
    particles: [],
    impactCooldown: 0,
    giantPull: 0,
    harvestCarry: 0,
    harvestSoundT: 0,
    chartedCount: 0,
    nearHint: '',
    endStats: null,
    failReason: '',
    shotMode: false,
    lastDamageLog: -99,
  };
  refreshClock(state);
  return state;
}

/** Recompute SOL and the SOL clock from mission time. */
function refreshClock(state) {
  state.sol = Math.floor(state.time / RULES.SOL_LENGTH) + 1;
  const within = Math.floor(state.time % RULES.SOL_LENGTH);
  const mm = String(Math.floor(within / 60)).padStart(2, '0');
  const ss = String(within % 60).padStart(2, '0');
  state.solClock = `${mm}:${ss}`;
}

/** Append a timestamped entry to the discovery log. */
export function addLog(state, text) {
  state.log.push({ t: state.time, stamp: stampFor(state.time), text });
  if (state.log.length > 60) state.log.shift();
}

/** Burst of sparks at a world position. */
function spawnSparks(state, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 20 + Math.random() * 70;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.6 + Math.random() * 0.5,
      maxLife: 1.1,
      color,
    });
  }
}

/** Damage the hull, track it, and fail the expedition at zero. */
function damageHull(state, amount, cause) {
  if (amount <= 0 || state.ship.docked) return;
  state.ship.hull = Math.max(0, state.ship.hull - amount);
  state.stats.damageTaken += amount;
  if (state.time - state.lastDamageLog > 4) {
    state.lastDamageLog = state.time;
    addLog(state, `${cause} — hull down ${Math.round(amount)}`);
  }
  if (state.ship.hull <= 0) {
    state.ship.hull = 0;
    failGame(state, cause);
  }
}

function failGame(state, cause) {
  state.mode = 'failed';
  state.failReason = `${cause} — the hull gave out among the stars.`;
  state.ship.thrusting = false;
  sounds.setThrust(false);
}

function completeGame(state) {
  state.mode = 'complete';
  state.ship.thrusting = false;
  sounds.setThrust(false);
  sounds.winChord();
  state.endStats = {
    charted: state.chartedCount,
    relics: state.relics.length,
    artifacts: state.artifacts.length,
    oreMined: state.stats.oreMined,
    creditsEarned: state.stats.creditsEarned,
    scans: state.stats.scans,
    damageTaken: Math.round(state.stats.damageTaken),
    missionTime: `SOL ${state.sol} · ${state.solClock}`,
  };
  addLog(state, 'Far Beacon reached — EXPEDITION COMPLETE');
}

/** Run the scanner: name the nearest world, reveal hidden things in range. */
function runScan(state) {
  if (state.scan.cooldown > 0) return;
  state.scan.cooldown = RULES.SCAN_COOLDOWN;
  state.stats.scans += 1;
  state.scanPulse = { t: 0 };
  sounds.ping();
  let found = 0;
  for (const world of state.worlds) {
    if (!world.hidden || world.detected) continue;
    if (distance(state.ship.x, state.ship.y, world.x, world.y) < RULES.SCAN_REVEAL) {
      world.detected = true;
      found += 1;
      addLog(state, `Scanner found ${world.name} — hidden ${world.kind}, ${world.sector}`);
    }
  }
  const near = nearestWorld(state, RULES.SCAN_RANGE);
  if (near) {
    const extra = near.resource
      ? `: ${near.resource}, ${Math.floor(near.stock)} units left`
      : near.kind === 'station' ? ' — dock and trade with Q'
      : near.salvage && !near.salvage.done ? ` — salvage holds ${near.salvage.item}`
      : '';
    state.scanMessage = `SCAN — ${near.name}${extra}${found > 0 ? ` · ${found} hidden signal${found > 1 ? 's' : ''} revealed` : ''}`;
  } else {
    state.scanMessage = found > 0
      ? `SCAN — ${found} hidden signal${found > 1 ? 's' : ''} revealed, no world in range`
      : 'SCAN — nothing in range. Fly on, then scan again.';
  }
  state.scanMessageT = 7;
}

/** Dock or undock at a station. */
function toggleDock(state) {
  const ship = state.ship;
  if (ship.docked) {
    const station = state.worlds.find((w) => w.id === ship.docked);
    ship.docked = null;
    addLog(state, `Undocked from ${station ? station.name : 'the station'}`);
    return;
  }
  const station = dockableStation(state);
  if (!station) return;
  ship.docked = station.id;
  ship.vx = 0;
  ship.vy = 0;
  ship.target = null;
  ship.thrusting = false;
  sounds.dock();
  addLog(state, `Docked at ${station.name} — trade open`);
}

/** One playing frame. */
function updatePlaying(state, input, dt) {
  state.time += dt;
  refreshClock(state);
  if (state.impactCooldown > 0) state.impactCooldown -= dt;
  if (state.scan.cooldown > 0) state.scan.cooldown -= dt;
  if (state.scanMessageT > 0) {
    state.scanMessageT -= dt;
    if (state.scanMessageT <= 0) state.scanMessage = '';
  }
  if (state.scanPulse) {
    state.scanPulse.t += dt * 0.8;
    if (state.scanPulse.t >= 1) state.scanPulse = null;
  }
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (input.pressed('KeyP')) {
    state.mode = 'paused';
    sounds.setThrust(false);
    return;
  }

  const ship = state.ship;

  // Clicks set an autopilot course (world coordinates).
  const click = input.takeClick();
  if (click && !ship.docked) {
    ship.target = { x: click.x + state.camera.x, y: click.y + state.camera.y };
  }

  // Docking and trade keys.
  if (input.pressed('KeyQ')) toggleDock(state);
  if (ship.docked) {
    if (input.pressed('KeyS')) {
      const line = sellAllCargo(state);
      if (line) { addLog(state, line); sounds.coins(); }
    }
    if (input.pressed('KeyF')) {
      const line = buyFuel(state);
      if (line) { addLog(state, line); if (line.startsWith('Bought')) sounds.coins(); }
    }
    if (input.pressed('KeyR')) {
      const line = repairHull(state);
      if (line) { addLog(state, line); if (line.startsWith('Repaired')) sounds.coins(); }
    }
  } else {
    // Field conversions.
    if (input.pressed('KeyF')) {
      const line = refineFuel(state);
      if (line) addLog(state, line);
    }
    if (input.pressed('KeyG')) {
      const line = patchHull(state);
      if (line) addLog(state, line);
    }
    if (input.pressed('KeyE')) runScan(state);

    // Thrust: manual keys win; otherwise the autopilot steers.
    let thrust = input.thrustVector();
    if (thrust.x === 0 && thrust.y === 0 && ship.target) {
      const dx = ship.target.x - ship.x;
      const dy = ship.target.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d < 50) {
        ship.target = null;
        thrust = { x: -ship.vx / 60, y: -ship.vy / 60 };
      } else {
        thrust = { x: dx / d, y: dy / d };
      }
    }
    stepShip(state, thrust, dt);
    sounds.setThrust(ship.thrusting && ship.fuel > 0);

    // Impacts and hazards.
    const hitDamage = collideWorlds(state) + collideRocks(state, dt);
    if (hitDamage > 0) {
      damageHull(state, hitDamage, 'Impact with rock and hull');
      spawnSparks(state, ship.x, ship.y, '#ffb347', 10);
      sounds.alarm();
      if (state.mode !== 'playing') return;
    }
    const storm = insideStorm(state);
    if (storm) damageHull(state, RULES.STORM_DRAIN * dt, `Ion storm ${storm.name} scouring the hull`);
    if (state.mode !== 'playing') return;

    updateFlare(state, dt);
    if (state.mode !== 'playing') return;

    // Charting: flying near a detected world charts it.
    for (const world of state.worlds) {
      if (world.charted || world.kind === 'beacon') continue;
      if (world.hidden && !world.detected) continue;
      if (distance(ship.x, ship.y, world.x, world.y) < world.radius + RULES.CHART_RANGE) {
        world.charted = true;
        state.chartedCount += 1;
        const info = world.resource ? ` — ${world.resource}` : '';
        addLog(state, `Charted ${world.name}${info} · ${world.sector}`);
        sounds.chime();
      }
    }

    // The Far Beacon: reaching it with the chart done completes the run.
    const beacon = state.worlds.find((w) => w.kind === 'beacon');
    if (beacon && distance(ship.x, ship.y, beacon.x, beacon.y) < beacon.radius + 200) {
      state.beaconReached = true;
      if (state.chartedCount >= RULES.CHART_TARGET
        && state.relics.length >= RULES.RELIC_TARGET
        && state.artifacts.length >= RULES.ARTIFACT_TARGET) {
        completeGame(state);
        return;
      }
      if (!state.beaconHintLogged) {
        state.beaconHintLogged = true;
        addLog(state, 'The Far Beacon waits — finish the chart, relics and artifacts first');
      }
    }

    // Harvesting: hold H beside a mineable world.
    const mine = mineableWorld(state);
    if (input.held('KeyH') && mine) {
      const before = mine.stock;
      const gained = harvestTick(state, mine, dt);
      state.harvestSoundT -= dt;
      if (gained > 0 && state.harvestSoundT <= 0) {
        state.harvestSoundT = 0.25;
        sounds.tick();
        spawnSparks(state, mine.x, mine.y, '#ffd76a', 2);
      }
      if (mine.depleted && before > 0) {
        addLog(state, `Mined out ${mine.name} — ${mine.resource} exhausted`);
      }
    }

    // Salvage: hold still beside a wreck, ruin, anomaly or cache.
    const wreck = salvageableWorld(state);
    if (wreck && ship.speed < RULES.SALVAGE_MAX_SPEED) {
      wreck.salvage.progress += dt / RULES.SALVAGE_TIME;
      if (Math.random() < dt * 6) spawnSparks(state, wreck.x, wreck.y, '#8fe3ff', 1);
      if (wreck.salvage.progress >= 1) {
        wreck.salvage.progress = 0;
        wreck.salvage.done = true;
        const line = applySalvage(state, wreck);
        addLog(state, line);
        sounds.fanfare();
        spawnSparks(state, wreck.x, wreck.y, '#ffd76a', 18);
      }
    } else if (wreck) {
      wreck.salvage.progress = Math.max(0, wreck.salvage.progress - dt * 0.5);
    }

    // Context hint for the bottom bar.
    const station = dockableStation(state);
    if (station) state.nearHint = `Q — Dock at ${station.name} · S sell · F fuel · R repair`;
    else if (wreck) state.nearHint = `Hold still — salvaging ${wreck.name} (${wreck.salvage.item})`;
    else if (mine) state.nearHint = `H — Hold to harvest ${mine.name} (${mine.resource}, ${Math.floor(mine.stock)} left)`;
    else state.nearHint = '';
  }

  // Camera chases the ship, clamped to the map.
  const tx = clamp(ship.x - VIEW.WIDTH / 2, 0, MAP.WIDTH - VIEW.WIDTH);
  const ty = clamp(ship.y - VIEW.HEIGHT / 2, 0, MAP.HEIGHT - VIEW.HEIGHT);
  const k = 1 - Math.exp(-6 * dt);
  state.camera.x += (tx - state.camera.x) * k;
  state.camera.y += (ty - state.camera.y) * k;
}

/** Solar flare scheduler: warn, burn, rest. */
function updateFlare(state, dt) {
  const flare = state.flare;
  if (flare.burning) {
    flare.burnT -= dt;
    if (sectorAt(state.ship.x, state.ship.y).name === flare.sector && !state.ship.docked) {
      damageHull(state, RULES.FLARE_DRAIN * dt, `Solar flare over ${flare.sector}`);
    }
    if (flare.burnT <= 0) {
      flare.burning = false;
      flare.next = RULES.FLARE_PERIOD;
      addLog(state, `Solar flare over ${flare.sector} has passed`);
    }
    return;
  }
  if (flare.warning) {
    flare.warnT -= dt;
    if (flare.warnT <= 0) {
      flare.warning = false;
      flare.burning = true;
      flare.burnT = RULES.FLARE_BURN;
      sounds.alarm();
      addLog(state, `Solar flare burning over ${flare.sector} — take cover`);
    }
    return;
  }
  flare.next -= dt;
  if (flare.next <= 0) {
    flare.warning = true;
    flare.warnT = RULES.FLARE_WARN;
    flare.sector = SECTORS[flare.count % SECTORS.length].name;
    flare.count += 1;
    sounds.alarm();
    addLog(state, `⚠ Solar flare inbound — ${flare.sector} in ${RULES.FLARE_WARN}s`);
  }
}

/** Boot the game: canvas, input, audio, loop, and the ?shot= staging. */
function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const seed = seedFromUrl();
  let game = createGame(seed);
  const input = new Input(canvas);
  input.attach();
  input.onFirstGesture = () => sounds.ensure();

  const shot = shotFromUrl();
  if (shot) {
    applyShot(game, shot);
    refreshClock(game);
    game.chartedCount = game.worlds.filter((w) => w.charted && w.kind !== 'beacon').length;
    if (game.mode === 'playing' || game.mode === 'complete') {
      game.camera.x = clamp(game.ship.x - VIEW.WIDTH / 2, 0, MAP.WIDTH - VIEW.WIDTH);
      game.camera.y = clamp(game.ship.y - VIEW.HEIGHT / 2, 0, MAP.HEIGHT - VIEW.HEIGHT);
    }
  }

  // Test handle: headless play-tests read state through this.
  window.__starfall = {
    version: 'starfall-frontier-ii-v2',
    get state() { return game; },
    restart() { game = createGame(seed); },
  };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    // In shot mode the frame is frozen: visual time never advances, so the
    // staged pulse, flame and twinkle phases render exactly as staged.
    if (!game.shotMode) game.visualTime += dt;

    if (!game.shotMode) {
      if (game.mode === 'title') {
        if (input.pressed('Enter') || input.takeClick()) {
          sounds.ensure();
          game.mode = 'playing';
          addLog(game, 'Expedition launched from Port Halcyon');
          sounds.chime();
        }
      } else if (game.mode === 'playing') {
        updatePlaying(game, input, dt);
      } else if (game.mode === 'paused') {
        if (input.pressed('KeyP')) game.mode = 'playing';
      } else if (game.mode === 'failed' || game.mode === 'complete') {
        if (input.pressed('Enter')) {
          game = createGame(seed);
          game.mode = 'playing';
          addLog(game, 'Expedition launched from Port Halcyon');
        }
      }
    }

    if (game.mode === 'title') drawTitle(ctx, game);
    else if (game.mode === 'complete') drawComplete(ctx, game);
    else if (game.mode === 'failed') drawFailed(ctx, game);
    else {
      drawScene(ctx, game);
      drawHud(ctx, game);
      if (game.mode === 'paused') drawPaused(ctx);
    }

    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

const sounds = new SoundBank();
boot();
