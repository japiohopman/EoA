# EoA — current project status

**Last reconciled:** 2026-12-18  
**Last inspected main commit:** `21bbf0f1dcbef34762160ed37b7c370626c8ce09` (PR #48)  
**Product target:** personal game-jam RTS; see [Project Brief](PROJECT_BRIEF.md).

## Current delivery status

<badge>Prototype — playable systems, full match still needs playtesting</badge>

The repository has a browser game loop and the core ingredients of a first match. It is not yet a balanced, complete RTS release.

### Implemented in code / tests

- Canvas 2D isometric world, 64×64 rendered scenario, minimap and compact contextual HUD.
- Unit selection, drag selection, movement/path planning and contextual interaction.
- Villager resource tasks for berries, finite trees, Gold and Stone; carrying, returning and depositing. Gold/Stone requires a completed Mining Camp.
- Villager-driven construction sites and progress; Town Center Villager production queue with timed training.
- Fixed-tick command/simulation bridge for current gameplay systems.
- Prototype Bow/Sword target-based attacks, enemy-unit/building damage, Town Center victory/defeat and result/replay UI.
- Basic opponent combat response. It does **not** yet gather, construct, produce reinforcements or follow a fair economy.
- A dedicated mirrored first-match scenario: one Town Center per side, equal starting stockpiles and mirrored resource nodes. Current Bow/Sword starting units and numeric values remain provisional prototype tuning.
- GitHub Actions runs syntax checks and the Node test suite. PR #48 and the post-merge `main` run passed.

### Not yet verified or not finished

- Jaap is currently playtesting the new local start scenario; no manual end-to-end browser result has been recorded in this status yet.
- Complete economy/strategy AI, fair opponent development and fog-of-war observation limits.
- Full tile-footprint/terrain-aware building placement.
- Final combat roster, costs, rates, starting values and balance.
- Save/load and game-jam packaging/release flow.
- Manual speaker/browser verification and sound-asset provenance/terms audit.
- Full asset catalog/manifest and cleanup of remaining prototype shortcuts.
- No TypeScript, bundler, formatter, lint tool or browser E2E suite is configured. The app is currently plain JavaScript and can be served directly; do not add a build framework without a concrete reason.

## Current technical shape

| Area | Reality at inspected main |
|---|---|
| Runtime | Browser, native JavaScript modules, Canvas 2D |
| Local server | `server.js`, `npm start`, default `127.0.0.1:4173` |
| Simulation facade | `src/game.js` (`SimGame`) |
| Simulation bridge/systems | `src/legacy-simulation.js` and `src/core/**`; migration from the legacy model is incomplete |
| Commands | Deterministic command queue exists; only parts of all gameplay paths have migrated |
| Rendering/input | `src/main.js` still coordinates DOM, Canvas, pointer state, camera, rendering and presentation |
| Unit state | Orders, activity and life-state fields exist; transitions are not yet centralized in one complete finite-state machine |
| Presentation state | Mutable local `state` object in `src/main.js`; no Zustand store is installed |
| Tests | Node's built-in `node:test` runner |
| Dependencies | No external npm dependencies and no lockfile |
| CI | One GitHub Actions syntax + test workflow; workflow hardening and project-wide agent instructions are the current setup task |

## Important architecture clarification: state machine vs Zustand

EoA has pieces of explicit state modeling:
- a fixed-tick runner and deterministic command queue;
- separate unit `activity`, `lifeState` and `order` fields;
- match `status` values such as `playing`, `victory` and `defeat`.

It does **not** yet have a complete, centralized state-machine implementation with validated transition tables for match flow, unit activity/lifecycle and client interaction modes.

Zustand is **not** a state machine; it is a state store. It can be used without React through its vanilla `createStore` API, but it should not own authoritative game simulation. See [State management and state machines](architecture/state-management.md) for the recommended separation and next steps.

## Current GitHub work

- [PR #48](https://github.com/japiohopman/EoA/pull/48) is merged. It introduced the mirrored first-match scenario and passed PR CI plus post-merge CI.
- [Issue #23](https://github.com/japiohopman/EoA/issues/23) remains the integration/playtest tracker.
- [Issue #7](https://github.com/japiohopman/EoA/issues/7) tracks CI/tooling; its original type-check/build requirements need to be re-scoped to match the plain-JavaScript app.
- [Issue #25](https://github.com/japiohopman/EoA/issues/25) tracks docs and contributor workflow; this agent-first workflow upgrade is being delivered there.
- Several old M1–M3 issues still mix early architectural plans with the game-jam direction. They need a systematic triage after this repository-foundation change. Do not assume every old acceptance criterion remains required.

## Next foundation tasks

1. Finish this agent-first documentation and CI PR; require the same verified checks for every change.
2. Triage every open EoA issue against the current Project Brief: close completed work, rewrite still-useful tasks, move post-game-jam work out of the active queue and retire obsolete scope.
3. Finalize the state ownership/transition design before adding a UI state library. Keep simulation authority separate from presentation state.
4. Add browser-level smoke/E2E verification when it can reliably launch and exercise the local app.
5. Return to the game: use Jaap's playtest observations to tune and complete the match loop.

## Verification rule

A passing CI run verifies the automated checks only. It does not claim that the browser game was manually played, that audio was heard, that the AI is balanced or that a full match is fun.
