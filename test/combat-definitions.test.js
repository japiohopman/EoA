import test from "node:test";
import assert from "node:assert/strict";
import { COMBAT_STANCES, getDefaultCombatStance, getUnitCombatDefinition } from "../src/content/combat-definitions.js";

test("Bow and Sword have separate recognition and weapon ranges", () => {
  const sword = getUnitCombatDefinition({ type: "spearman", team: "player" });
  const bow = getUnitCombatDefinition({ type: "spearman", team: "enemy" });

  assert.equal(sword.family, "Sword");
  assert.equal(sword.attackRange, 1.25);
  assert.equal(sword.recognitionRadius, 5.5);
  assert.equal(bow.family, "Bow");
  assert.equal(bow.attackRange, 4.5);
  assert.equal(bow.recognitionRadius, 8);
  assert.ok(bow.recognitionRadius > sword.recognitionRadius);
  assert.ok(sword.recognitionRadius > sword.attackRange);
  assert.ok(bow.recognitionRadius > bow.attackRange);
});

test("production unit definitions use the same combat profiles and team-aware default stances", () => {
  assert.equal(getUnitCombatDefinition({ type: "archer" }).family, "Bow");
  assert.equal(getUnitCombatDefinition({ type: "swordsman" }).family, "Sword");
  assert.equal(getUnitCombatDefinition({ type: "villager" }), null);
  assert.equal(getDefaultCombatStance({ team: "player" }), COMBAT_STANCES.DEFENCE);
  assert.equal(getDefaultCombatStance({ team: "enemy" }), COMBAT_STANCES.OFFENCE);
});
