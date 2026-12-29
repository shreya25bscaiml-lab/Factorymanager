import { GAME_CONFIG } from "../config/gameConfig.js";

/**
 * Renders the Order Display panel, individual order cards with completed/remaining
 * quantities, and clear visual feedback whenever an order is completed.
 */
export class OrderPanelRenderer {
  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number, w: number, h: number }} rect
   * @param {import("./OrderManager.js").OrderManager} orderManager
   */
  static drawPanel(ctx, rect, orderManager) {
    const { x, y, w, h } = rect;
    const orders = orderManager.orders;
    const remainingTotal = orderManager.getTotalRemainingRequirement();

    ctx.save();

    // Panel container
    OrderPanelRenderer._roundRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = "#101726";
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle =
      orderManager.scorePulse > 0.2
        ? `rgba(52, 211, 153, ${Math.min(0.85, orderManager.scorePulse).toFixed(2)})`
        : "rgba(148, 163, 184, 0.2)";
    ctx.stroke();

    // Panel Header
    const pad = 16;
    ctx.font = "700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("ACTIVE ORDERS", x + pad, y + pad);

    ctx.textAlign = "right";
    ctx.fillStyle = "#38bdf8";
    ctx.fillText(
      `REM: ${remainingTotal}  •  ${orders.length}/${GAME_CONFIG.orders.maxActiveOrders}`,
      x + w - pad,
      y + pad
    );

    // Divider
    const headerBottom = y + 42;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.beginPath();
    ctx.moveTo(x + pad, headerBottom);
    ctx.lineTo(x + w - pad, headerBottom);
    ctx.stroke();

    // Order Cards
    const listTop = headerBottom + 12;
    const listHeight = Math.max(60, h - (listTop - y) - pad);
    const maxOrders = GAME_CONFIG.orders.maxActiveOrders;
    const cardGap = 10;
    const cardH = Math.min(122, Math.floor((listHeight - cardGap * (maxOrders - 1)) / maxOrders));
    const cardW = w - pad * 2;

    if (orders.length === 0) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#64748b";
      ctx.font = "13px system-ui, -apple-system, sans-serif";
      ctx.fillText("Awaiting incoming orders...", x + w / 2, listTop + listHeight / 2);
      ctx.restore();
      return;
    }

    const cardRects = new Map();
    orders.slice(0, maxOrders).forEach((order, idx) => {
      const cardY = listTop + idx * (cardH + cardGap);
      const cardRect = { x: x + pad, y: cardY, w: cardW, h: cardH };
      cardRects.set(order.id, cardRect);
      OrderPanelRenderer._drawOrderCard(ctx, cardRect, order, orderManager.noTimePressure);
    });

    // Floating completion popups
    for (const fx of orderManager.completionEffects) {
      const progress = Math.min(1, fx.age / fx.duration);
      const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
      const anchor = cardRects.get(fx.orderId);
      const fxX = x + w / 2;
      const baseY = anchor ? anchor.y + anchor.h * 0.4 : listTop + 40;
      const fxY = baseY - progress * 28;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);

      const pillW = Math.min(cardW, 210);
      const pillH = 44;
      OrderPanelRenderer._roundRect(ctx, fxX - pillW / 2, fxY - pillH / 2, pillW, pillH, 10);
      ctx.fillStyle = "#064e3b";
      ctx.fill();
      ctx.lineWidth = 1.75;
      ctx.strokeStyle = "#34d399";
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#ecfdf5";
      ctx.font = "700 12px system-ui, -apple-system, sans-serif";
      ctx.fillText(fx.title, fxX, fxY - 14);

      ctx.fillStyle = "#6ee7b7";
      ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.fillText(fx.subtitle, fxX, fxY + 3);

      ctx.restore();
    }

    ctx.restore();
  }

  static _drawOrderCard(ctx, rect, order, noTimePressure = false) {
    const { x, y, w, h } = rect;
    const itemCfg = GAME_CONFIG.orders.items[order.itemId];
    const color = itemCfg?.color ?? "#38bdf8";
    const label = itemCfg?.label ?? order.itemId;
    const remainingQty = Math.max(0, order.quantity - order.delivered);

    OrderPanelRenderer._roundRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = order.isCompleted ? "#0f2e26" : "#162033";
    ctx.fill();
    ctx.lineWidth = order.isCompleted ? 2 : 1;
    ctx.strokeStyle = order.isCompleted ? "#34d399" : "rgba(148, 163, 184, 0.18)";
    ctx.stroke();

    // Left color accent bar
    OrderPanelRenderer._roundRect(ctx, x, y, 5, h, 3);
    ctx.fillStyle = order.isCompleted ? "#34d399" : color;
    ctx.fill();

    const innerX = x + 16;
    const innerW = w - 28;

    // Item Title & Payout
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(order.waveLabel ? `${label}` : label, innerX, y + 11);

    if (order.waveLabel && h >= 100) {
      ctx.fillStyle = "#64748b";
      ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.fillText(order.waveLabel.toUpperCase(), innerX, y + 64);
    }

    ctx.textAlign = "right";
    ctx.fillStyle = "#34d399";
    ctx.font = "700 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(order.isCompleted ? "COMPLETE!" : `+$${order.reward}`, innerX + innerW, y + 11);

    // Completed vs Remaining Quantities
    ctx.textAlign = "left";
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(`Done: ${order.delivered}/${order.quantity}  •  Left: ${remainingQty}`, innerX, y + 32);

    // Quantity Delivery Progress Bar
    const qtyRatio = Math.max(0, Math.min(1, order.delivered / order.quantity));
    const qtyBarY = y + 51;
    OrderPanelRenderer._roundRect(ctx, innerX, qtyBarY, innerW, 5, 3);
    ctx.fillStyle = "#0b0f17";
    ctx.fill();
    if (qtyRatio > 0) {
      OrderPanelRenderer._roundRect(ctx, innerX, qtyBarY, Math.max(6, innerW * qtyRatio), 5, 3);
      ctx.fillStyle = order.isCompleted ? "#34d399" : color;
      ctx.fill();
    }

    // Patience timer bar
    const ratio = Math.max(0, Math.min(1, order.remaining / order.patience));
    const barY = y + h - 16;
    const barH = 5;

    OrderPanelRenderer._roundRect(ctx, innerX, barY, innerW, barH, 3);
    ctx.fillStyle = "#0b0f17";
    ctx.fill();

    const timerColor =
      order.isCompleted
        ? "#34d399"
        : noTimePressure
          ? "#38bdf8"
          : ratio > 0.5
            ? "#34d399"
            : ratio > 0.25
              ? "#fbbf24"
              : "#f87171";

    if (noTimePressure && !order.isCompleted) {
      OrderPanelRenderer._roundRect(ctx, innerX, barY, innerW, barH, 3);
      ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
      ctx.fill();
    } else if (ratio > 0 && !order.isCompleted) {
      OrderPanelRenderer._roundRect(ctx, innerX, barY, Math.max(6, innerW * ratio), barH, 3);
      ctx.fillStyle = timerColor;
      ctx.fill();
    }

    ctx.textAlign = "right";
    ctx.fillStyle = timerColor;
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(
      order.isCompleted ? "✓" : noTimePressure ? "NO LIMIT" : `${Math.ceil(order.remaining)}s`,
      innerX + innerW,
      y + 32
    );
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
}
