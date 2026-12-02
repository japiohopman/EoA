# EoA — Project Roadmap and 0.1 Plan

> Status: planning baseline started 2026-11-28; planning status reconciled 2026-12-01  
> Scope: repository inventory, first-pass product direction, issue map and release gates  
> This document is a planning artifact. It does not authorize implementation before the M0 gates are reviewed.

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
- The current visual set includes Unarmed/Villager, Bow and Sword families; the final 0.1 gameplay roster is still open. No Spearman-specific art family has been confirmed.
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

Do not include in 0.1 by default: full civilization roster, all technologies, naval gameplay, campaigns, advanced formations/control groups, competitive matchmaking, original AoC network compatibility, or exhaustive random-map generation.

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

The present code makes immediate building creation possible; a real construction process with builder travel and progress is not yet demonstrated by the inspected implementation. Gathering currently increments the stockpile directly when near a node; it does not yet implement the full carry/return/deposit loop. Combat is updated from the frame/update path without a separate tick-based reload/cooldown model, so results can vary with update cadence. The AI and combat values are prototype tuning, not approved balance data.

The ten tests were inspected but were **not executed** during this repository review.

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

Do not begin gameplay implementation before M0 is reviewed.

### Research lane — DRS and DAT

Issues: #3 and #4.

This is a parallel research lane. DRS/DAT parsing is not a dependency for the first playable 0.1 match unless the approved 0.1 content scope explicitly proves that it is. Keep research tools separate from the runtime. Only add parsers after format evidence and safe fixtures exist.

### M1 — Deterministic engine and first browser vertical slice

Issues: #7, #8, #9, #10, #11, #12, #19 and #38.

Recommended order:
1. #7 — automated test/typecheck/build gates;
2. #38 — complete the compact RTS HUD and contextual UI shell with representative fixture states. This is a UI-first review gate before economy/combat features are connected to the panels; it can use the current browser shell and must remain independent of the final renderer decision;
3. #8 — versioned typed content definitions;
4. #9 — fixed-tick deterministic simulation and command queue;
5. #10 — tile world and authored scenario data;
6. #12 — renderer/build pipeline spike and browser shell;
7. #11 — deterministic pathfinding and collision;
8. #19 — select one Villager and issue a move command.

First visible vertical slice:
- browser loads a scenario;
- one Villager appears on an isometric map;
- player selects the Villager;
- right-click issues a move command;
- simulation moves it through deterministic pathfinding;
- renderer updates without owning simulation state.

This proves the architecture end-to-end before adding the economy and combat.

### M2 — Economy and construction loop

Issues: #13, #14, #15, #16 and #17.

**UI sequencing gate:** do not wire the expanding economy/construction feature set into new permanent HUD layouts until Issue #38's compact UI shell has been reviewed and accepted. Schema/simulation foundations may progress independently; player-facing panels should build on the approved shell.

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
7. Town Center trains Villagers; Barracks trains Spearmen through visible queues.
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

## 11. Current planning status

- GitHub Issues remain the implementation source of truth; the M0–M5 dependency structure is active.
- PR #35 is merged to `main`. Its final CI run (#128) passed **104/104 tests**. It adds deterministic A* path planning and improves Villager screen-space hit testing and selection-ring placement. This is a delivered slice, not completion of Issue #11's broader navigation requirements.
- Issue #1 remains open. Approved partial decisions are all four resources (Food, Wood, Gold and Stone) active and usable in 0.1; offline one-human-versus-one-AI on a fixed authored scenario; Villager targets of 25 HP, attack 3 and 17-second Town Center training; and the six round-2 starting/world rules. The rules-profile recommendation, final roster, complete scope, Town Center victory rule and other balance values remain unapproved.
- Decision 0001 records round-1 proposals that remain unapproved (candidate Villager/Sword/Bow roster, foraging Food, depletable-tree Wood, explicit attack orders, FIFO queues and Town Center victory). The six round-2 starting/world rules are now **owner-approved design rules**: start with Town Center only; Villagers construct over time and multiple builders speed completion; completed Houses add population capacity; grid/footprint placement rejects overlap and unsuitable terrain; the AI uses the same rules as the player without economic cheats; and the authored map has balanced mirrored starts. All associated numeric values remain open.
- Issues #2 and #6 remain open gates for evidence provenance and clean-room asset/code policy. Historical unit-stat tables are comparison material only and are not an approved runtime data source.
- Issue #5's simulation/command/presentation architecture decision is accepted; this does not mean every gameplay system has been implemented.
- Issue #8 remains open for typed, data-driven unit/building/resource/player definitions. The current proposed direction is canonical JSON with schema validation, stable IDs and runtime state kept separate from immutable definitions.
- Issue #12 remains open for the browser build and renderer decision. Canvas 2D versus PixiJS/WebGL and the TypeScript/Vite migration must be decided through the tracked technical spike, not assumed by the ruleset proposal.
- Issue #19 remains open: the first complete, controllable Villager slice still depends on the world, command, navigation and renderer contracts.
- Issue #36 is open for a scalable sprite catalog, atlas and loading pipeline. It is separate from the gameplay content schema in Issue #8; the asset pipeline must support large manifests without loading every sheet into memory at once.
- Issue #17 remains open for authoritative Town Center/Barracks production queues. The 17-second Villager target belongs in simulation ticks and must be covered by tests, not implemented as a presentation-only progress bar.
- Issue #38 is the newly prioritized M1 UI-first task: a complete compact RTS HUD with a 15–18% bottom panel target, 5×3 contextual action palette, selected-entity information and persistent minimap. It must be reviewed before the economy/construction UI is expanded. The final renderer choice remains Issue #12.
- PR #28 was closed as superseded because it was based on a much older mainline. Its useful decision/research content has been refreshed on a clean branch against current `main`; [PR #37](https://github.com/japiohopman/EoA/pull/37) is the sole active review target for this documentation.

## Formation implementation note

- `docs/FORMATIONS-PROTOTYPE.md` records the source-grounded formation rules and the deliberately partial PR #34 implementation. The current practice mapping and spacing are not final gameplay data.
