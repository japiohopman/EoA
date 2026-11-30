import { DeterministicCommandQueue } from "../commands/command-queue.js";

function freezeResult(result) {
  return Object.freeze({
    accepted: result?.accepted !== false,
    reason: result?.reason ?? null
  });
}

export function createFixedTickSimulation({
  initialState = {},
  commandQueue = new DeterministicCommandQueue(),
  applyCommand = () => ({ accepted: true }),
  systems = [],
  snapshot = (state) => state
} = {}) {
  if (!initialState || typeof initialState !== "object" || Array.isArray(initialState)) {
    throw new TypeError("Initial simulation state must be an object.");
  }
  if (!Number.isSafeInteger(initialState.tick ?? 0) || (initialState.tick ?? 0) < 0) {
    throw new RangeError("Initial simulation tick must be a non-negative safe integer.");
  }
  if (typeof applyCommand !== "function" || !Array.isArray(systems)
    || systems.some((system) => typeof system !== "function") || typeof snapshot !== "function") {
    throw new TypeError("Simulation command, system and snapshot handlers must be functions.");
  }

  const state = { ...initialState, tick: initialState.tick ?? 0 };

  function enqueue(envelope) {
    return commandQueue.enqueue(envelope, state.tick);
  }

  function step() {
    const nextTick = state.tick + 1;
    const dueCommands = commandQueue.drainForTick(nextTick);
    const commandResults = [];

    state.tick = nextTick;
    for (const envelope of dueCommands) {
      commandResults.push(Object.freeze({
        tick: nextTick,
        playerId: envelope.playerId,
        sequence: envelope.sequence,
        type: envelope.command.type,
        ...freezeResult(applyCommand(state, envelope))
      }));
    }

    for (const system of systems) system(state, nextTick);

    return Object.freeze({
      tick: nextTick,
      commandResults: Object.freeze(commandResults)
    });
  }

  return Object.freeze({
    enqueue,
    step,
    get tick() {
      return state.tick;
    },
    get pendingCommandCount() {
      return commandQueue.size;
    },
    getSnapshot() {
      return snapshot(state);
    }
  });
}
