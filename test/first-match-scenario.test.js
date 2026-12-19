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

test("first-match decorative props never obscure or occupy active resource source fields", () => {
  const sources = FIRST_MATCH_SCENARIO.resourceNodes;
  const decorations = FIRST_MATCH_SCENARIO.decorations;

  assert.ok(decorations.length >= 20, "the map retains a readable amount of nature decoration");
  for (const decoration of decorations) {
    for (const source of sources) {
      const distance = Math.hypot(source.x - decoration.x, source.y - decoration.y);
      assert.ok(distance >= 3,
        `${decoration.name} at (${decoration.x}, ${decoration.y}) overlaps resource ${source.id} at (${source.x}, ${source.y})`);
    }
  }
});

test("first-match scenario provides broad, finite source fields for each side", () => {
  const { resourceNodes, mapSize } = FIRST_MATCH_SCENARIO;
  const playerNodes = resourceNodes.filter((node) => node.id >= 30 && node.id <= 49);
  const enemyNodes = resourceNodes.filter((node) => node.id >= 50 && node.id <= 69);
  const expectedCounts = { berries: 4, tree: 8, gold: 4, stone: 4 };

  assert.equal(playerNodes.length, 20);
  assert.equal(enemyNodes.length, 20);
  assert.ok(FIRST_MATCH_SCENARIO.nextId > Math.max(
    ...FIRST_MATCH_SCENARIO.resourceNodes.map((node) => node.id),
    ...FIRST_MATCH_SCENARIO.units.map((unit) => unit.id),
    ...FIRST_MATCH_SCENARIO.buildings.map((building) => building.id)
  ), "new simulation entities cannot collide with source IDs");
  for (const [type, expectedCount] of Object.entries(expectedCounts)) {
    assert.equal(playerNodes.filter((node) => node.type === type).length, expectedCount,
      `player side has the expected number of ${type} sources`);
    assert.equal(enemyNodes.filter((node) => node.type === type).length, expectedCount,
      `enemy side has the expected number of ${type} sources`);
  }

  for (const playerNode of playerNodes) {
    const enemyNode = enemyNodes.find((node) => node.id === playerNode.id + 20);
    assert.ok(enemyNode, `missing mirrored source for node ${playerNode.id}`);
    assert.equal(enemyNode.type, playerNode.type);
    assert.equal(enemyNode.amount, playerNode.amount);
    assert.equal(enemyNode.maxAmount, playerNode.maxAmount);
    assert.ok(playerNode.amount > 0);
    assert.equal(playerNode.amount, playerNode.maxAmount,
      "new source nodes begin at their complete finite reserve");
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
  game.resourceRemnants.push({ sourceId: 30, type: "berries", x: 7, y: 8, remnantType: "withered-bush" });

  assert.equal(FIRST_MATCH_SCENARIO.units[0].x, originalUnitX);
  assert.equal(FIRST_MATCH_SCENARIO.buildings.length, 2);
  assert.equal(FIRST_MATCH_SCENARIO.resourceNodes[0].amount, 90);
});
