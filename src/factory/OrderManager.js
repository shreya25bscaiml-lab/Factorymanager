import { GAME_CONFIG } from "../config/gameConfig.js";

/**
 * Manages active orders, completed quantities, remaining requirements,
 * player score, and visual completion feedback animations.
 */
export class OrderManager {
  /**
   * @param {number} [level=1]
   * @param {object} [options]
   * @param {boolean} [options.noTimePressure=false]
   */
  constructor(level = 1, options = {}) {
    this.level = level;
    this.noTimePressure = Boolean(options.noTimePressure);
    this.score = 0;
    this.ordersCompleted = 0;
    this.totalCompletedQuantity = 0;
    this.scorePulse = 0;
    this._nextOrderId = 1;
    this._trainingSequenceIndex = 0;

    this.orders = [];
    this.completionEffects = [];

    // Seed initial active orders
    this._spawnOrder("component_module", 2, 40);
    this._spawnOrder("pressed_plate", 2, 50);
  }

  /**
   * Delivers 1 unit of itemId toward the earliest matching active order.
   * Returns `{ matched, orderCompleted, creditsEarned, pointsEarned }`.
   * @param {string} itemId
   * @returns {object}
   */
  deliverItem(itemId) {
    const order = this.orders.find(
      (o) => !o.isCompleted && o.itemId === itemId && o.delivered < o.quantity
    );

    if (!order) {
      const baseValue = GAME_CONFIG.orders.items[itemId]?.baseValue ?? 0;
      const smallScore = Math.round(baseValue * 0.25);
      this.score += smallScore;
      this.totalCompletedQuantity += 1;
      this.scorePulse = 0.4;
      return {
        matched: false,
        orderCompleted: false,
        creditsEarned: baseValue,
        pointsEarned: smallScore,
      };
    }

    order.delivered += 1;
    this.totalCompletedQuantity += 1;

    if (order.delivered >= order.quantity) {
      order.isCompleted = true;
      order.completedTimer = 1.1; // seconds to show completion flash

      const rushRatio = order.remaining / order.patience;
      const rushBonus = rushRatio > 0.5 ? GAME_CONFIG.orders.rushBonusMultiplier : 1.0;
      const creditsEarned = Math.round(order.reward * rushBonus);
      const pointsEarned = Math.round(creditsEarned * 1.5);

      this.score += pointsEarned;
      this.ordersCompleted += 1;
      this.scorePulse = 1.0;

      const itemCfg = GAME_CONFIG.orders.items[order.itemId];
      this.completionEffects.push({
        id: `fx-${order.id}`,
        title: "ORDER COMPLETE!",
        subtitle: `+${pointsEarned} PTS  •  +$${creditsEarned}`,
        color: itemCfg?.color ?? "#34d399",
        orderId: order.id,
        age: 0,
        duration: 1.6,
      });

      return {
        matched: true,
        orderCompleted: true,
        creditsEarned,
        pointsEarned,
      };
    }

    // Partial delivery points
    const stepPoints = 15;
    this.score += stepPoints;
    this.scorePulse = 0.45;

    return {
      matched: true,
      orderCompleted: false,
      creditsEarned: 0,
      pointsEarned: stepPoints,
    };
  }

  /**
   * Advances order timers, completion flash animations, and spawns replacements.
   * @param {number} dt
   */
  update(dt) {
    if (this.scorePulse > 0) {
      this.scorePulse = Math.max(0, this.scorePulse - dt * 2.2);
    }

    for (let i = this.orders.length - 1; i >= 0; i--) {
      const order = this.orders[i];

      if (order.isCompleted) {
        order.completedTimer -= dt;
        if (order.completedTimer <= 0) {
          this.orders.splice(i, 1);
          this._spawnNextOrder();
        }
        continue;
      }

      if (!this.noTimePressure) {
        order.remaining -= dt;
        if (order.remaining <= 0) {
          this.orders.splice(i, 1);
          this._spawnNextOrder();
        }
      }
    }

    while (this.orders.length < Math.min(2, GAME_CONFIG.orders.maxActiveOrders)) {
      this._spawnNextOrder();
    }

    for (let i = this.completionEffects.length - 1; i >= 0; i--) {
      const fx = this.completionEffects[i];
      fx.age += dt;
      if (fx.age >= fx.duration) {
        this.completionEffects.splice(i, 1);
      }
    }
  }

  /**
   * Returns total remaining items across all active incomplete orders.
   * @returns {number}
   */
  getTotalRemainingRequirement() {
    let remaining = 0;
    for (const order of this.orders) {
      if (!order.isCompleted) {
        remaining += Math.max(0, order.quantity - order.delivered);
      }
    }
    return remaining;
  }

  _spawnOrder(itemId, quantity, patience) {
    const itemCfg = GAME_CONFIG.orders.items[itemId];
    const reward = (itemCfg?.baseValue ?? 50) * quantity;

    this.orders.push({
      id: `ord-${this._nextOrderId++}`,
      itemId,
      quantity,
      delivered: 0,
      reward,
      patience,
      remaining: patience,
      isCompleted: false,
      completedTimer: 0,
    });
  }

  _spawnNextOrder() {
    if (this.noTimePressure) {
      // Training sequence alternates item types & quantities to introduce changing orders
      const trainingDeck = [
        { itemId: "pressed_plate", qty: 3, patience: 50 },
        { itemId: "component_module", qty: 2, patience: 40 },
        { itemId: "pressed_plate", qty: 2, patience: 50 },
        { itemId: "component_module", qty: 3, patience: 40 },
      ];
      const next = trainingDeck[this._trainingSequenceIndex % trainingDeck.length];
      this._trainingSequenceIndex += 1;
      this._spawnOrder(next.itemId, next.qty, next.patience);
      return;
    }

    const templates = GAME_CONFIG.orders.templates.filter(
      (t) => t.minLevel <= this.level
    );
    const pool = templates.length > 0 ? templates : GAME_CONFIG.orders.templates;
    const tpl = pool[Math.floor(Math.random() * pool.length)];
    const qty =
      tpl.minQty + Math.floor(Math.random() * (tpl.maxQty - tpl.minQty + 1));

    this._spawnOrder(tpl.itemId, qty, tpl.patienceSeconds);
  }
}
