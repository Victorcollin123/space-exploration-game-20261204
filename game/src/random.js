// random.js — a small seeded random number generator so the same seed
// always builds the same frontier. No Math.random anywhere in worldgen.

/**
 * Make a mulberry32-style generator from an integer seed.
 * Returns a function that yields a float in [0, 1) on every call.
 */
export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] inclusive, from a generator. */
export function rollInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Float in [min, max), from a generator. */
export function rollFloat(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of an array, from a generator. */
export function rollPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** Fisher-Yates shuffle that returns a new array, driven by a generator. */
export function shuffled(rng, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}
