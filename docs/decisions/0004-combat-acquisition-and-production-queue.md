# 0004 — Combat acquisition radii, stances and production queue

**Status:** accepted for the first-match prototype; numerical values are provisional  
**Date:** 2026-12-19  
**Related issues:** [#17 — unit production](https://github.com/japiohopman/EoA/issues/17), [#18 — combat](https://github.com/japiohopman/EoA/issues/18), [#21 — opponent AI](https://github.com/japiohopman/EoA/issues/21), [#23 — match acceptance](https://github.com/japiohopman/EoA/issues/23), [#26 — contextual HUD](https://github.com/japiohopman/EoA/issues/26)

## Decision

Combat uses two separate distances for every combat unit:

1. **Recognition radius:** how far the unit can notice and autonomously acquire a hostile target.
2. **Weapon range:** the maximum distance at which its weapon can actually deal damage.

These are separate properties in the shared combat content definitions. The same profile is read by simulation targeting, damage checks and selected-unit visual feedback.

| Unit family | Recognition radius | Weapon range | Default player stance | Default opponent stance |
|---|---:|---:|---|---|
| Sword | 5.5 world tiles | 1.25 world tiles | Defence | Offence |
| Bow | 8 world tiles | 4.5 world tiles | Defence | Offence |

The values are provisional EoA game-jam tuning. They are not verified historical Age of Empires II values and must be adjusted from actual playtesting rather than treated as final balance.

## Combat stances

### Offence

- Proactively acquire the nearest living hostile unit inside the unit's own recognition radius.
- If no hostile unit is inside that radius, a completed hostile building may be selected.
- A target acquired automatically is pursued only while it remains inside the recognition circle measured from the unit's acquisition position. If the target escapes that circle, the automatic attack order is cleared.
- An explicit player-issued Attack command remains a deliberate target order and is not constrained by the automatic recognition-radius leash.

### Defence

- Do not proactively seek a new target.
- When an enemy combat unit attacks the unit, return fire automatically.
- The retaliation may approach the attacker, but it is bounded by the defender's own recognition radius; it does not chase indefinitely across the map.
- Villagers have no combat profile and never retaliate.

Changing from Offence to Defence clears an automatically acquired Offence chase. It does not erase an explicit manual Attack order or a current defensive retaliation.

## Visual feedback

When a player Bow/Sword unit is selected, draw two projected world-space circles around it:

- Dashed teal outer circle: recognition radius.
- Solid gold inner circle: actual weapon range.

The selected entity HUD shows the current stance and both distances. The Offence/Defence action buttons reflect the authoritative stance after the fixed-tick command is applied. These rings are presentation only; they do not independently change simulation state.

## Production queue

The game already had an authoritative five-item queue per production building. PR #95 exposes that queue in the contextual HUD rather than replacing its simulation rules:

- Repeated Train Villager / Train Sword / Train Bow actions enqueue sequential production items.
- Each accepted order deducts its cost and reserves population immediately.
- The queue remains limited to five items per building. The global population cap and current stockpile still apply.
- A rejected order (insufficient resources, population capacity or full queue) does not partially deduct resources or mutate the queue.
- The selected Town Center/Barracks displays queue order, active training progress and queued/blocked status.
- Each queued item has an individual cancel control using the existing refund policy.

## Known limitations and acceptance

- Recognition is currently distance-based; line-of-sight occlusion and Fog of War are not implemented.
- When an automatic target leaves its pursuit radius, the unit clears the attack and stops where it is. Returning to a separately assigned guard/home position is not part of this first implementation.
- The range values, target prioritization and engagement feel still require a real browser match and balance pass.
- The production queue UI and rapid repeat-click behavior still need browser verification at the intended desktop viewport.

PR [#95](https://github.com/japiohopman/EoA/pull/95) implements this decision. Its CI passed **227/227 tests**; that is automated verification, not full browser acceptance.
