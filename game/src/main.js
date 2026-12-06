// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between five screens: title, play, paused, game over and expedition complete.
//
// ?seed=N fixes the starfield and flare timing. ?shot=start|play|mid|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld } from './worldgen.js';
import { EVENT_ARTIFACT, EVENT_DAMAGE, EVENT_DISCOVER, EVENT_HARVEST, EVENT_LOSE, EVENT_REFINE, EVENT_RELIC, EVENT_SCAN, EVENT_WIN } from './worldgen.js';
import { steerToward, stepWorld } from './physics.js';
import { ACTION_CONFIRM, ACTION_DOCK, ACTION_PAUSE, ACTION_REFINE, ACTION_REPAIR, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { drawHud } from './hud.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');
const state = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, state.elapsed);
    const ctx = canvas.getContext('2d');
    drawHud(ctx, state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audioUnlocked = { value: false };
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastClink = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function unlockAudio() {
    if (audioUnlocked.value) return;
    audioUnlocked.value = true;
    audio.unlock();
  }

  function startGame() {
    unlockAudio();
    resetWorld(state);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart every world, recover 4 relics and 3 artifacts, reach the Far Beacon.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (state.charted > best) {
      best = state.charted;
      saveBest(best);
    }
    if (won) audio.winFanfare();
    announce(won
      ? `Expedition complete. ${state.charted} worlds charted, ${state.relics} relics and ${state.artifacts} artifacts recovered.`
      : `Expedition lost. ${state.loseReason}. ${state.charted} worlds charted.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) unlockAudio();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function buildControl(actions) {
    const keys = input.thrustKeys();
    const control = {
      thrustX: keys.x,
      thrustY: keys.y,
      harvest: input.harvestHeld(),
      scan: Boolean(actions & ACTION_SCAN),
      dock: Boolean(actions & ACTION_DOCK),
      refine: Boolean(actions & ACTION_REFINE),
      repair: Boolean(actions & ACTION_REPAIR),
    };
    const clicked = input.takeCourse();
    if (clicked) {
      const camera = renderer.cameraFor(state, screen);
      state.course = { x: clicked.x + camera.x, y: clicked.y + camera.y };
    }
    if (keys.x !== 0 || keys.y !== 0) {
      state.course = null;
      input.clearCourse();
    }
    if (state.course && control.thrustX === 0 && control.thrustY === 0) {
      const dist = Math.hypot(state.course.x - state.ship.x, state.course.y - state.ship.y);
      if (dist < 24) state.course = null;
      else {
        const thrust = steerToward(state.ship, state.course.x, state.course.y);
        control.thrustX = thrust.x;
        control.thrustY = thrust.y;
      }
    }
    return control;
  }

  function react(events) {
    if (events & EVENT_DISCOVER) audio.discoveryChime();
    if (events & EVENT_SCAN) audio.scanPing();
    if (events & EVENT_DAMAGE) audio.hullThud();
    if (events & (EVENT_RELIC | EVENT_ARTIFACT)) audio.salvageFanfare();
    if (events & EVENT_HARVEST && state.elapsed - lastClink > 1.2) {
      lastClink = state.elapsed;
      audio.harvestClink();
    }
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_LOSE) endGame(false);
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      stepWorld(state, { thrustX: 0, thrustY: 0, harvest: false, scan: false, dock: false, refine: false, repair: false }, STEP);
      return;
    }
    const events = stepWorld(state, buildControl(actions), STEP);
    audio.setThrust(state.ship.thrusting && screen === SCREEN_PLAY);
    react(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, state.elapsed);
    drawHud(canvas.getContext('2d'), state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starfall Frontier II. Press Enter or click to launch the expedition.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
