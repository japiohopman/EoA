import { DeterministicCommandQueue } from "../commands/command-queue.js";

function cloneSnapshotValue(value, path = "snapshot") {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError(`${path} contains a non-finite number.`);
    return Object.is(value, -0) ? 0 : value;
  }
  if (Array.isArray(value)) return value.map((item, index) => cloneSnapshotValue(item, `${path}[${index}]`));
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.keys(value).sort().map((key) =>
      [key, cloneSnapshotValue(value[key], `${path}.${key}`)]
    ));
  }
  throw new TypeError(`${path} must contain only plain JSON-compatible data.`);
}

function freezeSnapshot(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeSnapshot(child);
    Object.freeze(value);
  }
  return value;
}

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
      const stateSnapshot = cloneSnapshotValue(snapshot(state));
      if (!stateSnapshot || typeof stateSnapshot !== "object" || Array.isArray(stateSnapshot)) {
        throw new TypeError("Simulation snapshot callback must return an object.");
      }
      return freezeSnapshot({
        ...stateSnapshot,
        commandQueue: cloneSnapshotValue(commandQueue.getSnapshot())
      });
    }
  });
}
