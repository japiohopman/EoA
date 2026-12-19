import test from "node:test";
import assert from "node:assert/strict";
import { SimGame, UNIT_MIN_SEPARATION, UNIT_MOVE_SPEED } from "../src/game.js";

test("training a Villager deducts 50 Food and spawns after the 17-second EoA queue time", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const startingCount = game.units.length;
  const item = game.train("villager");
  assert.equal(item.unitType, "villager");
  assert.equal(game.resources.food, 250);
  assert.equal(game.units.length, startingCount);
  game.update(16.95);
  assert.equal(game.units.length, startingCount);
  game.update(0.05);
  const unit = game.units.find((candidate) => candidate.id >= 20);
  assert.equal(unit.type, "villager");
  assert.equal(unit.maxHp, 25);
});

test("training is blocked when Food is insufficient and unapproved unit types are unavailable", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  game.resources.food = 20;
  assert.equal(game.train("villager"), null);
  game.resources.food = 300;
  assert.equal(game.train("spearman"), null);
});

test("placing a House deducts its prototype Wood cost and creates an unfinished site", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const house = game.buildHouse(13, 13);
  assert.equal(house.type, "house");
  assert.ok(house.construction);
  assert.equal(house.construction.progressSeconds, 0);
  assert.equal(game.resources.wood, 175);
});

test("movement target converges toward the destination", () => {
  const game = new SimGame();
  const unit = game.units[0];
  unit.target = { x: 10, y: 8 };
  game.update(0.5);
  assert.ok(unit.x > 7);
  assert.ok(unit.target !== null);
});

test("unit movement follows the updated game pace", () => {
  const game = new SimGame();
  const unit = game.units[0];
  const startX = unit.x;
  unit.target = { x: startX + 4, y: unit.y };
  game.update(1);
  assert.equal(UNIT_MOVE_SPEED, 0.50);
  assert.ok(Math.abs((unit.x - startX) - UNIT_MOVE_SPEED) < 1e-10);
});

test("unit facing follows its actual movement after a direction change", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const unit = game.units[0];
  unit.facing = { x: 0, y: -1 };
  unit.target = { x: unit.x, y: unit.y + 2 };
  const start = { x: unit.x, y: unit.y };
  game.update(0.05);
  assert.ok(unit.y > start.y);
  assert.ok(Math.abs(unit.facing.x) < 1e-10);
  assert.ok(unit.facing.y > 0);
});

test("an unfinished House does not add population capacity; a completed House does", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const initialCap = game.populationCap();
  const house = game.buildHouse(13, 13);
  assert.ok(house?.construction);
  assert.equal(game.populationCap(), initialCap);
  house.construction = null;
  assert.equal(game.populationCap(), initialCap + 5);
});

test("the legacy SimGame update never adds resources directly from a Villager target", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const villager = game.units[0];
  const berries = game.resourceNodes.find((node) => node.type === "berries");
  villager.resource = "berries";
  villager.x = berries.x;
  villager.y = berries.y;
  const foodBefore = game.resources.food;
  game.update(0.5);
  assert.equal(game.resources.food, foodBefore);
});

test("Mining Camp placement spends the prototype Wood cost but remains unfinished", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const woodBefore = game.resources.wood;
  const camp = game.buildMiningCamp(15, 15);
  assert.equal(camp.type, "mining-camp");
  assert.ok(camp.construction);
  assert.equal(game.resources.wood, woodBefore - 50);
});

test("victory occurs after the enemy town center is destroyed", () => {
  const game = new SimGame();
  game.buildings = game.buildings.filter((building) =>
    building.team !== "enemy" || building.type !== "town-center"
  );
  game.checkVictory();
  assert.equal(game.status, "victory");
});

test("sandbox mode keeps enemy AI and ambient combat disabled",()=>{
  const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
  const enemyUnits=game.units.filter(unit=>unit.team==="enemy");
  const enemyHouse=game.buildings.find(building=>building.team==="enemy"&&building.type==="house");
  const playerTownCenter=game.buildings.find(building=>building.team==="player"&&building.type==="town-center");
  const startingEnemyCount=enemyUnits.length;
  assert.equal(game.units.some(unit=>unit.team==="player"&&unit.prototypeVisualFamily==="Bow"),true);
  assert.equal(game.units.some(unit=>unit.team==="enemy"&&unit.prototypeVisualFamily==="Sword"),true);
  for(let i=0;i<400;i++) game.update(0.05);
  assert.equal(game.units.filter(unit=>unit.team==="enemy").length,startingEnemyCount);
  assert.equal(enemyHouse.hp,180);
  assert.equal(playerTownCenter.hp,400);
  assert.equal(game.status,"playing");
});

test("units crossing on perpendicular paths avoid one another and reach their destinations", () => {
  const game = new SimGame({
    aiEnabled: false,
    ambientCombatEnabled: false,
    initialState: {
      units: [
        { id: 1, type: "villager", x: 4, y: 7, hp: 25, maxHp: 25, team: "player", target: { x: 8, y: 7 } },
        { id: 2, type: "villager", x: 6, y: 5, hp: 25, maxHp: 25, team: "enemy", target: { x: 6, y: 9 } }
      ],
      buildings: [
        { id: 10, type: "town-center", x: 20, y: 20, hp: 400, maxHp: 400, team: "player" },
        { id: 11, type: "town-center", x: 40, y: 40, hp: 400, maxHp: 400, team: "enemy" }
      ],
      resourceNodes: [],
      mapSize: 64
    }
  });

  for (let tick = 0; tick < 240; tick += 1) {
    game.update(0.05);
    const [first, second] = game.units;
    assert.ok(Math.hypot(first.x - second.x, first.y - second.y) >= UNIT_MIN_SEPARATION - 1e-8);
  }

  assert.ok(game.units.every((unit) => unit.target === null),
    `crossing units must not deadlock; states: ${JSON.stringify(game.units.map(({ id, x, y, target, movementBlockedTicks }) => ({ id, x, y, target, movementBlockedTicks })))}`);
});

test("several units converging on one point preserve minimum spacing without overlapping", () => {
  const game = new SimGame({
    aiEnabled: false,
    ambientCombatEnabled: false,
    initialState: {
      units: [
        { id: 1, type: "villager", x: 4, y: 5, hp: 25, maxHp: 25, team: "player", target: { x: 5, y: 5 } },
        { id: 2, type: "villager", x: 6, y: 5, hp: 25, maxHp: 25, team: "enemy", target: { x: 5, y: 5 } },
        { id: 3, type: "villager", x: 5, y: 4, hp: 25, maxHp: 25, team: "player", target: { x: 5, y: 5 } },
        { id: 4, type: "villager", x: 5, y: 6, hp: 25, maxHp: 25, team: "enemy", target: { x: 5, y: 5 } }
      ],
      buildings: [],
      resourceNodes: [],
      mapSize: 64
    }
  });

  for (let tick = 0; tick < 200; tick += 1) {
    game.update(0.05);
    for (let left = 0; left < game.units.length; left += 1) {
      for (let right = left + 1; right < game.units.length; right += 1) {
        const first = game.units[left];
        const second = game.units[right];
        assert.ok(Math.hypot(first.x - second.x, first.y - second.y) >= UNIT_MIN_SEPARATION - 1e-8);
      }
    }
  }
});


test("queued Villagers do not spawn on the same cell",()=>{
  const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
  const startingCount=game.units.length;
  assert.ok(game.train("villager"));
  assert.ok(game.train("villager"));
  assert.equal(game.units.length,startingCount);
  game.update(34);
  const produced=game.units.filter(unit=>unit.type==="villager"&&unit.team==="player").slice(-2);
  assert.equal(produced.length,2);
  assert.notDeepEqual({x:produced[0].x,y:produced[0].y},{x:produced[1].x,y:produced[1].y});
  assert.ok(Math.hypot(produced[0].x-produced[1].x,produced[0].y-produced[1].y)>=0.7);
});


test("units meeting head-on choose opposite side-steps and complete their crossing orders", () => {
  const game = new SimGame({
    aiEnabled: false,
    ambientCombatEnabled: false,
    initialState: {
      units: [
        { id: 1, type: "villager", x: 5, y: 5, hp: 25, maxHp: 25, team: "player", target: { x: 6, y: 5 } },
        { id: 2, type: "villager", x: 6, y: 5, hp: 25, maxHp: 25, team: "enemy", target: { x: 5, y: 5 } }
      ],
      buildings: [
        { id: 10, type: "town-center", x: 20, y: 20, hp: 400, maxHp: 400, team: "player" },
        { id: 11, type: "town-center", x: 40, y: 40, hp: 400, maxHp: 400, team: "enemy" }
      ],
      resourceNodes: [],
      mapSize: 64
    }
  });

  for (let tick = 0; tick < 180; tick += 1) {
    game.update(0.05);
    const [first, second] = game.units;
    const distance = Math.hypot(first.x - second.x, first.y - second.y);
    assert.ok(distance >= UNIT_MIN_SEPARATION - 1e-8,
      `unit separation fell below the safe radius at tick ${tick}`);
  }

  const [first, second] = game.units;
  assert.equal(first.target, null,
    `the first unit should reach its destination; state: ${JSON.stringify({ x: first.x, y: first.y, target: first.target, blocked: first.movementBlockedTicks, other: { x: second.x, y: second.y } })}`);
  assert.equal(second.target, null, "the second unit should reach its destination instead of remaining blocked");
  assert.ok(Math.hypot(first.x - 6, first.y - 5) < 0.08);
  assert.ok(Math.hypot(second.x - 5, second.y - 5) < 0.08);
  assert.ok(first.x > second.x, "the two units should pass one another rather than form a permanent wall");
});
