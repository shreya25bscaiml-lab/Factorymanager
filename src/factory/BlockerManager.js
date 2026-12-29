import { GAME_CONFIG } from "../config/gameConfig.js";

/**
 * Manages moving hazard blockers that patrol across the 4 factory slots,
 * halting production on any occupied slot until the blocker moves or the
 * player relocates the machine to an open slot.
 */
export class BlockerManager {
  /**
   * @param {object} [options]
   * @param {boolean} [options.enabled=false]
   * @param {number} [options.moveInterval=7.0]
   * @param {number} [options.slotCount=4]
   */
  constructor(options = {}) {
    this.enabled = Boolean(options.enabled);
    this.moveInterval = options.moveInterval ?? 7.0;
    this.slotCount = options.slotCount ?? GAME_CONFIG.slots.count;

    this.activeSlotIndex = this.enabled ? 2 : null;
    this.blockerType = "JAM";
    this.moveTimer = this.moveInterval;
    this._direction = 1;
  }

  /**
   * Advances the moving blocker timer and shifts it across slots.
   * Returns `true` if the blocker changed slot this tick.
   * @param {number} dt
   * @returns {boolean}
   */
  update(dt) {
    if (!this.enabled || this.activeSlotIndex === null) return false;

    this.moveTimer -= dt;
    if (this.moveTimer > 0) return false;

    this.moveTimer = this.moveInterval;
    let next = this.activeSlotIndex + this._direction;
    if (next >= this.slotCount || next < 0) {
      this._direction *= -1;
      next = this.activeSlotIndex + this._direction;
    }
    this.activeSlotIndex = next;
    return true;
  }

  /**
   * Returns the blocker type key at `slotIndex`, or `null` if clear.
   * @param {number} slotIndex
   * @returns {string|null}
   */
  getBlockerAt(slotIndex) {
    if (!this.enabled) return null;
    return this.activeSlotIndex === slotIndex ? this.blockerType : null;
  }

  /**
   * Returns seconds remaining until the blocker moves to the next slot.
   * @returns {number}
   */
  getTimeUntilMove() {
    return Math.max(0, this.moveTimer);
  }

  /**
   * Returns the slot index the blocker will move into next.
   * @returns {number|null}
   */
  getNextSlotIndex() {
    if (!this.enabled || this.activeSlotIndex === null) return null;
    let next = this.activeSlotIndex + this._direction;
    if (next >= this.slotCount || next < 0) {
      next = this.activeSlotIndex - this._direction;
    }
    return next;
  }

  /**
   * Returns true during the telegraph window right before the blocker moves.
   * @param {number} [thresholdSeconds=2.2]
   * @returns {boolean}
   */
  isWarningActive(thresholdSeconds = 2.2) {
    return this.enabled && this.activeSlotIndex !== null && this.moveTimer <= thresholdSeconds;
  }
}
