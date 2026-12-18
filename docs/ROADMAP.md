# EoA — Project Roadmap and 0.1 Plan

> Status: planning baseline started 2026-11-28; implementation status reconciled 2026-12-17  
> Scope: repository inventory, first-pass product direction, issue map and release gates  
> This document is a planning and status record. M0 is partially complete; open rules, provenance and licensing decisions remain gates for production use, not a reason to duplicate or silently bypass the approved architecture.



> **Owner direction refresh — 2026-12-18:** EoA is being run as Jaap's personal, non-commercial game-jam hobby project. The immediate target is one fun, replayable local AoE2-style match, not completion of every old M0–M5 planning gate. The original issue/milestone tree is historical context and is being triaged against `docs/PROJECT_BRIEF.md`. Old decisions and issues are revisitable; do not delay useful game-jam work merely because an earlier plan described a larger product. Keep the game local-first and avoid required paid hosting, mobile services, accounts or subscriptions. See `docs/PROJECT_STATUS.md` for current implementation truth.

## 1. Product direction

EoA is an original, clean-room, browser-based real-time strategy game inspired by the core experience of Age of Empires II. The target is a **modern, playable AoE2-like RTS**, not a clone of a particular executable, not an emulator, and not a promise of exact compatibility with an unspecified retail edition.

The first release should prove one complete match loop:

- establish an economy with Villagers and resources;
- move and command units on an isometric tile map;
- place and construct Houses and Barracks;
- train Villagers and the combat unit(s) approved for 0.1 through production queues;
- defend and attack with deterministic, understandable combat;
- play against an opponent AI that follows the same game rules;
- win or lose through the agreed Town Center-based victory condition.

The first release is intentionally narrow. It should feel coherent and polished in its core interaction loop before breadth is added.

### 0.1 target (proposed; Issue #1 must ratify)

The proposed ruleset and scope are recorded in [Decision 0001](decisions/0001-ruleset-and-0-1-scope.md); Issue #1 remains the approval gate. The owner has confirmed four partial directions: all four resources (Food, Wood, Gold and Stone) are active and usable in 0.1; offline one-human-versus-one-AI play on one fixed authored scenario; Villager targets of 25 HP, attack 3 and 17-second Town Center training; and the six round-2 starting/world rules. These do not approve the full roster, resource costs, other numeric unit/building values or the complete 0.1 scope. The gathering/mining/drop-off/carrying principles from economy round 3 are now owner-approved; their detailed values and edge cases remain open.

The current reviewed art provides Unarmed Idle/Walk for the Villager and Bow/Sword Idle/Walk/Attack families; no Spearman-specific visual family is confirmed. Dedicated work-action animations and matching resource-world art for berry gathering, woodcutting and mining are not confirmed. The round-3 gathering principles for berries, finite trees and mining are approved. The required work-action animations and resource-world art are still missing/unconfirmed; record original EoA art or an explicitly approved temporary placeholder for each activity. All four HUD resource slots correspond to active 0.1 gameplay resources. The UI art remains presentation only; authoritative resource availability, gathering, storage and spending are defined by simulation/content data.

- One human player versus one rule-based AI.
- One authored isometric scenario.
- One Town Center per side (two Town Centers in the match).
- The current visual set includes Unarmed/Villager, Bow and Sword families; the final 0.1 gameplay roster is still open. No Spearman-specific art family has been confirmed. A Britons visual theme is the current recommendation for the first content pilot, not an approved civilization or unique-bonus ruleset.
- Town Center and House as approved opening/economy roles; Barracks remains a candidate military production building pending roster/scope approval.
- Mill, Lumber Camp and Mining Camp as approved specialized resource drop-off roles; the Mining Camp is required before Gold/Stone mining.
- Resource gathering with carrying and depositing. Approved round-3 rules: berries for Food; finite/depletable trees for Wood; a required Mining Camp before Gold/Stone mining; the Town Center accepts all four resources; specialized Mill/Lumber Camp/Mining Camp drop-offs accept Food/Wood/Gold-and-Stone respectively; and Villagers carry limited cargo back to an eligible drop-off before stockpiles increase. Numeric values and edge cases remain open.
- Tile-aware building placement and visible construction progress.
- Town Center and Barracks production queues.
- Population and housing capacity.
- Target-based combat with attack cooldowns.
- Basic selection/movement and contextual unit/building controls.
- Per-player fog of war.
- Town Center victory/defeat condition, subject to the final ruleset decision.
- Local, versioned save/load.
- Offline single-player only.

Do not include in 0.1 by default: a civilization-selection screen or full civilization roster, civilization-specific bonuses/unique technologies, all technologies, naval gameplay, campaigns, advanced formations/control groups, competitive matchmaking, original AoC network compatibility, or exhaustive random-map generation. A single visual/content theme may be used for the pilot without committing to a future multi-civilization system.

## 2. Repository inventory — observed facts

Inspected repository: [japiohopman/EoA](https://github.com/japiohopman/EoA), default branch `main`, inspected commit `31cefa8eb5f2e0ec0640cf677af1a5e168adf225`.

At the time of this inventory:
- one branch (`main`);
- no existing issues or pull requests before the planning work;
- no visible GitHub Actions workflow;
- no repository `LICENSE` file;
- no lockfile or external runtime dependencies in the current package manifest;
- 79 Git tree entries: 70 files and 9 directories.

### Existing prototype and tests

| Area | Observed state | Planning implication |
|---|---|---|
| `src/game.js` | One `SimGame` class owns mutable state, economy, unit actions, combat, training, building creation and basic AI | Keep the prototype as a behavior reference; do not extend the monolith as the final architecture |
| `src/main.js` | Canvas render loop, 18×18 map presentation, coordinate projection and basic pointer input are coupled | Separate world model, renderer, camera and player input |
| `src/style.css`, `index.html` | Simple canvas/panel UI and direct action buttons | Replace with contextual selection/building panels in stages |
| `tools/drs-inventory.js` | Reads candidate header, table descriptors and 12-byte records; payload inventory is not interpreted | Treat the layout as a hypothesis until validated |
| `tools/dat-header.js` | Reports size, prefix, entropy, printable runs and marker strings; interpretation remains unknown | This is a scanner, not a DAT parser |
| `test/` | Ten tests in three files: seven game, two DRS and one DAT | Tests exist, but must be run and extended in CI |
| `package.json` | Node ESM; native Node test runner; local server and two format-inspection scripts | Preserve simple tooling until the architecture/build decision is approved |

The current game tests establish that the prototype can train units, spend resources, create buildings, move a unit, gather a nearby resource and detect Town Center victory. They do not prove full RTS-quality behavior.

At the original 2026-11-28 inventory point, the browser shell still wrapped the legacy `SimGame` prototype, with immediate building placement and direct resource assignment. That is historical baseline context, not the current implementation state. The updated 2026-12-17 implementation status is recorded in section 11 below.

At the original 2026-11-28 inventory point, the ten tests were inspected but were **not executed**; later automated CI results are summarized in section 11.

### Research folders

The repository's `reverse_engineering/` tree includes:
- historical unit-stat tables for multiple game eras/editions;
- gameplay-mechanics notes, some based on video or community documentation;
- an older executable structure dump;
- networking documentation based on an AoC 1.0c test environment;
- DRS and DAT-related exploration;
- documents about Age of Empires I and Star Wars Galactic Battlegrounds (SWGB).

**OpenAge provenance check (2026-11-28):** a Git-blob comparison was made between EoA `reverse_engineering/` and OpenAge `doc/reverse_engineering/`, matching corresponding paths after removing OpenAge's `doc/` prefix. There are 57 matching files: **53 have identical Git blob hashes; the other four unit-stat CSVs differ only in line endings (EoA uses LF and OpenAge uses CRLF)**. After normalizing line endings, all four CSVs have identical text content and no observed row/value differences. Thus all 57 matching files are content-equivalent at the inspected refs. Identical hashes/content do not prove when or by whom the material was copied into EoA. Until provenance is reconciled, treat the files as OpenAge-identical material, not as independently researched EoA evidence. See Issues #2 and #6.

The same unit values differ across the AoK, AoC, Forgotten Empires and African Kingdoms tables. `civilizations.md` and `scoring.md` refer to Age of Empires I. SWGB notes are about a different game. These must not be silently treated as AoE2 mechanics.

The networking notes describe a historical test setup (AoC 1.0c, Ubuntu 17.04, Wine 1.8.7 and Wireshark 2.2.6). They are useful protocol research, with unknown fields, but do not constitute an EoA multiplayer design or a requirement to reproduce the original wire protocol.

## 3. Source and confidence policy

All project decisions and imported mechanics must distinguish these categories:

1. **Observed fact** — directly present in a repository file or demonstrated by a reproducible test/measurement.
2. **Derived conclusion** — a reasoned result that follows from observed facts; link the evidence and explain the inference.
3. **Public reverse-engineering assumption** — a claim from external documentation, community research, video or another project; identify its source, edition and limitations.
4. **EoA design decision** — an explicit product/engineering choice, not a claim about original AoE2 behavior.
5. **Unknown / unverified** — incomplete, contradictory or not yet reproduced.

Use Issue #2 to create a traceable evidence ledger with stable IDs. Do not silently upgrade an assumption to a fact. Keep out-of-scope AoE I and SWGB material clearly classified.

### Format research guardrails

- DRS: current metadata offsets and the 12-byte record interpretation need independent validation and robust bounds tests. Do not decode or export payload assets in the inventory tool.
- DAT: the current script does not identify or parse a DAT schema. A marker match or entropy value is not proof of format recognition. Require version-specific structural evidence and fixtures before parser implementation.
- Unit stats: choose a reference ruleset before promoting numerical values into runtime definitions. Historical tables are research inputs, not an automatically authoritative balance source.
- Networking: historical AoC packet observations are not an EoA protocol. Multiplayer is post-0.1 and should get its own threat model and architecture decision.

External references are research inputs, not source code to copy:
- [OpenAge](https://github.com/SFTtech/openage) is EoA's primary external engine-architecture reference. Its own README currently says gameplay is largely non-functional while the team rebuilds the simulation for simplicity and extensibility. It is therefore a valuable engine/design reference, not a finished playable game to build on. See the more detailed evaluation below.
- [genie-dat](https://github.com/genie-js/genie-dat) and [genie-rs](https://github.com/SiegeEngineers/genie-rs) are public format-tooling references with their own version scope and licenses. Evaluate their documentation and license terms separately before adding any dependency.
- [PixiJS v8 rendering documentation](https://pixijs.download/v8.14.3/docs/rendering.html), [Vite guide](https://vite.dev/guide/) and [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/) are technology references, not product requirements.

### OpenAge: what to study, what not to copy

Inspected external project: [SFTtech/openage](https://github.com/SFTtech/openage), branch `master`, on 2026-11-28. Its README lists a large native engine toolchain: C++26 engine core, Python 3, Cython, Qt6, CMake, OpenGL, Opus and the nyan content system. Its repository has substantial separate subsystems for gamestate, components, activity graphs, command queues, input, renderer, camera, shaders, testing, asset conversion and pathfinding.

The most useful design ideas for EoA are:
- **Entity/component/system separation:** OpenAge models world entities with smaller components such as position, ownership and command queues; systems process behavior. This is a useful antidote to EoA's current monolithic `SimGame` class.
- **Commands and input separation:** raw keyboard/mouse input is converted into contextual actions/commands before affecting simulation state. Player and AI actions should pass through the same validated EoA command boundary.
- **Data-driven abilities:** nyan describes entities through abilities, modifiers and effects. EoA should adopt the principle of typed, data-driven content definitions, but start with smaller TypeScript/JSON definitions rather than introducing nyan as a dependency.
- **Movement/pathfinding:** OpenAge's current pathfinder uses high-level A* across sector/portal connectivity and flow fields to guide movement through sectors. EoA 0.1 should start with simpler deterministic grid A*; flow fields/hierarchical pathfinding are a later scalability option.
- **Renderer architecture:** study its separated camera, rendering stages, terrain/world layers, shader usage and ID-based entity picking. EoA should keep its own browser renderer; do not port OpenGL/Qt code.
- **Networking:** OpenAge explicitly rejects original game network compatibility. Its architecture documentation describes a future decoupled network layer and an authoritative server. This is a useful post-0.1 design reference, not an EoA implementation requirement.

Important differences and cautions:
- OpenAge's architecture documents an event/time-driven simulation and explicitly says it does not use conventional simulation ticks. EoA's proposed fixed-tick model is an independent choice for repeatable tests and deterministic command replay; do not claim it is copied from OpenAge.
- OpenAge is a native C++/Python/Cython/Qt/OpenGL project. EoA is browser-first. Do not copy its toolchain merely because it has more subsystems.
- OpenAge's asset workflow asks users to provide original game installations and converts those assets locally; its README says the project does not ship them. EoA's clean-room asset policy remains a separate decision and must not silently adopt proprietary asset extraction.
- OpenAge's root `copying.md` says files not otherwise licensed or listed as exceptions default to GPL-3.0-or-later. EoA's 53 identical documentation/image files need an explicit provenance and license review under Issue #6. This is a repository-level observation, not a legal conclusion about EoA's entire codebase.

Useful OpenAge references:
- [README and current project state](https://github.com/SFTtech/openage/blob/master/README.md)
- [Project structure](https://github.com/SFTtech/openage/blob/master/doc/project_structure.md)
- [Architecture](https://github.com/SFTtech/openage/blob/master/doc/code/architecture.md)
- [Game simulation](https://github.com/SFTtech/openage/tree/master/doc/code/game_simulation)
- [Input architecture](https://github.com/SFTtech/openage/blob/master/doc/code/input/README.md)
- [Pathfinding](https://github.com/SFTtech/openage/tree/master/doc/code/pathfinding)
- [Nyan content model](https://github.com/SFTtech/openage/tree/master/doc/nyan)
- [Renderer](https://github.com/SFTtech/openage/tree/master/doc/code/renderer)
- [License policy](https://github.com/SFTtech/openage/blob/master/copying.md)

## 4. Architecture decisions to approve before gameplay implementation

The following is the proposed direction for Issue #5. It is not a claim about the original game engine.

### State separation

- **Simulation core:** authoritative match state and deterministic tick processing; no DOM, Canvas, renderer, browser storage or UI imports.
- **Commands:** validated actions submitted by the human player and AI through the same command interface.
- **Content definitions:** immutable, versioned unit/building/resource definitions, separate from runtime entities.
- **World/scenarios:** tile terrain, elevation, passability, occupancy, map objects, player starts and scenario rules.
- **Simulation systems:** movement, gathering, construction, production, population, combat and visibility.
- **AI:** observes only information allowed by the scenario/ruleset and emits ordinary commands.
- **Renderer:** projects world state into an isometric visual scene; animation and interpolation are presentation-only.
- **Client:** input, selection, camera, tool modes and contextual UI; cannot mutate authoritative simulation state.
- **Persistence:** canonical, versioned simulation snapshots, independent from renderer state.

### Determinism

- Use fixed simulation ticks; proposed initial rate: 20 ticks per second. This is an EoA design choice, not a confirmed AoE2 rate.
- Use deterministic command ordering and a seeded PRNG owned by the simulation.
- Store simulation time in integer ticks and use integer/fixed-point values where practical for repeatable outcomes.
- Rendering runs independently and interpolates between simulation states.
- Add a stable state hash and replayable command sequences for testing.
- Do not use `Math.random()`, wall-clock time or render frame delta in authoritative simulation systems.

### OpenAge-informed design decisions

Study OpenAge's entity/component/system separation, command queues, contextual input routing and typed ability-based data. Translate the ideas into EoA's browser-first TypeScript architecture; do not translate/port OpenAge C++ classes or adopt its nyan implementation.

Use OpenAge's A*/sector/portal/flow-field approach as a future performance reference. It does not mean EoA must start with flow fields. A simple, tested A* is the better first implementation for our small 0.1 scenario.

OpenAge currently describes its simulation as event/time-driven rather than tick-based. EoA's fixed 20-tick-per-second proposal is independent and must be validated against browser performance and gameplay feel.

### Proposed technology direction

- TypeScript with strict checking for engine and browser code.
- Vite for development and production bundling.
- PixiJS v8 with WebGL/WebGL2 as the proposed browser renderer, pending a small technical spike. OpenAge's Qt/OpenGL native stack is a reference for renderer responsibilities and layering, not a stack to port. Treat WebGPU as optional/experimental until its browser support and performance are proven for the target.
- Keep the Node built-in test runner initially; add browser E2E tooling only when the browser shell exists.
- Run TypeScript checking separately (for example `tsc --noEmit`): Vite transpiles TypeScript but does not type-check it for you.
- No backend or database is needed for offline 0.1.

Potential module boundaries:

```text
src/
  core/
    model/
    commands/
    simulation/
      systems/
    serialization/
  content/
    units/
    buildings/
    resources/
  world/
    maps/
    scenarios/
    navigation/
  ai/
  renderer/
  client/
    input/
    selection/
    ui/
    persistence/
```

Folder names can be refined in the architecture ADR before implementation.

## 5. Milestones and dependencies

### M0 — Product, evidence and architecture gates

Issues: #1, #2, #5, #6, #25.

Exit criteria:
- reference edition/rules profile and exact 0.1 scope approved;
- evidence classifications and provenance policy documented;
- simulation/presentation/command boundaries approved;
- clean-room code/data/asset policy approved;
- README, contributor workflow, project docs and source-of-truth locations established.

Do not promote prototype content into final 0.1 gameplay rules before M0 is reviewed. Game-jam experiments may proceed with explicitly provisional values, but must not silently close the M0 decisions.

### Research lane — DRS and DAT

Issues: #3 and #4.

This is a parallel research lane. DRS/DAT parsing is not a dependency for the first playable 0.1 match unless the approved 0.1 content scope explicitly proves that it is. Keep research tools separate from the runtime. Only add parsers after format evidence and safe fixtures exist.

### M1 — Deterministic engine and first browser vertical slice

Issues: #7, #8, #9, #10, #11, #12, #19 and #36. The compact HUD shell is delivered by merged PR #39 / closed Issue #38; the remaining contextual command integration belongs to Issue #26.

Recommended order:
1. #7 — keep syntax and Node test gates reliable;
2. #8 — define versioned, validated unit/building/resource content and stable IDs;
3. #9 — complete the fixed-tick deterministic simulation and command boundary;
4. #10 — formalize the tile world and authored scenario;
5. #12 — benchmark the current Canvas 2D shell against the renderer/build alternatives before choosing Vite/TypeScript/PixiJS;
6. #11 — finish terrain-aware pathfinding, collision and unreachable-target feedback;
7. #19 — finish the first end-to-end Villager select/move slice;
8. #36 — move hard-coded sprite metadata toward a validated manifest, bundles and measured loading.

First visible vertical slice:
- browser loads a scenario;
- one Villager appears on an isometric map;
- player selects the Villager;
- right-click issues a move command;
- simulation moves it through deterministic pathfinding;
- renderer updates without owning simulation state.

This describes the intended dependency order for the first select/move slice; implementation has since moved ahead with prototype economy and combat slices while the full 0.1 scope remains open.

### M2 — Economy and construction loop

Issues: #13, #14, #15, #16 and #17.

**UI sequencing:** PR #39 provides the compact HUD shell, but its manual browser review still needs to be completed. Build new economy/construction interactions into that shell; Issue #26 owns contextual command behavior and must not create a competing HUD.

Recommended order:
1. #13 — tile-aware building placement/footprints;
2. #14 — builders and construction progress;
3. #15 — gathering, carrying, returning and depositing;
4. #16 — population and housing capacity;
5. #17 — Town Center/Barracks production queues.

Issue #15 can use an already completed Town Center as an initial drop-off if the 0.1 ruleset chooses that policy; gathering should not be artificially blocked on House/Barracks construction.

### M3 — Combat, visibility, AI and full controls

Issues: #18, #20, #21, #26.

Recommended order:
1. #18 — target-based combat, damage rules and attack cooldowns;
2. #20 — per-player fog of war and explored map;
3. #21 — fair AI using the same command system;
4. #26 — expanded RTS controls and contextual building/unit panels.

Basic select-and-move is already pulled forward into M1 via #19. Issue #26 adds box selection, multi-selection, contextual gather/build/attack/stop and production panels.

### M4 — Persistence and playable 0.1 release

Issues: #22 and #23.

- #22 — versioned deterministic single-player save/load.
- #23 — end-to-end human-versus-AI vertical slice acceptance and release readiness.

### M5 — Post-0.1 multiplayer design

Issue: #24.

Design only after determinism and command interfaces stabilize. Do not make multiplayer, matchmaking, accounts or AoC protocol compatibility a 0.1 dependency.

## 6. Issue dependency overview

| Dependency | Downstream work |
|---|---|
| #1 ruleset/scope | #8, #10, #13–#18, #21, #23 |
| #2 evidence ledger | imported stats/mechanics; #3/#4 research; release evidence |
| #5 architecture boundary | all engine/client implementation |
| #6 asset/license policy | renderer assets, third-party code and release |
| #7 CI | all implementation and release checks |
| #8 definitions | movement, building, gathering, population, queues, combat |
| #9 deterministic core/commands | all gameplay systems, AI and save/load |
| #10 map/scenario | pathfinding, placement, rendering, fog and scenario tests |
| #11 navigation | Villager movement, gathering, builders, combat approach |
| #12 renderer | browser slice, placement feedback, fog layer and UI |
| #13 placement | construction |
| #14 completed buildings | drop-off eligibility, production and population |
| #15 gathering | economy and AI development |
| #16 population | queues, training and AI |
| #17 production | AI and full selection UI |
| #18 combat | AI attack behavior and win/loss |
| #19 basic controls | #26 full controls |
| #20 fog | AI observation and hidden-target selection safety |
| #21 AI | complete 0.1 match |
| #22 persistence | #23 release acceptance |
| #25 docs | #23 release docs |
| #3/#4 format research | separate from 0.1 gameplay unless scope decision changes |

Issue bodies contain their detailed goals, research, acceptance criteria, technical approach, impacted files, tests, definition of done and dependencies. Keep those issue descriptions as the implementation contracts.

## 7. Recommended first implementation sprint (after M0)

Do not start until Issues #1, #2, #5 and #6 have reviewed outcomes. Issue #25 should establish the durable documentation structure. #3 and #4 can proceed in parallel without blocking gameplay.

Sprint goal: prove a deterministic, browser-visible unit movement slice.

1. Complete #7 CI baseline.
2. Agree and implement the minimal content interfaces in #8.
3. Implement tick and command foundations in #9.
4. Create an authored map/scenario in #10.
5. Spike Vite + PixiJS and create the render shell in #12.
6. Implement pathfinding in #11.
7. Complete #19: select and move one Villager.

Sprint exit: one Villager can be selected and moved on the scenario map through a command-driven deterministic simulation. No gathering/combat/construction features are needed to pass this first slice.

## 8. Definition of playable 0.1

A fresh checkout passes CI, launches in a current desktop browser and completes a full match:

1. Start the authored scenario.
2. Player can select and command Villagers.
3. Villagers move around terrain and obstacles.
4. Villagers gather resources by travelling, collecting, carrying and depositing.
5. Player places a House/Barracks using valid tile footprints.
6. Villagers complete construction over simulation time.
7. The Town Center trains Villagers and the approved 0.1 combat unit(s) through visible production queues; the exact Barracks product depends on Issue #1's final roster.
8. Population/housing limits and resource costs are enforced.
9. Player commands Spearmen/Villagers to attack a visible target.
10. Combat uses deterministic attack cooldowns and approved 0.1 values.
11. AI uses the same systems, builds an economy and engages the player without unapproved hidden-resource cheats.
12. Fog of war hides enemy information outside current visibility.
13. Agreed Town Center victory/defeat condition ends the match.
14. Save/load restores the authoritative match and deterministic continuation.
15. All assets have provenance and license records; CI, typecheck, build and documented tests pass.

Release must not claim exact parity with AoC or Definitive Edition unless a specific reference version and verified test corpus support that claim.

## 9. Open decisions and missing inputs

The initial roadmap cannot be considered a complete source audit until these missing inputs are supplied or linked:

- **AoE2Modern clarification:** AoE2Modern is the name used by the existing prototype in this EoA repository (the README currently says “AoE2 Modern - Vertical Slice”). The user's clarification confirms this is the intended prototype; there is no separate AoE2Modern repository or local directory still missing from this audit. Its `src/game.js`, `src/main.js`, DRS/DAT tools and tests are the EoA prototype files already inspected.
- **REA workspace:** no REA repository/workspace or prior REA notes were discoverable in the accessible repository files. Its earlier experiments and evidence may change the confidence of DRS/DAT/unit findings.
- **Target rules profile:** AoC 1.0c, Definitive Edition-inspired, or an explicitly original EoA profile. This is the most important product decision because the existing stat tables disagree across versions.
- **Code license:** repository currently has no license. Choose before accepting outside code contributions.
- **Art/audio source:** original assets, commissioned assets, public-domain or explicitly compatible licensed asset packs. Record attribution and modifications.
- **Victory rules and scenario:** confirm exact Town Center win/loss behavior, starting units, starting quantities of Food/Wood/Gold/Stone and map size. 64×64 tiles is a proposed test-map starting point, not a proven AoE2 requirement.
- **Multiplayer:** assumed post-0.1; confirm if the product goal differs.

## 10. Repository administration notes

Issue prefixes currently provide milestone grouping: `[M0]` through `[M5]` and `[Research]`. Suggested future labels:

- `area:architecture`, `area:research`, `area:simulation`, `area:world`
- `area:economy`, `area:buildings`, `area:combat`, `area:controls`
- `area:ai`, `area:visibility`, `area:renderer`, `area:persistence`
- `area:quality`, `area:licensing`, `area:docs`, `area:multiplayer`
- `release:0.1`, `track:research`, `track:post-0.1`

The connected GitHub actions used for this planning run can create issues and apply existing labels, but do not expose create-label or create-milestone operations. No GitHub milestones or labels have therefore been created in this pass. The issue titles carry milestone prefixes until repository administration can create matching GitHub milestones/labels.

## 11. Current planning status — reconciled 2026-12-17

- GitHub Issues remain the implementation queue and product-decision record. Do not create parallel issues for work already owned by #1–#26 and #36. The game-jam path below is a temporary delivery focus, not approval of every proposed 0.1 feature.
- PR #37 is merged; it records Decision 0001 and the historical unit-stat review. PR #41 added the fixed-tick resource carry/return/deposit loop. PR #42 added time-based Villager production queues and worker-driven construction.
- PR #43 added fixed-tick attacks on completed enemy buildings and connected Town Center destruction to the existing victory condition. PR #44 added a deterministic, combat-only opponent prototype and the VICTORY/DEFEAT overlay. PR #45 added PLAY AGAIN. All three PRs passed the repository's syntax and Node test checks before merge.
- The latest automated checks cover syntax and the full Node test suite. They do not prove that the browser feels right or that the full match is balanced; a manual start-to-finish browser playthrough is still required.
- Issue #1 remains open. Approved decisions include the four active resources, offline one-human-versus-one-AI match format, selected Villager baseline values, starting/world rules and economy round-3 gathering/drop-off/carry principles. The exact final roster, rules profile, scenario, numeric balance and full 0.1 scope remain unresolved.
- Issues #2 and #6 remain open provenance/licensing gates. Do not treat possession of local game files, noncommercial intent or a reverse-engineering result as permission to redistribute proprietary content. The AoE Mobile website can inform visual research; third-party assets still need explicit compatible rights before inclusion.
- Issue #5's architecture direction is accepted, but the live browser still uses the legacy `SimGame` adapter in parts of the runtime. Fixed-tick commands/systems are an incremental migration, not a fully separated engine.
- Issue #8 remains open. PR #42 introduced the first production/construction definition slice; the complete validated content schema and all final unit/building/resource definitions are not finished.
- Issue #12 remains open. Canvas 2D is still the browser renderer. The Vite/TypeScript/PixiJS/WebGL decision still requires a measured technical spike; do not migrate frameworks just to satisfy an abstract roadmap item before the game-jam slice is playable.
- Issue #13 remains open for tile-aware building footprints and terrain/occupancy validation. Construction itself now creates unfinished sites and advances through Villager work in PR #42.
- Issue #14 is partially implemented by PR #42: build orders, multiple workers and progress are present. Final construction tuning, complete lifecycle handling and robust placement remain.
- Issue #15 is partially implemented by PR #41: gather, carry, return, deposit, node depletion and the Mining Camp prerequisite are present. Full balance, edge cases and AI economy integration remain.
- Issue #16 remains open for complete population rules/lifecycle, though production queues already reserve population and completed Houses add capacity in the current prototype.
- Issue #17 is partially implemented by PR #42: the Town Center Villager queue, timed progress, capacity and cancellation are present. The final approved Barracks roster/options and full UI behavior remain open.
- Issue #18 is partially implemented by PR #43–#44: Bow/Sword prototype units have target-based, fixed-tick attacks against enemy units and completed buildings, with cooldowns and death/destruction. Final combat profiles, roster, building combat rules and balance are not approved.
- Issue #19 remains open for the complete first controllable Villager slice and its browser acceptance checks. Basic selection, drag selection, movement and deterministic pathfinding are present, but implementation and manual validation still need reconciliation against every acceptance criterion.
- Issue #20 remains open. There is no complete per-player Fog of War or hidden-information policy.
- Issue #21 is partially implemented by PR #44 only as a **combat opponent**: existing enemy Bow/Sword units choose and attack a target on fixed ticks, using the same attack pipeline. It does not gather, construct, produce, defend strategically or use fog-limited observations. Do not call it fair-economy AI yet.
- Issue #26 is partially implemented: the compact HUD, contextual build/gather/attack/stop paths, production/construction progress and result/replay UI exist. Full contextual panels, robust interaction states, keyboard behavior and browser validation remain open.
- Issue #36 remains open for a validated sprite catalog/manifest, anchor and frame validation, asset bundles, safe unloading and measured scale tests. The current `src/unit-sprites.js` still hard-codes clip grids and family mappings.
- The repository contains 32 SVG files and approximately 4,088 sound files. Manual browser speaker checks and per-asset provenance/terms review remain outstanding. Audio remains presentation-only.
- Issues #22–#23 still own save/load and full 0.1 end-to-end acceptance. Those are not required to claim that the current game-jam prototype has a first win/loss loop, but are still part of the wider 0.1 roadmap.

### Game-jam delivery focus

The fastest useful target is one short, replayable local match, not the complete long-term 0.1 RTS. The current prototype now has resource gathering, timed construction, Villager production, player attacks on enemy buildings, a basic enemy combat response, Town Center win/loss and replay. Remaining game-jam priorities are:

1. Run and manually verify a complete browser match from the actual local build, including resource gathering, building, training, combat, defeat and replay.
2. Tune the starting layout, distances, starting resources and combat pacing so the first match is understandable and winnable without making the opponent passive or unfair.
3. Add a compact on-screen control/objective hint and a clear first-time goal; avoid expanding the feature list before the match loop works.
4. Keep the opponent's economy and full fog-of-war intelligence explicitly out of this quick prototype unless playtesting shows they are essential.

This game-jam focus does not finalize the 0.1 roster, balance, asset rights or release scope. Keep proprietary AoE Mobile/AoE assets out of the shipped build unless the applicable rights are confirmed; use them as visual references only.

## Formation implementation note

- `docs/FORMATIONS-PROTOTYPE.md` records the source-grounded formation rules and the deliberately partial PR #34 implementation. The current practice mapping and spacing are not final gameplay data.
