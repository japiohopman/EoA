import { getPrototypeVisualFamily } from "../unit-sprites.js";

/**
 * Check whether a pointer target can be attacked by the contextual combat action.
 * The hover cursor and command creation both use this exact eligibility rule.
 */
export function isAutomaticAttackTargetEligible(target, targetKind) {
  if (!target || !Number.isSafeInteger(target.id) || target.id <= 0
    || target.team !== "enemy" || !Number.isFinite(target.hp) || target.hp <= 0) return false;

  if (targetKind === "unit") {
    return target.lifeState !== "Dead" && target.lifeState !== "Dying";
  }
  if (targetKind === "building") {
    return !target.construction;
  }
  return false;
}

/**
 * Create the contextual attack order implied by a right-click on an enemy.
 * A mixed/partial selection never silently loses its non-combat units.
 */
export function createAutomaticAttackCommand({ selectedUnits, selectionSize, target, targetKind }) {
  if (!Array.isArray(selectedUnits) || selectedUnits.length === 0
    || !Number.isSafeInteger(selectionSize) || selectionSize !== selectedUnits.length) return null;

  const unitIds = selectedUnits.map((unit) => unit?.id);
  if (unitIds.some((id) => !Number.isSafeInteger(id) || id <= 0)
    || new Set(unitIds).size !== unitIds.length
    || selectedUnits.some((unit) => unit.team !== "player"
      || !["Bow", "Sword"].includes(getPrototypeVisualFamily(unit)))) return null;

  if (!isAutomaticAttackTargetEligible(target, targetKind)) return null;

  return {
    type: targetKind === "unit" ? "AttackUnits" : "AttackBuildings",
    fields: { unitIds, targetId: target.id }
  };
}
