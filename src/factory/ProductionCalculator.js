import { GAME_CONFIG, MACHINE_TYPES } from "../config/gameConfig.js";

/**
 * Computes factory production rates, pipeline chaining, and efficiency
 * based on the current placement and arrangement of machines across the 4 slots.
 *
 * Conveyor flows left-to-right (Slot 0 -> Slot 1 -> Slot 2 -> Slot 3):
 * - Assembler produces `component_module` (no input required).
 * - Presser requires `component_module` from an upstream Assembler to produce `pressed_plate`.
 * - Closer placement between Assembler -> Presser yields higher pipeline efficiency.
 * - Placing Presser upstream of Assembler starves the Presser of input.
 */
export class ProductionCalculator {
  /**
   * @param {Array<object>} slots
   * @returns {object} Computed production summary and per-slot metrics.
   */
  static evaluate(slots) {
    const assemblerIndex = slots.findIndex((s) => s.machineType === MACHINE_TYPES.ASSEMBLER);
    const presserIndex = slots.findIndex((s) => s.machineType === MACHINE_TYPES.PRESSER);

    const assemblerBlocked = assemblerIndex !== -1 && Boolean(slots[assemblerIndex].blocker);
    const presserBlocked = presserIndex !== -1 && Boolean(slots[presserIndex].blocker);
    const conveyorObstructed =
      assemblerIndex !== -1 &&
      presserIndex !== -1 &&
      assemblerIndex < presserIndex &&
      slots.some((s, idx) => idx > assemblerIndex && idx < presserIndex && Boolean(s.blocker));

    const assemblerCfg = GAME_CONFIG.machines[MACHINE_TYPES.ASSEMBLER];
    const presserCfg = GAME_CONFIG.machines[MACHINE_TYPES.PRESSER];

    const isChained =
      !assemblerBlocked &&
      !presserBlocked &&
      !conveyorObstructed &&
      assemblerIndex !== -1 &&
      presserIndex !== -1 &&
      assemblerIndex < presserIndex;
    const gapSlots = isChained ? presserIndex - assemblerIndex - 1 : 0;

    let efficiency = 1.0;
    let arrangementLabel = "INDEPENDENT";

    if (assemblerBlocked && presserBlocked) {
      arrangementLabel = "ALL MACHINES BLOCKED";
    } else if (assemblerBlocked) {
      arrangementLabel = "ASSEMBLER BLOCKED";
    } else if (presserBlocked) {
      arrangementLabel = "PRESSER BLOCKED";
    } else if (conveyorObstructed) {
      arrangementLabel = "CONVEYOR OBSTRUCTED";
    } else if (isChained) {
      if (gapSlots === 0) {
        efficiency = 1.15;
        arrangementLabel = "DIRECT FEED (115%)";
      } else if (gapSlots === 1) {
        efficiency = 0.9;
        arrangementLabel = "1-SLOT GAP (90%)";
      } else {
        efficiency = 0.75;
        arrangementLabel = "2-SLOT GAP (75%)";
      }
    } else if (assemblerIndex !== -1 && presserIndex !== -1 && presserIndex < assemblerIndex) {
      efficiency = 1.0;
      arrangementLabel = "REVERSED (PRESSER STARVED)";
    }

    const assemblerBaseTime = assemblerCfg.baseCycleTime;
    const presserBaseTime = presserCfg.baseCycleTime;

    const assemblerCycleTime =
      assemblerIndex !== -1 && !assemblerBlocked
        ? assemblerBaseTime / (isChained ? efficiency : 1.0)
        : Infinity;
    const assemblerRatePerMin =
      assemblerIndex !== -1 && !assemblerBlocked ? 60 / assemblerCycleTime : 0;

    const presserCycleTime =
      isChained && !presserBlocked ? presserBaseTime / efficiency : Infinity;
    const presserMaxRatePerMin =
      isChained && !presserBlocked ? 60 / presserCycleTime : 0;
    const presserRatePerMin =
      isChained && !presserBlocked
        ? Math.min(assemblerRatePerMin, presserMaxRatePerMin)
        : 0;

    const componentModulesPerMin = isChained
      ? Math.max(0, assemblerRatePerMin - presserRatePerMin)
      : assemblerRatePerMin;
    const pressedPlatesPerMin = presserRatePerMin;

    const moduleValue = GAME_CONFIG.orders.items.component_module.baseValue;
    const plateValue = GAME_CONFIG.orders.items.pressed_plate.baseValue;
    const revenuePerMin =
      componentModulesPerMin * moduleValue + pressedPlatesPerMin * plateValue;

    const perSlot = slots.map((slot, idx) => {
      if (!slot.machineType) {
        return {
          slotIndex: idx,
          active: false,
          status: slot.blocker ? "BLOCKED" : "EMPTY",
          cycleTime: 0,
          ratePerMin: 0,
          efficiency: 0,
        };
      }

      if (slot.blocker) {
        return {
          slotIndex: idx,
          active: false,
          status: "BLOCKED",
          cycleTime: 0,
          ratePerMin: 0,
          efficiency: 0,
        };
      }

      if (slot.machineType === MACHINE_TYPES.ASSEMBLER) {
        return {
          slotIndex: idx,
          active: true,
          status: isChained ? "FEEDING" : "RUN",
          cycleTime: assemblerCycleTime,
          ratePerMin: assemblerRatePerMin,
          efficiency: isChained ? efficiency : 1.0,
        };
      }

      if (slot.machineType === MACHINE_TYPES.PRESSER) {
        const canRun = isChained || slot.inputCount > 0;
        return {
          slotIndex: idx,
          active: canRun,
          status: isChained ? "CHAINED" : slot.inputCount > 0 ? "DRAINING" : "STARVED",
          cycleTime: isChained ? presserCycleTime : presserBaseTime,
          ratePerMin: presserRatePerMin,
          efficiency: isChained ? efficiency : 0,
        };
      }

      return {
        slotIndex: idx,
        active: false,
        status: "IDLE",
        cycleTime: 0,
        ratePerMin: 0,
        efficiency: 0,
      };
    });

    return {
      assemblerIndex,
      presserIndex,
      isChained,
      gapSlots,
      efficiency,
      arrangementLabel,
      componentModulesPerMin,
      pressedPlatesPerMin,
      revenuePerMin,
      perSlot,
    };
  }
}
