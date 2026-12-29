/**
 * Manages a responsive, HiDPI-aware single-screen HTML5 canvas.
 */
export class CanvasManager {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} [options]
   * @param {number} [options.maxDpr=2] Maximum devicePixelRatio to cap GPU memory usage.
   * @param {(viewport: { width: number, height: number, dpr: number }) => void} [options.onResize]
   */
  constructor(canvas, options = {}) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError("CanvasManager requires a valid HTMLCanvasElement.");
    }

    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.maxDpr = options.maxDpr ?? 2;
    this.onResize = options.onResize ?? null;

    this.viewport = {
      width: 0,
      height: 0,
      dpr: 1,
    };

    this._resizeObserver = null;
    this._handleResize = this.resize.bind(this);
  }

  /**
   * Starts observing viewport and container size changes and performs an initial resize.
   */
  init() {
    this.resize();

    if (typeof ResizeObserver !== "undefined") {
      this._resizeObserver = new ResizeObserver(this._handleResize);
      this._resizeObserver.observe(this.canvas.parentElement ?? this.canvas);
    }

    window.addEventListener("resize", this._handleResize, { passive: true });
    window.addEventListener("orientationchange", this._handleResize, { passive: true });
  }

  /**
   * Synchronizes the canvas backing store dimensions with its CSS layout size and DPR.
   */
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const height = Math.max(1, Math.floor(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);

    const backingWidth = Math.floor(width * dpr);
    const backingHeight = Math.floor(height * dpr);

    if (
      this.canvas.width !== backingWidth ||
      this.canvas.height !== backingHeight ||
      this.viewport.dpr !== dpr
    ) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
    }

    this.viewport.width = width;
    this.viewport.height = height;
    this.viewport.dpr = dpr;

    // Reset transform so drawing coordinates map 1:1 to CSS pixels.
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (typeof this.onResize === "function") {
      this.onResize({ ...this.viewport });
    }
  }

  /**
   * Cleans up resize listeners and observers.
   */
  destroy() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }

    window.removeEventListener("resize", this._handleResize);
    window.removeEventListener("orientationchange", this._handleResize);
  }
}
