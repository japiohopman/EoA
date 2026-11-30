export function createFixedTickAccumulator(step, {
  tickRate = 20,
  maxFrameDeltaMs = 250,
  maxTicksPerFrame = 5
} = {}) {
  if (typeof step !== "function") throw new TypeError("A simulation step callback is required.");
  if (!Number.isFinite(tickRate) || tickRate <= 0
    || !Number.isFinite(maxFrameDeltaMs) || maxFrameDeltaMs <= 0
    || !Number.isSafeInteger(maxTicksPerFrame) || maxTicksPerFrame <= 0) {
    throw new RangeError("Tick rate, frame delta and catch-up limit must be positive.");
  }

  const tickDurationMs = 1000 / tickRate;
  let accumulatedMs = 0;

  return Object.freeze({
    advance(elapsedMs) {
      if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
        throw new RangeError("Elapsed frame time must be a finite non-negative number.");
      }

      accumulatedMs += Math.min(elapsedMs, maxFrameDeltaMs);
      let steps = 0;
      while (accumulatedMs + 1e-9 >= tickDurationMs && steps < maxTicksPerFrame) {
        step();
        accumulatedMs -= tickDurationMs;
        steps += 1;
      }
      return steps;
    },
    get alpha() {
      return Math.min(1, accumulatedMs / tickDurationMs);
    },
    get accumulatedMs() {
      return accumulatedMs;
    }
  });
}
