// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses (start,
// scan, dock, refine, repair, pause) are queued as bit flags and taken once by the loop, so
// a press between two frames is never lost and never counted twice. A mouse click sets a
// course: the ship steers itself toward that point until the player thrusts by hand.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_DOCK = 8;
export const ACTION_REFINE = 16;
export const ACTION_REPAIR = 32;

const THRUST_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SCAN_KEYS = new Set(['KeyE', 'Space']);
const DOCK_KEYS = new Set(['KeyQ']);
const REFINE_KEYS = new Set(['KeyF']);
const REPAIR_KEYS = new Set(['KeyG']);
const HARVEST_KEYS = new Set(['KeyH']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let course = null;
  let harvestHeld = false;

  window.addEventListener('keydown', (event) => {
    if (event.code in THRUST_KEYS) held.add(event.code);
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SCAN_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (DOCK_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DOCK;
    } else if (REFINE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_REFINE;
    } else if (REPAIR_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_REPAIR;
    } else if (HARVEST_KEYS.has(event.code)) harvestHeld = true;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (HARVEST_KEYS.has(event.code)) harvestHeld = false;
  });
  window.addEventListener('blur', () => {
    held.clear();
    harvestHeld = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    course = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  });

  return {
    /** Held-key thrust vector, each component -1, 0 or 1. */
    thrustKeys() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        x += THRUST_KEYS[code][0];
        y += THRUST_KEYS[code][1];
      }
      return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
    },
    harvestHeld() {
      return harvestHeld;
    },
    /** The clicked course point in canvas pixels, or null; cleared once the ship arrives. */
    takeCourse() {
      const taken = course;
      course = null;
      return taken;
    },
    clearCourse() {
      course = null;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
