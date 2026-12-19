// Small, mirrored opening for the game-jam first match.
// Numeric balance and the Bow/Sword combat roster remain provisional EoA tuning.
const MAP_SIZE = 64;
const mirror = (point) => ({ x: MAP_SIZE - 1 - point.x, y: MAP_SIZE - 1 - point.y });

const playerUnits = [
  { id: 1, type: "villager", x: 7, y: 10, hp: 25, maxHp: 25, team: "player", target: null, resource: null },
  { id: 2, type: "villager", x: 10, y: 7, hp: 25, maxHp: 25, team: "player", target: null, resource: null },
  { id: 3, type: "spearman", x: 13, y: 10, hp: 55, maxHp: 55, team: "player", target: null, resource: null, prototypeVisualFamily: "Sword", prototypeFormationSubformation: 2 },
  { id: 4, type: "spearman", x: 10, y: 13, hp: 55, maxHp: 55, team: "player", target: null, resource: null, prototypeVisualFamily: "Bow", prototypeFormationSubformation: 3 }
];

const playerResourceNodes = [
  { id: 30, type: "berries", x: 7, y: 8, amount: 1200 },
  { id: 31, type: "tree", x: 15, y: 7, amount: 1200 },
  { id: 32, type: "gold", x: 8, y: 15, amount: 800 },
  { id: 33, type: "stone", x: 15, y: 15, amount: 800 }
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

const enemyResourceNodes = playerResourceNodes.map((node, index) => ({
  ...node,
  id: index + 34,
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
  nextId: 20,
  units: Object.freeze([...playerUnits, ...enemyUnits].map((unit) => Object.freeze(unit))),
  buildings: Object.freeze([...playerBuildings, ...enemyBuildings].map((building) => Object.freeze(building))),
  resourceNodes: Object.freeze([...playerResourceNodes, ...enemyResourceNodes].map((node) => Object.freeze(node)))
});
