# EoA state management and finite state machines

**Status: recommended direction; the complete runtime implementation is not present.**

This document corrects a common terminology trap: a state store such as Zustand is not the same thing as a finite state machine.

## What exists today

At the current inspected `main`:
- `src/core/commands/command-queue.js` provides a deterministic command queue.
- `src/core/simulation/fixed-tick-simulation.js` provides a generic fixed-tick runner.
- `src/legacy-simulation.js` adapts several current gameplay paths into fixed ticks, but the live game still carries the legacy `SimGame` model.
- Unit data has `order`, `activity` and `lifeState` fields (for example `Idle`, `Moving`, `Attacking`, `Alive`, `Dying`, `Dead`). Some transitions are explicit in simulation code, but they are spread across multiple functions/systems rather than enforced by a single transition contract.
- Match flow is represented by status values such as `playing`, `victory` and `defeat`, with DOM presentation in `src/main.js`.
- Client-only state such as selection, hover, camera, build/gather/attack modes and animation timing lives in a mutable `state` object in `src/main.js`.
- No Zustand or XState package is currently installed.

So: we have state fields and a partial fixed-tick architecture, but **we are not yet running a complete formal state machine**.

## Keep three kinds of state separate

### 1. Authoritative match state

Owns everything that changes the outcome of the game:
- match tick and deterministic command order;
- players, resources, units, buildings and map changes;
- orders, unit activity and life-cycle;
- resource carrying/depositing, production/construction and combat progress;
- AI decisions and seeded randomness;
- win/loss state.

Only simulation systems may change this state. Every gameplay transition must happen through validated commands or deterministic systems. The renderer and UI must never award resources, apply damage or directly move units.

### 2. Presentation/client state

Owns temporary browser interaction:
- selected entity IDs and drag rectangle;
- hover target and pointer state;
- camera, zoom and minimap viewport;
- active tool mode (build/gather/attack/stop);
- open panels, help visibility and notifications;
- animation/interpolation time.

This state can change at pointer/render speed and should not affect the authoritative state hash or simulation tick.

### 3. Finite state machines (FSMs)

Use small explicit machines for states with meaningful allowed transitions. Start with:
- **Match flow:** `loading → playing ↔ paused → victory/defeat` (only transitions needed by the actual game should be enabled).
- **Unit life-cycle:** `alive → dying → dead`.
- **Unit activity:** `idle ↔ moving`, then gathering/building/attacking as each behavior is implemented; activity and life-cycle remain separate dimensions.
- **Client interaction:** `selecting / moving-camera / placing-building / targeting-resource / targeting-enemy` with invalid transitions rejected or normalized.

Implement transitions as pure functions with explicit inputs/results and unit tests. Do not let animation clip completion determine gameplay state. A missing animation is a presentation fallback, not a new game state.

## Is Zustand appropriate?

**Possibly for presentation state, not for the game simulation.**

Zustand's vanilla API can create a store without React and expose `getState`, `setState` and `subscribe`. That fits a plain JavaScript/Canvas app if multiple independent UI panels need to react to shared presentation state.

However:
- Zustand is a store, not an FSM or simulation engine.
- It does not validate game-rule transitions automatically.
- Moving every unit/map update through a UI store would mix render concerns with simulation authority and create unnecessary update traffic.
- Our current UI is a single Canvas/DOM entrypoint; adopting Zustand before extracting the UI modules would add a dependency without proving value.

Recommendation:
1. First implement/test pure FSM transition functions for match flow and the core unit lifecycle/activity.
2. Extract presentation state from `src/main.js` behind a small `client/store` interface.
3. If UI consumers need reactive subscriptions, use Zustand's `zustand/vanilla` `createStore` for client presentation state only. Keep the API small and test it independently.
4. Reassess after one UI vertical slice. If native event dispatch/reducers remain simpler, do not add Zustand just to have a library.

Do not add XState or another statechart dependency until nested/parallel asynchronous flows make a hand-written FSM materially harder to understand or test.

## Tests that make this real

- Each FSM transition is tested for valid and invalid source states.
- Invalid transitions return a clear rejection and do not partially mutate authoritative state.
- Match result is terminal until an explicit new-match/replay transition.
- A dying/dead unit cannot accept normal movement, gather, build or attack commands.
- A completed construction/production order changes only on fixed ticks.
- UI selection/camera/hover/tool mode changes do not alter simulation state hashes.
- Different render-frame schedules with the same tick/command sequence produce identical game outcomes.
- The UI store cannot mutate authoritative simulation state.

## References

- [Zustand introduction](https://zustand.docs.pmnd.rs/learn/getting-started/introduction)
- [Zustand vanilla createStore API](https://zustand.docs.pmnd.rs/reference/apis/create-store)
- [Existing EoA architecture overview](overview.md)
