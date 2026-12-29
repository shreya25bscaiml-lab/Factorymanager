import { GAME_CONFIG } from "../config/gameConfig.js";

/**
 * Sample responsive scene demonstrating smooth fixed-step animation
 * and crisp HiDPI rendering across any screen size.
 */
export class Scene {
  constructor() {
    this.width = 0;
    this.height = 0;
    this.pointer = { x: null, y: null, active: false };
    this.nodes = [];
    this._nodeCount = 28;
  }

  /**
   * @param {{ width: number, height: number }} viewport
   */
  resize(viewport) {
    const prevWidth = this.width || viewport.width;
    const prevHeight = this.height || viewport.height;

    this.width = viewport.width;
    this.height = viewport.height;

    if (this.nodes.length === 0) {
      this._seedNodes();
      return;
    }

    // Proportionally reposition existing nodes on resize.
    const scaleX = this.width / prevWidth;
    const scaleY = this.height / prevHeight;
    for (const node of this.nodes) {
      node.x *= scaleX;
      node.y *= scaleY;
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {boolean} active
   */
  setPointer(x, y, active) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.active = active;
  }

  /**
   * Fixed-timestep update.
   * @param {number} dt Delta time in seconds.
   * @param {number} elapsed Total elapsed time in seconds.
   */
  update(dt, elapsed) {
    for (const node of this.nodes) {
      node.x += node.vx * dt;
      node.y += node.vy * dt;

      if (node.x < node.radius) {
        node.x = node.radius;
        node.vx *= -1;
      } else if (node.x > this.width - node.radius) {
        node.x = this.width - node.radius;
        node.vx *= -1;
      }

      if (node.y < node.radius) {
        node.y = node.radius;
        node.vy *= -1;
      } else if (node.y > this.height - node.radius) {
        node.y = this.height - node.radius;
        node.vy *= -1;
      }

      node.pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.2 + node.phase);
    }
  }

  /**
   * Renders the current frame.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} _alpha Interpolation factor (0..1).
   * @param {number} fps Current smoothed FPS.
   */
  render(ctx, _alpha, fps) {
    // Background
    ctx.fillStyle = GAME_CONFIG.canvas.backgroundColor;
    ctx.fillRect(0, 0, this.width, this.height);

    this._drawGrid(ctx);
    this._drawConnections(ctx);
    this._drawNodes(ctx);
    this._drawHud(ctx, fps);
  }

  _seedNodes() {
    this.nodes = Array.from({ length: this._nodeCount }, (_, i) => {
      const angle = (i / this._nodeCount) * Math.PI * 2;
      const speed = 35 + (i % 5) * 14;
      return {
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3 + (i % 3) * 1.5,
        phase: i * 0.45,
        pulse: 0,
      };
    });
  }

  _drawGrid(ctx) {
    const step = 48;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = step; x < this.width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = step; y < this.height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }

    ctx.stroke();
  }

  _drawConnections(ctx) {
    const maxDist = Math.min(180, Math.max(110, Math.min(this.width, this.height) * 0.22));
    ctx.lineWidth = 1;

    for (let i = 0; i < this.nodes.length; i++) {
      const a = this.nodes[i];
      for (let j = i + 1; j < this.nodes.length; j++) {
        const b = this.nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.hypot(dx, dy);

        if (dist < maxDist) {
          const alpha = (1 - dist / maxDist) * 0.28;
          ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      if (this.pointer.active && this.pointer.x !== null && this.pointer.y !== null) {
        const dist = Math.hypot(a.x - this.pointer.x, a.y - this.pointer.y);
        if (dist < maxDist * 1.2) {
          const alpha = (1 - dist / (maxDist * 1.2)) * 0.5;
          ctx.strokeStyle = `rgba(129, 140, 248, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(this.pointer.x, this.pointer.y);
          ctx.stroke();
        }
      }
    }
  }

  _drawNodes(ctx) {
    for (const node of this.nodes) {
      const r = node.radius + node.pulse * 1.2;
      ctx.fillStyle = "rgba(56, 189, 248, 0.9)";
      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawHud(ctx, fps) {
    ctx.fillStyle = "rgba(226, 232, 240, 0.65)";
    ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "top";
    ctx.fillText(`${this.width}x${this.height} | ${fps} FPS`, 16, 16);
  }
}
