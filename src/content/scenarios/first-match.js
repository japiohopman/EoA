// Mirrored opening for the first playable EoA match.
import { RESOURCE_SOURCE_NODE_DEFINITIONS } from "../resource-definitions.js";

const MAP_SIZE = 64;
const mirror = (point) => ({ x: MAP_SIZE - 1 - point.x, y: MAP_SIZE - 1 - point.y });
const resourceNode = (id, type, x, y) => {
  const definition = RESOURCE_SOURCE_NODE_DEFINITIONS[type];
  if (!definition) throw new Error(`Unknown resource source type: ${type}`);
  return {
    id,
    type,
    x,
    y,
    amount: definition.defaultReserve,
    maxAmount: definition.defaultReserve
  };
};

const playerUnits = [
  { id: 1, type: "villager", x: 7, y: 10, hp: 25, maxHp: 25, team: "player", target: null, resource: null },
  { id: 2, type: "villager", x: 10, y: 7, hp: 25, maxHp: 25, team: "player", target: null, resource: null },
  { id: 3, type: "spearman", x: 13, y: 10, hp: 55, maxHp: 55, team: "player", target: null, resource: null, prototypeVisualFamily: "Sword", prototypeFormationSubformation: 2 },
  { id: 4, type: "spearman", x: 10, y: 13, hp: 55, maxHp: 55, team: "player", target: null, resource: null, prototypeVisualFamily: "Bow", prototypeFormationSubformation: 3 }
];

// Each source object is a finite, independently depletable harvest spot.
// The first four IDs stay stable for existing command/test fixtures.
// Per-side totals: 4 berry bushes, 8 trees, 4 gold veins and 4 stone deposits.
const playerResourceNodes = [
  resourceNode(30, "berries", 7, 8),
  resourceNode(31, "tree", 16, 6),
  resourceNode(32, "gold", 7, 16),
  resourceNode(33, "stone", 16, 16),
  resourceNode(34, "berries", 5, 6),
  resourceNode(35, "berries", 5, 9),
  resourceNode(36, "berries", 7, 6),
  resourceNode(37, "tree", 18, 6),
  resourceNode(38, "tree", 16, 8),
  resourceNode(39, "tree", 18, 8),
  resourceNode(40, "tree", 20, 8),
  resourceNode(41, "tree", 16, 10),
  resourceNode(42, "tree", 18, 10),
  resourceNode(43, "tree", 20, 10),
  resourceNode(44, "gold", 5, 16),
  resourceNode(45, "gold", 7, 18),
  resourceNode(46, "gold", 5, 18),
  resourceNode(47, "stone", 18, 16),
  resourceNode(48, "stone", 16, 18),
  resourceNode(49, "stone", 18, 18)
];

const playerBuildings = [
  { id: 10, type: "town-center", x: 10, y: 10, hp: 400, maxHp: 400, team: "player" }
];

const enemyUnits = playerUnits.map((unit, index) => ({
  ...unit,
  id: index + 5,
  team: "enemy",
  ...mirror(unit)
}));

const enemyResourceNodes = playerResourceNodes.map((node) => ({
  ...node,
  id: node.id + 20,
  ...mirror(node)
}));

const enemyBuildings = playerBuildings.map((building) => ({
  ...building,
  id: 11,
  team: "enemy",
  ...mirror(building)
}));

export const FIRST_MATCH_SCENARIO = Object.freeze({
  id: "first-match",
  mapSize: MAP_SIZE,
  camera: Object.freeze({ x: 10, y: 10 }),
  resources: Object.freeze({ food: 300, wood: 200, gold: 100, stone: 100 }),
  enemyResources: Object.freeze({ food: 300, wood: 200, gold: 100, stone: 100 }),
  populationLimit: 5,
  nextId: 70,
  units: Object.freeze([...playerUnits, ...enemyUnits].map((unit) => Object.freeze(unit))),
  buildings: Object.freeze([...playerBuildings, ...enemyBuildings].map((building) => Object.freeze(building))),
  resourceNodes: Object.freeze([...playerResourceNodes, ...enemyResourceNodes].map((node) => Object.freeze(node)))
});
