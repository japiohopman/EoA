function cloneJsonValue(value, path = "value") {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError(`${path} must contain only finite numbers.`);
    return Object.is(value, -0) ? 0 : value;
  }
  if (Array.isArray(value)) return value.map((item, index) => cloneJsonValue(item, `${path}[${index}]`));
  if (typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) {
    throw new TypeError(`${path} must contain JSON-compatible data.`);
  }

  const copy = {};
  for (const key of Object.keys(value).sort()) {
    if (value[key] === undefined) throw new TypeError(`${path}.${key} cannot be undefined.`);
    Object.defineProperty(copy, key, {
      value: cloneJsonValue(value[key], `${path}.${key}`),
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return copy;
}

function freezeDeep(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeDeep(child);
    Object.freeze(value);
  }
  return value;
}

function compareCommands(a, b) {
  return a.tick - b.tick
    || a.playerId - b.playerId
    || a.sequence - b.sequence;
}

export class DeterministicCommandQueue {
  constructor() {
    this.pending = [];
    this.lastSequenceByPlayer = new Map();
  }

  enqueue(envelope, currentTick = 0) {
    if (!Number.isSafeInteger(currentTick) || currentTick < 0) {
      return { accepted: false, reason: "Current tick must be a non-negative safe integer." };
    }
    if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) {
      return { accepted: false, reason: "Command envelope must be an object." };
    }
    if (!Number.isSafeInteger(envelope.tick) || envelope.tick <= currentTick) {
      return { accepted: false, reason: "Command tick must be a future integer tick." };
    }
    if (!Number.isSafeInteger(envelope.playerId) || envelope.playerId <= 0) {
      return { accepted: false, reason: "Player ID must be a positive safe integer." };
    }
    if (!Number.isSafeInteger(envelope.sequence) || envelope.sequence <= 0) {
      return { accepted: false, reason: "Command sequence must be a positive safe integer." };
    }
    if (envelope.sequence <= (this.lastSequenceByPlayer.get(envelope.playerId) ?? 0)) {
      return { accepted: false, reason: "Command sequence must increase for each player." };
    }
    if (!envelope.command || typeof envelope.command !== "object" || Array.isArray(envelope.command)
      || typeof envelope.command.type !== "string" || !envelope.command.type.trim()) {
      return { accepted: false, reason: "Command payload must include a non-empty type." };
    }

    let command;
    try {
      command = freezeDeep(cloneJsonValue(envelope));
    } catch (error) {
      return { accepted: false, reason: error.message };
    }

    this.pending.push(command);
    this.lastSequenceByPlayer.set(command.playerId, command.sequence);
    return { accepted: true, command };
  }

  drainForTick(tick) {
    if (!Number.isSafeInteger(tick) || tick <= 0) {
      throw new RangeError("Drain tick must be a positive safe integer.");
    }
    if (this.pending.some((command) => command.tick < tick)) {
      throw new Error("Command queue contains a command for a tick that has already passed.");
    }

    const due = this.pending.filter((command) => command.tick === tick).sort(compareCommands);
    this.pending = this.pending.filter((command) => command.tick !== tick);
    return Object.freeze(due);
  }

  getSnapshot() {
    return freezeDeep({
      pending: [...this.pending].sort(compareCommands),
      lastSequenceByPlayer: [...this.lastSequenceByPlayer.entries()]
        .sort(([a], [b]) => a - b)
        .map(([playerId, sequence]) => [playerId, sequence])
    });
  }

  get size() {
    return this.pending.length;
  }
}
