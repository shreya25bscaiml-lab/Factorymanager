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
  EXTRACTOR: "extractor",
  PROCESSOR: "processor",
  ASSEMBLER: "assembler",
  PACKAGER: "packager",
});

export const MACHINES_CONFIG = deepFreeze({
  [MACHINE_TYPES.EXTRACTOR]: {
    id: MACHINE_TYPES.EXTRACTOR,
    name: "Raw Extractor",
    cost: 100,
    baseCycleTime: 2.0, // seconds
    upgradeCostBase: 80,
    upgradeSpeedMultiplier: 0.85,
    maxLevel: 5,
    width: 140,
    height: 110,
    color: "#38bdf8",
  },
  [MACHINE_TYPES.PROCESSOR]: {
    id: MACHINE_TYPES.PROCESSOR,
    name: "Refinery Unit",
    cost: 180,
    baseCycleTime: 2.8,
    upgradeCostBase: 140,
    upgradeSpeedMultiplier: 0.85,
    maxLevel: 5,
    width: 140,
    height: 110,
    color: "#818cf8",
  },
  [MACHINE_TYPES.ASSEMBLER]: {
    id: MACHINE_TYPES.ASSEMBLER,
    name: "Assembler",
    cost: 260,
    baseCycleTime: 3.5,
    upgradeCostBase: 200,
    upgradeSpeedMultiplier: 0.82,
    maxLevel: 5,
    width: 140,
    height: 110,
    color: "#34d399",
  },
  [MACHINE_TYPES.PACKAGER]: {
    id: MACHINE_TYPES.PACKAGER,
    name: "Packager",
    cost: 340,
    baseCycleTime: 2.4,
    upgradeCostBase: 240,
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
      defaultMachine: MACHINE_TYPES.EXTRACTOR,
    },
    {
      index: 1,
      id: "slot-2",
      label: "Slot 2",
      unlockedByDefault: true,
      unlockCost: 0,
      defaultMachine: MACHINE_TYPES.PROCESSOR,
    },
    {
      index: 2,
      id: "slot-3",
      label: "Slot 3",
      unlockedByDefault: false,
      unlockCost: 250,
      defaultMachine: MACHINE_TYPES.ASSEMBLER,
    },
    {
      index: 3,
      id: "slot-4",
      label: "Slot 4",
      unlockedByDefault: false,
      unlockCost: 500,
      defaultMachine: MACHINE_TYPES.PACKAGER,
    },
  ],
});

export const PRODUCTION_RULES = deepFreeze({
  maxInputQueue: 6,
  maxOutputBuffer: 6,
  autoTransferEnabled: true,
  overflowBehavior: "pause", // "pause" | "discard"
  recipes: {
    raw_ore: {
      id: "raw_ore",
      name: "Raw Ore",
      machine: MACHINE_TYPES.EXTRACTOR,
      inputs: [],
      output: { itemId: "raw_ore", quantity: 1 },
      duration: 2.0,
    },
    refined_ingot: {
      id: "refined_ingot",
      name: "Refined Ingot",
      machine: MACHINE_TYPES.PROCESSOR,
      inputs: [{ itemId: "raw_ore", quantity: 1 }],
      output: { itemId: "refined_ingot", quantity: 1 },
      duration: 2.8,
    },
    component_module: {
      id: "component_module",
      name: "Component Module",
      machine: MACHINE_TYPES.ASSEMBLER,
      inputs: [{ itemId: "refined_ingot", quantity: 2 }],
      output: { itemId: "component_module", quantity: 1 },
      duration: 3.5,
    },
    packaged_crate: {
      id: "packaged_crate",
      name: "Packaged Crate",
      machine: MACHINE_TYPES.PACKAGER,
      inputs: [{ itemId: "component_module", quantity: 1 }],
      output: { itemId: "packaged_crate", quantity: 1 },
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
    raw_ore: { id: "raw_ore", label: "Raw Ore", baseValue: 15, color: "#38bdf8" },
    refined_ingot: { id: "refined_ingot", label: "Refined Ingot", baseValue: 40, color: "#818cf8" },
    component_module: { id: "component_module", label: "Component Module", baseValue: 95, color: "#34d399" },
    packaged_crate: { id: "packaged_crate", label: "Packaged Crate", baseValue: 150, color: "#fbbf24" },
  },
  templates: [
    {
      id: "order_basic_ore",
      itemId: "raw_ore",
      minQty: 2,
      maxQty: 4,
      patienceSeconds: 30,
      minLevel: 1,
    },
    {
      id: "order_ingots",
      itemId: "refined_ingot",
      minQty: 2,
      maxQty: 4,
      patienceSeconds: 40,
      minLevel: 1,
    },
    {
      id: "order_modules",
      itemId: "component_module",
      minQty: 1,
      maxQty: 3,
      patienceSeconds: 50,
      minLevel: 2,
    },
    {
      id: "order_crates",
      itemId: "packaged_crate",
      minQty: 1,
      maxQty: 3,
      patienceSeconds: 60,
      minLevel: 3,
    },
  ],
});

export const LEVELS_CONFIG = deepFreeze([
  {
    level: 1,
    name: "Shift 1: Startup Line",
    startingCredits: 200,
    targetRevenue: 400,
    targetOrders: 5,
    timeLimitSeconds: 120,
    orderSpawnInterval: 10,
    unlockedSlots: [0, 1],
    blockerChancePerMinute: 0.0,
  },
  {
    level: 2,
    name: "Shift 2: Assembly Expansion",
    startingCredits: 350,
    targetRevenue: 900,
    targetOrders: 8,
    timeLimitSeconds: 150,
    orderSpawnInterval: 8.5,
    unlockedSlots: [0, 1, 2],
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
