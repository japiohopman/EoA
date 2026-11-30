# EoA architecture overview

**Status: accepted architectural direction, with incremental runtime migration in progress.**
This describes target boundaries; it does not authorize a runtime rewrite, decide the final roster, or approve prototype balance values.

## 1. Current prototype boundaries

The current `src/game.js` combines match data and mutable state, economy, population, unit orders, movement, gathering, combat, training, building placement, AI and victory checks in `SimGame`.

The current `src/main.js` combines browser input, DOM/HUD updates, Canvas drawing, asset loading, camera transforms and the render loop. The frame loop calls `game.update(dt)`, so gameplay advances from render-frame delta. Some input paths still write directly to unit fields (for example `target` and `resource`).

PR #31 improves the presentation/input slice but does **not** convert the legacy `SimGame` update path into an authoritative command/tick simulation. The direct-write input paths are known prototype debt.

## 2. Target responsibility boundaries

| Area | Owns | Must not own |
|---|---|---|
| Core model | Match state, entity identity, state data and tick index | DOM, Canvas, images or browser storage |
| Content definitions | Immutable unit/building/resource definitions, capabilities and values | Mutable match state |
| World/scenario | Logical map topology, terrain identity and starting scenario data | Camera or screen-space coordinates |
| Commands | Typed player/AI intents, validation and deterministic ordering | DOM events or rendering |
| Simulation systems | Authoritative movement, economy, production, construction, combat, lifecycle and victory | Frame timing, sprite playback or UI state |
| AI | Decisions from a read-only match view; submits ordinary commands | Direct mutation or bypass commands |
| Client input | Pointer/keyboard interpretation, selection IDs, hover and camera; creates command requests | Authoritative game state |
| UI | HUD, panels and notifications | Gameplay decisions |
| Renderer/animation | Draws snapshots; maps activity, life state, loadout and facing to clips | Damage, gathering, movement or death decisions |
| Persistence | Versioned serialization of authoritative state and deterministic continuation data | Transient hover, selection and canvas objects |

The accepted [unit state and animation architecture](unit-state-and-animation.md) remains authoritative: orders, activity and life-cycle state are distinct; fixed-tick simulation owns gameplay transitions; animation reads snapshots only.

## 3. Dependency and data flow direction

Arrows show data flow from producer to consumer. They do not represent import direction. Rule 1 below defines the import boundary.

```mermaid
flowchart TB
  CONTENT[Content definitions] --> CORE[Core model and match state]
  WORLD[World and scenario data] --> CORE
  INPUT[Client input] --> COMMANDS[Validated command interface]
  AI[AI decision layer] --> COMMANDS
  COMMANDS --> SIM[Fixed-tick simulation]
  CORE --> SIM
  SIM --> SNAP[Immutable snapshots and events]
  SNAP --> UI[HUD and notifications]
  SNAP --> ANIM[Animation controller]
  ANIM --> RENDER[Renderer]
  SNAP --> AI
  SIM --> SAVE[Persistence adapter]
```

Dependency rules:
1. `core/**` must not import `client/**`, `renderer/**`, DOM APIs, Canvas or browser globals.
2. Input and AI create command requests; neither writes authoritative state.
3. Selection, hover, camera, zoom, open panels and animation frame are presentation state.
4. Rendering and animation consume immutable snapshots and cannot call simulation mutators.
5. Simulation may emit events/results, but never calls UI or renderer functions.

## 4. Authoritative tick contract

Proposed:
- Match state has an integer `tick`.
- One simulation step processes exactly one tick; no `dt` or wall-clock delta enters gameplay systems.
- Commands are assigned to a target tick and processed in deterministic order.
- Systems run in a stable, documented schedule.
- Movement, gathering, production, construction, attack cadence, AI decisions and lifecycle timers advance in ticks or deterministic integer/fixed-point units.
- The browser owns a presentation accumulator. It may render/interpolate at any frame rate; rendering frequency cannot alter simulation results.
- Pause prevents simulation ticks; the presentation may still redraw the paused snapshot.

Issue #9 proposes 20 simulation ticks per second as an initial target. That is a proposal to review, not an approved EoA rule or an AoE2 fact. Catch-up cap, pause behavior, command cutoff and interpolation policy remain open.

## 5. Command boundary

Human input and AI submit the same command types. A command is intent, not mutation.

Illustrative envelope (field names are proposed, not frozen):

```js
{
  tick: 120,
  playerId: 1,
  sequence: 14,
  command: {
    type: "MoveUnits",
    unitIds: [101, 102],
    destination: { x: 8, y: 12 }
  }
}
```

Proposed rules:
- Process commands by `(tick, playerId, sequence)`; conflict/tie semantics must be reviewed.
- Sequence numbers are monotonic within each player's command stream.
- Validate ownership, existence, target legality, resources and prerequisites before mutation.
- A rejected command leaves authoritative state unchanged and returns a deterministic rejection result.
- Group-command atomicity must be explicit. Do not silently partially mutate a group.
- AI uses the same validator and queue as the human player.
- Command logs/results must support deterministic replay tests.

The exact command list, payload types, group-order semantics and replace/queue behavior remain open.

## 6. State ownership

**Authoritative match state** contains what is needed to continue deterministically: tick, players/resources, entities, orders/activities/life states, map state, production/construction progress, deterministic ID allocation and PRNG state.

**Presentation state** contains selected IDs, drag rectangle, hover, camera, zoom, open panels, notification scroll position, animation frame and interpolation. It must not change the authoritative state hash.

The simulation exposes read-only snapshots. UI can keep selected IDs locally and request current snapshot data for them. The renderer can interpolate between snapshots without writing coordinates back.

## 7. Determinism

- Stable iteration and conflict-resolution order.
- No `Math.random()`, wall clock, browser timing or render-frame count in simulation decisions.
- Seeded PRNG state is owned by and serialized with match state.
- Stable entity IDs and ID allocator state are part of deterministic continuation.
- Use integer ticks and a reviewed representation for simulation-critical coordinates/quantities. Integer subtiles versus fixed point remains open.
- Canonical state hashes exclude presentation-only fields.
- Same seed plus same validated command stream must produce the same state hash, including under different render-frame schedules.

## 8. Proposed module layout

This is a dependency proposal, not a commitment to TypeScript, Vite or a renderer library; issue #12 owns those stack decisions.

```text
src/
  core/
    model/          # authoritative state and entity identity
    commands/       # command types, queue and validation
    simulation/     # tick runner and deterministic systems
    random/         # seeded PRNG
    snapshots/      # immutable read models and canonical state hash
  content/
    definitions/    # immutable unit/building/resource data
  world/
    maps/           # logical map/scenario data
    terrain/        # terrain topology and movement metadata
  ai/               # read-only decisions submitted as commands
  client/
    input/          # pointer/keyboard -> selection or command request
    ui/             # HUD and local presentation state
  renderer/         # Canvas/Pixi adapter, camera, animation and drawing
  persistence/      # versioned match save/load
```

Keep JavaScript modules for the first boundary slice if that makes migration smaller. Do not introduce TypeScript/Vite just to make the folder layout look complete; decide that through issue #12.

## 9. Incremental migration from `SimGame`

1. Add headless tests around current behavior and mark inherited values/rules as placeholders.
2. Separate immutable content data from mutable state; do not promote inherited costs, Spearman, combat or victory rules by copying them.
3. Introduce a pure match-state factory and stable entity IDs.
4. Introduce typed command envelopes, validation results and a deterministic queue. Adapt one move command first.
5. Add a fixed-tick runner and a render accumulator outside simulation.
6. Move the first `Idle` ↔ `Moving` Villager path into deterministic simulation; keep input and rendering as adapters.
7. Move economy, construction, production and combat only alongside their reviewed issues and tests.
8. Keep `SimGame` behind a temporary adapter until parity tests pass and all callers are migrated; then remove it.

**Temporary bridge to contain:** PR #31's presentation slice initially used `SimGame` directly. The first fixed-tick bridge now routes player Move/Stop commands through a deterministic queue and fixed 20 Hz ticks; legacy economy, AI, gather/build/training and combat still use `SimGame` directly until their own migration steps. This is deliberately contained prototype debt, not the target architecture. New systems must not expand it.

## 10. Required tests and architecture gates

- Core modules import in Node without DOM/Canvas/browser globals.
- Dependency-boundary test rejects imports from core into client/renderer/browser modules.
- Same seed + same ordered commands = same canonical state hash on repeated runs.
- Different render-frame schedules with the same tick/command sequence = same state hash.
- Command validation failure leaves state unchanged.
- Stable processing for multiple commands targeting one tick.
- Selection, hover, camera, zoom and animation do not change authoritative state hash.
- Test pause, tick advancement, movement completion and deterministic lifecycle timing.

## 11. Non-goals

- No multiplayer implementation in 0.1.
- No AoC network/protocol compatibility.
- No dependency on original game executables or proprietary assets.
- No port/copy of OpenAge source or its technology stack.
- No decision here on final unit roster, buildings, costs, attack values, victory rules, exact tick rate or rendering framework.

## 12. Decisions still required

| Question | Status | Tracking |
|---|---|---|
| Exact 0.1 rules profile and roster | Not approved | [#1](https://github.com/japiohopman/EoA/issues/1) |
| Evidence/provenance model | Not complete | [#2](https://github.com/japiohopman/EoA/issues/2) |
| Tick rate and catch-up policy | Proposal only; 20 Hz appears in #9 | [#9](https://github.com/japiohopman/EoA/issues/9) |
| Coordinate representation | Open | #5 / #9 |
| PRNG algorithm/state format | Open | #5 / #9 |
| Command payloads and group atomicity | Open | #5 / #9 / #19 |
| Renderer/build stack | Open | [#12](https://github.com/japiohopman/EoA/issues/12) |
| Content schema and balance values | Open | [#8](https://github.com/japiohopman/EoA/issues/8), #1 |

## Review checklist

- [x] Jaap approved the separation of authoritative state, commands, simulation and presentation (PR #32 merged 2026-11-30).
- [x] Jaap approved the command ordering/validation direction (PR #32 merged 2026-11-30).
- [x] Tick rate and coordinate representation remain explicit open decisions until separately approved; 20 Hz is the current initial implementation target from issue #9.
- [x] Incremental migration sequence accepted before runtime refactoring started.
