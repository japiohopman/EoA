# Decision 0001 — Ruleset reference and 0.1 scope

> Status: **PROPOSED — awaiting Jaap's approval**
> Date: 2026-11-28
> Related issue: [#1 — Choose the EoA ruleset, reference edition and 0.1 gameplay scope](https://github.com/japiohopman/EoA/issues/1)

This document proposes a product/rules baseline for EoA 0.1. It is not accepted until the project owner approves it in Issue #1. Implementation must continue to treat all numerical values as unapproved until they are explicitly recorded in the versioned EoA rules profile.

## 1. Decision in brief

**Use the current Age of Empires II: Definitive Edition experience as EoA's product-quality and interaction reference, but make EoA 0.1 an original, edition-neutral rules profile.**

Suggested rules profile identifier: `eoa-0.1`.

This means:

- EoA should feel like a modern AoE2-style RTS in its readable isometric world, responsive unit control, familiar economy, construction, production, combat feedback and match flow.
- AoE2: Definitive Edition is a design/UX reference, not an authority for copying its exact balance, binary formats, assets, interface artwork, sounds or proprietary implementation.
- EoA owns its own unit/building values, timings, resource economy, scenario, victory condition and content definitions.
- The old AoC 1.0c research remains historical research only. It does not define EoA 0.1 or its networking.
- Every numerical runtime value must be explicit, versioned, testable and marked as an EoA design choice or independently verified fact.

## 2. Compared options

| Option | Advantages | Disadvantages | Assessment |
|---|---|---|---|
| AoC 1.0c as the authoritative baseline | Existing EoA notes contain some AoC-era observations and packet research; a named old build is more bounded than “all of AoE2” | It is not the modern experience Jaap wants; current notes are incomplete and contain unknowns; old packet observations do not help an offline 0.1 game | Do not select as the 0.1 rules authority |
| Current AoE2: Definitive Edition as the exact rules baseline | Closest to the desired contemporary game experience; offers current examples for interface, feedback, controls and overall RTS feel | The game is actively patched and expanded. Official updates change balance, AI and pathfinding; exact compatibility would require pinning a build and independently validating every value and mechanic. It would also blur EoA's own design with a proprietary game's rules | Use as an ongoing product/UX reference, not as the exact rules contract |
| Original, edition-neutral EoA profile | EoA can be designed and tested independently; no ambiguous mixing of AoK/AoC/DE tables; every value has clear ownership and can evolve through profile versions | Risks drifting away from recognizable AoE2 pacing unless the core loop and design goals stay explicit | **Recommended for 0.1**, paired with DE as the product-quality reference |

### Why not pin the current DE build?

The official Age of Empires site lists [DE Update 188329](https://www.ageofempires.com/news/age-of-empires-ii-definitive-edition-update-188329/) dated 27 October 2026, with the title screen identifying build 188329. The earlier [Update 185872](https://www.ageofempires.com/news/age-of-empires-ii-definitive-edition-update-185872/) dated 22 September 2026 added units and included a core pathfinding and AI update. This shows why a precise DE rules baseline needs a pinned build and recurring re-validation. EoA does not need that maintenance burden for its first original rules profile.

## 3. Proposed 0.1 match

### Match format

- One human player against one AI opponent.
- Offline, single-player only; no accounts, matchmaking, lobby or network protocol.
- One authored, fixed isometric scenario. It is not a random-map generator.

**Owner-approved partial decision — 2026-11-28:** Jaap confirms 0.1 is offline single-player: one human player versus one AI on one fixed authored scenario. Multiplayer is explicitly out of scope for 0.1 and may be designed only as a later phase.
- Two sides, each with one Town Center and equivalent starting conditions.
- The scenario must be deliberately fair: mirrored/equivalent starts, balanced resource access and no hidden resource advantage for the AI.
- The AI uses the same resource costs, population rules, movement, construction, production, visibility and combat rules as the human.

The exact map dimensions and starting quantities remain tuning values to be set in the EoA profile and validated by scenario tests; do not copy them from the current prototype.

### Units

**The final 0.1 unit roster is still open. Do not treat the historical Villager/Spearman stat comparison as a roster decision.** The current art inventory informs what can be shown, but art availability alone does not determine the gameplay roster.

#### Available unit art

The repository's current `public/assets/x180p_unit_hero/` set contains these visual families, with separate Body and Shadow sheets and 16 direction angles:

| Visual family | Available clips | Observed grid |
|---|---|---|
| Unarmed / Villager | Idle, Walk Forward, Death | Idle 4×4; Walk 6×4; Death 6×5 |
| Bow-equipped unit | Idle, Walk Forward, Attack, Death | Idle 4×4; Walk/Attack 6×4; Death 6×5 |
| Sword-equipped unit | Idle, Walk Forward, Attack, Death | Idle 4×4; Walk/Attack 6×4; Death 6×5 |

**Owner clarification — 2026-11-30:** use Unarmed Idle and Walk Forward for the Villager baseline. Bow and Sword each have their own movement/idle and Attack presentation sets. The current reviewed set does not establish a Spearman-specific visual family, so Spearman must not be assumed as the 0.1 combat unit.

#### Missing work-action and resource-world art

The following visual work is not currently available and must be planned as original EoA art or explicitly deferred:

| Activity | Missing unit animation | Missing world/resource sprites |
|---|---|---|
| Woodcutting | Dedicated chopping action | Tree/resource visuals for the chopping/felling interaction |
| Mining | Dedicated mining action | Mineable stone/ore resource visuals |
| Hunting | Dedicated hunting action | Huntable animal/resource visuals |

Idle/Walk clips can represent standing and movement; they do not replace the missing work-action animation or resource-world sprites. The 0.1 ruleset must either include an art-production task for any selected work activity, define an acceptable temporary placeholder, or defer that activity. The choice remains open.

The presence of Bow and Sword attack clips makes those visual families candidates for the initial combat roster, but does not by itself approve their gameplay roles, names, costs or balance. The roster must be confirmed in Issue #1 before unit definitions and production requirements are frozen.

### Buildings

| Building | 0.1 role |
|---|---|
| Town Center | Starting base, Villager production, resource drop-off and population support |
| House | Increases population capacity when completed |
| Barracks | Produces Spearmen |

Building placement must validate the full footprint and legal terrain. Buildings are constructed by Villagers over simulation time; they do not appear instantly as completed structures.

### Resources

For this deliberately small first match, use **Food and Wood** as the two active resources:

- Food supports Villager production and the unit economy.
- Wood supports building/unit-production costs as defined by the approved EoA profile; its exact spending allocation is still open.
- Gathering uses a complete worker loop: receive order, travel, gather into carried inventory, return to a valid drop-off and deposit.

Gold and Stone are deferred until 0.1 includes meaningful units, buildings or technologies that spend them. Do not show unused resources merely to imitate the four-resource HUD. Add them in a later rules-profile version with real economy sinks.

**Owner-approved partial decision — 2026-11-28:** Jaap agrees that Food and Wood are the only active resources in EoA 0.1, with Gold and Stone deferred until gameplay has a real use for them. This approves the resource-selection rule only; it does not approve the rest of the 0.1 roster, match scope, victory condition or rules-profile proposal.

#### Resource UI art — owner-reported, pending repository sync

Jaap described a new sprite sheet at `public/assets/UI/resorce-ui.webp` (filename spelling as supplied). It is arranged as **2 columns × 3 rows**:

| Cell | Visual |
|---|---|
| Row 1, column 1 | Wood |
| Row 1, column 2 | Stone ore |
| Row 2, column 1 | Meat / Food |
| Row 2, column 2 | Units |
| Row 3, column 1 | Gold |
| Row 3, column 2 | UI window/panel overlay that can be placed over the other five cells |

The resource icons are aligned to the left of their cells, leaving space on the right for quantities. The "Units" cell is a UI counter/presentation slot, not a resource type. The panel/window cell is an overlay element, not a sixth resource.

**Repository verification note — 2026-11-30:** this asset path was not found on GitHub `main` or the current ruleset PR branch when checked. Treat the layout above as owner-provided design information until the file is committed/pushed and its dimensions/slicing are verified.

This UI layout does **not** change the already-approved 0.1 resource decision: Food and Wood remain the only approved active 0.1 resources. Stone and Gold cells may be reserved for a later profile or kept hidden/disabled in 0.1; their presence in the sheet is not approval to add them to the economy. The meat/food icon also does not by itself decide whether Food comes from hunting, farming, foraging or another system.


### Core commands and systems

- Support single-unit selection only for the basic 0.1 control path. Box selection, multi-selection and control groups are deferred to the expanded controls issue (#26).
- Issue move and gather orders with familiar point-and-command interaction.
- Return carried resources and deposit them at a valid drop-off.
- Place House/Barracks footprints and assign Villagers to build.
- Select a Town Center/Barracks and queue Villagers/Spearmen.
- Issue attack-target orders to Spearmen.
- Show contextual information and clear feedback for selection, orders, queues, resource delivery, construction and combat.
- Support per-player visible/explored/hidden map states (fog of war).
- Save and resume the local single-player match with a versioned save format.

### Victory condition

For this first scenario, the match ends when one side's Town Center is destroyed:

- Destroy the opposing Town Center to win.
- Lose your own Town Center to lose.

This is an **EoA 0.1 scenario rule**, not a claim about the full standard victory options of AoE2.

## 4. Explicitly out of scope for 0.1

- Age advancement and a full technology tree.
- Civilization selection, civilization bonuses and unique units/technologies.
- Archers, cavalry, siege, monks, ships and naval combat.
- Gold/Stone economy and trade.
- Formations, control groups, patrol, stance systems and advanced command queues.
- Campaigns, scripted mission editor and random-map generation.
- Multiplayer, ranked play, matchmaking, lobbies and AoC protocol compatibility. Multiplayer is explicitly post-0.1, not a feature to implement during the first release.
- Large-scale mod/content editor support.

Some user-interface polish and accessibility are not excluded by this gameplay scope: EoA should still be readable, responsive and usable on supported desktop browser sizes.

## 5. Historical unit-stat research

The existing AoE2-era tables under `reverse_engineering/unit_stats/` have been reviewed for Villager and Spearman as historical comparison candidates only. This does not select Spearman, or any other combat unit, for the EoA 0.1 roster. The base rows for both units are identical across the Age of Kings, Age of Conquerors, Forgotten Empires and African Kingdoms CSVs. The findings and field-by-field comparison are in [the unit-stat baseline review](../research/unit-stat-baseline-review.md). This is historical research, not a current DE data export or approved EoA balance. The Spearman bonus categories differ by edition.

The repository also contains Age of Empires I unit-stat files; those are explicitly out of scope for the AoE2 baseline.

**Important provenance limitation:** the unit-stat material is content-equivalent to corresponding OpenAge reverse-engineering files. Do not copy these rows into the EoA runtime profile or redistribute them as independently researched EoA data until Issues #2 and #6 resolve provenance/licensing. Use the review to identify fields and independent verification needs.

## 5. Numerical values that still require validation

**No current prototype value or historical table value is approved automatically.** Each value must be explicitly entered into `eoa-0.1`, given a unit, tested and tuned through repeatable scenarios.

| Category | Values to establish |
|---|---|
| Start/scenario | Starting Villager count, starting resources, Town Center positions, map dimensions, initial population cap, starting visibility |
| Unit definitions | Food/Wood cost, hit points, damage, armour, attack interval, melee range, movement speed, line of sight, training time, population use |
| Buildings | Construction cost, hit points, footprint, placement rules, build work/time, population support, production queue capacity |
| Economy | Gather rate by resource, carry capacity, resource-node quantity, drop-off rules and any decay/regeneration |
| Population | House and Town Center capacity, population limit, reservation timing for queued units |
| Combat | Target acquisition, valid target classes, damage calculation, attack cooldown, attack range and building damage rules |
| AI/scenario | Decision intervals, difficulty policy, resource fairness and measurable win-rate target |

The first balance pass should be deliberately simple. The goal is a coherent, testable match, not numerical parity with DE.

## 6. Versioning and evidence

- The profile identifier is `eoa-0.1`; future balance/rule changes must update a versioned profile rather than silently changing old saves/replays.
- Keep immutable content definitions separate from runtime entity state.
- A scenario records which profile version it requires.
- Each value is classified as an EoA design decision, a verified external fact, an assumption or an unknown, following the evidence policy in the roadmap.
- Historical AoK/AoC/Forgotten Empires/African Kingdoms tables may be consulted for research, but are not automatically imported into the EoA profile.
- The provenance/licensing review of OpenAge-identical files remains a separate gate under [Issue #2](https://github.com/japiohopman/EoA/issues/2) and [Issue #6](https://github.com/japiohopman/EoA/issues/6).
- Only original or properly licensed art, sound, fonts and other assets may ship. DE's visual/audio assets and proprietary implementation are not EoA assets.

## 7. Approval checklist

This proposal is awaiting owner review. Checked items below are partial decisions already approved by Jaap; unchecked items remain open:

- [ ] Approve the DE-inspired product/UX reference.
- [ ] Approve the original edition-neutral `eoa-0.1` rules profile.
- [ ] Approve the unit/building scope and the remaining exclusions.
- [x] Confirm Food and Wood as the only active 0.1 resources; defer Gold and Stone until they have meaningful gameplay uses (Jaap approved this partial decision on 2026-11-28).
- [x] Confirm offline single-player only: one human versus one AI on one fixed authored scenario; multiplayer is out of scope for 0.1 and deferred to a later phase (Jaap approved this partial decision on 2026-11-28).
- [ ] Approve the EoA-specific Town Center victory condition.
- [ ] Agree that all numeric values remain explicitly unvalidated until a separate profile/balance pass.

