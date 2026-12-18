# EoA state management and finite state machines

**Status:** an initial formal FSM layer is implemented; wider simulation and client-state migration remains incremental.

A state store such as Zustand is not the same thing as a finite state machine. EoA needs both concepts kept separate.

## What exists today

- `src/core/model/state-machines.js` defines the current finite transition tables and validated transition functions.
- Unit lifecycle is constrained to `Alive → Dying → Dead`. A unit cannot skip death states or return to Alive.
- Unit activity is constrained to the implemented set: `Idle`, `Moving`, `Gathering`, `Building` and `Attacking`. Activity changes are validated; Dying/Dead units can only be normalized to Idle.
- Match flow is constrained to `playing → victory` or `playing → defeat`. Both result states are terminal; a new match creates a new match instance.
- `src/legacy-simulation.js` routes unit activity/lifecycle changes through those transition functions. It still adapts the legacy `SimGame` model, so state ownership is not yet fully extracted into independent simulation systems.
- `src/game.js` routes Town Center victory/defeat through the match transition function.
- `test/state-machines.test.js` covers transition acceptance/rejection, death cleanup, terminal results and rejection of orders for Dying units.
- `test/state-machine-boundaries.test.js` scans runtime JavaScript and fails if code directly assigns `.activity` or `.lifeState` outside the transition API.
- Client-only state such as selection, hover, camera, tool mode, open panels and animation timing still lives in the mutable client state object in `src/main.js`.
- No Zustand or XState package is installed.

This is now a real, test-enforced FSM foundation, but **it is not a complete statechart for every game and UI subsystem**.

## Keep three kinds of state separate

### 1. Authoritative match state

Owns everything that changes the outcome of the game:
- match tick and deterministic command order;
- players/resources, units/buildings and map changes;
- orders, unit activity and lifecycle;
- resource carrying/depositing, production/construction and combat progress;
- AI decisions and seeded randomness;
- win/loss state.

Only simulation systems may change authoritative state. Player input and AI request changes through validated commands. The renderer and UI must never award resources, apply damage or directly move units.

### 2. Presentation/client state

Owns temporary browser interaction:
- selected entity IDs and drag rectangle;
- hover target and pointer state;
- camera, zoom and minimap viewport;
- active tool mode (build/gather/attack/stop);
- open panels, help visibility and notifications;
- animation/interpolation time.

This state can change at pointer/render speed and must not affect authoritative state hashes or simulation ticks.

### 3. Finite state machines

Implemented now:
- **Match result:** `playing → victory` or `playing → defeat`; no ordinary transition out of a result.
- **Unit lifecycle:** `Alive → Dying → Dead`; no skip or resurrection.
- **Unit activity:** `Idle`, `Moving`, `Gathering`, `Building`, `Attacking`; all task changes pass through the explicit transition table. Dying/Dead units cannot resume an active task.

Not implemented as separate machines yet:
- paused/resumed match flow;
- client interaction/tool modes;
- production-queue and construction-site sub-state machines.

Add those only when the player-facing behavior needs them. Do not model a hypothetical statechart for features that are not in the game.

## Is Zustand appropriate?

**Possibly for presentation state later, not for authoritative simulation and not as an FSM.**

Zustand's vanilla API can create a store without React and expose `getState`, `setState` and `subscribe`. That can fit the Canvas app if extracted UI panels need to react to shared presentation state.

However:
- Zustand is a store, not an FSM or simulation engine.
- It does not validate game-rule transitions automatically.
- Routing every unit/map update through a UI store would mix rendering concerns with simulation authority and create unnecessary update traffic.
- The current UI is concentrated in one Canvas/DOM entrypoint; adopting Zustand before extracting client modules adds a dependency without proving value.

Recommendation:
1. Keep the current explicit FSM module for gameplay lifecycle/activity and match results.
2. Continue migrating authoritative behavior from `SimGame`/the legacy adapter into fixed-tick simulation systems.
3. Extract presentation state from `src/main.js` behind a small client-state interface.
4. If multiple independent UI consumers need reactive subscriptions, consider `zustand/vanilla` for client presentation state only. Test that store separately and prevent it from mutating authoritative simulation state.
5. If plain reducers/events remain simpler, do not add Zustand just to have a library.

Do not add XState or another statechart dependency until nested/parallel workflows make the current small transition tables materially harder to understand or test.

## Tests that make this real

Already covered:
- valid and invalid unit lifecycle transitions;
- Alive → Dying → Dead and rejection of resurrection;
- valid task activity changes and no active behavior after death;
- terminal match results;
- zero-HP cleanup after a fixed tick lifetime;
- rejection of normal commands for Dying units;
- a source-level guard against direct writes to unit activity/lifecycle fields.

Still needed as the wider simulation is migrated:
- every gameplay command updates unit order/activity consistently;
- UI selection/camera/hover/tool state changes do not change simulation state hashes;
- different render-frame schedules with the same tick/command sequence produce identical game outcomes;
- pause/resume behavior if and when it is implemented;
- any client store cannot mutate authoritative simulation state.

## References

- [Zustand introduction](https://zustand.docs.pmnd.rs/learn/getting-started/introduction)
- [Zustand vanilla createStore API](https://zustand.docs.pmnd.rs/reference/apis/create-store)
- [Architecture overview](overview.md)
- [Unit state and animation](unit-state-and-animation.md)
