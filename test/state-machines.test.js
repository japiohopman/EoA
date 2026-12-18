import test from "node:test";
import assert from "node:assert/strict";
import {
  isUnitAlive,
  isUnitTerminal,
  transitionMatchState,
  transitionUnitActivity,
  transitionUnitLifeState,
  UNIT_ACTIVITIES,
  UNIT_LIFE_STATES,
  MATCH_STATES
} from "../src/core/model/state-machines.js";
import { SimGame } from "../src/game.js";
import {
  applyLegacyPlayerCommand,
  createLegacySimulation,
  syncLegacyUnitStates
} from "../src/legacy-simulation.js";

test("state machines expose the explicit runtime state sets", () => {
  assert.deepEqual(UNIT_LIFE_STATES, ["Alive", "Dying", "Dead"]);
  assert.deepEqual(UNIT_ACTIVITIES, ["Idle", "Moving", "Gathering", "Building", "Attacking"]);
  assert.deepEqual(MATCH_STATES, ["playing", "victory", "defeat"]);
});

test("unit lifecycle allows Alive → Dying → Dead and rejects skips or resurrection", () => {
  const unit = { id: 1 };

  assert.equal(isUnitAlive(unit), true);
  assert.equal(transitionUnitLifeState(unit, "Alive").accepted, true);
  assert.equal(transitionUnitLifeState(unit, "Dead").accepted, false);
  assert.equal(unit.lifeState, "Alive");

  assert.equal(transitionUnitActivity(unit, "Moving").accepted, true);
  assert.equal(transitionUnitActivity(unit, "Attacking").accepted, true);
  assert.equal(transitionUnitLifeState(unit, "Dying").accepted, true);
  assert.equal(unit.activity, "Idle", "entering Dying must cancel the active activity");
  assert.equal(isUnitAlive(unit), false);
  assert.equal(isUnitTerminal(unit), true);
  assert.equal(transitionUnitLifeState(unit, "Alive").accepted, false);
  assert.equal(transitionUnitLifeState(unit, "Dead").accepted, true);
  assert.equal(transitionUnitLifeState(unit, "Dying").accepted, false);
  assert.equal(transitionUnitLifeState(unit, "Alive").accepted, false);
  assert.equal(unit.lifeState, "Dead");
});

test("unit activity follows explicit task transitions and cannot resume after death", () => {
  const unit = { lifeState: "Alive" };

  for (const [from, to] of [
    ["Idle", "Moving"],
    ["Moving", "Gathering"],
    ["Gathering", "Building"],
    ["Building", "Attacking"],
    ["Attacking", "Moving"],
    ["Moving", "Idle"]
  ]) {
    assert.equal(transitionUnitActivity(unit, to).accepted, true, `${from} → ${to}`);
  }
  assert.equal(unit.activity, "Idle");

  assert.equal(transitionUnitLifeState(unit, "Dying").accepted, true);
  assert.equal(transitionUnitActivity(unit, "Idle").accepted, true);
  assert.equal(transitionUnitActivity(unit, "Attacking").accepted, false);
  assert.equal(transitionUnitLifeState(unit, "Dead").accepted, true);
  assert.equal(transitionUnitActivity(unit, "Moving").accepted, false);
  assert.equal(unit.activity, "Idle");
});

test("unknown states are rejected without mutating the owner", () => {
  const unit = { lifeState: "Alive", activity: "Idle" };
  const life = transitionUnitLifeState(unit, "Flying");
  const activity = transitionUnitActivity(unit, "Teleporting");

  assert.equal(life.accepted, false);
  assert.equal(activity.accepted, false);
  assert.equal(unit.lifeState, "Alive");
  assert.equal(unit.activity, "Idle");
});

test("match flow moves to a terminal result and cannot be reversed", () => {
  const match = {};

  assert.equal(transitionMatchState(match, "playing").accepted, true);
  assert.equal(transitionMatchState(match, "victory").accepted, true);
  assert.equal(transitionMatchState(match, "playing").accepted, false);
  assert.equal(transitionMatchState(match, "defeat").accepted, false);
  assert.equal(match.status, "victory");

  const otherMatch = { status: "playing" };
  assert.equal(transitionMatchState(otherMatch, "defeat").accepted, true);
  assert.equal(transitionMatchState(otherMatch, "victory").accepted, false);
  assert.equal(otherMatch.status, "defeat");
});

test("SimGame only changes match status through terminal match transitions", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  game.buildings = game.buildings.filter((building) =>
    building.team === "player" || building.type !== "town-center"
  );
  game.checkVictory();
  assert.equal(game.status, "victory");

  game.buildings.push({
    id: 99, type: "town-center", x: 50, y: 50, hp: 400, maxHp: 400, team: "enemy"
  });
  assert.equal(transitionMatchState(game, "playing").accepted, false);
  assert.equal(game.status, "victory");
});

test("syncLegacyUnitStates never revives or re-enters the death transition for a Dead unit", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const unit = game.units[0];
  unit.hp = 0;
  unit.lifeState = "Dead";
  unit.activity = "Idle";
  unit.order = null;

  syncLegacyUnitStates(game, 100);

  assert.equal(unit.lifeState, "Dead");
  assert.equal(unit.activity, "Idle");
  assert.equal(isUnitAlive(unit), false);
});

test("a unit with zero HP completes Dying → Dead and is removed after the tick lifetime", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const unit = game.units[0];
  unit.hp = 0;

  const simulation = createLegacySimulation(game, {
    tickRate: 20,
    mapSize: 64,
    opponentAiEnabled: false
  });

  assert.equal(unit.lifeState, "Dying");
  assert.equal(unit.deathStartedTick, 0);
  for (let tick = 0; tick < 50; tick += 1) simulation.step();

  assert.equal(unit.lifeState, "Dead");
  assert.equal(game.units.includes(unit), false);
});

test("dying units cannot receive normal player commands", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const unit = game.units[0];
  unit.lifeState = "Dying";
  unit.hp = 25;

  const result = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "MoveUnits", unitIds: [unit.id], destination: { x: 12, y: 12 } }
  });

  assert.equal(result.accepted, false);
  assert.match(result.reason, /living units/i);
  assert.equal(unit.target, null);
});
