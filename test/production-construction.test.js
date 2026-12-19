import test from "node:test";
import assert from "node:assert/strict";
import { SimGame } from "../src/game.js";
import {
  applyLegacyPlayerCommand,
  createLegacySimulation,
  processConstructionTasks,
  processPrototypeAttacks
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

test("rapid repeated production clicks queue Villagers, Sword and Bow units when resources and population allow", () => {
  const game = makeGame();
  game.buildings.push({
    id: 12, type: "barracks", x: 16, y: 12,
    hp: 280, maxHp: 280, team: "player", construction: null
  });
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const requests = [
    { buildingId: 10, unitType: "villager" },
    { buildingId: 10, unitType: "villager" },
    { buildingId: 12, unitType: "swordsman" },
    { buildingId: 12, unitType: "archer" }
  ];
  const queued = requests.map((fields) => simulation.enqueuePlayerCommand("QueueUnit", fields));
  assert.ok(queued.every((result) => result.accepted), "each click is accepted into the command queue");

  const step = simulation.step();
  assert.equal(step.commandResults.length, 4);
  assert.ok(step.commandResults.every((result) => result.accepted));
  assert.deepEqual(game.buildings.find((building) => building.id === 10).productionQueue.map((item) => item.unitType),
    ["villager", "villager"]);
  assert.deepEqual(game.buildings.find((building) => building.id === 12).productionQueue.map((item) => item.unitType),
    ["swordsman", "archer"]);
  assert.equal(game.resources.food, 310);
  assert.equal(game.resources.gold, 35);
  assert.equal(game.reservedPopulation("player"), 5);
});

test("rapid queue clicks reject the first item that cannot be afforded without charging it", () => {
  const game = makeGame();
  game.resources.food = 80;
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  assert.equal(simulation.enqueuePlayerCommand("QueueUnit", { buildingId: 10, unitType: "villager" }).accepted, true);
  assert.equal(simulation.enqueuePlayerCommand("QueueUnit", { buildingId: 10, unitType: "villager" }).accepted, true);

  const step = simulation.step();
  assert.equal(step.commandResults[0].accepted, true);
  assert.equal(step.commandResults[1].accepted, false);
  assert.match(step.commandResults[1].reason, /Not enough resources/);
  assert.equal(game.buildings.find((building) => building.id === 10).productionQueue.length, 1);
  assert.equal(game.resources.food, 30);
});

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

test("building placement validates the complete footprint, map edge, water, units and resources", () => {
  const game = makeGame([{ x: 5, y: 5 }]);
  assert.equal(game.canPlaceBuilding("house", 16, 16), true, "open grass/dirt footprint is valid");
  assert.equal(game.canPlaceBuilding("house", 0, 0), false, "footprint cannot extend beyond map edge");
  assert.equal(game.canPlaceBuilding("house", 21, 21), false, "water tiles cannot be built on");
  assert.equal(game.canPlaceBuilding("house", 6, 6), false, "a unit anywhere in the footprint blocks placement");
  assert.equal(game.canPlaceBuilding("house", 25, 25), false, "resource nodes anywhere in the footprint block placement");
  assert.equal(game.canPlaceBuilding("house", 12, 10), false, "existing Town Center footprint blocks placement");

  const woodBefore = game.resources.wood;
  assert.equal(game.placeBuilding("house", 25, 25), null, "invalid placement does not create a site");
  assert.equal(game.resources.wood, woodBefore, "invalid placement does not charge resources");
});

test("building placement stores the footprint used by later navigation and collision checks", () => {
  const game = makeGame([{ x: 5, y: 5 }]);
  const house = game.placeBuilding("house", 16, 16);
  assert.deepEqual(house.footprint, { width: 2, height: 2 });
  assert.equal(game.isOccupied(15, 15), true);
  assert.equal(game.isOccupied(16, 16), true);
  assert.equal(game.isOccupied(14, 15), false);
  assert.equal(game.canPlaceBuilding("house", 15, 16), false, "overlapping footprints are rejected");
});

test("PlaceBuilding charges cost once and the site only adds population after Villager construction", () => {
  const game = makeGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const initialCap = game.populationCap("player");
  assert.equal(simulation.enqueuePlayerCommand("PlaceBuilding", {
    unitIds: [1], buildingType: "house", x: 16, y: 16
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
  const game = makeGame([{ x: 14, y: 15 }, { x: 14, y: 16 }]);
  const site = game.placeBuilding("house", 16, 16);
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
  const site = game.placeBuilding("house", 16, 16);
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
  const camp = game.placeBuilding("mining-camp", 30, 30);
  assert.ok(camp.construction);
  const result = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "GatherResources", unitIds: [1], nodeId: 30 }
  });
  assert.equal(result.accepted, false);
  assert.match(result.reason, /Mining Camp/);
});


test("Barracks queues Sword and Bow units with their declared visual families", () => {
  const game = makeGame();
  game.buildings.push({
    id: 12, type: "barracks", x: 16, y: 12,
    hp: 280, maxHp: 280, team: "player", construction: null
  });

  assert.equal(game.queueProduction(10, "swordsman"), null, "Town Center cannot train combat units");
  assert.match(game.getProductionQueueRejectionReason(10, "swordsman"), /cannot train Sword Unit/);
  assert.equal(game.queueProduction(12, "villager"), null, "Barracks cannot train Villagers");
  assert.match(game.getProductionQueueRejectionReason(12, "villager"), /cannot train Villager/);
  assert.match(game.getProductionQueueRejectionReason(999, "villager"), /no longer exists/);
  assert.match(game.getProductionQueueRejectionReason(11, "villager", "player"), /not owned by your side/);

  const sword = game.queueProduction(12, "swordsman");
  const bow = game.queueProduction(12, "archer");
  assert.ok(sword);
  assert.ok(bow);
  assert.equal(game.resources.food, 410);
  assert.equal(game.resources.gold, 35);

  game.update(30);
  const swordUnit = game.units.find((unit) => unit.type === "swordsman");
  assert.ok(swordUnit);
  assert.equal(swordUnit.prototypeVisualFamily, "Sword");
  assert.equal(swordUnit.prototypeFormationSubformation, 2);
  assert.equal(swordUnit.hp, 55);
  assert.equal(game.buildings.find((building) => building.id === 12).productionQueue.length, 1);

  game.update(30);
  const bowUnit = game.units.find((unit) => unit.type === "archer");
  assert.ok(bowUnit);
  assert.equal(bowUnit.prototypeVisualFamily, "Bow");
  assert.equal(bowUnit.prototypeFormationSubformation, 3);
  assert.equal(bowUnit.hp, 55);
  assert.equal(game.buildings.find((building) => building.id === 12).productionQueue.length, 0);
});

test("production queue commands are team-aware for the opponent and refund its own stockpile", () => {
  const game = makeGame();
  game.buildings.push({
    id: 12, type: "barracks", x: 45, y: 45,
    hp: 280, maxHp: 280, team: "enemy", construction: null
  });
  const playerFoodBefore = game.resources.food;
  const enemyFoodBefore = game.enemyResources.food;
  const enemyGoldBefore = game.enemyResources.gold;

  const playerCannotQueueEnemyUnit = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "QueueUnit", buildingId: 12, unitType: "swordsman" }
  });
  assert.equal(playerCannotQueueEnemyUnit.accepted, false);

  const queued = applyLegacyPlayerCommand(game, {
    playerId: 2,
    command: { type: "QueueUnit", buildingId: 12, unitType: "swordsman" }
  });
  assert.equal(queued.accepted, true);
  assert.equal(game.resources.food, playerFoodBefore);
  assert.equal(game.enemyResources.food, enemyFoodBefore - 60);
  assert.equal(game.enemyResources.gold, enemyGoldBefore - 20);

  const cancelled = applyLegacyPlayerCommand(game, {
    playerId: 2,
    command: {
      type: "CancelProduction",
      buildingId: 12,
      itemId: queued.productionItemId
    }
  });
  assert.equal(cancelled.accepted, true);
  assert.equal(game.enemyResources.food, enemyFoodBefore);
  assert.equal(game.enemyResources.gold, enemyGoldBefore);

  const playerCannotCancelEnemyQueue = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: {
      type: "CancelProduction",
      buildingId: 12,
      itemId: queued.productionItemId
    }
  });
  assert.equal(playerCannotCancelEnemyQueue.accepted, false);
});


test("production rejection reasons identify missing resources, population caps, full queues and invalid buildings", () => {
  const resourceGame = makeGame();
  resourceGame.buildings.push({
    id: 12, type: "barracks", x: 16, y: 12,
    hp: 280, maxHp: 280, team: "player", construction: null
  });
  resourceGame.resources.gold = 10;
  const beforeFood = resourceGame.resources.food;
  const beforeGold = resourceGame.resources.gold;
  const insufficient = applyLegacyPlayerCommand(resourceGame, {
    playerId: 1,
    command: { type: "QueueUnit", buildingId: 12, unitType: "swordsman" }
  });
  assert.equal(insufficient.accepted, false);
  assert.match(insufficient.reason, /Not enough resources/);
  assert.match(insufficient.reason, /Gold: 10\/20/);
  assert.equal(resourceGame.resources.food, beforeFood);
  assert.equal(resourceGame.resources.gold, beforeGold);

  const populationGame = makeGame();
  for (let index = 0; index < 4; index += 1) {
    assert.ok(populationGame.queueProduction(10, "villager"));
  }
  const populationRejected = applyLegacyPlayerCommand(populationGame, {
    playerId: 1,
    command: { type: "QueueUnit", buildingId: 10, unitType: "villager" }
  });
  assert.equal(populationRejected.accepted, false);
  assert.match(populationRejected.reason, /Population cap reached \(5\/5\)/);
  assert.equal(populationGame.buildings[0].productionQueue.length, 4);

  const queueGame = makeGame();
  queueGame.buildings.push({
    id: 14, type: "house", x: 18, y: 18,
    hp: 180, maxHp: 180, team: "player", construction: null
  });
  for (let index = 0; index < 5; index += 1) {
    assert.ok(queueGame.queueProduction(10, "villager"));
  }
  const queueRejected = applyLegacyPlayerCommand(queueGame, {
    playerId: 1,
    command: { type: "QueueUnit", buildingId: 10, unitType: "villager" }
  });
  assert.equal(queueRejected.accepted, false);
  assert.match(queueRejected.reason, /Production queue is full \(5\/5\)/);
  assert.equal(queueGame.buildings[0].productionQueue.length, 5);

  const unfinishedGame = makeGame();
  unfinishedGame.buildings.push({
    id: 15, type: "barracks", x: 18, y: 18,
    hp: 280, maxHp: 280, team: "player",
    construction: { progressSeconds: 1, workRequiredSeconds: 80 }
  });
  const unfinishedRejected = applyLegacyPlayerCommand(unfinishedGame, {
    playerId: 1,
    command: { type: "QueueUnit", buildingId: 15, unitType: "swordsman" }
  });
  assert.equal(unfinishedRejected.accepted, false);
  assert.match(unfinishedRejected.reason, /fully constructed/);
});


test("a builder re-routes around a unit that blocks its construction path without losing site progress", () => {
  const game = makeGame([{ x: 5, y: 5 }]);
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const site = game.placeBuilding("house", 16, 16);
  const worker = game.units[0];

  assert.ok(site?.construction);
  assert.equal(simulation.enqueuePlayerCommand("BuildBuilding", {
    unitIds: [worker.id],
    buildingId: site.id
  }).accepted, true);
  simulation.step();
  assert.equal(worker.constructionTask.state, "MovingToSite");
  const blockedWaypoint = { ...worker.target };
  assert.ok(blockedWaypoint);
  const initialProgress = site.construction.progressSeconds;

  game.units.push({
    id: 2,
    type: "villager",
    x: blockedWaypoint.x,
    y: blockedWaypoint.y,
    hp: 25,
    maxHp: 25,
    team: "enemy",
    target: null,
    resource: null
  });
  simulation.step();

  assert.equal(worker.constructionTask.state, "MovingToSite");
  assert.equal(worker.constructionTask.blockedReason, null);
  assert.notDeepEqual(worker.target, blockedWaypoint);
  assert.equal(site.construction.progressSeconds, initialProgress);

  for (let tick = 0; tick < 1400 && site.construction; tick += 1) {
    simulation.step();
  }
  assert.equal(site.construction, null, "the builder reaches the site and completes construction");
  assert.equal(worker.constructionTask, null);
  assert.equal(site.hp, site.maxHp);
});


test("a destroyed unfinished site releases its builder and can never be completed or resurrected", () => {
  const game = makeGame();
  const worker = game.units[0];
  const site = game.placeBuilding("house", 16, 16);
  assert.ok(site?.construction);
  worker.x = 15;
  worker.y = 15;

  const assigned = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "BuildBuilding", unitIds: [worker.id], buildingId: site.id }
  });
  assert.equal(assigned.accepted, true);
  worker.target = null;
  worker.path = null;
  worker.pathIndex = 0;
  processConstructionTasks(game, 24.9, { mapSize: 64, tick: 1 });
  assert.ok(Math.abs(site.construction.progressSeconds - 24.9) < 1e-8);
  assert.equal(worker.constructionTask.state, "Building");

  site.hp = 0;
  const reassignment = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "BuildBuilding", unitIds: [worker.id], buildingId: site.id }
  });
  assert.equal(reassignment.accepted, false,
    "a destroyed construction site is not a valid build target");

  processConstructionTasks(game, 1, { mapSize: 64, tick: 2 });
  for (let tick = 3; tick < 30; tick += 1) {
    processConstructionTasks(game, 1, { mapSize: 64, tick });
  }

  assert.equal(site.hp, 0, "construction must never restore a destroyed building's HP");
  assert.equal(game.buildings.some((building) => building.id === site.id), false,
    "a destroyed unfinished site must be removed so its footprint is released");
  assert.equal(site.construction.progressSeconds, 24.9,
    "construction progress must stop when the site is destroyed");
  assert.equal(worker.constructionTask, null, "the assigned builder must be released");
  assert.equal(worker.target, null);
  assert.equal(worker.path, null);
  worker.x = 14;
  worker.y = 15;
  assert.equal(game.canPlaceBuilding("house", 16, 16), true,
    "the former building footprint must be available for a new placement");
  assert.equal(game.resources.wood, 175, "destroying the site does not refund its placement cost");
});


test("a House completes its construction lifecycle and is then destroyed by enemy combat", () => {
  const game = makeGame();
  const worker = game.units[0];
  const site = game.placeBuilding("house", 16, 16);
  assert.ok(site?.construction, "placement begins with an unfinished site");
  worker.x = 15;
  worker.y = 15;

  const assignment = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "BuildBuilding", unitIds: [worker.id], buildingId: site.id }
  });
  assert.equal(assignment.accepted, true);
  worker.target = null;
  worker.path = null;
  worker.pathIndex = 0;
  processConstructionTasks(game, 25, { mapSize: 64, tick: 1 });

  assert.equal(site.construction, null, "the assigned Villager completes the House");
  assert.equal(site.hp, site.maxHp);
  assert.equal(worker.constructionTask, null);
  assert.equal(game.resources.wood, 175, "placement cost was charged once");

  const attacker = {
    id: 21,
    type: "spearman",
    x: 15,
    y: 16,
    hp: 55,
    maxHp: 55,
    team: "enemy",
    prototypeVisualFamily: "Sword",
    target: null,
    resource: null,
    lifeState: "Alive",
    activity: "Idle"
  };
  game.units.push(attacker);
  const attack = applyLegacyPlayerCommand(game, {
    playerId: 2,
    command: { type: "AttackBuildings", unitIds: [attacker.id], targetId: site.id }
  });
  assert.equal(attack.accepted, true, "the completed House is a valid enemy target");

  for (let tick = 0; tick < 650 && game.buildings.some((building) => building.id === site.id); tick += 1) {
    processPrototypeAttacks(game, tick);
  }

  assert.equal(game.buildings.some((building) => building.id === site.id), false,
    "combat removes the destroyed completed building from the world");
  assert.equal(site.hp, 0);
  assert.equal(worker.constructionTask, null, "the former builder has no stale construction order");
  assert.equal(game.resources.wood, 175, "destroying the completed House does not refund its cost");
  assert.equal(attacker.attackTargetBuildingId, null);
});
