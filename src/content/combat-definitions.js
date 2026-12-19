/**
 * EoA first-match combat tuning.
 *
 * recognitionRadius is how far a unit can notice and autonomously acquire an
 * enemy in Offence stance. attackRange is the actual distance at which its
 * weapon can deal damage. They are intentionally separate values.
 *
 * These are provisional EoA values; tune them through browser playtests.
 */
export const COMBAT_STANCES = Object.freeze({
  OFFENCE: "offence",
  DEFENCE: "defence"
});

export const UNIT_COMBAT_DEFINITIONS = Object.freeze({
  Sword: Object.freeze({
    family: "Sword",
    attackRange: 1.25,
    recognitionRadius: 5.5,
    damage: 12,
    cooldownTicks: 40,
    impactDelayTicks: 18
  }),
  Bow: Object.freeze({
    family: "Bow",
    attackRange: 4.5,
    recognitionRadius: 8,
    damage: 8,
    cooldownTicks: 40,
    impactDelayTicks: 20
  })
});

export function getUnitCombatDefinition(unit) {
  const family = unit?.prototypeVisualFamily
    ?? (unit?.type === "swordsman" ? "Sword"
      : unit?.type === "archer" ? "Bow"
        : unit?.type === "spearman" ? (unit.team === "player" ? "Sword" : "Bow")
          : null);
  return family ? UNIT_COMBAT_DEFINITIONS[family] ?? null : null;
}

export function getDefaultCombatStance(unit) {
  return unit?.team === "enemy" ? COMBAT_STANCES.OFFENCE : COMBAT_STANCES.DEFENCE;
}
