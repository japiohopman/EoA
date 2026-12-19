import test from "node:test";
import assert from "node:assert/strict";
import { createAutomaticAttackCommand } from "../src/client/attack-targeting.js";

const bow = { id: 1, type: "spearman", team: "player", prototypeVisualFamily: "Bow", hp: 55 };
const sword = { id: 2, type: "spearman", team: "player", prototypeVisualFamily: "Sword", hp: 55 };
const enemyUnit = { id: 8, type: "spearman", team: "enemy", prototypeVisualFamily: "Bow", hp: 55, lifeState: "Alive" };
const enemyBuilding = { id: 9, type: "barracks", team: "enemy", hp: 300, maxHp: 300 };

test("right-clicking an enemy unit creates an AttackUnits order for the full combat selection", () => {
  assert.deepEqual(createAutomaticAttackCommand({
    selectedUnits: [bow, sword],
    selectionSize: 2,
    target: enemyUnit,
    targetKind: "unit"
  }), {
    type: "AttackUnits",
    fields: { unitIds: [1, 2], targetId: 8 }
  });
});

test("right-clicking a completed enemy building creates an AttackBuildings order", () => {
  assert.deepEqual(createAutomaticAttackCommand({
    selectedUnits: [sword],
    selectionSize: 1,
    target: enemyBuilding,
    targetKind: "building"
  }), {
    type: "AttackBuildings",
    fields: { unitIds: [2], targetId: 9 }
  });
});

test("mixed, incomplete, duplicate or non-combat selections cannot auto-attack", () => {
  const villager = { id: 3, type: "villager", team: "player" };
  assert.equal(createAutomaticAttackCommand({
    selectedUnits: [bow, villager], selectionSize: 2, target: enemyUnit, targetKind: "unit"
  }), null);
  assert.equal(createAutomaticAttackCommand({
    selectedUnits: [bow], selectionSize: 2, target: enemyUnit, targetKind: "unit"
  }), null);
  assert.equal(createAutomaticAttackCommand({
    selectedUnits: [bow, bow], selectionSize: 2, target: enemyUnit, targetKind: "unit"
  }), null);
  assert.equal(createAutomaticAttackCommand({
    selectedUnits: [villager], selectionSize: 1, target: enemyUnit, targetKind: "unit"
  }), null);
});

test("friendly, dead, dying and unfinished targets cannot become automatic attack orders", () => {
  assert.equal(createAutomaticAttackCommand({
    selectedUnits: [bow], selectionSize: 1,
    target: { ...enemyUnit, team: "player" }, targetKind: "unit"
  }), null);
  assert.equal(createAutomaticAttackCommand({
    selectedUnits: [bow], selectionSize: 1,
    target: { ...enemyUnit, hp: 0 }, targetKind: "unit"
  }), null);
  assert.equal(createAutomaticAttackCommand({
    selectedUnits: [bow], selectionSize: 1,
    target: { ...enemyUnit, lifeState: "Dying" }, targetKind: "unit"
  }), null);
  assert.equal(createAutomaticAttackCommand({
    selectedUnits: [bow], selectionSize: 1,
    target: { ...enemyBuilding, construction: { progressSeconds: 1 } }, targetKind: "building"
  }), null);
});


test("automatic hover target eligibility matches attack command eligibility", async () => {
  const { isAutomaticAttackTargetEligible } = await import("../src/client/attack-targeting.js");
  assert.equal(isAutomaticAttackTargetEligible(enemyUnit, "unit"), true);
  assert.equal(isAutomaticAttackTargetEligible(enemyBuilding, "building"), true);
  assert.equal(isAutomaticAttackTargetEligible({ ...enemyUnit, lifeState: "Dying" }, "unit"), false);
  assert.equal(isAutomaticAttackTargetEligible({ ...enemyUnit, lifeState: "Dead" }, "unit"), false);
  assert.equal(isAutomaticAttackTargetEligible({ ...enemyBuilding, construction: { progressSeconds: 2 } }, "building"), false);
  assert.equal(isAutomaticAttackTargetEligible({ ...enemyBuilding, hp: 0 }, "building"), false);
  assert.equal(isAutomaticAttackTargetEligible({ ...enemyBuilding, team: "player" }, "building"), false);
  assert.equal(isAutomaticAttackTargetEligible(enemyBuilding, "unknown"), false);
});
