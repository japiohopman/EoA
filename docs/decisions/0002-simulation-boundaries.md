# ADR 0002 — Simulation, command and presentation boundaries

- **Status:** Proposed — awaiting owner review
- **Date:** 2026-11-30
- **Related issue:** [#5](https://github.com/japiohopman/EoA/issues/5)

## Context

The current `SimGame` mixes match data, mutable state, economy, unit orders, movement, gathering, combat, training, building placement, AI and victory checks. The browser entry mixes input, Canvas rendering, HUD updates, camera transforms and a frame loop that advances gameplay with variable `dt`.

The unit state/animation note already approves one boundary: simulation owns orders, activity and life-cycle transitions; the animation controller is read-only presentation. The wider command, tick, model, AI and module boundaries are not yet approved.

## Proposed decision

1. **Pure authoritative core.** Match state and simulation systems run headlessly and may not import DOM, Canvas, renderer, browser storage or client UI.
2. **Commands are the only mutation request.** Human input and AI submit the same typed, validated command kinds. Commands are ordered and applied by simulation, never by event handlers.
3. **Fixed simulation ticks.** Gameplay advances through numbered ticks. Render frames and animation time are presentation concerns.
4. **Read-only presentation.** UI, camera, selection, hover, minimap view and animation consume snapshots; they do not mutate authoritative match state.
5. **Explicit determinism.** Entity/system ordering, IDs, seeded random state, command ordering and state hashing are deterministic and testable.
6. **Content is data.** Unit/building/resource values and capabilities come from definitions rather than being embedded in rendering or UI code.
7. **Incremental migration.** Keep `SimGame` temporarily behind an adapter while moving one tested behavior at a time; no broad rewrite in this documentation issue.

## Consequences

- Tests can exercise simulation without launching a browser.
- Player and AI actions follow one validation and ordering path.
- Render frame rate, animation completion and camera motion cannot alter match outcomes.
- The prototype's direct writes to unit `target`/`resource` fields are temporary migration debt and must not become the pattern for new systems.
- Explicit command/snapshot plumbing is required before economy, combat and AI are expanded.

## Deliberately not decided here

- 0.1 edition/rules profile, unit roster, building list, costs, balance, attack values and victory conditions.
- Exact tick rate (20 Hz is a proposal in issue #9, not an approved EoA rule).
- Fixed-point versus integer-subtile coordinate representation.
- PRNG algorithm and serialization encoding.
- Exact command payloads, group atomicity, conflict semantics and replace/queue policy.
- Renderer choice, TypeScript/Vite adoption and browser build stack.

These remain in their corresponding issues and must not be inferred from this ADR.

See [architecture overview](../architecture/overview.md) for responsibility boundaries, dependency direction, state ownership, migration sequence and tests.

## Acceptance

This ADR is not accepted until the owner review checklist in the architecture overview is completed and the dependent ruleset/evidence decisions are sufficiently settled. Approval records design only; implementation continues through issues #7–#26 in dependency order.
