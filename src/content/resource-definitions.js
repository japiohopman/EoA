/**
 * Provisional EoA first-match gathering profile.
 *
 * These are EoA gameplay tuning values, not historical Age of Empires II data.
 * A full 10-unit load therefore takes a deliberate amount of fixed simulation
 * time: Food 12.5s, Wood ~18.2s, Gold ~22.2s and Stone 25s.
 */
export const RESOURCE_CARRY_CAPACITY = 10;

export const RESOURCE_GATHERING_DEFINITIONS = Object.freeze({
  food: Object.freeze({
    id: "food",
    sourceType: "berries",
    gatherRatePerSecond: 0.8,
    activityLabel: "Picking berries",
    workAction: "forage"
  }),
  wood: Object.freeze({
    id: "wood",
    sourceType: "tree",
    gatherRatePerSecond: 0.55,
    activityLabel: "Chopping wood",
    workAction: "chop"
  }),
  gold: Object.freeze({
    id: "gold",
    sourceType: "gold",
    gatherRatePerSecond: 0.45,
    activityLabel: "Mining gold",
    workAction: "mine"
  }),
  stone: Object.freeze({
    id: "stone",
    sourceType: "stone",
    gatherRatePerSecond: 0.4,
    activityLabel: "Mining stone",
    workAction: "mine"
  })
});

export const RESOURCE_SOURCE_NODE_DEFINITIONS = Object.freeze({
  berries: Object.freeze({
    id: "berries",
    resourceType: "food",
    displayName: "Berry Bush",
    defaultReserve: 90,
    remnantType: "withered-bush"
  }),
  tree: Object.freeze({
    id: "tree",
    resourceType: "wood",
    displayName: "Tree",
    defaultReserve: 70,
    remnantType: "stump"
  }),
  gold: Object.freeze({
    id: "gold",
    resourceType: "gold",
    displayName: "Gold Vein",
    defaultReserve: 180,
    remnantType: "depleted-gold-vein"
  }),
  stone: Object.freeze({
    id: "stone",
    resourceType: "stone",
    displayName: "Stone Deposit",
    defaultReserve: 180,
    remnantType: "depleted-stone-deposit"
  })
});
