import { GAME_CONFIG } from "../config/gameConfig.js";

/**
 * Renders the Order Display panel and individual order cards
 * with clear visual hierarchy (item badge, quantity, payout, patience timer).
 */
export class OrderPanelRenderer {
  static drawPanel(ctx, rect, orders) {
    const { x, y, w, h } = rect;
    ctx.save();

    // Panel container
    OrderPanelRenderer._roundRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = "#101726";
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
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
      `${orders.length} / ${GAME_CONFIG.orders.maxActiveOrders}`,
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
    const cardH = Math.min(110, Math.floor((listHeight - cardGap * (maxOrders - 1)) / maxOrders));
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

    orders.slice(0, maxOrders).forEach((order, idx) => {
      const cardY = listTop + idx * (cardH + cardGap);
      OrderPanelRenderer._drawOrderCard(ctx, x + pad, cardY, cardW, cardH, order);
    });

    ctx.restore();
  }

  static _drawOrderCard(ctx, x, y, w, h, order) {
    const itemCfg = GAME_CONFIG.orders.items[order.itemId];
    const color = itemCfg?.color ?? "#38bdf8";
    const label = itemCfg?.label ?? order.itemId;

    OrderPanelRenderer._roundRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = "#162033";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
    ctx.stroke();

    // Left color accent bar
    OrderPanelRenderer._roundRect(ctx, x, y, 5, h, 3);
    ctx.fillStyle = color;
    ctx.fill();

    const innerX = x + 16;
    const innerW = w - 28;

    // Item Title & Payout
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(label, innerX, y + 12);

    ctx.textAlign = "right";
    ctx.fillStyle = "#34d399";
    ctx.font = "700 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(`+$${order.reward}`, innerX + innerW, y + 12);

    // Quantity progress
    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(`Qty: ${order.delivered} / ${order.quantity}`, innerX, y + 34);

    // Patience timer bar
    const ratio = Math.max(0, Math.min(1, order.remaining / order.patience));
    const barY = y + h - 18;
    const barH = 6;

    OrderPanelRenderer._roundRect(ctx, innerX, barY, innerW, barH, 3);
    ctx.fillStyle = "#0b0f17";
    ctx.fill();

    const timerColor =
      ratio > 0.5 ? "#34d399" : ratio > 0.25 ? "#fbbf24" : "#f87171";

    if (ratio > 0) {
      OrderPanelRenderer._roundRect(ctx, innerX, barY, Math.max(6, innerW * ratio), barH, 3);
      ctx.fillStyle = timerColor;
      ctx.fill();
    }

    ctx.textAlign = "right";
    ctx.fillStyle = timerColor;
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(`${Math.ceil(order.remaining)}s`, innerX + innerW, y + 34);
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
