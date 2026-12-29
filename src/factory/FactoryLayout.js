import { GAME_CONFIG } from "../config/gameConfig.js";

/**
 * Computes responsive single-screen bounding boxes for the factory layout:
 * - Top HUD bar
 * - Production area (with conveyor track and 4 machine slots)
 * - Order display panel
 */
export class FactoryLayout {
  /**
   * @param {number} width Viewport width in CSS pixels.
   * @param {number} height Viewport height in CSS pixels.
   * @returns {object} Computed layout rectangles.
   */
  static compute(width, height) {
    const pad = Math.max(12, Math.min(GAME_CONFIG.canvas.padding, Math.round(width * 0.02)));
    const gap = Math.max(12, Math.round(pad * 0.75));
    const hudHeight = Math.min(GAME_CONFIG.canvas.hudHeight, Math.max(48, Math.round(height * 0.09)));

    const hud = {
      x: pad,
      y: pad,
      w: Math.max(200, width - pad * 2),
      h: hudHeight,
    };

    const bodyTop = hud.y + hud.h + gap;
    const bodyHeight = Math.max(200, height - bodyTop - pad);
    const bodyWidth = hud.w;

    const isPortrait = width < 820;

    let productionArea;
    let orderPanel;

    if (isPortrait) {
      const orderHeight = Math.max(150, Math.round(bodyHeight * 0.34));
      const prodHeight = Math.max(180, bodyHeight - orderHeight - gap);

      productionArea = {
        x: pad,
        y: bodyTop,
        w: bodyWidth,
        h: prodHeight,
      };

      orderPanel = {
        x: pad,
        y: bodyTop + prodHeight + gap,
        w: bodyWidth,
        h: orderHeight,
      };
    } else {
      const orderWidth = Math.max(250, Math.min(340, Math.round(bodyWidth * 0.27)));
      const prodWidth = Math.max(360, bodyWidth - orderWidth - gap);

      productionArea = {
        x: pad,
        y: bodyTop,
        w: prodWidth,
        h: bodyHeight,
      };

      orderPanel = {
        x: pad + prodWidth + gap,
        y: bodyTop,
        w: orderWidth,
        h: bodyHeight,
      };
    }

    const slots = FactoryLayout._computeSlots(productionArea, isPortrait);
    const conveyor = FactoryLayout._computeConveyor(productionArea, slots);

    return {
      width,
      height,
      pad,
      gap,
      isPortrait,
      hud,
      productionArea,
      orderPanel,
      conveyor,
      slots,
    };
  }

  static _computeSlots(area, isPortrait) {
    const count = GAME_CONFIG.slots.count; // 4
    const innerPad = Math.max(14, Math.round(area.w * 0.025));
    const headerHeight = 44;
    const footerHint = 28;

    const contentX = area.x + innerPad;
    const contentY = area.y + headerHeight + 8;
    const contentW = Math.max(120, area.w - innerPad * 2);
    const contentH = Math.max(100, area.h - headerHeight - footerHint - 16);

    const slotGap = Math.max(10, Math.min(GAME_CONFIG.slots.gap, Math.round(contentW * 0.025)));

    // Use 2x2 grid on very narrow screens, 4-column row otherwise.
    const useGrid = isPortrait && area.w < 580;

    if (useGrid) {
      const cols = 2;
      const rows = 2;
      const slotW = Math.floor((contentW - slotGap) / cols);
      const slotH = Math.floor((contentH - slotGap) / rows);

      return Array.from({ length: count }, (_, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        return {
          index: i,
          x: contentX + col * (slotW + slotGap),
          y: contentY + row * (slotH + slotGap),
          w: slotW,
          h: slotH,
        };
      });
    }

    const slotW = Math.floor((contentW - slotGap * (count - 1)) / count);
    const maxSlotH = Math.min(contentH, Math.max(190, Math.round(slotW * 1.45)));
    const slotY = contentY + Math.floor((contentH - maxSlotH) / 2);

    return Array.from({ length: count }, (_, i) => ({
      index: i,
      x: contentX + i * (slotW + slotGap),
      y: slotY,
      w: slotW,
      h: maxSlotH,
    }));
  }

  static _computeConveyor(area, slots) {
    if (slots.length < 2) return null;
    const first = slots[0];
    const last = slots[slots.length - 1];
    const sameRow = Math.abs(first.y - last.y) < 10;

    if (!sameRow) {
      return {
        mode: "grid",
        y: area.y + area.h * 0.5,
        x1: area.x + 16,
        x2: area.x + area.w - 16,
      };
    }

    return {
      mode: "row",
      y: Math.round(first.y + first.h * 0.48),
      x1: Math.round(first.x + first.w * 0.5),
      x2: Math.round(last.x + last.w * 0.5),
    };
  }
}
