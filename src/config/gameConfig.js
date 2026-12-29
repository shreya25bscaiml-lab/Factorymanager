/**
 * Centralized configuration for the Factory Manager HTML5 Canvas game.
 * Covers canvas dimensions, machine settings, four-slot layout,
 * production rules, order data, level rules, blockers, and game states.
 */

function deepFreeze(obj) {
  if (obj === null || typeof obj !== "object") {
    return obj;
  }
  Object.freeze(obj);
  for (const key of Object.keys(obj)) {
    deepFreeze(obj[key]);
  }
  return obj;
}

export const GAME_STATES = deepFreeze({
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  GAME_OVER: "GAME_OVER",
});

export const CANVAS_CONFIG = deepFreeze({
  logicalWidth: 1280,
  logicalHeight: 720,
  minWidth: 320,
  minHeight: 480,
  maxDpr: 2,
  padding: 24,
  gridSize: 48,
  backgroundColor: "#0b0f17",
  hudHeight: 64,
});

export const MACHINE_TYPES = deepFreeze({
  ASSEMBLER: "assembler",
  PRESSER: "presser",
});

export const MACHINES_CONFIG = deepFreeze({
  [MACHINE_TYPES.ASSEMBLER]: {
    id: MACHINE_TYPES.ASSEMBLER,
    name: "Assembler",
    maxCount: 1,
    cost: 200,
    baseCycleTime: 3.0, // seconds
    upgradeCostBase: 160,
    upgradeSpeedMultiplier: 0.85,
    maxLevel: 5,
    width: 140,
    height: 110,
    color: "#34d399",
  },
  [MACHINE_TYPES.PRESSER]: {
    id: MACHINE_TYPES.PRESSER,
    name: "Presser",
    maxCount: 1,
    cost: 240,
    baseCycleTime: 2.4,
    upgradeCostBase: 180,
    upgradeSpeedMultiplier: 0.85,
    maxLevel: 5,
    width: 140,
    height: 110,
    color: "#fbbf24",
  },
});

export const SLOTS_CONFIG = deepFreeze({
  count: 4,
  gap: 24,
  slotWidth: 180,
  slotHeight: 220,
  slots: [
    {
      index: 0,
      id: "slot-1",
      label: "Slot 1",
      unlockedByDefault: true,
      unlockCost: 0,
      defaultMachine: MACHINE_TYPES.ASSEMBLER,
    },
    {
      index: 1,
      id: "slot-2",
      label: "Slot 2",
      unlockedByDefault: true,
      unlockCost: 0,
      defaultMachine: MACHINE_TYPES.PRESSER,
    },
    {
      index: 2,
      id: "slot-3",
      label: "Slot 3",
      unlockedByDefault: true,
      unlockCost: 0,
      defaultMachine: null,
    },
    {
      index: 3,
      id: "slot-4",
      label: "Slot 4",
      unlockedByDefault: true,
      unlockCost: 0,
      defaultMachine: null,
    },
  ],
});

export const PRODUCTION_RULES = deepFreeze({
  maxInputQueue: 6,
  maxOutputBuffer: 6,
  autoTransferEnabled: true,
  overflowBehavior: "pause", // "pause" | "discard"
  recipes: {
    component_module: {
      id: "component_module",
      name: "Component Module",
      machine: MACHINE_TYPES.ASSEMBLER,
      inputs: [],
      output: { itemId: "component_module", quantity: 1 },
      duration: 3.0,
    },
    pressed_plate: {
      id: "pressed_plate",
      name: "Pressed Plate",
      machine: MACHINE_TYPES.PRESSER,
      inputs: [{ itemId: "component_module", quantity: 1 }],
      output: { itemId: "pressed_plate", quantity: 1 },
      duration: 2.4,
    },
  },
});

export const ORDERS_CONFIG = deepFreeze({
  maxActiveOrders: 3,
  defaultPatienceSeconds: 45,
  expiryPenalty: 25,
  rushBonusMultiplier: 1.25,
  items: {
    component_module: { id: "component_module", label: "Component Module", baseValue: 75, color: "#34d399" },
    pressed_plate: { id: "pressed_plate", label: "Pressed Plate", baseValue: 130, color: "#fbbf24" },
  },
  templates: [
    {
      id: "order_modules",
      itemId: "component_module",
      minQty: 1,
      maxQty: 3,
      patienceSeconds: 40,
      minLevel: 1,
    },
    {
      id: "order_plates",
      itemId: "pressed_plate",
      minQty: 1,
      maxQty: 3,
      patienceSeconds: 50,
      minLevel: 1,
    },
  ],
});

export const LEVELS_CONFIG = deepFreeze([
  {
    level: 1,
    name: "Level 1: Training Line",
    isTraining: true,
    noTimePressure: true,
    startingCredits: 200,
    targetRevenue: 400,
    targetOrders: 4,
    timeLimitSeconds: null,
    orderSpawnInterval: 10,
    unlockedSlots: [0, 1, 2, 3],
    blockerChancePerMinute: 0.0,
  },
  {
    level: 2,
    name: "Level 2: Hazard Line",
    isTraining: false,
    noTimePressure: false,
    hasMovingBlockers: true,
    blockerMoveInterval: 6.5,
    orderPatienceMultiplier: 0.72,
    startingCredits: 350,
    targetRevenue: 900,
    targetOrders: 6,
    timeLimitSeconds: 95,
    orderSpawnInterval: 8.5,
    unlockedSlots: [0, 1, 2, 3],
    blockerChancePerMinute: 0.35,
  },
  {
    level: 3,
    name: "Shift 3: Full Automation",
    startingCredits: 500,
    targetRevenue: 1600,
    targetOrders: 12,
    timeLimitSeconds: 180,
    orderSpawnInterval: 7.0,
    unlockedSlots: [0, 1, 2, 3],
    blockerChancePerMinute: 0.6,
  },
]);

export const BLOCKERS_CONFIG = deepFreeze({
  types: {
    JAM: {
      id: "jam",
      label: "Conveyor Jam",
      description: "Output halted until cleared.",
      clearCost: 20,
      clearDuration: 1.5, // seconds if cleared manually
      autoClearSeconds: null,
      color: "#f87171",
    },
    OVERHEAT: {
      id: "overheat",
      label: "Overheated",
      description: "Machine paused to cool down.",
      clearCost: 35,
      clearDuration: 1.0,
      autoClearSeconds: 8.0,
      color: "#fb923c",
    },
    MAINTENANCE: {
      id: "maintenance",
      label: "Needs Maintenance",
      description: "Production speed reduced by 50%.",
      speedMultiplier: 0.5,
      clearCost: 50,
      clearDuration: 2.0,
      autoClearSeconds: null,
      color: "#facc15",
    },
    POWER_DIP: {
      id: "power_dip",
      label: "Power Fluctuation",
      description: "Temporary line-wide slowdown.",
      speedMultiplier: 0.7,
      clearCost: 0,
      clearDuration: 0,
      autoClearSeconds: 6.0,
      color: "#a78bfa",
    },
  },
  maxConcurrentBlockers: 2,
  gracePeriodSeconds: 15,
});

export const GAME_CONFIG = deepFreeze({
  initialState: GAME_STATES.MENU,
  states: GAME_STATES,
  canvas: CANVAS_CONFIG,
  machineTypes: MACHINE_TYPES,
  machines: MACHINES_CONFIG,
  slots: SLOTS_CONFIG,
  production: PRODUCTION_RULES,
  orders: ORDERS_CONFIG,
  levels: LEVELS_CONFIG,
  blockers: BLOCKERS_CONFIG,
});

export default GAME_CONFIG;
