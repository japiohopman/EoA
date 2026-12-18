/**
 * First playable production/construction data.
 *
 * Historical AoE2 values are kept as source metadata, not copied wholesale into
 * the runtime. EoA overrides are explicit and remain provisional until the
 * 0.1 ruleset/balance pass is approved.
 */
export const PRODUCTION_QUEUE_CAPACITY = 5;
export const BUILDER_WORK_RATE_PER_SECOND = 1;

// The historical unit table lists a Villager at 25 seconds / 50 Food / 25 HP.
// EoA keeps the previously selected 17-second prototype training target.
export const UNIT_PRODUCTION_DEFINITIONS = Object.freeze({
  villager: Object.freeze({
    id: "villager",
    displayName: "Villager",
    maxHp: 25,
    cost: Object.freeze({ food: 50 }),
    trainingTimeSeconds: 17,
    productionBuildingTypes: Object.freeze(["town-center"]),
    populationCost: 1,
    source: "reverse_engineering/unit_stats/unit_stats.md (historical tables: 25s, 50F, 25 HP)",
    eoaOverride: "17-second Villager training target; provisional EoA tuning"
  }),
  swordsman: Object.freeze({
    id: "swordsman",
    displayName: "Sword Unit",
    maxHp: 55,
    cost: Object.freeze({ food: 60, gold: 20 }),
    trainingTimeSeconds: 30,
    productionBuildingTypes: Object.freeze(["barracks"]),
    populationCost: 1,
    prototypeVisualFamily: "Sword",
    prototypeFormationSubformation: 2,
    source: "Existing EoA Sword visual family; no historical unit-stat mapping is asserted",
    eoaOverride: "Provisional game-jam cost, HP and training time"
  }),
  archer: Object.freeze({
    id: "archer",
    displayName: "Bow Unit",
    maxHp: 55,
    cost: Object.freeze({ food: 30, gold: 45 }),
    trainingTimeSeconds: 30,
    productionBuildingTypes: Object.freeze(["barracks"]),
    populationCost: 1,
    prototypeVisualFamily: "Bow",
    prototypeFormationSubformation: 3,
    source: "Existing EoA Bow visual family; no historical unit-stat mapping is asserted",
    eoaOverride: "Provisional game-jam cost, HP and training time"
  })
});

// Existing prototype costs are retained for continuity. Construction effort is
// an explicit EoA tuning value; it is not supplied by unit_stats.md.
export const BUILDING_CONSTRUCTION_DEFINITIONS = Object.freeze({
  house: Object.freeze({
    id: "house",
    maxHp: 180,
    cost: Object.freeze({ wood: 25 }),
    workRequiredSeconds: 25,
    populationBonus: 5,
    source: "Existing EoA prototype cost; not a verified historical building table"
  }),
  barracks: Object.freeze({
    id: "barracks",
    maxHp: 280,
    cost: Object.freeze({ wood: 175 }),
    workRequiredSeconds: 80,
    populationBonus: 0,
    source: "Existing EoA prototype cost; not a verified historical building table"
  }),
  "mining-camp": Object.freeze({
    id: "mining-camp",
    maxHp: 200,
    cost: Object.freeze({ wood: 50 }),
    workRequiredSeconds: 40,
    populationBonus: 0,
    source: "Existing EoA prototype cost; not a verified historical building table"
  })
});
