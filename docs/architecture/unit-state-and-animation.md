# Unit state and animation architecture

**Status:** Approved architecture direction with an initial, test-enforced FSM implementation in PR #51. Full simulation migration and lifecycle integration remain in progress under Issue #9 and gameplay Issues #14, #15, #17, #18 and #19.

## Purpose

EoA uses an explicit gameplay state model for unit behavior and a separate animation controller for visual presentation. The simulation decides what a unit is doing and what happens in the game. The animation controller observes that result and chooses how to draw it.

This separation must work for every unit class (Villager, infantry, ranged units, cavalry and future units), rather than being built as a one-off for the first Villager.

## Two coordinated state models

### 1. Authoritative gameplay state

The fixed-tick simulation owns unit state. Player and AI commands are validated and interpreted by simulation systems; those systems make state transitions.

Keep **orders** distinct from **activity**:

- An order is the requested intent, such as Move, Attack, Gather or Build.
- Activity is what the unit is actually doing now, such as Moving or Attacking.
- A unit can have an order without currently making progress (for example, waiting for a target or blocked by a path).

The implemented activity transition table in `src/core/model/state-machines.js` uses the following runtime states. Retasking may switch between active task states; a Dying/Dead unit may only be normalized to `Idle`. Repair is not an implemented activity yet.

| Activity | Meaning | Typical exit condition |
| --- | --- | --- |
| `Idle` | No active task is being performed | A valid order starts work |
| `Moving` | Following a path toward a destination | Destination reached, movement stopped, or order replaced |
| `Attacking` | Performing a simulation-controlled attack cycle | Attack cycle ends, target/order becomes invalid, or unit is interrupted |
| `Gathering` | Collecting a resource | Resource depleted, capacity reached, or order replaced |
| `Building` | Contributing work to a construction | Construction completes or work is interrupted |
| `Repairing` | Applying repair work | Target is repaired, unavailable, or order replaced |

The implemented lifecycle transition table lives in `src/core/model/state-machines.js`. It allows only `Alive → Dying → Dead`; same-state normalization is allowed, but skipping a phase or resurrecting a Dying/Dead unit is rejected. The initial life-cycle states are separate from activity:

| Life state | Meaning |
| --- | --- |
| `Alive` | Unit can receive and execute normal orders |
| `Dying` | Hit points reached zero; normal activity and orders stop |
| `Dead` | The unit is no longer an active gameplay actor; any remaining corpse/cleanup behavior is separately defined |

Separating life state from activity avoids creating combinations such as `Dead-Idle` or `Dead-Moving`. When a unit enters `Dying`, the lifecycle transition atomically normalizes activity to `Idle`; the simulation then clears the unit order and work/attack references so no task continues.

For the first playable Villager slice, implement only the activity transitions needed for selection and movement:

- Spawn/initialization -> `Idle`
- `Idle` -> `Moving` when a valid move command is accepted
- `Moving` -> `Idle` when the destination is reached or movement is authoritatively cancelled
- A replacement valid move command updates the destination while the unit remains `Moving`

#### Planned attack and death transitions

These transitions belong to the shared unit model, but are **not part of the first movement-only Villager slice**:

| From | To | Simulation-owned trigger |
| --- | --- | --- |
| `Idle` | `Attacking` | A valid Attack order has a live target already within attack range |
| `Moving` | `Attacking` | A Move-to-Attack / Attack order reaches a valid target's attack range |
| `Attacking` | `Idle` | The attack order ends, is cancelled, or its target is defeated/unavailable and no further order remains |
| `Attacking` | `Moving` | The target leaves range while a pursue/attack order remains active |
| Any activity while `Alive` | Life state `Dying` | Hit points reach zero, including during an attack; the current activity and order are interrupted |
| Life state `Dying` | Life state `Dead` | A deterministic simulation-tick death/corpse lifetime or cleanup rule completes |

An Attack order is intent; `Attacking` is the activity only while the unit can actually perform an attack cycle. If the target is out of range, the unit moves toward it rather than playing an attack as if it were in range. When a repeated attack order remains valid, the activity may stay `Attacking` across multiple simulation-controlled attack cycles.

**Attack-to-Death has priority.** If the unit reaches zero hit points during an attack, the simulation immediately changes its life state to `Dying`, cancels its active order and stops the attack activity. The presentation controller switches from the Attack clip to the matching Death clip. The Death clip does not decide when the unit becomes `Dead`; that is governed by the simulation's deterministic death/cleanup rule.

Other activities are part of the planned model, not permission to implement gathering, construction or combat before their own issues are ready.

### 2. Presentation animation controller

The animation controller reads an immutable simulation snapshot and selects a visual clip. It does not own gameplay state and cannot issue authoritative gameplay transitions.

Its inputs are:

- Current activity and life state
- Equipment/loadout (for example Unarmed, Bow or Sword)
- Facing direction
- Clip timing/playback metadata

Its output is presentation data: selected clip, frame, facing slice, and Body/Shadow layers.

Equipment and facing are **parameters**, not separate gameplay states. A Bow user is not in a different gameplay state merely because the unit holds a bow. The same activity can therefore use a different clip for a different loadout.

| Gameplay result | Presentation clip | Playback |
| --- | --- | --- |
| Alive + Idle + Unarmed | Idle Unarmed | Loop |
| Alive + Idle + Bow | Idle Bow | Loop |
| Alive + Idle + Sword | Idle Sword | Loop |
| Alive + Moving + Unarmed | Walk Forward Unarmed | Loop |
| Alive + Moving + Bow | Walk Forward Bow | Loop |
| Alive + Moving + Sword | Walk Forward Sword | Loop |
| Alive + Attacking + Bow | Attack Bow | One-shot, aligned to simulation attack timing |
| Alive + Attacking + Sword | Attack Sword | One-shot, aligned to simulation attack timing |
| Dying + Bow | Death Bow | One-shot |
| Dying + Sword | Death Sword | One-shot |
| Dying + Unarmed | Death Unarmed | One-shot |

The current sprite sheets provide 16 facing directions. The controller maps the simulation's facing angle to the corresponding directional slice (the existing angle suffixes from `000` through `337`). It composes the matching Body and Shadow images as presentation layers.

The table describes the current Villager art set. Other unit classes can map the same gameplay concepts to their own available clips; missing clips need a documented fallback, not a new gameplay state.

## Implemented transition layer

PR #51 adds `transitionUnitLifeState`, `transitionUnitActivity` and `transitionMatchState`. The legacy adapter uses wrappers that fail loudly on an invalid internal transition. A source-level test prevents runtime code from directly assigning `.lifeState` or `.activity` outside the transition API. The match-result machine currently contains only `playing`, `victory` and `defeat`; there is no separate pause state yet.

## Transition and authority rules

1. **Simulation is authoritative.** Only simulation systems running on fixed ticks may change gameplay activity, life state, hit points, resource stockpiles, construction progress or attack results.
2. **Commands request changes; they do not mutate units.** Input and AI submit the same validated command types through the command queue. They never write unit coordinates or state directly.
3. **Transitions have explicit causes.** Examples include an accepted move order, destination reached, attack cycle result, resource depleted, construction completed, or hit points reaching zero.
4. **Rendering is read-only.** The renderer and animation controller consume snapshots/events and cannot change simulation state.
5. **Animation completion is not a gameplay event.** A completed Attack animation must not apply damage or end an attack order. Damage, cooldowns, range checks and attack timing are resolved by the simulation. A repeated attack order may start another one-shot Attack clip for the next simulation attack cycle. Animation timing may be aligned to simulation attack phases, but a dropped frame or paused renderer must not change the result.
6. **Attack can be interrupted by death.** If hit points reach zero during `Attacking`, the simulation transitions the life state to `Dying` on that tick, cancels the attack order/activity and the presentation controller replaces Attack with Death. Death presentation has priority over every Alive activity.
7. **Death is simulation-owned.** Reaching zero hit points transitions the life state to `Dying` and stops normal activity. The duration of any dying/corpse lifecycle and final cleanup must be defined by simulation ticks or an explicit gameplay rule—not by waiting for the renderer to report that a Death clip finished.
8. **Presentation time cannot advance the match.** Animation playback may interpolate visually between snapshots, but it cannot advance commands, cooldowns, movement, gathering, construction or combat.

## Expected flow

```text
Player input / AI
       |
       v
Validated typed command
       |
       v
Command queue
       |
       v
Fixed-tick simulation systems
       |
       +--> authoritative unit activity + life state
       +--> movement / combat / economy outcomes
       |
       v
Immutable render snapshot + simulation events
       |
       v
Animation controller
(activity + life state + loadout + facing)
       |
       v
Renderer (Body + Shadow + selected frame)
```

The dependency direction is one-way: simulation does not import or call the animation controller, renderer, Canvas, DOM or browser UI.

## Tests required as implementation begins

- A valid move command changes `Idle` to `Moving`; reaching the destination changes it back to `Idle`.
- Replacing a move order produces a deterministic destination and transition.
- Selection, hover, camera movement and animation playback do not change the authoritative simulation state/hash.
- The same simulation inputs and command order produce the same state transitions regardless of render frame rate.
- Attack damage and cooldown results are identical when animations are skipped, slowed or not rendered.
- Zero hit points transitions the unit to `Dying` on a simulation tick; death/cleanup timing does not depend on a rendered animation completing.
- Loadout and facing change the selected clip/directional slice without changing gameplay activity.

## Delivery sequence

1. Review the wider module boundaries, fixed-tick contract and state ownership under [issue #5](https://github.com/japiohopman/EoA/issues/5).
2. Implement the smallest `Idle`/`Moving` state path as part of the first controllable Villager slice in [issue #19](https://github.com/japiohopman/EoA/issues/19), once its dependencies are ready.
3. Add other activity transitions alongside their gameplay systems (combat, gathering, construction), not as speculative stubs in the first slice.
4. Extend the animation mapping as additional unit and equipment art is validated in the Art Lab.

This document records the architecture and the initial FSM implementation. It does not claim that every simulation subsystem has migrated out of the legacy adapter, validate sprite-sheet dimensions, or authorize copying third-party game assets.
