// Synthesised sound only: every sound is built from oscillators and noise in WebAudio, so
// the game ships no audio files and makes no network request. The context starts on the
// first user gesture; screenshot staging never touches it.

export function createAudio() {
  let context = null;
  let padNodes = null;
  let thrustNodes = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  /** Call from any user gesture: unlocks audio and starts the quiet ambient pad. */
  function unlock() {
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (padNodes) return;
    const gain = ctx.createGain();
    gain.gain.value = 0.03;
    gain.connect(ctx.destination);
    const oscillators = [];
    for (const [frequency, detune] of [[49, 0], [73.42, 5], [98, -6], [146.83, 3]]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      osc.detune.value = detune;
      osc.connect(gain);
      osc.start();
      oscillators.push(osc);
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.012;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start();
    padNodes = { gain, oscillators, lfo };
  }

  function blip(frequency, duration, type, volume, slideTo) {
    const ctx = ensure();
    if (!ctx || ctx.state !== 'running') return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.05);
  }

  /** The sonar ping of a scan. */
  function scanPing() {
    blip(659.25, 0.9, 'sine', 0.16, 164.81);
    blip(987.77, 0.5, 'sine', 0.07, 493.88);
  }

  /** The two-note chime of a first discovery. */
  function discoveryChime() {
    blip(440, 0.5, 'triangle', 0.14);
    setTimeout(() => blip(659.25, 0.7, 'triangle', 0.14), 140);
  }

  /** A low thud when the hull takes a hit. */
  function hullThud() {
    blip(82.41, 0.25, 'square', 0.12, 41.2);
  }

  /** The clink of ore landing in the hold. */
  function harvestClink() {
    blip(1318.5, 0.12, 'sine', 0.06);
  }

  /** The bright arpeggio of a relic or artifact coming aboard. */
  function salvageFanfare() {
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      setTimeout(() => blip(frequency, 0.6, 'triangle', 0.13), index * 120);
    });
  }

  /** The rising arpeggio of the expedition's completion. */
  function winFanfare() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      setTimeout(() => blip(frequency, 0.8, 'triangle', 0.15), index * 160);
    });
  }

  function setThrust(on) {
    const ctx = ensure();
    if (!ctx || ctx.state !== 'running') return;
    if (on && !thrustNodes) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 44;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 200;
      const gain = ctx.createGain();
      gain.gain.value = 0.0;
      gain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.15);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      thrustNodes = { osc, gain };
    } else if (!on && thrustNodes) {
      const nodes = thrustNodes;
      thrustNodes = null;
      nodes.gain.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.12);
      setTimeout(() => {
        try { nodes.osc.stop(); } catch { /* already stopped */ }
      }, 200);
    }
  }

  return { unlock, scanPing, discoveryChime, hullThud, harvestClink, salvageFanfare, winFanfare, setThrust };
}
