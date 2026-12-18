const UNIT_LIFE_TRANSITIONS = Object.freeze({
  Alive: Object.freeze(["Alive", "Dying"]),
  Dying: Object.freeze(["Dying", "Dead"]),
  Dead: Object.freeze(["Dead"])
});

const UNIT_ACTIVITY_TRANSITIONS = Object.freeze({
  Idle: Object.freeze(["Idle", "Moving", "Gathering", "Building", "Attacking"]),
  Moving: Object.freeze(["Moving", "Idle", "Gathering", "Building", "Attacking"]),
  Gathering: Object.freeze(["Gathering", "Moving", "Idle", "Building", "Attacking"]),
  Building: Object.freeze(["Building", "Moving", "Gathering", "Idle", "Attacking"]),
  Attacking: Object.freeze(["Attacking", "Moving", "Gathering", "Building", "Idle"])
});

const MATCH_TRANSITIONS = Object.freeze({
  playing: Object.freeze(["playing", "victory", "defeat"]),
  victory: Object.freeze(["victory"]),
  defeat: Object.freeze(["defeat"])
});

function transitionState(subject, property, nextState, transitionTable, initialState, label) {
  if (!subject || typeof subject !== "object" || Array.isArray(subject)) {
    throw new TypeError(`${label} owner must be an object.`);
  }

  const currentState = subject[property] ?? initialState;
  if (!Object.hasOwn(transitionTable, currentState)) {
    return {
      accepted: false,
      previous: currentState,
      current: currentState,
      reason: `Unknown current ${label.toLowerCase()} state: ${String(currentState)}.`
    };
  }
  if (!Object.hasOwn(transitionTable, nextState)) {
    return {
      accepted: false,
      previous: currentState,
      current: currentState,
      reason: `Unknown next ${label.toLowerCase()} state: ${String(nextState)}.`
    };
  }
  if (!transitionTable[currentState].includes(nextState)) {
    return {
      accepted: false,
      previous: currentState,
      current: currentState,
      reason: `Transition ${currentState} → ${nextState} is not allowed for ${label.toLowerCase()}.`
    };
  }

  subject[property] = nextState;
  return {
    accepted: true,
    previous: currentState,
    current: nextState,
    changed: currentState !== nextState,
    reason: null
  };
}

/**
 * Unit lifecycle is independent from its current activity.
 * New legacy units without a lifecycle field are treated as Alive.
 */
export function transitionUnitLifeState(unit, nextState) {
  const result = transitionState(unit, "lifeState", nextState, UNIT_LIFE_TRANSITIONS, "Alive", "Unit life");
  if (!result.accepted || nextState === "Alive") return result;

  const activityResult = transitionUnitActivity(unit, "Idle");
  if (!activityResult.accepted) {
    unit.lifeState = result.previous;
    return {
      accepted: false,
      previous: result.previous,
      current: result.previous,
      reason: `Cannot enter ${nextState}: ${activityResult.reason}`
    };
  }
  return result;
}

/**
 * Activity changes are valid only while a unit is Alive.
 * Dying/Dead units may be normalized to Idle, but cannot resume gameplay.
 */
export function transitionUnitActivity(unit, nextActivity) {
  if (!unit || typeof unit !== "object" || Array.isArray(unit)) {
    throw new TypeError("Unit activity owner must be an object.");
  }

  const lifeState = unit.lifeState ?? "Alive";
  if (lifeState !== "Alive" && nextActivity !== "Idle") {
    return {
      accepted: false,
      previous: unit.activity ?? "Idle",
      current: unit.activity ?? "Idle",
      reason: `A unit in ${lifeState} cannot enter activity ${String(nextActivity)}.`
    };
  }

  return transitionState(unit, "activity", nextActivity, UNIT_ACTIVITY_TRANSITIONS, "Idle", "Unit activity");
}

/**
 * Match results are terminal. Starting a new match creates a new match state;
 * a finished match cannot be changed back to Playing by an ordinary transition.
 */
export function transitionMatchState(match, nextState) {
  return transitionState(match, "status", nextState, MATCH_TRANSITIONS, "playing", "Match");
}

export function isUnitAlive(unit) {
  return Boolean(unit && typeof unit === "object"
    && (unit.lifeState == null || unit.lifeState === "Alive"));
}

export function isUnitTerminal(unit) {
  return Boolean(unit && (unit.lifeState === "Dying" || unit.lifeState === "Dead"));
}

export const UNIT_LIFE_STATES = Object.freeze(Object.keys(UNIT_LIFE_TRANSITIONS));
export const UNIT_ACTIVITIES = Object.freeze(Object.keys(UNIT_ACTIVITY_TRANSITIONS));
export const MATCH_STATES = Object.freeze(Object.keys(MATCH_TRANSITIONS));
