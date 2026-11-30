import { createFixedTickSimulation } from "./core/simulation/fixed-tick-simulation.js";
import { hashAuthoritativeState } from "./core/simulation/state-hash.js";
import { getPrototypeVisualFamily } from "./unit-sprites.js";
import { createSelectionMovePlan } from "./formation.js";
import { UNIT_MOVE_SPEED } from "./game.js";

export function syncLegacyUnitStates(game) {
  for (const unit of game.units) {
    if (unit.lifeState === "Dying" || unit.hp <= 0) {
      unit.lifeState = "Dying";
      unit.activity = "Idle";
      unit.order = null;
      unit.target = null;
      unit.resource = null;
      continue;
    }

    unit.lifeState = "Alive";
    if (unit.attackTargetId) {
      // The fixed-tick combat system owns this activity.
      continue;
    }
    if (unit.formationMove) {
      unit.activity = "Moving";
      unit.order = {
        type: "Move",
        destination: { ...unit.formationMove.destination },
        formationId: unit.formationMove.id,
        formationType: unit.formationMove.type
      };
      continue;
    }
    if (unit.resource) {
      const node = game.resourceNodes.find((candidate) => candidate.type === unit.resource);
      const atNode = node && Math.hypot(node.x - unit.x, node.y - unit.y) < 0.8;
      unit.activity = atNode && !unit.target ? "Gathering" : unit.target ? "Moving" : "Gathering";
      unit.order = { type: "Gather", resourceType: unit.resource, targetNodeId: node?.id ?? null };
    } else if (unit.target) {
      unit.activity = "Moving";
      unit.order = {
        type: "Move",
        destination: { x: unit.target.x, y: unit.target.y }
      };
    } else {
      unit.activity = "Idle";
      unit.order = null;
    }
  }
}

function validateOwnedUnits(game, playerId, unitIds) {
  if (playerId !== 1) return { accepted: false, reason: "This prototype command bridge currently supports player 1 only." };
  if (!Array.isArray(unitIds) || unitIds.length === 0
    || unitIds.some((id) => !Number.isSafeInteger(id) || id <= 0)
    || new Set(unitIds).size !== unitIds.length) {
    return { accepted: false, reason: "Unit IDs must be a non-empty list of unique positive integers." };
  }

  const units = unitIds.map((id) =>
    game.units.find((unit) => unit.id === id && unit.team === "player" && unit.hp > 0) ?? null
  );
  if (units.some((unit) => unit === null)) {
    return { accepted: false, reason: "The complete selection must contain only living units owned by player 1." };
  }
  return { accepted: true, units };
}

function getPrototypeAttackProfile(unit) {
  const family = getPrototypeVisualFamily(unit);
  if (family === "Sword") {
    return Object.freeze({ family, range: 1.25, damage: 12, cooldownTicks: 40, impactDelayTicks: 18 });
  }
  if (family === "Bow") {
    return Object.freeze({ family, range: 4.5, damage: 8, cooldownTicks: 40, impactDelayTicks: 20 });
  }
  return null;
}

function applyAttackCommand(game, envelope) {
  const { unitIds, targetId } = envelope.command;
  const selection = validateOwnedUnits(game, envelope.playerId, unitIds);
  if (!selection.accepted) return selection;
  if (!Number.isSafeInteger(targetId) || targetId <= 0) {
    return { accepted: false, reason: "Attack target ID must be a positive integer." };
  }

  const target = game.units.find((unit) =>
    unit.id === targetId && unit.team !== "player" && unit.hp > 0 && unit.lifeState !== "Dying"
  );
  if (!target) return { accepted: false, reason: "Attack target must be a living enemy unit." };

  const profiles = selection.units.map((unit) => getPrototypeAttackProfile(unit));
  if (profiles.some((profile) => profile === null)) {
    return { accepted: false, reason: "The complete selection must contain only prototype combat units." };
  }

  const averageAngle = Math.atan2(
    selection.units.reduce((sum, unit) => sum + unit.y - target.y, 0),
    selection.units.reduce((sum, unit) => sum + unit.x - target.x, 0)
  );
  for (const [index, unit] of selection.units.entries()) {
    unit.resource = null;
    unit.target = null;
    unit.formationMove = null;
    unit.attackTargetId = target.id;
    unit.attackStartedTick = null;
    unit.attackImpactTick = null;
    unit.attackNextTick = 0;
    unit.attackImpactApplied = false;
    const profile = profiles[index];
    const angle = averageAngle + (2 * Math.PI * index) / selection.units.length;
    const approachRadius = profile.range * 0.72;
    unit.attackApproach = {
      x: target.x + Math.cos(angle) * approachRadius,
      y: target.y + Math.sin(angle) * approachRadius
    };
    unit.order = { type: "Attack", targetId: target.id };
    unit.activity = "Moving";
    unit.lifeState = "Alive";
  }
  return { accepted: true };
}

export function processPrototypeAttacks(game, tick) {
  if (!Number.isSafeInteger(tick) || tick < 0) throw new RangeError("Combat tick must be a non-negative integer.");

  const units = [...game.units].sort((a, b) => a.id - b.id);
  for (const unit of units) {
    if (unit.lifeState === "Dying") {
      if (tick - (unit.deathStartedTick ?? tick) >= 50) unit.lifeState = "Dead";
      continue;
    }
    if (unit.team !== "player" || !unit.attackTargetId || unit.hp <= 0) continue;

    const target = game.units.find((candidate) =>
      candidate.id === unit.attackTargetId && candidate.team !== unit.team
      && candidate.hp > 0 && candidate.lifeState !== "Dying"
    );
    const profile = getPrototypeAttackProfile(unit);
    if (!target || !profile) {
      unit.attackTargetId = null;
      unit.attackApproach = null;
      unit.attackStartedTick = null;
      unit.attackImpactTick = null;
      unit.order = null;
      unit.activity = "Idle";
      unit.target = null;
      continue;
    }

    const dx = target.x - unit.x;
    const dy = target.y - unit.y;
    const distance = Math.hypot(dx, dy);

    const approach = unit.attackApproach ?? {
      x: target.x - (dx / Math.max(distance, 1e-8)) * profile.range * 0.72,
      y: target.y - (dy / Math.max(distance, 1e-8)) * profile.range * 0.72
    };
    const approachDistance = Math.hypot(approach.x - unit.x, approach.y - unit.y);
    if (approachDistance > 0.16 || distance > profile.range) {
      unit.target = approach;
      unit.activity = "Moving";
      unit.attackStartedTick = null;
      unit.attackImpactTick = null;
      unit.attackImpactApplied = false;
      continue;
    }

    unit.target = null;
    // While approaching, facing follows actual movement in SimGame.update().
    // Only switch to the target direction once the unit is stationary and attacking.
    unit.facing = distance > 1e-8
      ? { x: dx / distance, y: dy / distance }
      : (unit.facing ?? { x: 0, y: -1 });
    if (unit.attackStartedTick === null || tick >= unit.attackNextTick) {
      unit.activity = "Attacking";
      unit.attackStartedTick = tick;
      unit.attackImpactTick = tick + profile.impactDelayTicks;
      unit.attackNextTick = tick + profile.cooldownTicks;
      unit.attackImpactApplied = false;
    } else {
      unit.activity = "Attacking";
    }

    if (!unit.attackImpactApplied && tick >= unit.attackImpactTick) {
      target.hp = Math.max(0, target.hp - profile.damage);
      unit.attackImpactApplied = true;
      if (target.hp <= 0) {
        target.lifeState = "Dying";
        target.deathStartedTick = tick;
        target.activity = "Idle";
        target.order = null;
        target.target = null;
        target.resource = null;
        target.attackTargetId = null;
      }
    }
  }

  game.units = game.units.filter((unit) => unit.lifeState !== "Dead");
}

export function applyLegacyPlayerCommand(game, envelope, { mapSize = 64 } = {}) {
  const command = envelope.command;
  const selection = validateOwnedUnits(game, envelope.playerId, command.unitIds);
  if (!selection.accepted) return selection;

  if (command.type === "MoveUnits") {
    const destination = command.destination;
    if (!destination || !Number.isFinite(destination.x) || !Number.isFinite(destination.y)
      || destination.x < 0 || destination.y < 0 || destination.x >= mapSize || destination.y >= mapSize) {
      return { accepted: false, reason: "Move destination must be inside the playable map." };
    }

    const plan = createSelectionMovePlan(selection.units, destination, { mapSize });
    if (!plan.accepted) return plan;

    const formationId = `p${envelope.playerId}-s${envelope.sequence ?? 0}`;
    const formedAssignments = plan.assignments.filter((assignment) => assignment.role === "formation");
    const assemblyDistance = formedAssignments.reduce((maximum, assignment) => {
      const unit = selection.units.find((candidate) => candidate.id === assignment.unitId);
      const slot = { x: plan.formationCenter.x + assignment.offset.x, y: plan.formationCenter.y + assignment.offset.y };
      return Math.max(maximum, Math.hypot(slot.x - unit.x, slot.y - unit.y));
    }, 0);
    const assemblyTicks = Math.max(1, Math.ceil(assemblyDistance / UNIT_MOVE_SPEED * 20));
    const travelTicks = Math.max(1, Math.ceil(
      Math.hypot(destination.x - (plan.formationCenter?.x ?? destination.x),
        destination.y - (plan.formationCenter?.y ?? destination.y)) / UNIT_MOVE_SPEED * 20
    ));

    for (const assignment of plan.assignments) {
      const unit = selection.units.find((candidate) => candidate.id === assignment.unitId);
      unit.resource = null;
      unit.attackTargetId = null;
      unit.attackStartedTick = null;
      unit.attackImpactTick = null;
      unit.attackNextTick = 0;
      unit.attackImpactApplied = false;
      unit.attackApproach = null;
      unit.lifeState = "Alive";
      unit.facing = plan.forward ? { ...plan.forward } : unit.facing ?? { x: 0, y: -1 };

      if (assignment.role === "formation") {
        unit.target = null;
        unit.formationMove = {
          id: formationId,
          type: plan.formationType,
          phase: "assemble",
          start: { x: unit.x, y: unit.y },
          center: { ...plan.formationCenter },
          destination: { ...destination },
          offset: { ...assignment.offset },
          elapsedTicks: 0,
          totalTicks: assemblyTicks,
          travelTicks
        };
        unit.order = {
          type: "Move",
          destination: { ...destination },
          formationId,
          formationType: plan.formationType,
          subformation: assignment.subformation
        };
      } else {
        unit.formationMove = null;
        game.setMoveTarget(unit.id, assignment.destination.x, assignment.destination.y);
        unit.order = { type: "Move", destination: { ...assignment.destination }, formation: null };
      }
      unit.activity = "Moving";
    }
    return { accepted: true, formationType: plan.formationType, assignments: plan.assignments };
  }

  if (command.type === "AttackUnits") return applyAttackCommand(game, envelope);

  if (command.type === "StopUnits") {
    for (const unit of selection.units) {
      unit.target = null;
      unit.resource = null;
      unit.attackTargetId = null;
      unit.attackApproach = null;
      unit.attackStartedTick = null;
      unit.attackImpactTick = null;
      unit.attackNextTick = 0;
      unit.attackImpactApplied = false;
      unit.formationMove = null;
      unit.order = null;
      unit.activity = "Idle";
      unit.lifeState = "Alive";
    }
    return { accepted: true };
  }

  return { accepted: false, reason: `Unsupported prototype command: ${command.type}.` };
}

export function createLegacySimulation(game, {
  tickRate = 20,
  mapSize = 64
} = {}) {
  if (!game || typeof game.update !== "function" || typeof game.setMoveTarget !== "function") {
    throw new TypeError("A compatible SimGame instance is required.");
  }
  if (!Number.isFinite(tickRate) || tickRate <= 0) throw new RangeError("Tick rate must be positive.");

  const stepSeconds = 1 / tickRate;
  let nextPlayerSequence = 1;
  syncLegacyUnitStates(game);

  const simulation = createFixedTickSimulation({
    initialState: { tick: 0 },
    applyCommand: (_state, envelope) => applyLegacyPlayerCommand(game, envelope, { mapSize }),
    systems: [
      () => {
        game.update(stepSeconds);
        syncLegacyUnitStates(game);
        processPrototypeAttacks(game, simulation.tick);
      }
    ],
    snapshot: (state) => createLegacySimulationSnapshot(game, state.tick, { tickRate, mapSize })
  });

  function enqueuePlayerCommand(type, fields) {
    const envelope = {
      tick: simulation.tick + 1,
      playerId: 1,
      sequence: nextPlayerSequence,
      command: { ...fields, type }
    };
    const result = simulation.enqueue(envelope);
    if (result.accepted) nextPlayerSequence += 1;
    return result;
  }

  return Object.freeze({
    tickRate,
    enqueuePlayerCommand,
    step: simulation.step,
    get tick() {
      return simulation.tick;
    },
    get pendingCommandCount() {
      return simulation.pendingCommandCount;
    },
    getSnapshot: simulation.getSnapshot,
    getStateHash() {
      return hashAuthoritativeState(simulation.getSnapshot());
    }
  });
}

export function createLegacySimulationSnapshot(game, tick, { tickRate = 20, mapSize = 64 } = {}) {
  const orderEntities = (entities) => [...entities]
    .sort((a, b) => a.id - b.id)
    .map((entity) => ({
      id: entity.id,
      type: entity.type,
      team: entity.team,
      ...(entity.prototypeVisualFamily ? { prototypeVisualFamily: entity.prototypeVisualFamily } : {}),
      x: entity.x,
      y: entity.y,
      hp: entity.hp,
      maxHp: entity.maxHp,
      ...(Object.hasOwn(entity, "target") ? { target: entity.target ? { x: entity.target.x, y: entity.target.y } : null } : {}),
      ...(Object.hasOwn(entity, "resource") ? { resource: entity.resource } : {}),
      ...(Object.hasOwn(entity, "order") ? {
        order: entity.order ? {
          ...entity.order,
          ...(entity.order.destination ? { destination: { ...entity.order.destination } } : {})
        } : null
      } : {}),
      ...(Object.hasOwn(entity, "activity") ? { activity: entity.activity } : {}),
      ...(Object.hasOwn(entity, "lifeState") ? { lifeState: entity.lifeState } : {}),
      ...(Object.hasOwn(entity, "attackTargetId") ? { attackTargetId: entity.attackTargetId } : {}),
      ...(Object.hasOwn(entity, "attackStartedTick") ? { attackStartedTick: entity.attackStartedTick } : {}),
      ...(Object.hasOwn(entity, "attackImpactTick") ? { attackImpactTick: entity.attackImpactTick } : {}),
      ...(Object.hasOwn(entity, "attackNextTick") ? { attackNextTick: entity.attackNextTick } : {}),
      ...(Object.hasOwn(entity, "attackImpactApplied") ? { attackImpactApplied: entity.attackImpactApplied } : {}),
      ...(Object.hasOwn(entity, "deathStartedTick") ? { deathStartedTick: entity.deathStartedTick } : {}),
      ...(Object.hasOwn(entity, "facing") ? { facing: entity.facing ? { ...entity.facing } : null } : {}),
      ...(Object.hasOwn(entity, "prototypeFormationSubformation") ? { prototypeFormationSubformation: entity.prototypeFormationSubformation } : {}),
      ...(Object.hasOwn(entity, "formationMove") ? { formationMove: entity.formationMove ? {
        ...entity.formationMove,
        start: { ...entity.formationMove.start },
        center: { ...entity.formationMove.center },
        destination: { ...entity.formationMove.destination },
        offset: { ...entity.formationMove.offset }
      } : null } : {}),
      ...(Object.hasOwn(entity, "attackApproach") ? { attackApproach: entity.attackApproach ? { ...entity.attackApproach } : null } : {})
    }));

  const orderedResources = (resources) => Object.fromEntries(
    Object.keys(resources).sort().map((key) => [key, resources[key]])
  );

  return {
    tick,
    configuration: { tickRate, mapSize },
    time: game.time,
    status: game.status,
    resources: orderedResources(game.resources),
    enemyResources: orderedResources(game.enemyResources),
    units: orderEntities(game.units),
    buildings: orderEntities(game.buildings),
    resourceNodes: [...game.resourceNodes].sort((a, b) => a.id - b.id).map((node) => ({
      id: node.id, type: node.type, x: node.x, y: node.y, amount: node.amount
    })),
    nextEntityId: game.nextId,
    populationLimit: game.populationLimit,
    aiTimer: game.aiTimer,
    aiPhase: game.aiPhase
  };
}
