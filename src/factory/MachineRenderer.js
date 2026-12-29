import { GAME_CONFIG, MACHINE_TYPES } from "../config/gameConfig.js";

/**
 * Renders the 4 machine slots and distinct procedural machine visuals.
 */
export class MachineRenderer {
  /**
   * Draws a single machine slot card with its status, machine visual,
   * progress bar, and input/output buffer indicators.
   */
  static drawSlot(ctx, rect, slotState, elapsed, isHovered) {
    const { x, y, w, h } = rect;
    const machineCfg = slotState.machineType
      ? GAME_CONFIG.machines[slotState.machineType]
      : null;

    ctx.save();

    // Card surface
    const radius = 12;
    MachineRenderer._roundRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = slotState.unlocked
      ? isHovered
        ? "#182235"
        : "#131b2b"
      : "#0e1420";
    ctx.fill();

    // Border with clear state hierarchy
    ctx.lineWidth = isHovered ? 2 : 1.25;
    if (!slotState.unlocked) {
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
    } else {
      const statusColor = slotState.active ? "#34d399" : "#94a3b8";
      ctx.fillStyle = statusColor;
      ctx.fillText(slotState.active ? "RUN" : "IDLE", x + w - 12, y + headerH / 2);
    }

    if (!slotState.unlocked) {
      MachineRenderer._drawLockedBody(ctx, x, y + headerH, w, h - headerH, slotState.unlockCost);
      ctx.restore();
      return;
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

    // Machine Name & Level
    const infoY = y + h - footerH + 6;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(machineCfg ? machineCfg.name : "Empty Slot", cx, infoY);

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

    // Buffer Pips (Input / Output)
    const pipY = barY + 14;
    ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(`IN:${slotState.inputCount ?? 0}`, barX, pipY);

    ctx.textAlign = "right";
    ctx.fillText(`OUT:${slotState.outputCount ?? 0}`, barX + barW, pipY);

    ctx.restore();
  }

  static _drawLockedBody(ctx, x, y, w, h, unlockCost) {
    const cx = x + w / 2;
    const cy = y + h / 2 - 10;

    // Padlock icon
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

    // Base chassis
    MachineRenderer._roundRect(ctx, -46, -34, 92, 68, 10);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = accent;
    ctx.stroke();

    // Inner recess
    MachineRenderer._roundRect(ctx, -36, -24, 72, 48, 6);
    ctx.fillStyle = "#0f172a";
    ctx.fill();

    const spin = active ? elapsed * 2.4 : 0;

    if (type === MACHINE_TYPES.EXTRACTOR) {
      // Drill / Hopper
      const bob = active ? Math.sin(elapsed * 6) * 2.5 : 0;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-18, -16);
      ctx.lineTo(18, -16);
      ctx.lineTo(8, 2 + bob);
      ctx.lineTo(-8, 2 + bob);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.moveTo(-6, 2 + bob);
      ctx.lineTo(6, 2 + bob);
      ctx.lineTo(0, 18 + bob);
      ctx.closePath();
      ctx.fill();
    } else if (type === MACHINE_TYPES.PROCESSOR) {
      // Glowing Refinery Core + Vents
      const glow = active ? 0.55 + 0.35 * Math.sin(elapsed * 4) : 0.3;
      ctx.fillStyle = accent;
      ctx.globalAlpha = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(-26, -12, 6, 24);
      ctx.fillRect(20, -12, 6, 24);
    } else if (type === MACHINE_TYPES.ASSEMBLER) {
      // Dual Interlocking Gears
      MachineRenderer._drawGear(ctx, -12, 0, 13, 6, spin, accent);
      MachineRenderer._drawGear(ctx, 13, 0, 10, 5, -spin * 1.2 + 0.3, "#e2e8f0");
    } else if (type === MACHINE_TYPES.PACKAGER) {
      // Crate + Press Stamp
      const press = active ? Math.abs(Math.sin(elapsed * 3.2)) * 8 : 0;
      ctx.fillStyle = accent;
      ctx.fillRect(-14, 0, 28, 18);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-14, 0, 28, 18);

      // Stamp head
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(-18, -18 + press, 36, 7);
      ctx.fillRect(-3, -24, 6, 6 + press);
    }

    // Status LED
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
