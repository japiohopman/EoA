# Decision 0001 — Ruleset reference and 0.1 scope

> Status: **PARTIALLY APPROVED — remaining 0.1 ruleset decisions open**
> Last reconciled: 2026-12-16
> Related issue: [#1 — Choose the EoA ruleset, reference edition and 0.1 gameplay scope](https://github.com/japiohopman/EoA/issues/1)

This document is a durable decision log for EoA 0.1. It records approved design principles separately from unresolved scope and numeric balance. The round-2 starting/world rules are approved; the complete rules profile, roster and remaining details are not yet approved. Implementation must not treat an unchecked item or an example value as approved.

## 1. Recommended product and rules direction

**Recommendation:** use the modern Age of Empires II: Definitive Edition experience as a product-quality and interaction reference, while giving EoA its own original, edition-neutral 0.1 rules profile.

Suggested profile identifier: **eoa-0.1**.

Under this approach:

- EoA aims for the readability, responsiveness, isometric presentation, familiar RTS interaction and cohesive match flow associated with a modern AoE2-style game.
- Definitive Edition is a product/UX reference, not an authority to copy its exact balance, assets, interface artwork, sound, binary data or proprietary implementation.
- EoA owns its own unit/building values, timings, economy, scenarios, victory condition and content definitions.
- AoK, AoC, Forgotten Empires and African Kingdoms tables remain historical comparison material. They must not be mixed into one synthetic ruleset or promoted automatically into runtime data.
- Every runtime value must have a clear unit, version and provenance: an EoA design decision, a verified external fact, an assumption or an unknown.

This is the recommended direction only. Issue #1 must record explicit owner approval before it becomes the authoritative 0.1 rules contract.

## 2. Partial decisions already confirmed

The following points are confirmed and are deliberately narrower than approval of the complete proposal.

### Active 0.1 resources

**Approved, updated on 2026-12-01:** All four resources — **Food, Wood, Gold and Stone** — are active and usable in 0.1. This explicitly supersedes the earlier Food/Wood-only partial decision; Gold and Stone are not deferred.

This approves their inclusion in the actual game economy, not their exact gathering methods, source objects, carrying/deposit rules, starting quantities, costs, gather rates or which specific units/buildings spend each resource. Those details remain open for the economy design rounds. All four resources must have a meaningful way to be obtained and at least one real gameplay spending use in 0.1; a HUD icon alone does not satisfy this rule.

The existing resource UI is presentation only, not the source of truth for simulation definitions or balances. Its four resource slots correspond to the four active resource types. The Units counter is a population/status value, not an economy resource.

### Match format

**Approved:** offline single-player only, with one human player against one AI on one fixed, authored scenario. Multiplayer, ranked play, matchmaking, lobbies and network compatibility are outside 0.1 and belong to a later phase.

This does not by itself approve the scenario layout, starting quantities, AI difficulty, victory condition or full feature list.

### Villager targets

**Approved as owner-provided Villager targets for the current gameplay/UI direction:**

| Property | Target |
|---|---:|
| Hit points | 25 HP |
| Attack | 3 |
| Town Center training duration | 17 seconds |

These values apply to the Villager only. They do not approve any other unit's statistics, costs, attack type, armour, movement speed or production time, and they do not approve the complete 0.1 roster.

The 17-second training target is an EoA owner decision, not a value copied from the historical unit-stat CSVs. The historical comparison row lists a 25-second Villager training time; see the [unit-stat baseline review](../research/unit-stat-baseline-review.md). Do not silently substitute the historical value for the owner target. The target must ultimately be enforced by the authoritative simulation/production queue, with tests, not by a UI-only countdown.

### Starting setup and world rules

**Approved by the owner on 2026-12-01:** the six round-2 design rules recorded in detail below are accepted as EoA design principles:

- The Town Center is the only starting building; other buildings are built during the match.
- Villagers construct buildings over simulation time. Multiple builders can work on one building, and additional builders make it complete faster.
- Completed Houses increase population capacity.
- Buildings use tile-grid placement and defined logical footprints; overlap and unsuitable terrain are rejected.
- The AI follows the same gameplay and economy rules as the human; no hidden economic bonuses.
- The fixed authored scenario uses balanced, mirrored/equivalent starts and comparable resource access.

This approval does **not** set starting quantities, population numbers, construction rates, building costs/footprints or other numeric balance values.

## 3. Remaining proposed 0.1 match and gameplay scope

The owner-approved baseline above fixes the match format, active resources, Villager targets and round-2 starting/world principles. The following gameplay features and scope choices still need approval in Issue #1:

- The exact 0.1 unit roster and the gameplay roles assigned to the available Bow and Sword visual families.
- The complete building roster beyond the approved Town-Center-only start; House is the approved population-expansion building, while the initial military building and its product remain to be confirmed.
- The four resource work loops follow the owner-approved principles in economy round 3: berry Food gathering, finite/depletable tree Wood, a required Mining Camp before Gold/Stone mining, a universal Town Center drop-off plus specialized Mill/Lumber Camp/Mining Camp drop-offs, and limited Villager cargo with return-and-deposit. Exact source quantities, cargo capacity/mixing, depletion details, rates, art and costs remain open.
- Whether production queues, their FIFO behavior and their queue/cancellation rules are in 0.1.
- The combat command/targeting model and the attack/cooldown rules for the final selected roster.
- The exact selection and command-control subset included in 0.1.
- Per-player visibility/exploration rules and versioned local save/load, if retained in the final 0.1 scope.

The approved map principle is a single fixed authored scenario with balanced, mirrored/equivalent starts. Exact map dimensions and layout still need design. Starting Villager count, starting quantities of Food/Wood/Gold/Stone, Town Center baseline population allowance, House population bonus, costs, gather rates, carry capacities, construction work rate, building footprints and production timings remain numeric decisions. Existing prototype values are not automatically approved balance.

### Provisional design direction — round 1 (2026-12-01)

The owner responded positively to the recommended starting direction. The individual items below are recorded as **working proposals**, not as a final ruleset approval:

| Topic | Working proposal | Status |
|---|---|---|
| Initial combat roster | Villager, Sword melee unit and Bow ranged unit | Proposed; names/roles/stats still need confirmation |
| Food gathering | Foraging from berries/food bushes | Approved in economy round 3; source quantity, depletion/regrowth and art details remain open |
| Wood gathering | Chop finite trees; depleted trees are removed as usable sources | Approved in economy round 3; yield, depletion threshold, stump visuals and regrowth details remain open |
| Combat response | Units attack only after an explicit player attack order | Proposed; automatic defensive behavior is not included in this first rule |
| Production | Each building has a FIFO queue; multiple units can be queued and produced one at a time | Proposed; queue capacity and cancellation/refund rules remain open |
| Victory | Destroy the opposing Town Center to win | Proposed; not yet approved |

The round-1 combat roster, attack-order behavior, FIFO queue and Town Center victory condition remain unapproved proposals. The Food and Wood gathering methods in that first round were clarified and approved in economy round 3. Round 3 also approved the Gold/Stone Mining Camp prerequisite, specialized drop-off roles and carrying/return/deposit principles.

### Approved starting setup and world rules — round 2 (2026-12-01)

**Owner approval:** Jaap explicitly approved all six rules below as EoA design rules. This approves the gameplay principles and opening structure, **not the numeric balance values** or the entire 0.1 ruleset.

| Topic | Approved design rule | Practical consequence |
|---|---|---|
| Starting buildings | Start with the Town Center only. | Houses and military/economic buildings are constructed during the match; they are not free starting structures. |
| Construction | Villagers construct buildings over simulation time. Multiple Villagers may work on the same building, and additional builders make it complete faster. | A building begins as a foundation and receives builder work through authoritative simulation ticks. The exact work-rate and scaling formula remain open. |
| Population | Completed Houses increase the player's population capacity. | Players must plan housing before capacity is exhausted. The Town Center's baseline allowance and each House's population bonus remain numeric decisions. |
| Placement | Buildings are placed on the logical tile grid and occupy a defined footprint. Overlap and unsuitable terrain are rejected. | Each building definition needs a footprint; placement checks the full occupied area, independent of sprite dimensions and camera zoom. |
| AI fairness | The AI plays by the same gameplay and economy rules as the human. | No free resources, reduced costs, faster production/construction or hidden economic bonuses. Difficulty comes from decision quality and strategy. |
| Scenario layout | The fixed authored 0.1 map uses balanced, mirrored/equivalent starts and comparable resource access. | Both sides should have equivalent starting space, resource quantities and travel distances. |

#### Consequences and dependencies

- Starting with only a Town Center means the opening workforce must be able to gather and construct the first House. Starting Villager count and starting stockpiles of all four resources therefore need to be chosen together; Food and Wood must support the opening build, while initial Gold and Stone amounts should be chosen consistently with the intended early mining progression.
- Because Houses add capacity, the Town Center (or a shared match rule) needs a **baseline population allowance** so the starting workforce and initial training are possible. No exact cap is approved yet.
- The opening build order should be testable: gather enough Wood, place a House, assign one or more Villagers to complete it, then expand with the military/economic buildings that are approved for 0.1.
- Multi-builder construction must advance through simulation ticks, not animation speed or render frames. The approved rule is that additional builders speed up completion; diminishing returns, maximum effective builders, interruption, repair and cancellation remain separate details.
- Grid placement requires each building definition to carry a stable logical footprint. Logical occupancy must be independent of sprite dimensions and camera zoom. The exact placement-blocking policy for units, trees, resource nodes and terrain remains to be specified.
- A fair AI and mirrored map reinforce one another: both sides use the same starting rules, unit/resource amounts, costs, build/train times, population limits, visibility and combat rules, with equivalent access distances. AI difficulty may vary planning quality and strategic choices, not economic rules.

#### Numeric values and edge cases still open

The following are deliberately **not** decided here: starting Villager count; starting quantities of all four resources; Town Center baseline population allowance; population added by each House; House and Barracks costs/footprints; construction work rate and multi-builder scaling; exact terrain/occupancy restrictions; queue capacity; and AI difficulty levels. These belong in later design rounds and the versioned EoA profile, not in this approval as invented numbers.

### Approved resource collection and logistics — economy round 3 (2026-12-01)

Jaap explicitly approved all five selected options as **EoA design rules**. The principles are fixed; numeric values and implementation edge cases remain open:

| Topic | Selected proposal | Status / open details |
|---|---|---|
| Food source | Villagers gather Food from berries/berry bushes. | Approved; source quantity, depletion/regrowth and exact gathering behavior remain open. |
| Wood source | Villagers chop finite trees; a depleted tree is removed as an available Wood source. | Approved; amount of Wood per tree, depletion threshold, stump/visual aftermath and regrowth policy remain open. |
| Gold and Stone | Villagers must have a Mining Camp built before they can mine either resource. | Approved; mine placement/proximity, mine reserves, depletion and detailed Mining Camp rules remain open. |
| Drop-off | The Town Center accepts all four resources. Specialized drop-off buildings accept their associated resources: Mill → Food, Lumber Camp → Wood, Mining Camp → Gold/Stone. | Approved functional roles; exact placement rules, costs, footprints and construction details remain open. |
| Carrying | Each Villager carries a limited amount of gathered resources, returns to an eligible drop-off and deposits the cargo before it enters the player's stockpile. | Approved; capacity, cargo mixing, gathering batch size and exact deposit behavior remain open. |

#### Approved gameplay consequences

- The Town Center remains the only starting building and provides a universal drop-off. The opening economy therefore does not require a Mill, Lumber Camp or Mining Camp before the player can deliver resources.
- Gold and Stone mining cannot start until the player has constructed a Mining Camp. Exact mine proximity or work-radius behavior is not prescribed yet.
- Mill, Lumber Camp and Mining Camp have approved specialized drop-off roles. A Mill can be placed near berries, a Lumber Camp near a forest and a Mining Camp near ore to reduce Villager return travel.
- Limited carrying capacity makes distance matter. Gathering, walking back, unloading and resuming work must be represented by the simulation; gathered cargo must not be added instantly to the shared stockpile.
- Finite trees make wood access a map-level planning concern. The fixed balanced map must provide equivalent starting forest access and enough usable Wood for both players.
- These activities require visible resource nodes and work-action presentation. Missing berry-gathering, woodcutting and mining animations or world sprites need original EoA art or a separately approved temporary placeholder; this is an implementation/art dependency, not an unapproved gameplay rule.

These approved principles do not set numerical values or settle berry/mine depletion, resource regeneration, cargo mixing, exact depot radius or work rates.

## 3A. First civilization / visual theme — recommendation only

**Working recommendation:** use the **Britons** as the first visual/content pilot so the first playable slice has one coherent medieval identity and the available Bow art has an obvious place in the presentation.

This is not yet an approved civilization ruleset. Before adding civilization-specific runtime data, the owner must confirm:
- whether Britons are the first 0.1 theme;
- which 0.1 units and buildings are actually in the roster;
- whether the first playable version has one fixed faction identity and no civilization-selection screen;
- whether any unique bonuses or technologies are explicitly deferred.

Until Issue #1 is updated with that confirmation, keep the content schema civilization-neutral. Do not infer a Britons bonus, unit statistic, unique technology or final roster from the visual recommendation alone.

## 4. Unit roster and current art inventory

**The final 0.1 roster remains open.** The historical Villager/Spearman comparison is not a roster decision, and the presence of a sprite family does not itself approve a gameplay role.

The reviewed visual families currently include:

| Visual family | Reviewed presentation |
|---|---|
| Unarmed / Villager | Idle, Walk Forward and Death |
| Bow-equipped | Idle, Walk Forward, Attack and Death |
| Sword-equipped | Idle, Walk Forward, Attack and Death |

The reviewed unit sheets use separate Body and Shadow layers and directional frames. The Villager baseline uses the Unarmed Idle and Walk presentation. Bow and Sword are possible art/gameplay candidates, but their final unit names, roles, costs, combat properties and inclusion in 0.1 have not been approved. No dedicated Spearman-specific visual family has been confirmed.

### Work-action and resource-world art

Dedicated work animations and matching resource-world visuals have not been confirmed for woodcutting, mining or hunting. Idle and Walk animations are not substitutes for those actions.

For every gathering activity selected for 0.1, the project must explicitly choose one of:
1. create original EoA work/resource art;
2. define and approve a temporary placeholder; or
3. defer that activity.

The four-resource decision means Gold and Stone are active gameplay resources, not merely UI vocabulary. Their exact mining/source mechanics and the associated resource-world art must still be designed. Role labels such as Shepherd, Forager, Miner and Hunter do not by themselves approve a particular gathering mechanic or balance value.

## 5. Proposed building roles and production

The initial building candidates are:

| Building | Proposed role | Approval |
|---|---|---|
| Town Center | Starting base, Villager production, resource drop-off and population support | Proposed |
| House | Increases population capacity when completed | Proposed |
| Barracks | Produces the combat unit(s) selected for 0.1 | Proposed; roster unresolved |
| Mill | Specialized Food drop-off, especially near berry bushes | Approved functional role; cost, footprint and construction values open |
| Lumber Camp | Specialized Wood drop-off, especially near forests | Approved functional role; cost, footprint and construction values open |
| Mining Camp | Required prerequisite before Gold/Stone mining; specialized drop-off for both ores | Approved functional role; cost, footprint and mine-proximity rules open |

Do not encode Spearman as the Barracks product until Issue #1 selects that unit. The Villager's 17-second Town Center training target is the only production duration currently specified by the owner.

Building placement must validate the full footprint and legal terrain. Construction progress and production progress belong to the simulation, not to animation playback or presentation timers.

## 6. Economy and HUD boundary

**All four resources are approved active 0.1 resources: Food, Wood, Gold and Stone.** Each must exist in the authoritative economy and be obtainable and spendable through approved gameplay rules. This corrects and supersedes the earlier Food/Wood-only restriction.

The collection and delivery principles selected in economy round 3 are approved and recorded above. Exact costs and the assignment of resource costs to units/buildings/technologies remain open. No resource should be implemented as a cosmetic counter with no gameplay source or spending use.

The Units counter is population/status, not a fifth resource. Any resource sheet or atlas is presentation input only; it is not the source of truth for resource definitions, quantities, costs or simulation rules. Those belong in the versioned content definitions and simulation.

The project's data-driven content proposal is tracked separately in [Issue #8](https://github.com/japiohopman/EoA/issues/8); the scalable sprite manifest/loading pipeline is tracked in [Issue #36](https://github.com/japiohopman/EoA/issues/36). Content definitions and sprite manifests have distinct responsibilities: definitions reference stable sprite IDs, while the asset manifest describes files, clips, frames, anchors and loading bundles.

## 7. Victory condition — still open

A Town-Center-based win/loss condition has been proposed:

- destroy the opponent's Town Center to win;
- lose your own Town Center to lose.

This is an EoA scenario rule, not a claim about all standard AoE2 victory modes. **It remains unapproved** until the owner confirms the exact condition and any exceptions in Issue #1.

## 8. Proposed exclusions for 0.1

The following are proposed exclusions, subject to owner approval:

- Age advancement and a full technology tree.
- Civilization selection, civilization bonuses and unique technologies.
- Large additional unit classes, siege and naval gameplay.
- Trade as an additional resource-acquisition mechanism.
- Advanced formations, control groups, patrol, stance systems and complex command queues.
- Campaigns, a mission editor and random-map generation.
- Multiplayer, ranked play, matchmaking, lobbies and AoC protocol compatibility.
- Large-scale mod/content-editor support.

Excluding advanced controls does not mean the initial interface can be unfinished: selection, commands, feedback and responsive desktop usability still need to be coherent.

## 9. Historical unit-stat research and safe interpretation

The repository contains AoK, AoC, Forgotten Empires and African Kingdoms unit-stat tables. Their Villager and Spearman base rows were compared and are identical across those four snapshots for the fields recorded in the research note. This is a historical comparison only, not a current Definitive Edition export and not an approved EoA balance table.

In particular:
- The historical Villager row lists 25 HP and attack 3, which happen to match the owner's current Villager targets.
- The historical row lists 25 seconds of training time, which does **not** match the owner's 17-second EoA target.
- Historical Spearman data does not approve Spearman as an EoA unit.
- Bonus classes differ by edition; do not merge them into a universal definition.

A repository comparison found that the reviewed unit-stat material is content-equivalent to corresponding OpenAge reverse-engineering files. Provenance and licensing remain open under Issues #2 and #6. Do not copy or redistribute those tables as independently researched EoA data until those reviews are resolved. See the [unit-stat baseline review](../research/unit-stat-baseline-review.md).

## 10. Versioning and implementation rules

- The proposed profile identifier is eoa-0.1. A scenario and save must identify the exact profile/content version they require.
- Keep immutable unit/building/resource definitions separate from mutable match state such as current HP, position, order, inventory, cooldown and queue progress.
- Use stable IDs and typed references rather than making display names or sprite filenames act as identifiers.
- Treat JSON as the proposed canonical format for game content, with schema validation at load/build boundaries; see Issue #8 for the implementation contract. Do not maintain parallel authoritative JSON and YAML copies.
- Keep simulation mechanics in typed code/systems. Content data provides values and capability references; it must not become arbitrary executable gameplay logic.
- Sprite metadata, atlas pages, frame layout, anchors and load bundles belong to the separate asset manifest/pipeline in Issue #36.
- Validate definitions and references once at content load/build time, not on every rendered frame.
- Every inherited or researched value must retain evidence, edition/version and confidence. Every new balance value must be labelled as an EoA design decision.

The complete simulation/rendering architecture is governed by the accepted architecture notes and their issues; this ruleset proposal does not reopen those decisions.

## 11. Approval checklist

Only the partial decisions explicitly confirmed by the owner are checked. All other items remain proposals:

- [ ] Confirm the remaining round-1 proposals: candidate Villager/Sword/Bow gameplay roster, explicit attack orders, FIFO production queues and Town Center victory. Food from berries and finite/depleting tree Wood were subsequently approved in economy round 3 and are checked separately below.
- [x] Approve the six round-2 starting/world design rules: Town Center-only start, time-based Villager construction with faster multi-builder completion, Houses adding population capacity, tile-grid footprint placement with overlap/terrain validation, rules-identical AI and balanced mirrored starts. All numeric values remain open.
- [ ] Approve the DE-inspired product/UX reference.
- [ ] Approve an original, edition-neutral eoa-0.1 rules profile.
- [x] All four resources — Food, Wood, Gold and Stone — are active and usable in 0.1. Exact gathering methods, source objects, costs, starting quantities and spending assignments remain open.
- [x] Offline single-player: one human versus one AI on one fixed authored scenario; multiplayer is post-0.1.
- [x] Villager targets: 25 HP, attack 3 and 17-second Town Center training.
- [x] Approve the five economy round-3 principles: berries for Food; finite/depleting trees for Wood; Mining Camp prerequisite for Gold/Stone mining; universal Town Center plus specialized Mill/Lumber Camp/Mining Camp drop-offs; and limited Villager cargo with return-and-deposit. Numeric values and art details remain open.
- [ ] Approve the complete 0.1 unit roster and the gameplay roles of the Bow/Sword visual families.
- [ ] Approve the initial building set and Barracks production role.
- [ ] Approve the remaining 0.1 gameplay scope and exclusions, including whether the Britons are the first fixed visual/content theme.
- [ ] Approve the Town-Center-based victory/defeat condition.
- [ ] Approve all remaining numeric rules and balance values through the versioned profile.
