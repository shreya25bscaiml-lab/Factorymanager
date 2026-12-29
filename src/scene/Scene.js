import { GAME_CONFIG, MACHINE_TYPES } from "../config/gameConfig.js";
import { FactoryLayout } from "../factory/FactoryLayout.js";
import { MachineRenderer } from "../factory/MachineRenderer.js";
import { OrderPanelRenderer } from "../factory/OrderPanelRenderer.js";
import { SlotManager } from "../factory/SlotManager.js";

/**
 * Single-screen Factory Manager scene with:
 * - Top HUD bar (level, credits, target progress, timer, state)
 * - Production area with conveyor track and 4 machine slots
 * - Exactly one Assembler and one Presser movable across any of the 4 slots
 * - Order display panel with active order cards
 */
export class Scene {
  constructor() {
    this.width = 0;
    this.height = 0;
    this.elapsed = 0;
    this.pointer = { x: null, y: null, active: false };
    this.layout = null;

    const levelCfg = GAME_CONFIG.levels[0];
    this.gameState = GAME_CONFIG.states.PLAYING;
    this.level = levelCfg.level;
    this.levelName = levelCfg.name;
    this.credits = levelCfg.startingCredits;
    this.revenue = 120;
    this.targetRevenue = levelCfg.targetRevenue;
    this.timeRemaining = levelCfg.timeLimitSeconds;

    this.slotManager = new SlotManager();
    this.dragState = null;
    this._dragThreshold = 6;

    // Sample active orders from centralized order config
    this.orders = [
      {
        id: "ord-1",
        itemId: "component_module",
        quantity: 3,
        delivered: 1,
        reward: GAME_CONFIG.orders.items.component_module.baseValue * 3,
        patience: 40,
        remaining: 28,
      },
      {
        id: "ord-2",
        itemId: "pressed_plate",
        quantity: 2,
        delivered: 0,
        reward: GAME_CONFIG.orders.items.pressed_plate.baseValue * 2,
        patience: 50,
        remaining: 39,
      },
    ];
  }

  /**
   * @param {{ width: number, height: number }} viewport
   */
  resize(viewport) {
    this.width = viewport.width;
    this.height = viewport.height;
    this.layout = FactoryLayout.compute(this.width, this.height);
  }

  /**
   * @param {number|null} x
   * @param {number|null} y
   * @param {boolean} active
   */
  setPointer(x, y, active) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.active = active;
  }

  /**
   * Begins a potential drag or slot click.
   * @param {number} x
   * @param {number} y
   */
  onPointerDown(x, y) {
    this.setPointer(x, y, true);
    const slotIndex = this._findSlotAt(x, y);

    if (slotIndex !== null) {
      const slot = this.slotManager.slots[slotIndex];
      if (slot && slot.unlocked && slot.machineType) {
        this.dragState = {
          sourceSlotIndex: slotIndex,
          machineType: slot.machineType,
          startX: x,
          startY: y,
          currentX: x,
          currentY: y,
          isDragging: false,
          targetSlotIndex: slotIndex,
        };
        return;
      }
    }

    this.dragState = null;
  }

  /**
   * Updates pointer hover and active drag position/target slot.
   * @param {number} x
   * @param {number} y
   */
  onPointerMove(x, y) {
    this.setPointer(x, y, true);

    if (!this.dragState) return;

    this.dragState.currentX = x;
    this.dragState.currentY = y;

    if (!this.dragState.isDragging) {
      const dist = Math.hypot(x - this.dragState.startX, y - this.dragState.startY);
      if (dist >= this._dragThreshold) {
        this.dragState.isDragging = true;
        this.slotManager.selectedSlotIndex = null;
      }
    }

    if (this.dragState.isDragging) {
      this.dragState.targetSlotIndex = this._findSlotAt(x, y);
    }
  }

  /**
   * Completes a drag-and-drop reposition or falls back to click-to-select/move.
   * @param {number} x
   * @param {number} y
   */
  onPointerUp(x, y) {
    this.setPointer(x, y, true);

    if (this.dragState && this.dragState.isDragging) {
      const { sourceSlotIndex, targetSlotIndex } = this.dragState;
      if (targetSlotIndex !== null && targetSlotIndex !== sourceSlotIndex) {
        this.slotManager.moveOrSwap(sourceSlotIndex, targetSlotIndex);
      }
      this.dragState = null;
      return;
    }

    this.dragState = null;
    this.handleClick(x, y);
  }

  /**
   * Cancels an in-progress drag when pointer leaves the canvas.
   */
  onPointerLeave() {
    this.setPointer(null, null, false);
    this.dragState = null;
  }

  /**
   * Returns the appropriate CSS cursor for the current pointer/drag state.
   * @returns {string}
   */
  getCursor() {
    if (this.dragState?.isDragging) return "grabbing";
    if (!this.pointer.active || this.pointer.x === null || this.pointer.y === null) {
      return "default";
    }

    const hoveredIdx = this._findSlotAt(this.pointer.x, this.pointer.y);
    if (hoveredIdx === null) return "default";

    const slot = this.slotManager.slots[hoveredIdx];
    if (slot?.machineType) return "grab";
    if (this.slotManager.selectedSlotIndex !== null) return "pointer";
    return "default";
  }

  /**
   * Handles pointer clicks on the 4 machine slots to select, move, or swap machines.
   * @param {number} x
   * @param {number} y
   */
  handleClick(x, y) {
    const slotIndex = this._findSlotAt(x, y);
    if (slotIndex !== null) {
      this.slotManager.handleSlotClick(slotIndex);
      return;
    }

    this.slotManager.selectedSlotIndex = null;
  }

  _findSlotAt(x, y) {
    if (!this.layout) return null;
    for (let i = 0; i < this.layout.slots.length; i++) {
      if (this._isPointInRect(x, y, this.layout.slots[i])) {
        return i;
      }
    }
    return null;
  }

  /**
   * Fixed-timestep update.
   * @param {number} dt Delta time in seconds.
   * @param {number} elapsed Total elapsed time in seconds.
   */
  update(dt, elapsed) {
    this.elapsed = elapsed;

    if (this.gameState !== GAME_CONFIG.states.PLAYING) return;

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    const prod = this.slotManager.production;

    for (const slot of this.slotManager.slots) {
      if (!slot.unlocked || !slot.active || !slot.machineType || slot.cycleTime <= 0) {
        if (!slot.active) slot.progress = 0;
        continue;
      }

      slot.progress += dt / slot.cycleTime;
      if (slot.progress >= 1) {
        slot.progress -= 1;
        this._completeMachineCycle(slot, prod);
      }
    }

    for (const order of this.orders) {
      order.remaining -= dt;
      if (order.remaining <= 0) {
        order.remaining = order.patience;
        order.delivered = 0;
      }
    }
  }

  _completeMachineCycle(slot, prod) {
    const maxIn = GAME_CONFIG.production.maxInputQueue;
    const maxOut = GAME_CONFIG.production.maxOutputBuffer;

    if (slot.machineType === MACHINE_TYPES.ASSEMBLER) {
      if (prod.isChained) {
        const presserSlot = this.slotManager.slots[prod.presserIndex];
        if (presserSlot && presserSlot.inputCount < maxIn) {
          presserSlot.inputCount += 1;
        } else if (slot.outputCount < maxOut) {
          slot.outputCount += 1;
        }
      } else {
        slot.outputCount = Math.min(maxOut, slot.outputCount + 1);
        this._deliverItem("component_module");
      }
      return;
    }

    if (slot.machineType === MACHINE_TYPES.PRESSER) {
      if (slot.inputCount > 0) {
        slot.inputCount -= 1;
        slot.outputCount = Math.min(maxOut, slot.outputCount + 1);
        this._deliverItem("pressed_plate");
        this.slotManager.recalculateProduction();
      }
    }
  }

  _deliverItem(itemId) {
    const itemCfg = GAME_CONFIG.orders.items[itemId];
    const baseValue = itemCfg?.baseValue ?? 0;

    const matchingOrder = this.orders.find(
      (o) => o.itemId === itemId && o.delivered < o.quantity
    );

    if (matchingOrder) {
      matchingOrder.delivered += 1;
      if (matchingOrder.delivered >= matchingOrder.quantity) {
        this.credits += matchingOrder.reward;
        this.revenue += matchingOrder.reward;
        matchingOrder.delivered = 0;
        matchingOrder.remaining = matchingOrder.patience;
      }
    } else {
      this.credits += baseValue;
      this.revenue += baseValue;
    }
  }

  /**
   * Renders the single-screen factory layout.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} _alpha
   * @param {number} fps
   */
  render(ctx, _alpha, fps) {
    ctx.fillStyle = GAME_CONFIG.canvas.backgroundColor;
    ctx.fillRect(0, 0, this.width, this.height);

    this._drawBackgroundGrid(ctx);

    if (!this.layout) {
      this.layout = FactoryLayout.compute(this.width, this.height);
    }

    this._drawHud(ctx, this.layout.hud, fps);
    this._drawProductionArea(ctx, this.layout);
    OrderPanelRenderer.drawPanel(ctx, this.layout.orderPanel, this.orders);
  }

  _drawBackgroundGrid(ctx) {
    const step = GAME_CONFIG.canvas.gridSize;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.04)";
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

  _drawHud(ctx, hud, fps) {
    const { x, y, w, h } = hud;
    ctx.save();

    this._roundRect(ctx, x, y, w, h, 12);
    ctx.fillStyle = "#101726";
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
    ctx.stroke();

    const cy = y + h / 2;
    const pad = 18;

    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 15px system-ui, -apple-system, sans-serif";
    ctx.fillText(this.levelName, x + pad, cy);

    const statsX = x + Math.min(280, Math.round(w * 0.34));
    if (w > 560) {
      ctx.font = "600 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.fillStyle = "#34d399";
      ctx.fillText(`CREDITS $${this.credits}`, statsX, cy);

      ctx.fillStyle = "#38bdf8";
      ctx.fillText(`TARGET $${this.revenue}/$${this.targetRevenue}`, statsX + 145, cy);
    }

    ctx.textAlign = "right";
    ctx.font = "600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(`${fps} FPS`, x + w - pad, cy);

    const mins = Math.floor(this.timeRemaining / 60);
    const secs = Math.floor(this.timeRemaining % 60)
      .toString()
      .padStart(2, "0");
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(`TIME ${mins}:${secs}`, x + w - pad - 68, cy);

    ctx.restore();
  }

  _drawProductionArea(ctx, layout) {
    const area = layout.productionArea;
    ctx.save();

    this._roundRect(ctx, area.x, area.y, area.w, area.h, 14);
    ctx.fillStyle = "#101726";
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
    ctx.stroke();

    const pad = 16;
    ctx.font = "700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("PRODUCTION FLOOR", area.x + pad, area.y + pad);

    const prod = this.slotManager.production;
    ctx.textAlign = "right";
    ctx.fillStyle = prod.isChained ? "#34d399" : "#fbbf24";
    ctx.fillText(
      `${prod.arrangementLabel}  •  ~$${Math.round(prod.revenuePerMin)}/min`,
      area.x + area.w - pad,
      area.y + pad
    );

    const headerBottom = area.y + 42;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.beginPath();
    ctx.moveTo(area.x + pad, headerBottom);
    ctx.lineTo(area.x + area.w - pad, headerBottom);
    ctx.stroke();

    if (layout.conveyor && layout.conveyor.mode === "row") {
      this._drawConveyorTrack(ctx, layout.conveyor);
    }

    const selectedIdx = this.slotManager.selectedSlotIndex;
    const hasSelection = selectedIdx !== null;
    const isDragging = Boolean(this.dragState?.isDragging);

    for (let i = 0; i < layout.slots.length; i++) {
      const slotRect = layout.slots[i];
      const slotState = this.slotManager.slots[i];
      const isHovered = this._isPointInRect(this.pointer.x, this.pointer.y, slotRect);

      MachineRenderer.drawSlot(ctx, slotRect, slotState, this.elapsed, {
        isHovered,
        isSelected: selectedIdx === i,
        hasSelection,
        isDragSource: isDragging && this.dragState.sourceSlotIndex === i,
        isDropTarget: isDragging && this.dragState.targetSlotIndex === i,
        draggedMachineType: isDragging ? this.dragState.machineType : null,
      });
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = isDragging || hasSelection ? "#7dd3fc" : "#64748b";
    ctx.font = "11px system-ui, -apple-system, sans-serif";
    const hint = isDragging
      ? "Release over any of the 4 slots to place or swap"
      : hasSelection
        ? "Click any of the 4 slots to move or swap the selected machine"
        : "Drag or click Assembler / Presser to reposition across the 4 slots";
    ctx.fillText(hint, area.x + area.w / 2, area.y + area.h - 10);

    ctx.restore();

    if (isDragging) {
      const validTarget =
        this.dragState.targetSlotIndex !== null &&
        this.dragState.targetSlotIndex !== this.dragState.sourceSlotIndex;
      MachineRenderer.drawDragGhost(
        ctx,
        this.dragState.machineType,
        this.dragState.currentX,
        this.dragState.currentY,
        this.elapsed,
        validTarget
      );
    }
  }

  _drawConveyorTrack(ctx, conveyor) {
    const { x1, x2, y } = conveyor;
    const isChained = this.slotManager.production?.isChained;
    ctx.save();

    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();

    ctx.strokeStyle = isChained ? "rgba(52, 211, 153, 0.55)" : "rgba(251, 191, 36, 0.3)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 14]);
    ctx.lineDashOffset = -(this.elapsed * (isChained ? 44 : 24));
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();

    ctx.restore();
  }

  _isPointInRect(px, py, rect) {
    if (px === null || py === null) return false;
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  _roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}
