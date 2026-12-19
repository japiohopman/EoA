# EoA — current project status

**Last reconciled:** 2026-12-19  
**Implementation baseline inspected:** `997837d0d24f46743853e2effe59c348b6be510d` (unit-avoidance movement commit after PR #95)  
**Product target:** a personal, non-commercial, local-first Age of Empires II-style game-jam game. See [Project Brief](PROJECT_BRIEF.md).

## Current delivery status

**Working prototype — a complete match loop is not finished or manually accepted yet.**

EoA runs locally in a desktop browser without a backend, account, mobile build or paid service. The player and opponent now share the core fixed-tick economy, construction and production paths. Strategic quality, full-match balance and manual browser acceptance still need work.

### Implemented in code and automated tests

- Canvas 2D isometric world, 64×64 match map, terrain manifest, minimap and compact contextual HUD. Camera navigation includes keyboard/minimap controls plus smooth mouse-edge scrolling on all four sides and diagonally; edge pressure accelerates toward the border, movement is zoom-compensated and map-bounded, and hover/build previews refresh while panning (PR #99). Drag-selection and loss of browser focus disable edge-scroll input.
- Dedicated mirrored `FIRST_MATCH_SCENARIO`: one Town Center per side, two Villagers and provisional Bow/Sword units per side, equal starting stockpiles and mirrored resource nodes.
- Click/drag selection, group movement, keyboard zoom, mouse-edge camera scrolling and deterministic A* path planning. Ordinary individual Move orders re-path around newly blocked waypoints with a bounded retry budget and visible blocked status (PR #70). Movement enforces deterministic 0.50-tile centre spacing, reserves nearby unit-clearance cells and re-plans military formations as one shared group when a unit/building blocks a formation slot (PR #72). Deterministic collision-safe side-steps now let units pass head-on and crossing traffic; consecutive blocked steps trigger route recovery for individual Move orders, military formations and Villager Gather/Build routes, with formation fallback preserving each member's destination (movement commit `997837d0`). Cargo, resource-node amounts, stockpiles and construction progress remain preserved. The group HUD uses a fixed three-row grid and HP overlays inside unit portraits. Original `.cur` assets provide select/hand/build/gather/attack/unavailable cursors (PRs #62–#63). Combat-only Bow/Sword selections right-click enemy units/buildings to attack and ground to move (PR #66); cursor hover and attack commands share the same eligibility rules for live enemy targets (PR #67).
- Four-resource Villager loop: berries/Food, finite trees/Wood, Gold and Stone; carry, return and deposit; completed Mining Camp prerequisite for Gold/Stone. A destroyed or otherwise ineligible drop-off is never used for a deposit: cargo stays with the Villager if no valid alternative exists, or is routed to another eligible same-team Town Center and deposited exactly once (PR #76). A resource node depleted before arrival ends the gather task without granting resources; if it depletes while carrying cargo, the cargo is returned and deposited exactly once (PR #78). Automated tests now exercise two full gather/carry/return/deposit/resume trips for each of Food, Wood, Gold and Stone, verify the completed same-team Mining Camp prerequisite, recover safely when a valid same-team Town Center only becomes available later, and reject cross-team gather orders (PR #80).
- Provisional first-match resource profile (PR #88): per side, 4 berry bushes × 90 Food, 8 trees × 70 Wood, 4 Gold veins × 180 and 4 Stone deposits × 180. Gather rates are 0.8 Food/s, 0.55 Wood/s, 0.45 Gold/s and 0.4 Stone/s; a full 10-unit load therefore takes 12.5s, ~18.2s, ~22.2s and 25s respectively, excluding walking/unloading. These are EoA playtest values, not historical AoE2 data. Sources display a reserve gauge and leave a visible remnant at depletion; the first-match profile does not currently regrow bushes or respawn sources. Procedural source silhouettes and work-action overlays are temporary art. Stone still has no meaningful spending use in the current cost definitions, and browser balance/readability still need testing.
- Worker-driven House, Barracks and Mining Camp construction sites, fixed-tick progress, multiple builders and resumable work; the renderer progressively reveals foundation, walls, doorway and roof from that same progress (PR #60). A zero-HP unfinished site rejects new Build orders, releases active builders and their movement paths, receives no further construction progress and can never be restored to full HP; the already-paid placement cost remains spent (PR #82). Destroyed unfinished sites are removed from the world so their full footprints become available for new placement (PR #86). A fixed-tick lifecycle regression covers a placed House being built by a Villager, completed, destroyed by enemy combat and removed from the world, without a stale builder task or cost refund (PR #84).
- Full building placement footprints and validation: Town Center 4×4, House 2×2, Mining Camp 2×2 and Barracks 3×3. Every footprint cell is checked for bounds, grass/dirt terrain, units, resources and other buildings; a matching green/red preview is rendered. Navigation and builder/resource drop-off routes use the footprint perimeter (PR #64).
- Timed Town Center Villager and Barracks Bow/Sword production queues, progress, population reservation, cancellation, team-specific costs and blocked-spawn handling. Rejected production orders explain invalid/unfinished buildings, incompatible unit/building combinations, queue capacity, population caps and exact resource shortages without deducting resources (PR #68). Selected player Town Centers/Barracks now show a live five-slot queue with unit order, active training progress, blocked/queued state and per-item cancellation. Rapid repeat clicks are applied sequentially; costs and population are reserved on acceptance (PR #95).
- Prototype Bow/Sword target-based attacks, unit/building damage, Town Center victory/defeat and result/replay UI. A Bow/Sword unit automatically counterattacks when targeted by an enemy combat unit, replacing a stale Move order; an existing valid attack order is preserved and Villagers do not retaliate (PR #93). PR #95 adds separate per-unit recognition and weapon ranges (Sword 5.5 / 1.25 tiles; Bow 8 / 4.5 tiles), visible selected-unit circles and Offence/Defence stances. Offence acquires targets inside its recognition circle and stops pursuing once the target leaves that original circle; Defence holds fire until attacked, returns fire and is bounded by the defender's recognition radius. Manual attack orders remain explicit player commands. These numerical values are provisional EoA tuning, not historical AoE2 stats.
- Fixed-tick opponent prototype: combat, gathering, construction and production now use shared commands (PRs #52, #54, #56 and #58). Enemy Villagers gather Food/Wood, build a House near population capacity, build their own Mining Camp and then a Barracks, and unlock Gold/Stone only after camp completion. The AI queues and spawns Bow/Sword reinforcements using the same costs, queue timing, population and spawn rules as the player. Its strategy and difficulty still need playtesting.
- Web Audio event controller and acknowledgement events for selected Villager and accepted Move/Gather commands.
- Unit movement now runs at 0.50 world tiles/second; walk/idle/combat sprite playback is 20/15 FPS (+25% versus the prior prototype settings). These are provisional pacing values awaiting manual feel testing.
- Tests for the current simulation, scenario, navigation, construction/production, combat radii/stances, repeated production queue orders, staged building visuals, HUD, sprites, terrain, static server and audio controller.

### Not yet complete or manually verified

- A full start-to-finish browser match, including build/train/attack/win/lose/replay, still needs Jaap's manual acceptance. PR #95's Offence/Defence and production queue controls are covered by CI, not yet accepted through a complete browser match.
- PR #88's provisional source counts, reserves, gathering rates, source hit targets and procedural picking/chopping/mining feedback still need browser playtesting; berry regrowth and a real Stone spending use remain open design/gameplay tasks. PR #90 moves nature decoration into scenario data and tests a three-tile clearance from all active resource nodes; rendered sprite bounds and visual readability still need browser confirmation.
- Opponent economy/army: Food/Wood gathering, House/Mining Camp/Barracks construction, own-camp Gold/Stone access and Bow/Sword reinforcement queues are implemented. Tactical priorities, strategic worker allocation and difficulty tuning remain unfinished.
- Browser verification of player Barracks actions, the five-slot queue, rapid repeated orders, per-item cancellation, blocked spawns and opponent reinforcement behavior.
- Manual playtest of three-row group selection, portrait HP overlays, contextual pointers, staged construction visuals, faster movement/animation pacing, dense/crossing unit traffic and the collision-avoidance movement commit. Mouse-edge camera feel still needs browser verification at normal and zoomed views, including all four sides and corners.
- Dedicated original building sprite sheets: current buildings are drawn with simple Canvas geometry, not SVG or sprite-sheet artwork.
- Manual playtest of full-footprint building placement, the green/red preview and workers approaching/building/delivering from structure edges.
- The 0.50-tile unit-spacing and dynamic formation-recovery rules are implemented and covered by tests (PR #72); collision-safe side-steps and stalled Move/formation/Gather/Build route recovery are covered by movement commit `997837d0`. Their feel in crowded browser play still needs validation, as does occupancy for static decorative nature props.
- Population/death/ownership edge cases and clear feedback for blocked non-production actions remain open; production rejection reasons are now explicit (PR #68).
- Combat and economy pacing/balance based on actual playtesting, including how the recognition circles read at normal zoom, Offence/Defence engagement feel and target-pursuit boundaries.
- Manual speaker/browser verification; per-asset provenance and applicable generation/service terms before distributing a public build.
- Save/load, Fog of War and other post-game-jam systems are deliberately parked.

## Architecture reality

| Area | Current state |
|---|---|
| Runtime | Native JavaScript modules, Canvas 2D, Node local server |
| Start | `npm start` → `http://127.0.0.1:4173` |
| Verification | `npm run verify` → syntax scan + Node test suite |
| CI | GitHub Actions on PRs and pushes to `main`, Node.js 26, read-only permissions, concurrency cancellation and job timeout |
| Dependencies | No external npm dependencies and no lockfile; no `npm ci` until dependencies are added |
| Simulation | Fixed-tick runner and deterministic command queue exist; `SimGame` remains behind a legacy adapter and some behavior is not yet fully migrated |
| Unit state | Formal lifecycle/activity transition tables now exist in `src/core/model/state-machines.js`; the legacy simulation adapter routes state changes through them, but broader simulation ownership is still migrating |
| Match flow | `playing → victory/defeat` is enforced by a terminal match-state transition; new-match/replay creates a fresh game and remains partly client-driven |
| Presentation state | Mutable client state in `src/main.js`; no Zustand store is installed |
| Renderer/input | `src/main.js` still coordinates DOM, Canvas, pointer state, camera, rendering and presentation |

## State machine versus Zustand

**An initial formal FSM layer now exists.** Unit lifecycle is constrained to `Alive → Dying → Dead`, activity uses an explicit transition table, and match results are terminal. The legacy adapter still owns much of the behavior; production queues, construction sub-states and client interaction modes are not separate FSMs yet.

Zustand is **a state store, not a finite-state machine**. It may help manage client-only presentation state if extracting the UI creates a real need for subscriptions. It must not own authoritative game state, resource totals, unit positions, combat or construction.

The next architecture work is incremental migration of authoritative behavior out of the legacy adapter, followed by extracting client presentation state. Consider Zustand's vanilla store only if the extracted UI demonstrates a real need for reactive subscriptions. Do not add XState or a new UI framework without a concrete complexity problem. See [State management and FSMs](architecture/state-management.md).

## GitHub work queue

### Active for the first game-jam match

- [#23 — Complete and playtest one local EoA match](https://github.com/japiohopman/EoA/issues/23) — master acceptance issue.
- [#9 — Fixed-tick simulation and command boundary](https://github.com/japiohopman/EoA/issues/9)
- [#10 — Authored match world and scenario](https://github.com/japiohopman/EoA/issues/10)
- [#11 — Movement and pathfinding](https://github.com/japiohopman/EoA/issues/11)
- [#13–#18 — Placement, construction, gathering, population, production and combat](https://github.com/japiohopman/EoA/issues/13)
- [#19 — Selection and movement controls](https://github.com/japiohopman/EoA/issues/19)
- [#21 — Opponent economy and combat AI](https://github.com/japiohopman/EoA/issues/21)
- [#26 — Contextual HUD and player feedback](https://github.com/japiohopman/EoA/issues/26)

### Parked outside the first game-jam delivery

Issues [#2](https://github.com/japiohopman/EoA/issues/2), [#3](https://github.com/japiohopman/EoA/issues/3), [#4](https://github.com/japiohopman/EoA/issues/4), [#8](https://github.com/japiohopman/EoA/issues/8), [#12](https://github.com/japiohopman/EoA/issues/12), [#20](https://github.com/japiohopman/EoA/issues/20), [#22](https://github.com/japiohopman/EoA/issues/22), [#24](https://github.com/japiohopman/EoA/issues/24) and [#36](https://github.com/japiohopman/EoA/issues/36) are retained for future research/features, but must not block the first local match.

[Issue #6 — asset/research provenance](https://github.com/japiohopman/EoA/issues/6) is a distribution gate: private local development can continue, but third-party material must have compatible rights recorded before it is included in a public game-jam build.

### Completed foundation work

- [#1 — Provisional game-jam ruleset](https://github.com/japiohopman/EoA/issues/1) — decision recorded and closed; values can be revisited after playtesting.
- [#7 — Lean GitHub Actions verification](https://github.com/japiohopman/EoA/issues/7) — implemented by PR #49 and closed.
- [#25 — Agent-friendly docs and workflow](https://github.com/japiohopman/EoA/issues/25) — implemented by PR #49 and closed.
- [PR #48](https://github.com/japiohopman/EoA/pull/48) — mirrored first-match scenario, merged.
- [PR #49](https://github.com/japiohopman/EoA/pull/49) — agent instructions, project brief/status, FSM/Zustand analysis and CI hardening, merged.
- [PR #51](https://github.com/japiohopman/EoA/pull/51) — initial formal unit lifecycle/activity and terminal match-result transitions, with regression tests guarding the transition boundary.
- [PR #52](https://github.com/japiohopman/EoA/pull/52) — combat-only opponent attack intents now use the shared fixed-tick command queue and side-aware command validation; the wider AI economy is still unfinished.
- [PR #54](https://github.com/japiohopman/EoA/pull/54) — initial opponent Food/Wood gathering through the shared command queue and team-specific resource stockpile, merged as `93cd4bb16729e522a3b3573efb449955d349639d`.
- [PR #56](https://github.com/japiohopman/EoA/pull/56) — side-aware construction commands; the opponent builds its House and own Mining Camp before Gold/Stone gathering, merged as `59155ea32cec8a5d23fdd1a6c46f1443b091fb4c`.
- [PR #58](https://github.com/japiohopman/EoA/pull/58) — provisional Bow/Sword Barracks production, side-aware production queue commands, contextual player UI and opponent Barracks/reinforcement AI, merged as `6460000e77b43de76ceb29487a9e6d6da6f3a493`.
- [PR #60](https://github.com/japiohopman/EoA/pull/60) — staged Canvas building construction visuals, three-row group selection with in-icon HP bars and 25% faster movement/animation; merged as `1952ec9092959591bc3bd6b8b5f8496b91c3d3e2`.
- [PR #62](https://github.com/japiohopman/EoA/pull/62) — original public-domain `.cur` cursor set replaces temporary SVG pointers; embedded hotspots used; merged as `ae1d4e54298ce860f5b8b3cb8edc5baa65aedb57`.
- [PR #63](https://github.com/japiohopman/EoA/pull/63) — serve `.cur` with the correct image MIME type and show Sword cursor automatically over enemy targets when a Bow/Sword-only selection is active; merged as `cca27a042f0322688ab9baa96cedb25bdee80f40`.
- [PR #64](https://github.com/japiohopman/EoA/pull/64) — full structure footprints, terrain/occupancy validation, matching multi-tile preview and footprint-aware navigation/construction/drop-off; merged as `5cfa6c2073178e561e848f8a4a6ee8c4cf86c096`.
- [PR #66](https://github.com/japiohopman/EoA/pull/66) — right-click enemy targets attacks with a combat-only selection, while ground right-click remains movement; merged as `2ac0e63e7be5b09679aacc56592245f1ceb33fb2`.
- [PR #67](https://github.com/japiohopman/EoA/pull/67) — shared target eligibility keeps automatic attack cursor feedback aligned with actual attack commands; merged as `e97e9dde1d6b359d1505fd7be988d38aebadb9c1`.
- [PR #68](https://github.com/japiohopman/EoA/pull/68) — specific side-aware production rejection reasons and regression tests; merged as `3465ada2c9c7f08e97a5489799e7c3d1c82b1d96`.
- [PR #70](https://github.com/japiohopman/EoA/pull/70) — bounded fixed-tick re-pathing for individual Move orders, retention of the assigned destination and a visible blocked reason after three failed attempts; merged as `7c44a606ee4d17e22d5cc1bb32487951b8700a03`.
- [PR #72](https://github.com/japiohopman/EoA/pull/72) — deterministic 0.50-tile unit separation, unit-clearance path cells, shared dynamic formation re-routing and whole-formation stop feedback for an unreachable final slot; merged as `1379638de300c9950850c1b4f4446bfcb514112d`.
- [PR #74](https://github.com/japiohopman/EoA/pull/74) — dynamic Gather/Build worker-route recovery with cargo, resource and construction-progress preservation; merged as `70a9c29abd5c18147784aa08c77f3150c76143b1`.
- [PR #76](https://github.com/japiohopman/EoA/pull/76) — never deposit cargo at a destroyed/unfinished/ineligible drop-off; retain cargo when no alternative exists or route it to a valid same-team Town Center; merged as `4dcc3188f66bdc98859e3ed04c3f021a10bde338`.
- [PR #78](https://github.com/japiohopman/EoA/pull/78) — regression coverage for resource nodes depleted before Villager arrival and while carrying cargo; verifies no free resources and exact-once cargo delivery; merged as `dbfe546220457d9e525b0eef25144e2281f48af3`.
- [PR #80](https://github.com/japiohopman/EoA/pull/80) — regression coverage for two repeated gather/deposit cycles for all four resources, delayed same-team drop-off recovery and cross-team gather rejection; merged as `78bc8b5d4ecd7fb237fc672b56bc5596eacc4858`.
- [PR #82](https://github.com/japiohopman/EoA/pull/82) — prevents zero-HP unfinished construction sites from accepting builders, progressing, or being resurrected; releases stale worker tasks and preserves the spent placement cost; merged as `36dc986da8bdcf77fcb3204ea7cfa45c9c375b9c`.
- [PR #84](https://github.com/japiohopman/EoA/pull/84) — end-to-end fixed-tick test for a House lifecycle from placement and Villager construction through completion and enemy destruction; verifies stale tasks are cleared and costs are not refunded; merged as `bf28440edc5e919297cf025400e83c78923b3caf`.
- [PR #86](https://github.com/japiohopman/EoA/pull/86) — removes destroyed zero-HP unfinished sites from the world, releases the builder and makes the complete footprint available for new placement; merged as `99e427078fc481bf190147c1fbaa4bffeae1b544`.
- [PR #88](https://github.com/japiohopman/EoA/pull/88) — provisional finite gathering profile: 20 mirrored resource nodes per side, per-resource fixed-tick work rates, depletion remnants, remaining-reserve gauges and procedural work-action feedback; merged as `7f47af72914795962ae401e5ca780b73add221ee`.
- [PR #90](https://github.com/japiohopman/EoA/pull/90) — makes first-match nature placements scenario-authored, repositions nine props that crowded resource fields and tests a minimum three-tile clearance from all active player/opponent sources; merged as `0cbd8913c7d56e1a153a8a8496ac7bce754f5542`.
- [PR #93](https://github.com/japiohopman/EoA/pull/93) — makes Bow/Sword units counterattack when targeted, preserves an existing valid attack order, leaves Villagers non-retaliating and stops units at actual attack range; merged as `4c685ceb3274bc74c99fded7053405d6d70ddcd5`.
- [PR #95](https://github.com/japiohopman/EoA/pull/95) — centralizes per-unit recognition/weapon ranges, adds selected-unit range circles and Offence/Defence stances, removes unrestricted enemy target acquisition, and exposes the five-item production queue with live progress and per-item cancellation; merged as `05644c29c6c13a01a5e2653111d01052937b44ec`.
- [Movement commit `997837d0`](https://github.com/japiohopman/EoA/commit/997837d0d24f46743853e2effe59c348b6be510d) — deterministic collision-safe side-steps for head-on/crossing traffic, plus stalled-route recovery for individual movement, military formations and Villager Gather/Build tasks; adds regression tests for head-on movement, perpendicular crossings, convergence, worker recovery and stalled formation assembly. This was committed directly to `main`; the overlapping draft PR #97 was closed.
- [PR #99](https://github.com/japiohopman/EoA/pull/99) — smooth, zoom-compensated mouse-edge camera scrolling for all four sides and corners; normalizes corner speed, clamps the camera to the map and protects drag-selection/browser-focus state; CI passed `237/237` tests.

## Verification and trust

- PR #49 CI passed **145 tests, 0 failed**; PR #51 CI passed **155 tests, 0 failed**; PRs #52, #54, #56, #58, #60, #62, #63 and #64 CI passed **156**, **158**, **160**, **164**, **169**, **169**, **169** and **176 tests**, respectively, with 0 failures. PR #68 CI passed **184/184 tests**; PR #70 CI passed **187/187 tests**; PR #72 CI passed **191/191 tests**; PR #74 CI passed **194/194 tests**; PR #76 CI passed **196/196 tests**; PR #78 CI passed **198/198 tests**; PR #80 CI passed **204/204 tests**; PR #82 CI passed **205/205 tests**; PR #84 CI passed **206/206 tests**; PR #86 CI passed **206/206 tests**. PR #88 CI passed **208/208 tests**. PR #90 CI passed **209/209 tests**. PR #93 CI passed **218/218 tests**, including player/enemy retaliation, Bow/Sword behavior, Villager non-retaliation and mutual damage in close combat. PR #95 CI passed **227/227 tests**, including per-family combat ranges, Offence/Defence acquisition and retaliation, bounded pursuit, repeated Villager/Sword/Bow queue orders and affordability/population checks.
- Post-merge `main` CI passed for PR #62 (`ae1d4e5`), PR #63 (`cca27a0`), PR #64 (`5cfa6c2`), PR #70 (`7c44a60`), PR #72 (`1379638`), PR #74 (`70a9c29`), PR #76 (`4dcc318`) and PR #78 (`dbfe546`). The PR #78 post-merge run [#50520129429](https://github.com/japiohopman/EoA/actions/runs/50520129429) passed **198/198 tests**.
- Post-merge `main` CI passed for PR #80 (run [#50525829942](https://github.com/japiohopman/EoA/actions/runs/50525829942), **204/204 tests**); PR #81 documentation merge CI passed at **204/204 tests**. PR #82 post-merge `main` CI run [#50526529468](https://github.com/japiohopman/EoA/actions/runs/50526529468) passed **205/205 tests**; PR #84 ([#50527028807](https://github.com/japiohopman/EoA/actions/runs/50527028807)), PR #85 ([#50527251125](https://github.com/japiohopman/EoA/actions/runs/50527251125)) and PR #86 ([#50527772477](https://github.com/japiohopman/EoA/actions/runs/50527772477)) passed **206/206 tests** on `main`; PR #88 post-merge run [#50532711926](https://github.com/japiohopman/EoA/actions/runs/50532711926) passed **208/208 tests**. PR #90 post-merge run [#50534127368](https://github.com/japiohopman/EoA/actions/runs/50534127368) passed **209/209 tests**.
- The movement commit `997837d0d24f46743853e2effe59c348b6be510d` passed `main` CI with **231/231 tests** (run [#50548266593](https://github.com/japiohopman/EoA/actions/runs/50548266593)). PR #99 camera-edge-scroll CI passed **237/237 tests**; only browser feel acceptance remains open.
- The CI gate does not run a browser, listen to audio or judge game balance. Those remain explicit manual-playtest checks.
- No automatic hosted deployment is required; the default delivery path is local play.

A passing test suite is evidence for the tested code paths, not proof that the game is fun or that a full match is balanced.
