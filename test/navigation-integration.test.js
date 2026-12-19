import test from "node:test";
import assert from "node:assert/strict";
import { SimGame } from "../src/game.js";
import { createLegacySimulation } from "../src/legacy-simulation.js";

function practiceGame(units, buildings = []) {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  game.units = units.map((unit) => ({
    hp: 30,
    maxHp: 30,
    team: "player",
    target: null,
    resource: null,
    ...unit
  }));
  game.buildings = [
    { id: 100, type: "town-center", x: 2, y: 2, hp: 400, maxHp: 400, team: "player" },
    { id: 101, type: "town-center", x: 60, y: 60, hp: 400, maxHp: 400, team: "enemy" },
    ...buildings.map((building) => ({
      hp: 180,
      maxHp: 180,
      team: "neutral",
      ...building
    }))
  ];
  game.resourceNodes = [];
  return game;
}

test("MoveUnits routes a Villager around a blocking building footprint cell", () => {
  const game = practiceGame(
    [{ id: 1, type: "villager", x: 5, y: 5 }],
    [{ id: 90, type: "house", x: 7, y: 5 }]
  );
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const result = simulation.enqueuePlayerCommand("MoveUnits", {
    unitIds: [1],
    destination: { x: 9, y: 5 }
  });

  assert.equal(result.accepted, true);
  simulation.step();
  const unit = game.units[0];
  assert.ok(unit.path?.length > 1);
  assert.ok(unit.path.some((point) => point.y !== 5));
  assert.deepEqual(unit.order.destination, { x: 9, y: 5 });

  for (let tick = 0; tick < 400 && (unit.target || unit.path); tick += 1) {
    simulation.step();
    if (unit.target || unit.path) {
      assert.deepEqual(unit.order.destination, { x: 9, y: 5 });
    } else {
      assert.equal(unit.order, null);
    }
    assert.notDeepEqual(
      { x: Math.round(unit.x), y: Math.round(unit.y) },
      { x: 7, y: 5 },
      "the moving unit must not cross the occupied building cell"
    );
  }

  assert.equal(unit.target, null);
  assert.equal(unit.path, null);
  assert.ok(Math.hypot(unit.x - 9, unit.y - 5) < 0.08);
  assert.equal(unit.activity, "Idle");
});

test("a group move keeps separate Villager destinations when routing to one click point", () => {
  const game = practiceGame([
    { id: 1, type: "villager", x: 5, y: 5 },
    { id: 2, type: "villager", x: 5, y: 6 }
  ]);
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const result = simulation.enqueuePlayerCommand("MoveUnits", {
    unitIds: [1, 2],
    destination: { x: 9, y: 5 }
  });

  assert.equal(result.accepted, true);
  simulation.step();
  assert.notDeepEqual(game.units[0].target, game.units[1].target);
  for (let tick = 0; tick < 400 && game.units.some((unit) => unit.target || unit.path); tick += 1) {
    simulation.step();
  }

  assert.ok(Math.hypot(game.units[0].x - game.units[1].x, game.units[0].y - game.units[1].y) > 0.5);
  assert.ok(game.units.every((unit) => unit.target === null && unit.path === null));
});

test("a military formation follows one shared obstacle-aware route without stacking members", () => {
  const game = practiceGame([
    { id: 1, type: "spearman", x: 5, y: 5, prototypeFormationSubformation: 2 },
    { id: 2, type: "spearman", x: 5, y: 6, prototypeFormationSubformation: 3 }
  ], [{ id: 90, type: "house", x: 7, y: 5 }]);
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const result = simulation.enqueuePlayerCommand("MoveUnits", {
    unitIds: [1, 2],
    destination: { x: 10, y: 5 }
  });

  assert.equal(result.accepted, true);
  simulation.step();
  const firstMove = game.units[0].formationMove;
  const secondMove = game.units[1].formationMove;
  assert.ok(firstMove.route.length > 1);
  assert.deepEqual(firstMove.route, secondMove.route);
  assert.ok(firstMove.route.some((point) => point.y !== 5));

  for (let tick = 0; tick < 500 && game.units.some((unit) => unit.formationMove); tick += 1) {
    simulation.step();
    for (const unit of game.units) {
      assert.notDeepEqual(
        { x: Math.round(unit.x), y: Math.round(unit.y) },
        { x: 7, y: 5 },
        "formation members must route around the occupied cell"
      );
    }
  }

  assert.ok(game.units.every((unit) => unit.formationMove === null));
  assert.ok(Math.hypot(game.units[0].x - game.units[1].x, game.units[0].y - game.units[1].y) > 0.5);
});


test("MoveUnits rejects an unreachable destination without changing any selected unit", () => {
  const fullWall = Array.from({ length: 64 }, (_, y) => ({
    id: 200 + y,
    type: "house",
    x: 20,
    y
  }));
  const game = practiceGame(
    [{ id: 1, type: "villager", x: 10, y: 20 }],
    fullWall
  );
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const result = simulation.enqueuePlayerCommand("MoveUnits", {
    unitIds: [1],
    destination: { x: 40, y: 20 }
  });

  assert.equal(result.accepted, true);
  const step = simulation.step();
  const unit = game.units[0];
  assert.equal(step.commandResults[0].accepted, false);
  assert.match(step.commandResults[0].reason, /no clear route/);
  assert.equal(unit.target, null);
  assert.equal(unit.path, undefined);
  assert.equal(unit.formationMove, undefined);
  assert.equal(unit.activity, "Idle");
  assert.equal(unit.order, null);
});


test("fixed-tick gather and move orders replace a previously stored path", () => {
  const game = practiceGame([{ id: 1, type: "villager", x: 5, y: 5 }]);
  const unit = game.units[0];
  game.resourceNodes = [{ id: 30, type: "berries", x: 8, y: 8, amount: 100 }];
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });

  unit.path = [{ x: 20, y: 18 }, { x: 23, y: 19 }];
  unit.pathIndex = 1;
  unit.formationMove = { id: "old", route: [] };
  assert.equal(simulation.enqueuePlayerCommand("GatherResources", { unitIds: [1], nodeId: 30 }).accepted, true);
  const gathered = simulation.step().commandResults[0];
  assert.equal(gathered.accepted, true);
  assert.equal(unit.resourceTask.state, "MovingToResource");
  assert.notDeepEqual(unit.path, [{ x: 20, y: 18 }, { x: 23, y: 19 }]);
  assert.equal(unit.pathIndex, 1);
  assert.equal(unit.formationMove, null);

  assert.equal(simulation.enqueuePlayerCommand("MoveUnits", {
    unitIds: [1], destination: { x: 10, y: 10 }
  }).accepted, true);
  const moved = simulation.step().commandResults[0];
  assert.equal(moved.accepted, true);
  assert.equal(unit.resourceTask, null);
  assert.equal(unit.resource, null);
  assert.notEqual(unit.target, null);
});


test("MoveUnits accepts orders and unit positions near the east and south map edges", () => {
  const cases = [
    { start: { x: 63.3, y: 5 }, destination: { x: 63.8, y: 5.25 } },
    { start: { x: 5, y: 63.3 }, destination: { x: 5.25, y: 63.8 } }
  ];

  for (const [index, scenario] of cases.entries()) {
    const game = practiceGame([{
      id: 1,
      type: "villager",
      x: scenario.start.x,
      y: scenario.start.y
    }]);
    const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
    assert.equal(simulation.enqueuePlayerCommand("MoveUnits", {
      unitIds: [1],
      destination: scenario.destination
    }).accepted, true);

    const firstStep = simulation.step();
    assert.equal(firstStep.commandResults[0].accepted, true, `edge case ${index + 1} should be accepted`);

    const unit = game.units[0];
    for (let tick = 0; tick < 100 && (unit.target || unit.path); tick += 1) {
      simulation.step();
    }

    assert.equal(unit.target, null, `edge case ${index + 1} should complete`);
    assert.equal(unit.path, null, `edge case ${index + 1} should clear its path`);
    assert.ok(
      Math.hypot(unit.x - scenario.destination.x, unit.y - scenario.destination.y) < 0.08,
      `edge case ${index + 1} should reach the clicked destination`
    );
  }
});


test("an individual move replans around a building that appears on its accepted route", () => {
  const game = practiceGame([{ id: 1, type: "villager", x: 5, y: 5 }]);
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  assert.equal(simulation.enqueuePlayerCommand("MoveUnits", {
    unitIds: [1],
    destination: { x: 12, y: 5 }
  }).accepted, true);

  simulation.step();
  const unit = game.units[0];
  const house = { id: 90, type: "house", x: 7, y: 5, hp: 180, maxHp: 180, team: "neutral" };
  game.buildings.push(house);
  const blockedTiles = new Set(
    Array.from({ length: 2 }, (_, y) =>
      Array.from({ length: 2 }, (_, x) => `${6 + x},${4 + y}`)
    ).flat()
  );

  simulation.step();
  assert.equal(unit.order.destination.x, 12);
  assert.equal(unit.order.destination.y, 5);
  assert.equal(unit.order.repathAttempts, 1);
  assert.equal(unit.order.blockedReason, null);

  for (let tick = 0; tick < 700 && (unit.target || unit.path); tick += 1) {
    simulation.step();
    assert.ok(
      !blockedTiles.has(`${Math.round(unit.x)},${Math.round(unit.y)}`),
      "the unit must not enter the newly occupied building footprint"
    );
  }

  assert.equal(unit.target, null);
  assert.equal(unit.path, null);
  assert.equal(unit.order, null);
  assert.ok(Math.hypot(unit.x - 12, unit.y - 5) < 0.08);
});

test("a move stops with a clear blocked reason after three bounded re-path attempts", () => {
  const game = practiceGame([{ id: 1, type: "villager", x: 5, y: 20 }]);
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  assert.equal(simulation.enqueuePlayerCommand("MoveUnits", {
    unitIds: [1],
    destination: { x: 12, y: 20 }
  }).accepted, true);

  simulation.step();
  const unit = game.units[0];
  game.buildings.push(...Array.from({ length: 64 }, (_, y) => ({
    id: 200 + y,
    type: "house",
    x: 8,
    y,
    hp: 180,
    maxHp: 180,
    team: "neutral"
  })));

  for (let tick = 0; tick < 25 && (unit.order?.repathAttempts ?? 0) < 3; tick += 1) {
    simulation.step();
  }

  assert.equal(unit.order.repathAttempts, 3);
  assert.match(unit.order.blockedReason, /No clear route remains/);
  assert.equal(unit.target, null);
  assert.equal(unit.path, null);
  assert.equal(unit.activity, "Idle");
  const stoppedPosition = { x: unit.x, y: unit.y };
  for (let tick = 0; tick < 15; tick += 1) simulation.step();
  assert.deepEqual({ x: unit.x, y: unit.y }, stoppedPosition);
  assert.equal(unit.order.repathAttempts, 3);
});


test("an individual Move order re-routes around a moving unit that enters its path", () => {
  const game = practiceGame([
    { id: 1, type: "villager", x: 5, y: 5 },
    { id: 2, type: "villager", x: 7, y: 8 }
  ]);
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  assert.equal(simulation.enqueuePlayerCommand("MoveUnits", {
    unitIds: [1],
    destination: { x: 12, y: 5 }
  }).accepted, true);

  simulation.step();
  const mover = game.units[0];
  const blocker = game.units[1];
  blocker.y = 5;
  simulation.step();

  assert.equal(mover.order.repathAttempts, 1);
  assert.equal(mover.order.blockedReason, null);
  assert.deepEqual(mover.order.destination, { x: 12, y: 5 });

  for (let tick = 0; tick < 700 && (mover.target || mover.path); tick += 1) {
    simulation.step();
    assert.ok(
      Math.hypot(mover.x - blocker.x, mover.y - blocker.y) >= 0.5 - 1e-8,
      "the moving Villager must keep a safe distance from the newly arrived unit"
    );
  }

  assert.equal(mover.target, null);
  assert.equal(mover.path, null);
  assert.ok(Math.hypot(mover.x - 12, mover.y - 5) < 0.08);
});

test("a stalled Gather worker re-plans its task route even when the next waypoint is still clear", () => {
  const game = practiceGame([{ id: 1, type: "villager", x: 5, y: 5 }]);
  game.resourceNodes = [{ id: 30, type: "berries", x: 10, y: 10, amount: 100, maxAmount: 100 }];
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const result = simulation.enqueuePlayerCommand("GatherResources", {
    unitIds: [1],
    nodeId: 30
  });
  assert.equal(result.accepted, true);
  simulation.step();

  const worker = game.units[0];
  assert.equal(worker.resourceTask.state, "MovingToResource");
  assert.ok(worker.target || worker.path);
  worker.movementBlockedTicks = 10;
  assert.equal(simulation.getSnapshot().units.find((unit) => unit.id === worker.id).movementBlockedTicks, 10);

  simulation.step();
  const snapshotWorker = simulation.getSnapshot().units.find((unit) => unit.id === worker.id);
  assert.equal(worker.resourceTask.state, "MovingToResource");
  assert.equal(worker.movementBlockedTicks, 0,
    "a successful task-route recovery clears the consecutive blocked-step counter");
  assert.equal(snapshotWorker.movementBlockedTicks, 0,
    "the fixed-tick snapshot carries the authoritative movement recovery counter");
});

test("a stalled formation assembly falls back to safe individual routes", () => {
  const game = practiceGame([
    { id: 1, type: "spearman", x: 5, y: 5, prototypeFormationSubformation: 2 },
    { id: 2, type: "spearman", x: 5, y: 6, prototypeFormationSubformation: 3 }
  ]);
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  assert.equal(simulation.enqueuePlayerCommand("MoveUnits", {
    unitIds: [1, 2],
    destination: { x: 12, y: 5 }
  }).accepted, true);

  simulation.step();
  assert.ok(game.units.every((unit) => unit.formationMove?.phase === "assemble"));
  for (const unit of game.units) unit.movementBlockedTicks = 10;

  simulation.step();
  assert.ok(game.units.every((unit) => unit.formationMove === null),
    "a formation that cannot assemble must fall back rather than wait forever");
  assert.ok(game.units.every((unit) => unit.target || unit.path),
    "each member keeps a navigable order for its original formation slot");
  assert.ok(game.units.every((unit) => unit.order.blockedReason === null));
});

test("a military formation replans one shared route around a unit that enters its path", () => {
  const game = practiceGame([
    { id: 1, type: "spearman", x: 5, y: 5, prototypeFormationSubformation: 2 },
    { id: 2, type: "spearman", x: 5, y: 6, prototypeFormationSubformation: 3 }
  ], [{ id: 89, type: "house", x: 7, y: 5 }]);
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  assert.equal(simulation.enqueuePlayerCommand("MoveUnits", {
    unitIds: [1, 2],
    destination: { x: 12, y: 5 }
  }).accepted, true);

  simulation.step();
  const formation = game.units[0].formationMove;
  for (let tick = 0; tick < 100 && formation.phase !== "travel"; tick += 1) {
    simulation.step();
  }
  assert.equal(formation.phase, "travel");
  assert.ok(formation.route.length > 2);

  const blockedRoutePoint = formation.route[Math.min(formation.routeIndex + 1, formation.route.length - 1)];
  const firstOffset = formation.offset;
  const blocker = {
    id: 90,
    type: "villager",
    x: blockedRoutePoint.x + firstOffset.x,
    y: blockedRoutePoint.y + firstOffset.y,
    hp: 25,
    maxHp: 25,
    team: "enemy",
    target: null
  };
  game.units.push(blocker);
  simulation.step();

  assert.equal(game.units[0].order.repathAttempts, 1);
  assert.equal(game.units[1].order.repathAttempts, 1);
  assert.deepEqual(game.units[0].formationMove.route, game.units[1].formationMove.route);
  assert.equal(game.units[0].formationMove.routeIndex, 0);
  assert.equal(game.units[1].formationMove.routeIndex, 0);

  for (let tick = 0; tick < 900 && game.units.some((unit) => unit.formationMove); tick += 1) {
    simulation.step();
    const [first, second] = game.units;
    assert.ok(Math.hypot(first.x - second.x, first.y - second.y) >= 0.5 - 1e-8);
    for (const unit of [first, second]) {
      assert.ok(Math.hypot(unit.x - blocker.x, unit.y - blocker.y) >= 0.5 - 1e-8);
    }
  }

  assert.ok(game.units.slice(0, 2).every((unit) => unit.formationMove === null));
  assert.ok(Math.hypot(game.units[0].x - game.units[1].x, game.units[0].y - game.units[1].y) > 0.5);
  assert.ok(game.units[0].order === null && game.units[1].order === null);
});


test("a formation stops together when another unit occupies its final formation slot", () => {
  const game = practiceGame([
    { id: 1, type: "spearman", x: 5, y: 5, prototypeFormationSubformation: 2 },
    { id: 2, type: "spearman", x: 5, y: 6, prototypeFormationSubformation: 3 }
  ]);
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const destination = { x: 12, y: 5 };
  assert.equal(simulation.enqueuePlayerCommand("MoveUnits", {
    unitIds: [1, 2],
    destination
  }).accepted, true);

  simulation.step();
  const formation = game.units[0].formationMove;
  for (let tick = 0; tick < 100 && formation.phase !== "travel"; tick += 1) {
    simulation.step();
  }
  assert.equal(formation.phase, "travel");

  const firstSlot = {
    x: destination.x + formation.offset.x,
    y: destination.y + formation.offset.y
  };
  game.units.push({
    id: 90,
    type: "villager",
    x: firstSlot.x,
    y: firstSlot.y,
    hp: 25,
    maxHp: 25,
    team: "enemy",
    target: null
  });
  const stoppedPositions = game.units.slice(0, 2).map((unit) => ({ x: unit.x, y: unit.y }));
  simulation.step();

  for (const unit of game.units.slice(0, 2)) {
    assert.equal(unit.formationMove, null);
    assert.equal(unit.target, null);
    assert.match(unit.order.blockedReason, /No clear route remains/);
    assert.equal(unit.activity, "Idle");
  }
  for (let tick = 0; tick < 20; tick += 1) simulation.step();
  assert.deepEqual(
    game.units.slice(0, 2).map((unit) => ({ x: unit.x, y: unit.y })),
    stoppedPositions
  );
});
