// input.js — keyboard and mouse state for the expedition.
// Tracks held keys, just-pressed edges (cleared once per frame by the
// main loop), and canvas clicks for the autopilot.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.hit = new Set();
    this.clickPoint = null;
    this.mouse = { x: 0, y: 0 };
    this.onFirstGesture = null;
    this._gestured = false;
    this._onKeyDown = (e) => this._key(e, true);
    this._onKeyUp = (e) => this._key(e, false);
    this._onMouseDown = (e) => this._mouse(e);
    this._onMouseMove = (e) => this._move(e);
    this._onBlur = () => {
      this.down.clear();
    };
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('mousedown', this._onMouseDown);
    this.canvas.addEventListener('mousemove', this._onMouseMove);
  }

  _key(e, isDown) {
    const gameKeys = [
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
      'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyF', 'KeyG', 'KeyH',
      'KeyQ', 'KeyP', 'Enter',
    ];
    if (gameKeys.includes(e.code)) e.preventDefault();
    if (isDown) {
      if (!e.repeat) this.hit.add(e.code);
      this.down.add(e.code);
    } else {
      this.down.delete(e.code);
    }
    this._gesture();
  }

  _mouse(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / Math.max(1, rect.width);
    const scaleY = this.canvas.height / Math.max(1, rect.height);
    this.clickPoint = {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
    this._gesture();
  }

  _move(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / Math.max(1, rect.width);
    const scaleY = this.canvas.height / Math.max(1, rect.height);
    this.mouse.x = (e.clientX - rect.left) * scaleX;
    this.mouse.y = (e.clientY - rect.top) * scaleY;
  }

  _gesture() {
    if (!this._gestured) {
      this._gestured = true;
      if (this.onFirstGesture) this.onFirstGesture();
    }
  }

  /** True while the key is held down. */
  held(code) {
    return this.down.has(code);
  }

  /** True only on the frame the key went down. */
  pressed(code) {
    return this.hit.has(code);
  }

  /** Directional thrust vector from WASD / arrows, -1..1 per axis. */
  thrustVector() {
    let x = 0;
    let y = 0;
    if (this.held('KeyA') || this.held('ArrowLeft')) x -= 1;
    if (this.held('KeyD') || this.held('ArrowRight')) x += 1;
    if (this.held('KeyW') || this.held('ArrowUp')) y -= 1;
    if (this.held('KeyS') || this.held('ArrowDown')) y += 1;
    return { x, y };
  }

  /** Consume the click from this frame, if any. Returns {x, y} or null. */
  takeClick() {
    const point = this.clickPoint;
    this.clickPoint = null;
    return point;
  }

  /** Clear per-frame edges. Called once per frame by the main loop. */
  endFrame() {
    this.hit.clear();
  }
}
