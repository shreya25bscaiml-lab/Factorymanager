import { GAME_CONFIG, MACHINE_TYPES } from "../config/gameConfig.js";
import { BlockerManager } from "../factory/BlockerManager.js";
import { FactoryLayout } from "../factory/FactoryLayout.js";
import { MachineRenderer } from "../factory/MachineRenderer.js";
import { OrderManager } from "../factory/OrderManager.js";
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

    this.dragState = null;
    this._dragThreshold = 6;
    this._replayButtonRect = null;
    this._nextButtonRect = null;
    this._hudRestartRect = null;
    this._hudHelpRect = null;
    this._levelIndex = 0;
    this.showHelp = false;
    this._transitionAlpha = 1;
    this._overlayAlpha = 0;

    this._loadLevel(0);
  }

  _loadLevel(levelIndex) {
    const clampedIndex = Math.max(0, Math.min(levelIndex, GAME_CONFIG.levels.length - 1));
    const levelCfg = GAME_CONFIG.levels[clampedIndex];

    this._levelIndex = clampedIndex;
    this.gameState = GAME_CONFIG.states.PLAYING;
    this.level = levelCfg.level;
    this.levelName = levelCfg.name;
    this.isTraining = Boolean(levelCfg.isTraining);
    this.noTimePressure = Boolean(levelCfg.noTimePressure);
    this.credits = levelCfg.startingCredits;
    this.revenue = 0;
    this.targetRevenue = levelCfg.targetRevenue;
    this.targetOrders = levelCfg.targetOrders;
    this.timeLimitSeconds = levelCfg.timeLimitSeconds;
    this.timeRemaining = levelCfg.timeLimitSeconds;

    this.slotManager = new SlotManager();
    this.blockerManager = new BlockerManager({
      enabled: Boolean(levelCfg.hasMovingBlockers),
      moveInterval: levelCfg.blockerMoveInterval ?? 7.0,
    });
    this.slotManager.syncBlockers(this.blockerManager);

    this.orderManager = new OrderManager(this.level, {
      noTimePressure: this.noTimePressure,
      patienceMultiplier: levelCfg.orderPatienceMultiplier ?? 1.0,
    });
    this.trainingMilestones = {
      arranged: false,
      optimized: this.slotManager.production?.efficiency > 1.0,
    };
    this.dragState = null;
    this._replayButtonRect = null;
    this._nextButtonRect = null;
    this.levelSummary = null;
    this.showHelp = false;
    this._transitionAlpha = 1;
    this._overlayAlpha = 0;
  }

  /**
   * Restarts the currently active level.
   */
  restartLevel() {
    this._loadLevel(this._levelIndex);
  }

  /**
   * @param {{ width: number, height: number }} viewport
   */
  resize(viewport) {
    this.width = viewport.width;
    this.height = viewport.height;
    this.layout = FactoryLayout.compute(this.width, this.height);
    const hudBtns = this._getHudButtonRects(this.layout.hud);
    this._hudHelpRect = hudBtns.help;
    this._hudRestartRect = hudBtns.restart;
  }

  _getHudButtonRects(hud) {
    const pad = 18;
    const cy = hud.y + hud.h / 2;
    const btnSize = 26;
    const btnY = cy - btnSize / 2;
    const restartX = hud.x + hud.w - pad - btnSize;
    const helpX = restartX - btnSize - 8;
    return {
      help: { x: helpX, y: btnY, w: btnSize, h: btnSize },
      restart: { x: restartX, y: btnY, w: btnSize, h: btnSize },
    };
  }

  _getEndStateButtonRects() {
    const cardW = Math.min(460, this.width - 36);
    const cardH = 300;
    const cx = this.width / 2;
    const cy = this.height / 2;
    const y = cy - cardH / 2;
    const btnW = 165;
    const gap = 14;
    const btnH = 40;
    const btnY = y + cardH - 60;
    return {
      replay: { x: cx - btnW - gap / 2, y: btnY, w: btnW, h: btnH },
      next: { x: cx + gap / 2, y: btnY, w: btnW, h: btnH },
    };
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

    if (this.showHelp) {
      this.showHelp = false;
      this.dragState = null;
      return;
    }

    if (this._hudRestartRect && this._isPointInRect(x, y, this._hudRestartRect)) {
      this.restartLevel();
      this.dragState = null;
      return;
    }

    if (this._hudHelpRect && this._isPointInRect(x, y, this._hudHelpRect)) {
      this.showHelp = !this.showHelp;
      this.dragState = null;
      return;
    }

    if (
      (this._hudRestartRect && this._isPointInRect(this.pointer.x, this.pointer.y, this._hudRestartRect)) ||
      (this._hudHelpRect && this._isPointInRect(this.pointer.x, this.pointer.y, this._hudHelpRect))
    ) {
      return "pointer";
    }

    if (
      this.gameState === GAME_CONFIG.states.LEVEL_COMPLETE ||
      this.gameState === GAME_CONFIG.states.GAME_OVER
    ) {
      if (this._nextButtonRect && this._isPointInRect(x, y, this._nextButtonRect)) {
        const targetIndex =
          this.gameState === GAME_CONFIG.states.LEVEL_COMPLETE &&
          this._levelIndex + 1 < GAME_CONFIG.levels.length
            ? this._levelIndex + 1
            : 0;
        this._loadLevel(targetIndex);
      } else if (this._replayButtonRect && this._isPointInRect(x, y, this._replayButtonRect)) {
        this._loadLevel(this._levelIndex);
      }
      this.dragState = null;
      return;
    }

    if (this.dragState && this.dragState.isDragging) {
      const { sourceSlotIndex, targetSlotIndex } = this.dragState;
      if (targetSlotIndex !== null && targetSlotIndex !== sourceSlotIndex) {
        if (this.slotManager.moveOrSwap(sourceSlotIndex, targetSlotIndex)) {
          this._onMachinesRearranged();
        }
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

    if (this.showHelp) {
      this.showHelp = false;
      this.dragState = null;
      return;
    }

    if (this._hudRestartRect && this._isPointInRect(x, y, this._hudRestartRect)) {
      this.restartLevel();
      this.dragState = null;
      return;
    }

    if (this._hudHelpRect && this._isPointInRect(x, y, this._hudHelpRect)) {
      this.showHelp = !this.showHelp;
      this.dragState = null;
      return;
    }

    if (
      (this._hudRestartRect && this._isPointInRect(this.pointer.x, this.pointer.y, this._hudRestartRect)) ||
      (this._hudHelpRect && this._isPointInRect(this.pointer.x, this.pointer.y, this._hudHelpRect))
    ) {
      return "pointer";
    }

    if (
      this.gameState === GAME_CONFIG.states.LEVEL_COMPLETE ||
      this.gameState === GAME_CONFIG.states.GAME_OVER
    ) {
      if (
        (this._replayButtonRect && this._isPointInRect(this.pointer.x, this.pointer.y, this._replayButtonRect)) ||
        (this._nextButtonRect && this._isPointInRect(this.pointer.x, this.pointer.y, this._nextButtonRect))
      ) {
        return "pointer";
      }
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
      const prevPositions = this.slotManager.slots.map((s) => s.machineType).join(",");
      this.slotManager.handleSlotClick(slotIndex);
      const nextPositions = this.slotManager.slots.map((s) => s.machineType).join(",");
      if (prevPositions !== nextPositions) {
        this._onMachinesRearranged();
      }
      return;
    }

    this.slotManager.selectedSlotIndex = null;
  }

  _onMachinesRearranged() {
    this.trainingMilestones.arranged = true;
    if (this.slotManager.production?.efficiency > 1.0) {
      this.trainingMilestones.optimized = true;
    }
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

    if (this._transitionAlpha > 0) {
      this._transitionAlpha = Math.max(0, this._transitionAlpha - dt * 3.5);
    }

    if (this.gameState !== GAME_CONFIG.states.PLAYING) {
      this._overlayAlpha = Math.min(1, this._overlayAlpha + dt * 4.5);
      return;
    }

    if (this.showHelp) return;

    if (!this.noTimePressure && this.timeRemaining !== null) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this._failLevel("Shift timer expired before completing all orders.");
        return;
      }
    }

    if (this.blockerManager.update(dt)) {
      this.slotManager.syncBlockers(this.blockerManager);
    }

    const prod = this.slotManager.production;

    for (const slot of this.slotManager.slots) {
      if (!slot.unlocked || !slot.active || !slot.machineType || slot.cycleTime <= 0) {
        if (!slot.active) slot.progress = 0;
        continue;
      }

      // Presser requires at least 1 input item to run a cycle
      if (slot.machineType === MACHINE_TYPES.PRESSER && slot.inputCount <= 0) {
        slot.progress = 0;
        continue;
      }

      slot.progress += dt / slot.cycleTime;
      if (slot.progress >= 1) {
        slot.progress -= 1;
        this._completeMachineCycle(slot, prod);
      }
    }

    this.orderManager.update(dt);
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
    const result = this.orderManager.deliverItem(itemId);
    if (result.creditsEarned > 0) {
      this.credits += result.creditsEarned;
      this.revenue += result.creditsEarned;
    }

    if (this.orderManager.ordersCompleted >= this.targetOrders) {
      this._completeLevel();
    }
  }

  _completeLevel() {
    const orderScore = this.orderManager.score;
    const arrangementBonus = this.isTraining && this.trainingMilestones.arranged ? 200 : 0;
    const optimizationBonus = this.isTraining && this.trainingMilestones.optimized ? 300 : 0;
    const timeBonus =
      !this.noTimePressure && this.timeRemaining > 0
        ? Math.round(this.timeRemaining * 5)
        : 0;
    const finalScore = orderScore + arrangementBonus + optimizationBonus + timeBonus;

    let grade = "B";
    if (this.isTraining) {
      if (this.trainingMilestones.arranged && this.trainingMilestones.optimized) {
        grade = "S";
      } else if (this.trainingMilestones.arranged || this.trainingMilestones.optimized) {
        grade = "A";
      }
    } else {
      grade = timeBonus > 200 ? "S" : "A";
    }

    this.levelSummary = {
      orderScore,
      arrangementBonus,
      optimizationBonus,
      timeBonus,
      timeLeft: this.timeRemaining !== null ? Math.ceil(this.timeRemaining) : null,
      finalScore,
      grade,
      reason: this.isTraining
        ? "Completed all training waves and production objectives."
        : `Completed all ${this.targetOrders} hazard-shift orders in time!`,
    };
    const endBtns = this._getEndStateButtonRects();
    this._replayButtonRect = endBtns.replay;
    this._nextButtonRect = endBtns.next;
    this.gameState = GAME_CONFIG.states.LEVEL_COMPLETE;
  }

  _failLevel(reason) {
    this.levelSummary = {
      orderScore: this.orderManager.score,
      arrangementBonus: 0,
      optimizationBonus: 0,
      timeBonus: 0,
      timeLeft: 0,
      finalScore: this.orderManager.score,
      grade: "F",
      reason,
    };
    const endBtns = this._getEndStateButtonRects();
    this._replayButtonRect = endBtns.replay;
    this._nextButtonRect = endBtns.next;
    this.gameState = GAME_CONFIG.states.GAME_OVER;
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
    OrderPanelRenderer.drawPanel(ctx, this.layout.orderPanel, this.orderManager);

    if (this.showHelp) {
      this.showHelp = false;
      this.dragState = null;
      return;
    }

    if (this._hudRestartRect && this._isPointInRect(x, y, this._hudRestartRect)) {
      this.restartLevel();
      this.dragState = null;
      return;
    }

    if (this._hudHelpRect && this._isPointInRect(x, y, this._hudHelpRect)) {
      this.showHelp = !this.showHelp;
      this.dragState = null;
      return;
    }

    if (
      (this._hudRestartRect && this._isPointInRect(this.pointer.x, this.pointer.y, this._hudRestartRect)) ||
      (this._hudHelpRect && this._isPointInRect(this.pointer.x, this.pointer.y, this._hudHelpRect))
    ) {
      return "pointer";
    }

    if (this.showHelp) {
      this._drawHelpOverlay(ctx);
    }

    if (
      this.gameState === GAME_CONFIG.states.LEVEL_COMPLETE ||
      this.gameState === GAME_CONFIG.states.GAME_OVER
    ) {
      this._drawEndStateOverlay(ctx);
    }

    if (this._transitionAlpha > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(11, 15, 23, ${this._transitionAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }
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

    // Left: Consistent Level Indicator Pill & Title
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const badgeW = 62;
    const badgeH = 24;
    const badgeX = x + pad;
    const badgeY = cy - badgeH / 2;
    this._roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 6);
    ctx.fillStyle = this.isTraining ? "rgba(56, 189, 248, 0.16)" : "rgba(251, 191, 36, 0.16)";
    ctx.fill();
    ctx.strokeStyle = this.isTraining ? "#38bdf8" : "#fbbf24";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = this.isTraining ? "#7dd3fc" : "#fde68a";
    ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(`LVL ${this.level}/${GAME_CONFIG.levels.length}`, badgeX + badgeW / 2, cy);

    ctx.textAlign = "left";
    if (w > 860) {
      ctx.fillStyle = "#f8fafc";
      ctx.font = "600 14px system-ui, -apple-system, sans-serif";
      const shortTitle = this.levelName.replace(/^Level \d+:\s*/, "");
      ctx.fillText(shortTitle, badgeX + badgeW + 10, cy);
    }

    // Center-Left: Score, Credits & Orders
    const statsX = badgeX + badgeW + (w > 860 ? 132 : 14);
    ctx.font = "600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillStyle = this.orderManager.scorePulse > 0.2 ? "#6ee7b7" : "#fbbf24";
    ctx.fillText(`SCORE ${this.orderManager.score}`, statsX, cy);

    if (w > 540) {
      ctx.fillStyle = "#34d399";
      ctx.fillText(`$${this.credits}`, statsX + 96, cy);
    }

    if (w > 660) {
      ctx.fillStyle = "#38bdf8";
      ctx.fillText(
        `ORD ${this.orderManager.ordersCompleted}/${this.targetOrders}`,
        statsX + 164,
        cy
      );
    }

    // Right: Help (?), Restart (↻), Timer & FPS
    const btnSize = 26;
    const btnY = cy - btnSize / 2;
    const restartX = x + w - pad - btnSize;
    const helpX = restartX - btnSize - 8;

    this._hudRestartRect = { x: restartX, y: btnY, w: btnSize, h: btnSize };
    this._hudHelpRect = { x: helpX, y: btnY, w: btnSize, h: btnSize };

    for (const [rect, label, active] of [
      [this._hudHelpRect, "?", this.showHelp],
      [this._hudRestartRect, "↻", false],
    ]) {
      this._roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
      ctx.fillStyle = active ? "#38bdf8" : "#1e293b";
      ctx.fill();
      ctx.strokeStyle = active ? "#7dd3fc" : "rgba(148, 163, 184, 0.28)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = active ? "#0b0f17" : "#cbd5e1";
      ctx.font = "700 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(label, rect.x + rect.w / 2, cy);
    }

    ctx.textAlign = "right";
    ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    const rightTextX = helpX - 14;
    if (w > 760) {
      ctx.fillStyle = "#64748b";
      ctx.fillText(`${fps} FPS`, rightTextX, cy);
    }

    const timerX = w > 760 ? rightTextX - 58 : rightTextX;
    if (this.noTimePressure || this.timeRemaining === null) {
      ctx.fillStyle = "#38bdf8";
      ctx.fillText("UNTIMED", timerX, cy);
    } else {
      const mins = Math.floor(this.timeRemaining / 60);
      const secs = Math.floor(this.timeRemaining % 60)
        .toString()
        .padStart(2, "0");
      const isCritical = this.timeRemaining <= 15;
      const isLow = this.timeRemaining <= 30;
      const pulse = isCritical ? 0.65 + 0.35 * Math.sin(this.elapsed * 8) : 1;

      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = isCritical ? "#f87171" : isLow ? "#fbbf24" : "#e2e8f0";
      ctx.fillText(`TIME ${mins}:${secs}`, timerX, cy);
      ctx.restore();

      if (this.timeLimitSeconds > 0) {
        const ratio = Math.max(0, Math.min(1, this.timeRemaining / this.timeLimitSeconds));
        const barW = Math.max(0, (w - 24) * ratio);
        ctx.fillStyle = isCritical ? "#f87171" : isLow ? "#fbbf24" : "#38bdf8";
        ctx.fillRect(x + 12, y + h - 4, barW, 2.5);
      }
    }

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

    // Arrangement Outcome & Comparison Feedback Banner
    this._drawArrangementInsight(ctx, area.x + pad, headerBottom + 8, area.w - pad * 2, prod);

    if (layout.conveyor && layout.conveyor.mode === "row") {
      this._drawConveyorTrack(ctx, layout.conveyor);
    }

    const selectedIdx = this.slotManager.selectedSlotIndex;
    const hasSelection = selectedIdx !== null;
    const isDragging = Boolean(this.dragState?.isDragging);

    const isWarning = this.blockerManager.isWarningActive();
    const nextBlockedSlot = isWarning ? this.blockerManager.getNextSlotIndex() : null;
    const warningTime = isWarning ? this.blockerManager.getTimeUntilMove() : null;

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
        incomingBlockerIn: nextBlockedSlot === i ? warningTime : null,
      });
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = isDragging || hasSelection ? "#7dd3fc" : "#94a3b8";
    ctx.font = "11px system-ui, -apple-system, sans-serif";
    let hint;
    if (isDragging) {
      hint = "Release over any of the 4 slots to place or swap";
    } else if (hasSelection) {
      hint = "Click any of the 4 slots to move or swap the selected machine";
    } else if (this.isTraining) {
      const m1 = this.trainingMilestones.arranged ? "✓" : "○";
      const m2 = this.trainingMilestones.optimized ? "✓" : "○";
      const m3 = `${this.orderManager.ordersCompleted}/${this.targetOrders}`;
      hint = `Training: [${m1}] Rearrange Machines  •  [${m2}] Direct Feed (115%)  •  [${m3}] Changing Orders`;
    } else {
      hint = "Drag or click Assembler / Presser to reposition across the 4 slots";
    }
    ctx.fillText(hint, area.x + area.w / 2, area.y + area.h - 10);

    ctx.restore();

    if (isDragging) {
      const validTarget =
        this.dragState.targetSlotIndex !== null &&
        this.dragState.targetSlotIndex !== this.dragState.sourceSlotIndex;
      const previewProd = validTarget
        ? this.slotManager.previewMoveOrSwap(
            this.dragState.sourceSlotIndex,
            this.dragState.targetSlotIndex
          )
        : null;
      MachineRenderer.drawDragGhost(
        ctx,
        this.dragState.machineType,
        this.dragState.currentX,
        this.dragState.currentY,
        this.elapsed,
        validTarget,
        previewProd
      );
    }
  }

  _drawArrangementInsight(ctx, x, y, w, prod) {
    ctx.save();
    const demanded = this.orderManager.getPrimaryDemandedItem();
    let msg;
    let color;

    if (this.slotsBlockedAny(prod)) {
      const nextShift = Math.ceil(this.blockerManager.getTimeUntilMove());
      msg = `Hazard Blocker Active (shifts in ${nextShift}s) — drag blocked machine to an open slot!`;
      color = "#f87171";
    } else if (prod.arrangementLabel === "CONVEYOR OBSTRUCTED") {
      msg = "Conveyor Obstructed by Hazard — keep Assembler & Presser adjacent on open slots!";
      color = "#f87171";
    } else if (demanded === "component_module" && prod.isChained) {
      msg = "Demand: Component Modules — swap Presser before Assembler to output Modules directly";
      color = "#fbbf24";
    } else if (demanded === "pressed_plate" && !prod.isChained) {
      msg = "Demand: Pressed Plates — place Assembler left of Presser to craft Plates";
      color = "#fbbf24";
    } else if (!prod.isChained) {
      msg = "Direct Assembler Output: producing Component Modules (Presser idle)";
      color = "#38bdf8";
    } else if (prod.gapSlots === 0) {
      msg = "Optimal Sequence: Direct Feed (115%) — Assembler feeds Presser with zero delay";
      color = "#34d399";
    } else {
      msg = `Conveyor Gap (${prod.gapSlots} slot): ${Math.round(prod.efficiency * 100)}% — move Assembler & Presser adjacent for 115%`;
      color = "#38bdf8";
    }

    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = color;
    ctx.font = "500 11px system-ui, -apple-system, sans-serif";
    ctx.fillText(msg, x, y);

    const comp = this.slotManager.lastComparison;
    if (comp && comp.revenueDelta !== 0 && w > 540) {
      const sign = comp.revenueDelta > 0 ? "▲ +" : "▼ -";
      const deltaColor = comp.revenueDelta > 0 ? "#34d399" : "#f87171";
      ctx.textAlign = "right";
      ctx.fillStyle = deltaColor;
      ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.fillText(`${sign}$${Math.abs(comp.revenueDelta)}/min vs prev`, x + w, y);
    }

    ctx.restore();
  }

  slotsBlockedAny(prod) {
    return prod.perSlot.some((p) => p.status === "BLOCKED" && this.slotManager.slots[p.slotIndex]?.machineType);
  }

  _drawConveyorTrack(ctx, conveyor) {
    const { x1, x2, y } = conveyor;
    const prod = this.slotManager.production;
    const isChained = prod?.isChained;
    const isObstructed = prod?.arrangementLabel === "CONVEYOR OBSTRUCTED";
    ctx.save();

    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();

    ctx.strokeStyle = isObstructed
      ? "rgba(248, 113, 113, 0.55)"
      : isChained
        ? "rgba(52, 211, 153, 0.55)"
        : "rgba(251, 191, 36, 0.3)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 14]);
    ctx.lineDashOffset = isObstructed ? 0 : -(this.elapsed * (isChained ? 44 : 24));
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();

    ctx.restore();
  }

  _drawHelpOverlay(ctx) {
    ctx.save();
    ctx.fillStyle = "rgba(11, 15, 23, 0.8)";
    ctx.fillRect(0, 0, this.width, this.height);

    const cardW = Math.min(460, this.width - 36);
    const cardH = 260;
    const cx = this.width / 2;
    const cy = this.height / 2;
    const x = cx - cardW / 2;
    const y = cy - cardH / 2;

    this._roundRect(ctx, x, y, cardW, cardH, 16);
    ctx.fillStyle = "#101726";
    ctx.fill();
    ctx.lineWidth = 1.75;
    ctx.strokeStyle = "#38bdf8";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#38bdf8";
    ctx.font = "700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText("HOW TO PLAY", cx, y + 22);

    const lines = [
      "• Drag or click Assembler & Presser to place them in any of the 4 slots.",
      "• Assembler → Presser (adjacent) gives 115% Direct Feed for Pressed Plates.",
      "• Place Presser before Assembler to output Component Modules directly.",
      "• In Level 2, dodge moving Hazard Blockers & keep conveyors clear.",
      "• Press [R] or click ↻ in the HUD anytime to restart the current level.",
    ];

    ctx.textAlign = "left";
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "12.5px system-ui, -apple-system, sans-serif";
    lines.forEach((line, idx) => {
      ctx.fillText(line, x + 24, y + 58 + idx * 30);
    });

    ctx.textAlign = "center";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText("Click anywhere to resume", cx, y + cardH - 28);

    ctx.restore();
  }

  _drawEndStateOverlay(ctx) {
    const isComplete = this.gameState === GAME_CONFIG.states.LEVEL_COMPLETE;
    const summary = this.levelSummary ?? {
      orderScore: this.orderManager.score,
      arrangementBonus: 0,
      optimizationBonus: 0,
      timeBonus: 0,
      timeLeft: this.timeRemaining,
      finalScore: this.orderManager.score,
      grade: isComplete ? "B" : "F",
      reason: "",
    };

    ctx.save();
    ctx.globalAlpha = Math.max(0.05, this._overlayAlpha);
    ctx.fillStyle = "rgba(11, 15, 23, 0.82)";
    ctx.fillRect(0, 0, this.width, this.height);

    const cardW = Math.min(460, this.width - 36);
    const cardH = 300;
    const cx = this.width / 2;
    const cy = this.height / 2;
    const x = cx - cardW / 2;
    const y = cy - cardH / 2;

    const accent = isComplete ? "#34d399" : "#f87171";

    this._roundRect(ctx, x, y, cardW, cardH, 16);
    ctx.fillStyle = "#101726";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = accent;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = accent;
    ctx.font = "700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    const hasNextLevel = this._levelIndex + 1 < GAME_CONFIG.levels.length;
    const headerBadge = isComplete
      ? `${this.isTraining ? "TRAINING COMPLETE" : hasNextLevel ? "SHIFT COMPLETE" : "FACTORY VICTORY"}  •  GRADE ${summary.grade}`
      : "SHIFT FAILED  •  TIME EXPIRED";
    ctx.fillText(headerBadge, cx, y + 22);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(this.levelName, cx, y + 44);

    ctx.fillStyle = isComplete ? "#fbbf24" : "#cbd5e1";
    ctx.font = "700 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(`FINAL SCORE: ${summary.finalScore}`, cx, y + 84);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    if (isComplete) {
      const breakdown = this.isTraining
        ? `Orders: ${summary.orderScore}  •  Arrange: +${summary.arrangementBonus}  •  Optimize: +${summary.optimizationBonus}`
        : `Orders: ${summary.orderScore}  •  Time Bonus: +${summary.timeBonus} (${summary.timeLeft}s left)`;
      ctx.fillText(breakdown, cx, y + 118);
    } else {
      ctx.fillStyle = "#fca5a5";
      ctx.fillText(
        `Completed ${this.orderManager.ordersCompleted}/${this.targetOrders} orders before time ran out`,
        cx,
        y + 118
      );
    }

    ctx.fillStyle = "#94a3b8";
    ctx.fillText(
      `Orders: ${this.orderManager.ordersCompleted}/${this.targetOrders}  •  Items: ${this.orderManager.totalCompletedQuantity}  •  Credits: $${this.credits}`,
      cx,
      y + 142
    );

    ctx.fillStyle = isComplete ? "#6ee7b7" : "#fbbf24";
    ctx.font = "12px system-ui, -apple-system, sans-serif";
    const feedback = isComplete
      ? summary.reason
      : "Tip: Dodge moving hazards early and keep Assembler → Presser adjacent!";
    ctx.fillText(feedback, cx, y + 174);

    const btnW = 165;
    const gap = 14;
    const btnH = 40;
    const btnY = y + cardH - 60;
    const leftX = cx - btnW - gap / 2;
    const rightX = cx + gap / 2;

    this._replayButtonRect = { x: leftX, y: btnY, w: btnW, h: btnH };
    this._nextButtonRect = { x: rightX, y: btnY, w: btnW, h: btnH };

    this._roundRect(ctx, leftX, btnY, btnW, btnH, 10);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = "#475569";
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.textBaseline = "middle";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(isComplete ? "Replay Level" : "Retry Level", leftX + btnW / 2, btnY + btnH / 2);

    this._roundRect(ctx, rightX, btnY, btnW, btnH, 10);
    ctx.fillStyle = isComplete ? "#34d399" : "#38bdf8";
    ctx.fill();

    ctx.fillStyle = "#062e24";
    ctx.font = "700 13px system-ui, -apple-system, sans-serif";
    const nextLabel =
      isComplete && hasNextLevel ? "Start Level 2 →" : "Back to Level 1";
    ctx.fillText(nextLabel, rightX + btnW / 2, btnY + btnH / 2);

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
