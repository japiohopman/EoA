# EoA — current game-jam roadmap

**Last reconciled:** 2026-12-18  
**Main commit:** `633c2b0ca8d54eaba738556f8a5b1c5371d4b9b5`  
**Primary brief:** [docs/PROJECT_BRIEF.md](PROJECT_BRIEF.md)  
**Live status:** [docs/PROJECT_STATUS.md](PROJECT_STATUS.md)

## Product goal

Build the Age of Empires II-style game Jaap wants to play: an isometric RTS with Villagers, four resources, building placement and construction, unit production, combat and an opponent. The first target is one fun, replayable local human-versus-AI match for a personal game jam.

This is a hobby project, not a commercial service. The core game must remain playable locally without paid mobile services, accounts, databases, subscriptions, required hosting or network APIs.

Older M0–M5 plans and issue descriptions are historical context. The current owner direction and Project Brief take priority; revisit or retire old agreements whenever they stop helping the game.

## First-match baseline

The browser currently loads `src/content/scenarios/first-match.js`:

- 64×64 mirrored isometric scenario.
- One Town Center per side.
- Two Villagers and provisional Bow/Sword combat units per side.
- Equal starting stockpiles and mirrored berries, trees, Gold and Stone.
- Town Center destruction is the current victory/defeat condition.

Starting values and combat units are EoA game-jam tuning, not verified historical AoE2 data. They may change after playtesting.

## Delivery sequence

### 1. Playtest and fix the first match

Master issue: [#23 — Complete and playtest one local EoA match](https://github.com/japiohopman/EoA/issues/23).

The match must support selection/movement, resource collection/deposit, House and Mining Camp construction, Villager and military production, target combat, opponent response, victory/defeat and replay. It must run from a fresh local checkout.

### 2. Finish gameplay blockers

Active issues:

- [#9](https://github.com/japiohopman/EoA/issues/9) fixed-tick command/simulation ownership.
- [#10](https://github.com/japiohopman/EoA/issues/10) authored world/scenario and starting map.
- [#11](https://github.com/japiohopman/EoA/issues/11) reliable pathfinding and movement.
- [#13](https://github.com/japiohopman/EoA/issues/13) building footprints and placement validation.
- [#14](https://github.com/japiohopman/EoA/issues/14) worker-driven construction.
- [#15](https://github.com/japiohopman/EoA/issues/15) Food/Wood/Gold/Stone gathering and delivery.
- [#16](https://github.com/japiohopman/EoA/issues/16) population and housing.
- [#17](https://github.com/japiohopman/EoA/issues/17) Villager and military production queues.
- [#18](https://github.com/japiohopman/EoA/issues/18) readable, balanced target-based combat.
- [#19](https://github.com/japiohopman/EoA/issues/19) selection and movement controls.
- [#21](https://github.com/japiohopman/EoA/issues/21) opponent economy, construction, production and combat.
- [#26](https://github.com/japiohopman/EoA/issues/26) contextual HUD and player feedback.

Issues describe remaining work only. Their acceptance criteria should be refreshed as code lands; do not keep already implemented work listed as unfinished.

### 3. Verify and package the game-jam build

- Run `npm run verify` and ensure GitHub Actions is green.
- Manually play a complete local match at the target desktop viewport.
- Check browser console/runtime errors and audio on speakers.
- Confirm the game can be launched from a fresh clone using the README instructions.
- Record asset origin/terms for any third-party content included in a public/distributable build; see [Issue #6](https://github.com/japiohopman/EoA/issues/6).

## Parked, not required for the first match

These issues remain visible as future work but are not dependencies of the current delivery:

- [#2](https://github.com/japiohopman/EoA/issues/2) reverse-engineering evidence ledger.
- [#3](https://github.com/japiohopman/EoA/issues/3) DRS metadata research.
- [#4](https://github.com/japiohopman/EoA/issues/4) DAT format research.
- [#8](https://github.com/japiohopman/EoA/issues/8) complete general-purpose content schema.
- [#12](https://github.com/japiohopman/EoA/issues/12) renderer/build-framework reassessment.
- [#20](https://github.com/japiohopman/EoA/issues/20) Fog of War.
- [#22](https://github.com/japiohopman/EoA/issues/22) offline save/load.
- [#24](https://github.com/japiohopman/EoA/issues/24) multiplayer architecture.
- [#36](https://github.com/japiohopman/EoA/issues/36) 100-sheet sprite catalog/atlas scaling.

[Issue #6](https://github.com/japiohopman/EoA/issues/6) is separate: provenance/rights must be cleared before distributing third-party material, but it does not stop local private gameplay.

## Architecture and tooling

- Current stack: native JavaScript modules, Canvas 2D and Node's local static server.
- Agent guidance: root [AGENTS.md](../AGENTS.md) is canonical; [GEMINI.md](../GEMINI.md) imports it for Gemini CLI, and Copilot has its own pointer file.
- GitHub Actions checks JavaScript syntax and runs the Node suite on Node 26. The local equivalent is `npm run verify`.
- There are no external npm dependencies or lockfile. No `npm ci`, TypeScript, bundler, linter or formatter is configured.
- The fixed-tick runner and command queue exist, but the full runtime still uses a legacy simulation adapter.
- The project has unit/match state fields, but not a complete centralized finite-state-machine implementation.
- Zustand is not installed. Consider a vanilla Zustand store only for client/presentation state if a later extraction shows a real need. It is not a game simulation or FSM.
- Do not migrate frameworks without measured benefit.

## Completed foundation decisions

- [#1](https://github.com/japiohopman/EoA/issues/1) provisional game-jam ruleset recorded and closed.
- [#7](https://github.com/japiohopman/EoA/issues/7) lean CI verification implemented and closed.
- [#25](https://github.com/japiohopman/EoA/issues/25) agent-friendly project documentation/workflow implemented and closed.
- [PR #48](https://github.com/japiohopman/EoA/pull/48) mirrored first-match scenario merged.
- [PR #49](https://github.com/japiohopman/EoA/pull/49) canonical agent instructions, project brief/status, state-management evaluation and CI hardening merged.

