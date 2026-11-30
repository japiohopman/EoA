# Prototype formation movement

**Source:** `reverse_engineering/game_mechanics/formations.md`  
**Implementation:** PR #34, practice prototype only  
**Status:** Partial, data-driven scaffold; not a claim of full AoE2 formation parity.

## Source-derived rules

The reverse-engineering note distinguishes a player's **selection**, the resulting **formation**, and its **subformations**.

It records these formation principles:
1. Formed units move at the formation's slowest speed.
2. Formed units share the same route; an obstruction should not casually split the group.
3. Faster members reduce speed so the group arrives together.

It also records:
- Buildings are not formation members.
- Villagers, trade carts and fishing ships are not part of military formations; they travel independently at normal speed and take their own paths.
- A military formation has four ordered subformations: cavalry, melee infantry, ranged, and siege/support.
- The source assigns units by `GroupID` (and ship classes by `LineID`), not by sprite appearance.
- Line Formation is the default. Stronger/front subformations are in front; weaker/rear subformations follow.
- Marching formation is selected automatically when a movement order is more than 10 tiles from the existing selection; it is a line formation rotated 90 degrees into a narrower column.
- Units inside a subformation are ordered from the top-left. The source describes round-robin distribution between different `GroupID` stacks according to selection order.
- Spacing is determined by the widest/longest unit in a subformation; the widest subformation can influence the row count of other subformations.

## What PR #34 implements now

- Group movement no longer gives every selected unit the same coordinate.
- Selected units with explicit formation metadata are assigned separate destinations.
- The practice Sword unit is temporarily tagged as subformation 2 (melee); the Bow practice unit is temporarily tagged as subformation 3 (ranged). This is a local practice mapping based on the test-unit labels, **not a verified GroupID mapping**. It must be replaced with actual content-definition GroupID data when those definitions are approved.
- Under 10 tiles, the initial Line Formation places each non-empty subformation in its own row, with the lower subformation index toward the front.
- Beyond 10 tiles, the prototype switches to a narrow marching column.
- The military group first assembles into its slots. It then travels as a rigid group along one shared straight-line route, using one progress value and one arrival tick for all group members.
- Villagers and units without verified formation metadata stay outside the military formation and receive independent, distinct destinations.
- Group Attack orders also assign different approach points around a shared target so multiple attackers do not converge on the exact same coordinate.
- Newly trained units search deterministic candidate spawn positions and do not spawn on an already occupied unit position.

## Explicit prototype assumptions and missing research

The reverse-engineering note does not provide the numeric row-count formula or the dimensions of our current EoA units. Therefore:
- The prototype currently uses **one row per non-empty subformation**, not a reconstructed row-count algorithm.
- `0.9` world tiles is a temporary spacing value, not an AoE2 unit-width/length calculation.
- The Bow/Sword-to-subformation mapping is a test fixture, not a 0.1 unit-role decision.
- Multi-`GroupID` round-robin ordering inside one subformation is not implemented yet.
- Line, marching, staggered, boxed and flanked are not all implemented. Only the default line and automatic marching prototype are covered.
- The group route is currently a straight unobstructed line. Shared obstacle/path routing, choke-point splitting, terrain costs, collision and deterministic A* remain future navigation work.
- The source says formed units do not collide with each other once a formation is established; PR #34 prevents duplicate planned slots, but does not implement a general unit collision system.

## Acceptance checks

- No two units in a Move selection are assigned the same destination.
- A mixed Villager + military selection keeps Villagers independent and forms only eligible military practice units.
- Subformation 2 (melee) is in front of subformation 3 (ranged) in a line move.
- A move farther than 10 tiles selects marching formation.
- Formed members assemble, travel together, and finish on the same simulation tick.
- Multi-unit attack approach points are distinct.
- Training cannot put multiple units on one spawn coordinate.
- Invalid formations that extend beyond the map are rejected as a whole.

Run `npm test`; GitHub Actions also syntax-checks `src/formation.js`.
