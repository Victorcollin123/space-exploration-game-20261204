// audio.js — every sound is synthesized with WebAudio at play time.
// No audio files, no network. The context is created lazily on the first
// user gesture, so a headless screenshot run stays silent and error-free.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.thrustNodes = null;
    this.muted = false;
  }

  /** Create the context. Call from a user gesture (Enter / click). */
  ensure() {
    if (this.ctx || this.muted) return;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) {
        this.muted = true;
        return;
      }
      this.ctx = new Ctor();
    } catch {
      this.muted = true;
    }
  }

  /** Short envelope helper: gain ramps up then falls to silence. */
  blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    } catch {
      // Sound is garnish; a failure never breaks the game.
    }
  }

  /** Scan ping: a bright two-tone sweep. */
  ping() {
    this.blip(880, 0.28, 'sine', 0.16, 1560);
    setTimeout(() => this.blip(1560, 0.22, 'sine', 0.1, 2200), 90);
  }

  /** Harvest tick: a short woody knock, rate-limited by the caller. */
  tick() {
    this.blip(320, 0.07, 'square', 0.06, 210);
  }

  /** Chart chime: a soft major third when a world is charted. */
  chime() {
    this.blip(523, 0.22, 'triangle', 0.1);
    setTimeout(() => this.blip(659, 0.26, 'triangle', 0.1), 80);
  }

  /** Dock clunk: a low thud. */
  dock() {
    this.blip(140, 0.18, 'sine', 0.22, 70);
  }

  /** Sale register: two quick coins. */
  coins() {
    this.blip(1320, 0.09, 'sine', 0.12);
    setTimeout(() => this.blip(1760, 0.14, 'sine', 0.12), 70);
  }

  /** Salvage fanfare: a rising four-note arpeggio. */
  fanfare() {
    const notes = [392, 523, 659, 784];
    notes.forEach((freq, i) => {
      setTimeout(() => this.blip(freq, 0.3, 'triangle', 0.14), i * 95);
    });
  }

  /** Win chord: a warm held major chord. */
  winChord() {
    [262, 330, 392, 523].forEach((freq) => this.blip(freq, 1.4, 'triangle', 0.08));
  }

  /** Alarm: a low pulsing warning for flares and hull damage. */
  alarm() {
    this.blip(220, 0.3, 'sawtooth', 0.07, 180);
    setTimeout(() => this.blip(220, 0.3, 'sawtooth', 0.07, 180), 320);
  }

  /** Thrust hum: a looping filtered saw that follows the throttle. */
  setThrust(on) {
    if (!this.ctx || this.muted) return;
    try {
      if (on && !this.thrustNodes) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        osc.type = 'sawtooth';
        osc.frequency.value = 52;
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        gain.gain.value = 0.0;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        this.thrustNodes = { osc, gain };
      }
      if (this.thrustNodes) {
        const target = on ? 0.05 : 0.0;
        this.thrustNodes.gain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
      }
    } catch {
      // See above: sound never breaks the game.
    }
  }
}
