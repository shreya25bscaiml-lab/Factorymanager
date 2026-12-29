import { GAME_CONFIG, MACHINE_TYPES } from "../config/gameConfig.js";

/**
 * Renders the 4 machine slots, distinct procedural visuals for
 * the Assembler and Presser, and drag-and-drop placement feedback.
 */
export class MachineRenderer {
  /**
   * Draws a single machine slot card with its status, machine visual,
   * progress bar, buffer indicators, and drag/drop feedback.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number, w: number, h: number }} rect
   * @param {object} slotState
   * @param {number} elapsed
   * @param {object} [uiState]
   * @param {boolean} [uiState.isHovered]
   * @param {boolean} [uiState.isSelected]
   * @param {boolean} [uiState.hasSelection]
   * @param {boolean} [uiState.isDragSource]
   * @param {boolean} [uiState.isDropTarget]
   * @param {string|null} [uiState.draggedMachineType]
   */
  static drawSlot(ctx, rect, slotState, elapsed, uiState = {}) {
    const {
      isHovered = false,
      isSelected = false,
      hasSelection = false,
      isDragSource = false,
      isDropTarget = false,
      draggedMachineType = null,
      incomingBlockerIn = null,
    } = uiState;

    const { x, y, w, h } = rect;
    const machineCfg = slotState.machineType
      ? GAME_CONFIG.machines[slotState.machineType]
      : null;
    const draggedCfg = draggedMachineType
      ? GAME_CONFIG.machines[draggedMachineType]
      : null;

    const isDraggingAny = draggedMachineType !== null;
    const isSwapTarget = isDropTarget && !isDragSource && Boolean(slotState.machineType);
    const isPlaceTarget = isDropTarget && !isDragSource && !slotState.machineType;

    ctx.save();

    // Card surface
    const radius = 12;
    MachineRenderer._roundRect(ctx, x, y, w, h, radius);
    if (!slotState.unlocked) {
      ctx.fillStyle = "#0e1420";
    } else if (isPlaceTarget || isSwapTarget) {
      ctx.fillStyle = "#19293f";
    } else if (isDragSource) {
      ctx.fillStyle = "#0d1422";
    } else if (isSelected) {
      ctx.fillStyle = "#1b2840";
    } else if (isHovered) {
      ctx.fillStyle = "#182235";
    } else {
      ctx.fillStyle = slotState.machineType ? "#131b2b" : "#0f1624";
    }
    ctx.fill();

    // Border with clear placement feedback
    ctx.lineWidth = isDropTarget || isSelected ? 2.5 : isHovered ? 2 : 1.25;
    if (!slotState.unlocked) {
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    } else if (isPlaceTarget || isSwapTarget) {
      ctx.strokeStyle = draggedCfg?.color ?? "#38bdf8";
    } else if (isDragSource) {
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    } else if (isSelected) {
      ctx.strokeStyle = machineCfg?.color ?? "#38bdf8";
    } else if (isDraggingAny && !slotState.machineType) {
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    } else if (!slotState.machineType && !isHovered && !hasSelection) {
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    } else if (slotState.blocker) {
      ctx.strokeStyle = GAME_CONFIG.blockers.types[slotState.blocker]?.color ?? "#f87171";
    } else if (isHovered) {
      ctx.strokeStyle = machineCfg?.color ?? "#38bdf8";
    } else {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Slot Header
    const headerH = 30;
    ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
    MachineRenderer._roundRectTop(ctx, x, y, w, headerH, radius);
    ctx.fill();

    ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = slotState.unlocked ? "#cbd5e1" : "#64748b";
    ctx.fillText(slotState.label.toUpperCase(), x + 12, y + headerH / 2);

    // Status pill on top-right
    ctx.textAlign = "right";
    if (!slotState.unlocked) {
      ctx.fillStyle = "#64748b";
      ctx.fillText("LOCKED", x + w - 12, y + headerH / 2);
    } else if (isDragSource) {
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("MOVING...", x + w - 12, y + headerH / 2);
    } else if (isSwapTarget) {
      ctx.fillStyle = draggedCfg?.color ?? "#38bdf8";
      ctx.fillText("SWAP", x + w - 12, y + headerH / 2);
    } else if (isPlaceTarget) {
      ctx.fillStyle = draggedCfg?.color ?? "#38bdf8";
      ctx.fillText("DROP HERE", x + w - 12, y + headerH / 2);
    } else if (isSelected) {
      ctx.fillStyle = machineCfg?.color ?? "#38bdf8";
      ctx.fillText("SELECTED", x + w - 12, y + headerH / 2);
    } else if (!slotState.machineType) {
      ctx.fillStyle = slotState.blocker
        ? "#f87171"
        : incomingBlockerIn !== null
          ? "#fbbf24"
          : hasSelection || isDraggingAny
            ? "#38bdf8"
            : "#64748b";
      ctx.fillText(
        slotState.blocker
          ? "HAZARD"
          : incomingBlockerIn !== null
            ? `INCOMING ${incomingBlockerIn.toFixed(1)}s`
            : hasSelection || isDraggingAny
              ? "AVAILABLE"
              : "EMPTY",
        x + w - 12,
        y + headerH / 2
      );
    } else {
      const label =
        incomingBlockerIn !== null
          ? `MOVE! ${incomingBlockerIn.toFixed(1)}s`
          : slotState.statusLabel || (slotState.active ? "RUN" : "IDLE");
      const statusColor =
        label.startsWith("MOVE!") || label === "DRAINING"
          ? "#fbbf24"
          : label === "BLOCKED" || label === "STARVED"
            ? "#f87171"
            : slotState.active
              ? "#34d399"
              : "#94a3b8";
      ctx.fillStyle = statusColor;
      ctx.fillText(label, x + w - 12, y + headerH / 2);
    }

    if (!slotState.unlocked) {
      MachineRenderer._drawLockedBody(ctx, x, y + headerH, w, h - headerH, slotState.unlockCost);
      ctx.restore();
      return;
    }

    if (!slotState.machineType) {
      MachineRenderer._drawEmptyBody(
        ctx,
        x,
        y + headerH,
        w,
        h - headerH,
        hasSelection || isDraggingAny,
        isPlaceTarget,
        draggedCfg?.color ?? "#38bdf8"
      );
      ctx.restore();
      return;
    }

    // Dim the slot contents while its machine is being dragged
    if (isDragSource) {
      ctx.globalAlpha = 0.28;
    }

    // Machine Visual Area
    const visualTop = y + headerH + 8;
    const footerH = 62;
    const visualH = Math.max(54, h - headerH - footerH - 12);
    const cx = x + w / 2;
    const cy = visualTop + visualH / 2;
    const scale = Math.min(w / 170, visualH / 120, 1.15);

    if (machineCfg) {
      MachineRenderer._drawMachineGraphic(
        ctx,
        slotState.machineType,
        cx,
        cy,
        scale,
        machineCfg.color,
        elapsed,
        slotState.active
      );
    }

    // Machine Name
    const infoY = y + h - footerH + 6;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(machineCfg.name, cx, infoY);

    // Progress Bar
    const barPad = 14;
    const barW = w - barPad * 2;
    const barH = 7;
    const barX = x + barPad;
    const barY = infoY + 22;

    MachineRenderer._roundRect(ctx, barX, barY, barW, barH, 4);
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fill();

    const progress = Math.max(0, Math.min(1, slotState.progress ?? 0));
    if (progress > 0) {
      MachineRenderer._roundRect(ctx, barX, barY, Math.max(6, barW * progress), barH, 4);
      ctx.fillStyle = machineCfg?.color ?? "#38bdf8";
      ctx.fill();
    }

    // Buffer Pips & Output Rate
    const pipY = barY + 14;
    ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(`IN:${slotState.inputCount ?? 0} OUT:${slotState.outputCount ?? 0}`, barX, pipY);

    ctx.textAlign = "right";
    ctx.fillStyle = slotState.ratePerMin > 0 ? "#38bdf8" : "#64748b";
    ctx.fillText(`${(slotState.ratePerMin ?? 0).toFixed(1)}/m`, barX + barW, pipY);

    if (slotState.blocker) {
      MachineRenderer._drawBlockerBanner(ctx, x, y + headerH, w, h - headerH);
    }

    ctx.restore();
  }

  static _drawBlockerBanner(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = "rgba(248, 113, 113, 0.14)";
    ctx.fillRect(x + 2, y, w - 4, h - 2);

    const bannerH = 22;
    const bannerY = y + h / 2 - bannerH / 2;
    ctx.fillStyle = "rgba(127, 29, 29, 0.92)";
    ctx.fillRect(x + 6, bannerY, w - 12, bannerH);
    ctx.strokeStyle = "#f87171";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 6, bannerY, w - 12, bannerH);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fecaca";
    ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText("HAZARD • MOVE MACHINE", x + w / 2, bannerY + bannerH / 2);
    ctx.restore();
  }

  /**
   * Draws a floating drag ghost of the machine following the pointer,
   * optionally showing the projected arrangement outcome.
   */
  static drawDragGhost(ctx, machineType, x, y, elapsed, isValidTarget, previewProd = null) {
    const machineCfg = GAME_CONFIG.machines[machineType];
    if (!machineCfg) return;

    ctx.save();
    ctx.translate(x, y);

    const cardW = 128;
    const cardH = previewProd ? 120 : 104;
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;

    MachineRenderer._roundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 12);
    ctx.fillStyle = "rgba(19, 27, 43, 0.94)";
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.lineWidth = 2;
    ctx.strokeStyle = isValidTarget ? machineCfg.color : "rgba(148, 163, 184, 0.5)";
    ctx.stroke();

    MachineRenderer._drawMachineGraphic(
      ctx,
      machineType,
      0,
      previewProd ? -14 : -8,
      0.82,
      machineCfg.color,
      elapsed,
      true
    );

    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 12px system-ui, -apple-system, sans-serif";
    ctx.fillText(machineCfg.name, 0, cardH / 2 - (previewProd ? 24 : 8));

    if (previewProd) {
      const badgeColor = previewProd.isChained
        ? previewProd.gapSlots === 0
          ? "#34d399"
          : "#38bdf8"
        : "#fbbf24";
      ctx.fillStyle = badgeColor;
      ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.fillText(
        `$${Math.round(previewProd.revenuePerMin)}/m • ${previewProd.isChained ? `${Math.round(previewProd.efficiency * 100)}%` : "STARVED"}`,
        0,
        cardH / 2 - 7
      );
    }

    ctx.restore();
  }

  static _drawEmptyBody(ctx, x, y, w, h, highlightAvailable, isDropTarget, accentColor) {
    const cx = x + w / 2;
    const cy = y + h / 2;

    ctx.save();
    ctx.strokeStyle = isDropTarget
      ? accentColor
      : highlightAvailable
        ? "rgba(56, 189, 248, 0.5)"
        : "rgba(148, 163, 184, 0.2)";
    ctx.lineWidth = isDropTarget ? 2 : 1.5;
    ctx.setLineDash([4, 4]);
    MachineRenderer._roundRect(ctx, cx - 34, cy - 28, 68, 44, 8);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = isDropTarget ? accentColor : highlightAvailable ? "#38bdf8" : "#475569";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 6);
    ctx.lineTo(cx + 8, cy - 6);
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx, cy + 2);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = isDropTarget ? accentColor : highlightAvailable ? "#7dd3fc" : "#64748b";
    ctx.font = "600 11px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      isDropTarget ? "Release to place" : highlightAvailable ? "Drop or click here" : "Available Slot",
      cx,
      cy + 26
    );
    ctx.restore();
  }

  static _drawLockedBody(ctx, x, y, w, h, unlockCost) {
    const cx = x + w / 2;
    const cy = y + h / 2 - 10;

    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy - 8, 10, Math.PI, 0);
    ctx.stroke();

    MachineRenderer._roundRect(ctx, cx - 14, cy - 4, 28, 22, 4);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 12px system-ui, -apple-system, sans-serif";
    ctx.fillText(`Unlock $${unlockCost}`, cx, cy + 28);
  }

  static _drawMachineGraphic(ctx, type, cx, cy, scale, accent, elapsed, active) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    MachineRenderer._roundRect(ctx, -46, -34, 92, 68, 10);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = accent;
    ctx.stroke();

    MachineRenderer._roundRect(ctx, -36, -24, 72, 48, 6);
    ctx.fillStyle = "#0f172a";
    ctx.fill();

    const spin = active ? elapsed * 2.4 : 0;

    if (type === MACHINE_TYPES.ASSEMBLER) {
      MachineRenderer._drawGear(ctx, -13, 2, 13, 6, spin, accent);
      MachineRenderer._drawGear(ctx, 13, 2, 10, 5, -spin * 1.2 + 0.3, "#e2e8f0");

      const armSwing = active ? Math.sin(elapsed * 4) * 3 : 0;
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-22, -22);
      ctx.lineTo(-10 + armSwing, -11);
      ctx.moveTo(22, -22);
      ctx.lineTo(10 - armSwing, -11);
      ctx.stroke();

      if (active && Math.sin(elapsed * 12) > 0.2) {
        ctx.fillStyle = "#6ee7b7";
        ctx.beginPath();
        ctx.arc(0, -10, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === MACHINE_TYPES.PRESSER) {
      const press = active ? Math.pow(0.5 + 0.5 * Math.sin(elapsed * 3.2), 2) * 12 : 0;

      ctx.fillStyle = "#475569";
      ctx.fillRect(-26, -20, 5, 40);
      ctx.fillRect(21, -20, 5, 40);

      ctx.fillStyle = "#64748b";
      ctx.fillRect(-20, 12, 40, 8);
      ctx.fillStyle = accent;
      ctx.fillRect(-12, 6, 24, 6);

      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(-4, -22, 8, 12 + press);
      ctx.fillStyle = accent;
      ctx.fillRect(-18, -10 + press, 36, 9);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-18, -10 + press, 36, 9);
    }

    ctx.fillStyle = active ? "#34d399" : "#475569";
    ctx.beginPath();
    ctx.arc(36, -26, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  static _drawGear(ctx, x, y, radius, teeth, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;

    ctx.beginPath();
    ctx.arc(0, 0, radius - 2, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(-2.5, -radius - 2, 5, 5);
      ctx.restore();
    }

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  static _roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  static _roundRectTop(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}
