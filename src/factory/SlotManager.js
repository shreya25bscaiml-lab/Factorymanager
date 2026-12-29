import { GAME_CONFIG, MACHINE_TYPES } from "../config/gameConfig.js";
import { ProductionCalculator } from "./ProductionCalculator.js";

/**
 * Manages the four factory slots and enforces the invariant that
 * exactly one Assembler and one Presser exist and can occupy any slot.
 */
export class SlotManager {
  constructor() {
    this.slots = GAME_CONFIG.slots.slots.map((slotCfg) => ({
      index: slotCfg.index,
      id: slotCfg.id,
      label: slotCfg.label,
      unlocked: true,
      unlockCost: 0,
      machineType: null,
      active: false,
      statusLabel: "EMPTY",
      cycleTime: 0,
      ratePerMin: 0,
      progress: 0,
      inputCount: 0,
      outputCount: 0,
      blocker: null,
    }));

    this.selectedSlotIndex = null;
    this.production = null;
    this.previousProduction = null;
    this.lastComparison = null;

    // Place exactly one Assembler and one Presser initially
    this.assignMachine(MACHINE_TYPES.ASSEMBLER, 0);
    this.assignMachine(MACHINE_TYPES.PRESSER, 1);
    this.recalculateProduction(false);
  }

  /**
   * Places a machine type into targetSlotIndex, moving it from any existing
   * slot so there is never more than one instance of each machine type.
   * If targetSlotIndex holds another machine, they swap slots.
   * @param {string} machineType
   * @param {number} targetSlotIndex
   * @returns {boolean}
   */
  assignMachine(machineType, targetSlotIndex) {
    if (
      machineType !== MACHINE_TYPES.ASSEMBLER &&
      machineType !== MACHINE_TYPES.PRESSER
    ) {
      return false;
    }

    const target = this.slots[targetSlotIndex];
    if (!target || !target.unlocked) return false;

    const currentIndex = this.slots.findIndex((s) => s.machineType === machineType);
    if (currentIndex === targetSlotIndex) return true;

    if (currentIndex !== -1) {
      // Move or swap with target slot
      this.moveOrSwap(currentIndex, targetSlotIndex);
      return true;
    }

    // Initial placement when not yet on the floor
    target.machineType = machineType;
    target.active = true;
    target.progress = 0;
    target.inputCount = 0;
    target.outputCount = 0;
    this.recalculateProduction();
    return true;
  }

  /**
   * Moves the machine from fromIndex to toIndex, swapping if toIndex is occupied.
   * Immediately recalculates production rules for the new arrangement.
   * @param {number} fromIndex
   * @param {number} toIndex
   * @returns {boolean}
   */
  moveOrSwap(fromIndex, toIndex) {
    if (fromIndex === toIndex) return false;
    const fromSlot = this.slots[fromIndex];
    const toSlot = this.slots[toIndex];
    if (!fromSlot || !toSlot || !fromSlot.machineType) return false;

    const fields = ["machineType", "active", "progress", "inputCount", "outputCount"];
    for (const key of fields) {
      const tmp = fromSlot[key];
      fromSlot[key] = toSlot[key];
      toSlot[key] = tmp;
    }

    this.recalculateProduction(true);
    return true;
  }

  /**
   * Synchronizes slot blocker flags from a BlockerManager and recalculates production.
   * @param {import("./BlockerManager.js").BlockerManager} blockerManager
   */
  syncBlockers(blockerManager) {
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].blocker = blockerManager.getBlockerAt(i);
    }
    this.recalculateProduction(false);
  }

  /**
   * Simulates moving/swapping fromIndex and toIndex without mutating state,
   * returning the projected ProductionCalculator evaluation for live drag preview.
   * @param {number} fromIndex
   * @param {number} toIndex
   * @returns {object|null}
   */
  previewMoveOrSwap(fromIndex, toIndex) {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return null;
    if (!this.slots[fromIndex]?.machineType || !this.slots[toIndex]) return null;

    const simulated = this.slots.map((s) => ({ ...s }));
    const tmpType = simulated[fromIndex].machineType;
    const tmpIn = simulated[fromIndex].inputCount;
    simulated[fromIndex].machineType = simulated[toIndex].machineType;
    simulated[fromIndex].inputCount = simulated[toIndex].inputCount;
    simulated[toIndex].machineType = tmpType;
    simulated[toIndex].inputCount = tmpIn;

    return ProductionCalculator.evaluate(simulated);
  }

  /**
   * Re-evaluates production rates, chaining, and slot statuses
   * based on the current machine arrangement.
   * @param {boolean} [recordComparison=false]
   * @returns {object}
   */
  recalculateProduction(recordComparison = false) {
    if (recordComparison && this.production) {
      this.previousProduction = this.production;
    }

    this.production = ProductionCalculator.evaluate(this.slots);

    if (recordComparison && this.previousProduction) {
      const revenueDelta = Math.round(
        this.production.revenuePerMin - this.previousProduction.revenuePerMin
      );
      this.lastComparison = {
        revenueDelta,
        prevLabel: this.previousProduction.arrangementLabel,
        nextLabel: this.production.arrangementLabel,
      };
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      const metrics = this.production.perSlot[i];
      slot.active = metrics.active;
      slot.statusLabel = metrics.status;
      slot.cycleTime = metrics.cycleTime;
      slot.ratePerMin = metrics.ratePerMin;
    }

    return this.production;
  }

  /**
   * Handles a user click on a slot:
   * - Clicking an occupied slot selects it (or deselects if already selected).
   * - Clicking another slot while one is selected moves/swaps the machine there.
   * @param {number} slotIndex
   */
  handleSlotClick(slotIndex) {
    const clicked = this.slots[slotIndex];
    if (!clicked || !clicked.unlocked) return;

    if (this.selectedSlotIndex === null) {
      if (clicked.machineType) {
        this.selectedSlotIndex = slotIndex;
      }
      return;
    }

    if (this.selectedSlotIndex === slotIndex) {
      this.selectedSlotIndex = null;
      return;
    }

    this.moveOrSwap(this.selectedSlotIndex, slotIndex);
    this.selectedSlotIndex = null;
  }

  /**
   * Returns counts of each machine type currently occupying slots.
   */
  getMachineCounts() {
    let assembler = 0;
    let presser = 0;
    for (const slot of this.slots) {
      if (slot.machineType === MACHINE_TYPES.ASSEMBLER) assembler += 1;
      if (slot.machineType === MACHINE_TYPES.PRESSER) presser += 1;
    }
    return { assembler, presser };
  }
}
