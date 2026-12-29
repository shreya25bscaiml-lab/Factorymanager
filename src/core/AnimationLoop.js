/**
 * Stable requestAnimationFrame loop with delta-time clamping,
 * fixed-step physics/update support, and tab-visibility handling.
 */
export class AnimationLoop {
  /**
   * @param {object} callbacks
   * @param {(dt: number, elapsed: number) => void} callbacks.update Fixed/clamped update step in seconds.
   * @param {(alpha: number, fps: number) => void} callbacks.render Render step with interpolation alpha and smoothed FPS.
   * @param {object} [options]
   * @param {number} [options.fixedStep=1/60] Fixed update step in seconds.
   * @param {number} [options.maxDelta=0.1] Maximum frame delta in seconds to prevent spiral of death.
   */
  constructor({ update, render }, options = {}) {
    if (typeof update !== "function" || typeof render !== "function") {
      throw new TypeError("AnimationLoop requires both update and render functions.");
    }

    this.update = update;
    this.render = render;

    this.fixedStep = options.fixedStep ?? 1 / 60;
    this.maxDelta = options.maxDelta ?? 0.1;

    this.isRunning = false;
    this.elapsed = 0;
    this.fps = 60;
    EventListener.this._rafId = null;
    this._lastTimestamp = 0;
    this._accumulator = 0;
    this._fpsAccumulator = 0;
    this._fpsFrames = 0;

    this._tick = this._onFrame.bind(this);
    this._onVisibilityChange = this._handleVisibilityChange.bind(this);
  }

  /**
   * Starts the animation loop.
   */
  start() {
    if (this.isRunning) return;

    this.isRunning = true;
    this._lastTimestamp = performance.now();
    this._accumulator = 0;

    document.addEventListener("visibilitychange", this._onVisibilityChange);
    this._rafId = requestAnimationFrame(this._tick);
  }

  /**
   * Stops the animation loop.
   */
  stop() {
    if (!this.isRunning) return;

    this.isRunning = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }

    document.removeEventListener("visibilitychange", this._onVisibilityChange);
  }

  /**
   * Resets timing state when the tab becomes visible again so no large jump occurs.
   */
  _handleVisibilityChange() {
    if (!document.hidden && this.isRunning) {
      this._lastTimestamp = performance.now();
      this._accumulator = 0;
    }
  }

  /**
   * @param {number} timestamp
   */
  _onFrame(timestamp) {
    if (!this.isRunning) return;

    const rawDelta = (timestamp - this._lastTimestamp) / 1000;
    this._lastTimestamp = timestamp;

    // Clamp delta to avoid huge simulation steps after pauses or slow frames.
    const delta = Math.min(Math.max(rawDelta, 0), this.maxDelta);

    this._accumulator += delta;
    while (this._accumulator >= this.fixedStep) {
      this.elapsed += this.fixedStep;
      this.update(this.fixedStep, this.elapsed);
      this._accumulator -= this.fixedStep;
    }

    // Smooth FPS readout updated every 0.25 seconds.
    this._fpsAccumulator += rawDelta;
    this._fpsFrames += 1;
    if (this._fpsAccumulator >= 0.25) {
      this.fps = Math.round(this._fpsFrames / this._fpsAccumulator);
      this._fpsAccumulator = 0;
      this._fpsFrames = 0;
    }

    const alpha = this._accumulator / this.fixedStep;
    this.render(alpha, this.fps);

    this._rafId = requestAnimationFrame(this._tick);
  }
}
