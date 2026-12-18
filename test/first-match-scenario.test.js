import test from "node:test";
import assert from "node:assert/strict";
import { SimGame } from "../src/game.js";
import { FIRST_MATCH_SCENARIO } from "../src/content/scenarios/first-match.js";

function createFirstMatch() {
  return new SimGame({
    aiEnabled: false,
    ambientCombatEnabled: false,
    initialState: FIRST_MATCH_SCENARIO
  });
}

test("first-match scenario starts each side with one Town Center and no prebuilt Houses", () => {
  const game = createFirstMatch();

  assert.equal(game.buildings.length, 2);
  for (const team of ["player", "enemy"]) {
    const buildings = game.buildings.filter((building) => building.team === team);
    assert.deepEqual(buildings.map((building) => building.type), ["town-center"]);
    assert.equal(game.populationCap(team), 5);
    assert.equal(game.population(team), 4);
  }
});

test("first-match scenario gives both sides the same starting units and resources", () => {
  const game = createFirstMatch();

  assert.deepEqual(game.resources, game.enemyResources);
  for (const team of ["player", "enemy"]) {
    const units = game.units.filter((unit) => unit.team === team);
    assert.equal(units.filter((unit) => unit.type === "villager").length, 2);
    assert.equal(units.filter((unit) => unit.type === "spearman").length, 2);
    assert.equal(units.length, 4);
  }
});

test("first-match resource nodes are mirrored with equal quantities", () => {
  const { resourceNodes, mapSize } = FIRST_MATCH_SCENARIO;
  const playerNodes = resourceNodes.filter((node) => node.id >= 30 && node.id <= 33);
  const enemyNodes = resourceNodes.filter((node) => node.id >= 34 && node.id <= 37);

  assert.equal(playerNodes.length, 4);
  assert.equal(enemyNodes.length, 4);
  for (const playerNode of playerNodes) {
    const enemyNode = enemyNodes.find((node) => node.type === playerNode.type);
    assert.ok(enemyNode, `missing mirrored ${playerNode.type} node`);
    assert.equal(enemyNode.amount, playerNode.amount);
    assert.equal(enemyNode.x, mapSize - 1 - playerNode.x);
    assert.equal(enemyNode.y, mapSize - 1 - playerNode.y);
  }
});

test("SimGame copies the selected first-match scenario before simulation changes", () => {
  const game = createFirstMatch();
  const originalUnitX = FIRST_MATCH_SCENARIO.units[0].x;

  game.units[0].x = 0;
  game.buildings.pop();
  game.resourceNodes[0].amount = 0;

  assert.equal(FIRST_MATCH_SCENARIO.units[0].x, originalUnitX);
  assert.equal(FIRST_MATCH_SCENARIO.buildings.length, 2);
  assert.equal(FIRST_MATCH_SCENARIO.resourceNodes[0].amount, 1200);
});
