import test from "node:test";
import assert from "node:assert/strict";
import { SimGame } from "../src/game.js";
import {
  applyLegacyPlayerCommand,
  createLegacySimulation,
  processConstructionTasks
} from "../src/legacy-simulation.js";

function makeGame(positions = [{ x: 14, y: 15 }]) {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  game.units = positions.map((point, index) => ({
    id: index + 1,
    type: "villager",
    x: point.x,
    y: point.y,
    hp: 25,
    maxHp: 25,
    team: "player",
    target: null,
    resource: null
  }));
  game.buildings = [
    { id: 10, type: "town-center", x: 10, y: 10, hp: 400, maxHp: 400, team: "player" },
    { id: 11, type: "town-center", x: 60, y: 60, hp: 400, maxHp: 400, team: "enemy" }
  ];
  game.resourceNodes = [{ id: 30, type: "gold", x: 25, y: 25, amount: 100 }];
  game.resources = { food: 500, wood: 200, gold: 100, stone: 100 };
  game.enemyResources = { food: 500, wood: 200, gold: 100, stone: 100 };
  game.nextId = 20;
  game.nextProductionItemId = 1;
  return game;
}

test("fixed-tick QueueUnit deducts cost immediately but only spawns after its training duration", () => {
  const game = makeGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  assert.equal(simulation.enqueuePlayerCommand("QueueUnit", {
    buildingId: 10, unitType: "villager"
  }).accepted, true);

  const firstTick = simulation.step();
  assert.equal(firstTick.commandResults[0].accepted, true);
  assert.equal(game.resources.food, 450);
  assert.equal(game.units.length, 1);
  assert.equal(game.buildings[0].productionQueue[0].progressSeconds, 0.05);

  for (let tick = 1; tick < 340; tick += 1) simulation.step();
  const produced = game.units.find((unit) => unit.id >= 20);
  assert.ok(produced);
  assert.equal(produced.type, "villager");
  assert.equal(produced.maxHp, 25);
  assert.equal(game.buildings[0].productionQueue.length, 0);
});

test("production queue reserves population and rejects overflow", () => {
  const game = makeGame();
  const items = Array.from({ length: 4 }, () => game.queueProduction(10, "villager"));
  assert.ok(items.every(Boolean));
  assert.equal(game.reservedPopulation("player"), game.populationCap("player"));
  assert.equal(game.queueProduction(10, "villager"), null);
  assert.equal(game.buildings[0].productionQueue.length, 4);
});

test("CancelProduction refunds the complete queued cost and removes the item", () => {
  const game = makeGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  assert.equal(simulation.enqueuePlayerCommand("QueueUnit", {
    buildingId: 10, unitType: "villager"
  }).accepted, true);
  simulation.step();
  assert.equal(game.resources.food, 450);
  const itemId = game.buildings[0].productionQueue[0].id;

  assert.equal(simulation.enqueuePlayerCommand("CancelProduction", {
    buildingId: 10, itemId
  }).accepted, true);
  simulation.step();
  assert.equal(game.resources.food, 500);
  assert.equal(game.buildings[0].productionQueue.length, 0);
  assert.equal(game.units.length, 1);
});

test("finished production remains queued when no spawn position is available, then spawns once unblocked", () => {
  const game = makeGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const findSpawnPosition = game.findSpawnPosition.bind(game);
  game.findSpawnPosition = () => null;
  assert.equal(simulation.enqueuePlayerCommand("QueueUnit", {
    buildingId: 10, unitType: "villager"
  }).accepted, true);
  for (let tick = 0; tick < 340; tick += 1) simulation.step();

  const item = game.buildings[0].productionQueue[0];
  assert.equal(item.status, "blocked");
  assert.equal(item.progressSeconds, 17);
  assert.equal(game.units.length, 1);

  game.findSpawnPosition = findSpawnPosition;
  simulation.step();
  assert.equal(game.units.length, 2);
  assert.equal(game.buildings[0].productionQueue.length, 0);
});

test("PlaceBuilding charges cost once and the site only adds population after Villager construction", () => {
  const game = makeGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const initialCap = game.populationCap("player");
  assert.equal(simulation.enqueuePlayerCommand("PlaceBuilding", {
    unitIds: [1], buildingType: "house", x: 15, y: 15
  }).accepted, true);
  simulation.step();

  const site = game.buildings.find((building) => building.id >= 20);
  assert.ok(site?.construction);
  assert.equal(game.resources.wood, 175);
  assert.equal(game.populationCap("player"), initialCap);

  for (let tick = 0; tick < 1000 && site.construction; tick += 1) simulation.step();
  assert.equal(site.construction, null);
  assert.equal(game.populationCap("player"), initialCap + 5);
  assert.equal(game.resources.wood, 175);
});

test("two builders contribute independently to the same construction site", () => {
  const game = makeGame([{ x: 14, y: 15 }, { x: 16, y: 15 }]);
  const site = game.placeBuilding("house", 15, 15);
  const result = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "BuildBuilding", unitIds: [1, 2], buildingId: site.id }
  });
  assert.equal(result.accepted, true);
  for (const unit of game.units) {
    unit.target = null;
    unit.path = null;
    unit.pathIndex = 0;
  }
  processConstructionTasks(game, 1, { mapSize: 64 });
  assert.equal(site.construction.progressSeconds, 2);
  assert.ok(game.units.every((unit) => unit.constructionTask.state === "Building"));
});

test("Stop pauses construction without losing site progress; builders can resume", () => {
  const game = makeGame();
  const site = game.placeBuilding("house", 15, 15);
  const build = () => applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "BuildBuilding", unitIds: [1], buildingId: site.id }
  });
  assert.equal(build().accepted, true);
  const worker = game.units[0];
  worker.target = null; worker.path = null; worker.pathIndex = 0;
  processConstructionTasks(game, 1, { mapSize: 64 });
  assert.equal(site.construction.progressSeconds, 1);

  assert.equal(applyLegacyPlayerCommand(game, {
    playerId: 1, command: { type: "StopUnits", unitIds: [1] }
  }).accepted, true);
  processConstructionTasks(game, 5, { mapSize: 64 });
  assert.equal(site.construction.progressSeconds, 1);

  assert.equal(build().accepted, true);
  worker.target = null; worker.path = null; worker.pathIndex = 0;
  processConstructionTasks(game, 1, { mapSize: 64 });
  assert.equal(site.construction.progressSeconds, 2);
});

test("an unfinished Mining Camp does not unlock Gold or Stone mining", () => {
  const game = makeGame();
  const camp = game.placeBuilding("mining-camp", 24, 25);
  assert.ok(camp.construction);
  const result = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "GatherResources", unitIds: [1], nodeId: 30 }
  });
  assert.equal(result.accepted, false);
  assert.match(result.reason, /Mining Camp/);
});
