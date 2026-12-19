import { createFixedTickSimulation } from "./core/simulation/fixed-tick-simulation.js";
import {
  isUnitAlive,
  transitionUnitActivity,
  transitionUnitLifeState
} from "./core/model/state-machines.js";
import { hashAuthoritativeState } from "./core/simulation/state-hash.js";
import { getPrototypeVisualFamily } from "./unit-sprites.js";
import { createSelectionMovePlan } from "./formation.js";
import { UNIT_MIN_SEPARATION, UNIT_MOVE_SPEED, UNIT_MOVEMENT_STUCK_TICKS } from "./game.js";
import { createDemoCornerMap } from "./terrain.js";
import { getBuildingFootprintTiles, getBuildingFootprintPerimeterTiles } from "./building-footprints.js";
import { createNavigationGridFromCornerMap, planWorldPath } from "./navigation.js";
import { BUILDER_WORK_RATE_PER_SECOND, PRODUCTION_QUEUE_CAPACITY, UNIT_PRODUCTION_DEFINITIONS } from "./content/production-definitions.js";
import { RESOURCE_CARRY_CAPACITY, RESOURCE_GATHERING_DEFINITIONS, RESOURCE_SOURCE_NODE_DEFINITIONS } from "./content/resource-definitions.js";
import { COMBAT_STANCES, getDefaultCombatStance, getUnitCombatDefinition } from "./content/combat-definitions.js";

function setUnitActivity(unit, activity) {
  const result = transitionUnitActivity(unit, activity);
  if (!result.accepted) throw new Error(`Invalid unit activity transition: ${result.reason}`);
  return result;
}

function setUnitLifeState(unit, lifeState) {
  const result = transitionUnitLifeState(unit, lifeState);
  if (!result.accepted) throw new Error(`Invalid unit life-state transition: ${result.reason}`);
  return result;
}

function clearUnitBehavior(unit) {
  setUnitActivity(unit, "Idle");
  unit.order = null;
  unit.target = null;
  unit.resource = null;
  unit.resourceTask = null;
  unit.constructionTask = null;
  unit.formationMove = null;
  unit.path = null;
  unit.pathIndex = 0;
  unit.attackTargetId = null;
  unit.attackTargetBuildingId = null;
  unit.attackApproach = null;
  unit.attackStartedTick = null;
  unit.attackImpactTick = null;
  unit.attackNextTick = 0;
  unit.attackImpactApplied = false;
  unit.attackIsAutomatic = false;
  unit.attackAutomaticMode = null;
  unit.attackAcquiredAt = null;
  unit.movementBlockedTicks = 0;
}

function beginUnitDeath(unit, tick) {
  const result = setUnitLifeState(unit, "Dying");
  unit.deathStartedTick ??= tick;
  clearUnitBehavior(unit);
  return result;
}

function finishUnitDeath(unit) {
  const result = setUnitLifeState(unit, "Dead");
  clearUnitBehavior(unit);
  return result;
}

export function syncLegacyUnitStates(game, tick = 0) {
  if (!Number.isSafeInteger(tick) || tick < 0) {
    throw new RangeError("Unit-state sync tick must be a non-negative integer.");
  }

  for (const unit of game.units) {
    if (unit.lifeState === "Dead") continue;
    if (unit.lifeState === "Dying" || unit.hp <= 0) {
      beginUnitDeath(unit, tick);
      continue;
    }
    if (unit.lifeState == null) setUnitLifeState(unit, "Alive");
    if (!isUnitAlive(unit)) {
      throw new Error(`Unit ${unit.id} has an invalid lifecycle state: ${String(unit.lifeState)}.`);
    }

    if (unit.attackTargetId || unit.attackTargetBuildingId) {
      // The fixed-tick combat system owns this activity.
      continue;
    }
    if (unit.formationMove) {
      setUnitActivity(unit, "Moving");
      unit.order = {
        ...unit.order,
        type: "Move",
        destination: { ...unit.formationMove.destination },
        formationId: unit.formationMove.id,
        formationType: unit.formationMove.type
      };
      continue;
    }
    if (unit.constructionTask) {
      const task = unit.constructionTask;
      const building = game.buildings.find((candidate) => candidate.id === task.buildingId);
      const progress = building?.construction
        ? Math.floor(100 * building.construction.progressSeconds / building.construction.workRequiredSeconds)
        : 0;
      setUnitActivity(unit, task.state === "Building" ? "Building" : task.state === "Blocked" ? "Idle" : "Moving");
      unit.order = { type: "Build", targetBuildingId: task.buildingId, taskState: task.state, progress };
    } else if (unit.resourceTask) {
      const task = unit.resourceTask;
      const inventory = unit.inventory ?? { resourceType: null, amount: 0, capacity: RESOURCE_CARRY_CAPACITY };
      unit.inventory = inventory;
      unit.resource = task.resourceType ?? inventory.resourceType ?? null;
      setUnitActivity(unit, task.state === "Gathering" ? "Gathering"
        : task.state === "Blocked" ? "Idle" : "Moving");
      unit.order = {
        type: "Gather",
        resourceType: task.resourceType,
        targetNodeId: task.nodeId,
        taskState: task.state,
        carriedResource: inventory.resourceType,
        carriedAmount: inventory.amount
      };
    } else if (unit.order?.type === "Move" && unit.order.blockedReason) {
      setUnitActivity(unit, "Idle");
    } else if (unit.target) {
      const finalPoint = Array.isArray(unit.path) && unit.path.length > 0
        ? unit.path[unit.path.length - 1]
        : unit.target;
      setUnitActivity(unit, "Moving");
      unit.order = {
        ...unit.order,
        type: "Move",
        destination: { x: finalPoint.x, y: finalPoint.y }
      };
    } else {
      setUnitActivity(unit, "Idle");
      unit.order = null;
    }
  }
}
function createPrototypeNavigationGrid(game, mapSize, ignoredUnitIds = new Set()) {
  const unitBlockedCells = (game.units ?? [])
    .filter((unit) => unit.hp > 0 && unit.lifeState !== "Dead" && unit.lifeState !== "Dying" && !ignoredUnitIds.has(unit.id))
    .flatMap((unit) => {
      const tiles = [{ x: Math.round(unit.x), y: Math.round(unit.y) }];
      const minX = Math.max(0, Math.floor(unit.x - UNIT_MIN_SEPARATION));
      const maxX = Math.min(mapSize - 1, Math.ceil(unit.x + UNIT_MIN_SEPARATION));
      const minY = Math.max(0, Math.floor(unit.y - UNIT_MIN_SEPARATION));
      const maxY = Math.min(mapSize - 1, Math.ceil(unit.y + UNIT_MIN_SEPARATION));
      for (let y = minY; y <= maxY; y += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          if (Math.hypot(x - unit.x, y - unit.y) < UNIT_MIN_SEPARATION) tiles.push({ x, y });
        }
      }
      return tiles;
    });
  const blockedCells = [
    ...(game.buildings ?? []).flatMap((building) =>
      getBuildingFootprintTiles(building.type, building.x, building.y, building.footprint)
    ),
    ...(game.resourceNodes ?? []).filter((node) => node.amount > 1e-8).map((node) => ({
      x: Math.round(node.x),
      y: Math.round(node.y)
    })),
    ...unitBlockedCells
  ].map((tile) => ({
    x: Math.min(mapSize - 1, Math.max(0, tile.x)),
    y: Math.min(mapSize - 1, Math.max(0, tile.y))
  }));
  return createNavigationGridFromCornerMap(createDemoCornerMap(mapSize), { blockedCells });
}

function setUnitNavigationPath(unit, plannedPath) {
  unit.path = plannedPath.waypoints.length
    ? plannedPath.waypoints.map((point) => ({ x: point.x, y: point.y }))
    : null;
  unit.pathIndex = 0;
  unit.target = null;
  unit.movementBlockedTicks = 0;
  if (unit.path) {
    unit.target = { ...unit.path[0] };
    unit.pathIndex = 1;
  }
}

const MAX_DYNAMIC_MOVE_REPATH_ATTEMPTS = 3;
const DYNAMIC_MOVE_REPATH_COOLDOWN_TICKS = 5;
const DYNAMIC_MOVE_BLOCKED_REASON = "No clear route remains to this destination. Choose another point.";

function clearUnitMovePath(unit) {
  unit.target = null;
  unit.path = null;
  unit.pathIndex = 0;
}

function isPointBlocked(point, grid) {
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)
    || point.x < 0 || point.y < 0 || point.x >= grid.width || point.y >= grid.height) return true;
  const x = Math.min(grid.width - 1, Math.max(0, Math.round(point.x)));
  const y = Math.min(grid.height - 1, Math.max(0, Math.round(point.y)));
  return grid.blocked[y * grid.width + x] !== 0;
}

function hasBlockedMoveWaypoint(unit, grid) {
  const waypoints = [
    ...(unit.target ? [unit.target] : []),
    ...(Array.isArray(unit.path) ? unit.path.slice(unit.pathIndex ?? 0) : [])
  ];
  return waypoints.some((point) => isPointBlocked(point, grid));
}

function hasBlockedFormationWaypoint(movement, grid, offsets) {
  const route = movement.route?.slice(movement.routeIndex ?? 0) ?? [];
  const remainingTargets = [...route, movement.destination];
  return remainingTargets.some((point) => offsets.some((offset) =>
    isPointBlocked({ x: point.x + offset.x, y: point.y + offset.y }, grid)
  ));
}

/**
 * Re-plan the shared route for an entire formation when an outside unit or
 * structure occupies a remaining slot waypoint. All members keep one route.
 */
function processBlockedFormationMoves(game, tick, mapSize) {
  const groups = new Map();
  for (const unit of game.units) {
    if (unit.hp <= 0 || !unit.formationMove?.id) continue;
    const members = groups.get(unit.formationMove.id) ?? [];
    members.push(unit);
    groups.set(unit.formationMove.id, members);
  }

  const orderedGroups = [...groups.values()].sort((left, right) =>
    left[0].formationMove.id.localeCompare(right[0].formationMove.id));
  for (const members of orderedGroups) {
    const reference = members[0].formationMove;
    const order = members[0].order;
    if (order?.type !== "Move") continue;
    const attempts = Number.isSafeInteger(order.repathAttempts) ? order.repathAttempts : 0;
    if (order.blockedReason && attempts >= MAX_DYNAMIC_MOVE_REPATH_ATTEMPTS) continue;

    const memberIds = new Set(members.map((unit) => unit.id));
    const grid = createPrototypeNavigationGrid(game, mapSize, memberIds);
    const offsets = members.map((unit) => unit.formationMove.offset);
    const formationIsStuck = members.some((unit) =>
      (unit.movementBlockedTicks ?? 0) >= UNIT_MOVEMENT_STUCK_TICKS
    );

    if (members.some((unit) => unit.formationMove.phase !== "travel")) {
      if (!formationIsStuck) continue;

      // If the group cannot assemble safely, fall back to individual planned
      // routes. This keeps every member's destination while avoiding a permanent
      // wait in the formation's interpolation phase.
      const individualPlans = members.map((unit) => {
        const destination = {
          x: unit.formationMove.destination.x + unit.formationMove.offset.x,
          y: unit.formationMove.destination.y + unit.formationMove.offset.y
        };
        const individualGrid = createPrototypeNavigationGrid(game, mapSize, new Set([unit.id]));
        return { unit, destination, route: planWorldPath(individualGrid, unit, destination) };
      });
      const failedPlan = individualPlans.find((plan) => !plan.route.found);
      if (failedPlan) {
        for (const unit of members) {
          unit.formationMove = null;
          clearUnitMovePath(unit);
          unit.movementBlockedTicks = 0;
          unit.order = {
            ...unit.order,
            repathAttempts: attempts + 1,
            lastRepathTick: tick,
            blockedReason: DYNAMIC_MOVE_BLOCKED_REASON
          };
          setUnitActivity(unit, "Idle");
        }
      } else {
        for (const plan of individualPlans) {
          const { unit, destination, route } = plan;
          unit.formationMove = null;
          setUnitNavigationPath(unit, route);
          unit.movementBlockedTicks = 0;
          unit.order = {
            ...unit.order,
            type: "Move",
            destination,
            formationId: null,
            formationType: null,
            repathAttempts: 0,
            lastRepathTick: tick - DYNAMIC_MOVE_REPATH_COOLDOWN_TICKS,
            blockedReason: null
          };
          if (unit.target || unit.path) setUnitActivity(unit, "Moving");
        }
      }
      continue;
    }

    if (!order.blockedReason && !formationIsStuck
      && !hasBlockedFormationWaypoint(reference, grid, offsets)) continue;

    const lastAttemptTick = Number.isSafeInteger(order.lastRepathTick)
      ? order.lastRepathTick
      : tick - DYNAMIC_MOVE_REPATH_COOLDOWN_TICKS;
    if (tick - lastAttemptTick < DYNAMIC_MOVE_REPATH_COOLDOWN_TICKS) continue;

    const stopFormation = (reason) => {
      for (const unit of members) {
        unit.formationMove = null;
        clearUnitMovePath(unit);
        unit.movementBlockedTicks = 0;
        unit.order = {
          ...unit.order,
          repathAttempts: attempts + 1,
          lastRepathTick: tick,
          blockedReason: reason
        };
        setUnitActivity(unit, "Idle");
      }
    };

    if (attempts >= MAX_DYNAMIC_MOVE_REPATH_ATTEMPTS) {
      stopFormation(order.blockedReason ?? DYNAMIC_MOVE_BLOCKED_REASON);
      continue;
    }

    const route = planWorldPath(grid, reference.center, reference.destination, {
      clearanceOffsets: offsets
    });
    if (!route.found) {
      stopFormation(DYNAMIC_MOVE_BLOCKED_REASON);
      continue;
    }

    const waypoints = route.waypoints.map((point) => ({ x: point.x, y: point.y }));
    for (const unit of members) {
      unit.formationMove.route = waypoints.map((point) => ({ ...point }));
      unit.formationMove.routeIndex = 0;
      unit.movementBlockedTicks = 0;
      unit.order = {
        ...unit.order,
        repathAttempts: attempts + 1,
        lastRepathTick: tick,
        blockedReason: null
      };
    }
  }
}

/**
 * Ordinary individual Move orders are replanned when a live waypoint becomes
 * occupied after the order was accepted. Formation, gather, build and attack
 * movement remain owned by their respective systems.
 */
function processBlockedMoveOrders(game, tick, mapSize) {
  const movingUnits = [...game.units]
    .filter((unit) => unit.hp > 0 && unit.order?.type === "Move"
      && !unit.order.formationId && !unit.formationMove && !unit.resourceTask && !unit.constructionTask
      && !unit.attackTargetId && !unit.attackTargetBuildingId
      && Number.isFinite(unit.order.destination?.x)
      && Number.isFinite(unit.order.destination?.y))
    .sort((a, b) => a.id - b.id);

  for (const unit of movingUnits) {
    const order = unit.order;
    const attempts = Number.isSafeInteger(order.repathAttempts) ? order.repathAttempts : 0;
    if (order.blockedReason && attempts >= MAX_DYNAMIC_MOVE_REPATH_ATTEMPTS) continue;

    const grid = createPrototypeNavigationGrid(game, mapSize, new Set([unit.id]));
    const movementIsStuck = (unit.movementBlockedTicks ?? 0) >= UNIT_MOVEMENT_STUCK_TICKS;
    if (!order.blockedReason && !movementIsStuck && !hasBlockedMoveWaypoint(unit, grid)) continue;

    const lastAttemptTick = Number.isSafeInteger(order.lastRepathTick)
      ? order.lastRepathTick
      : tick - DYNAMIC_MOVE_REPATH_COOLDOWN_TICKS;

    if (tick - lastAttemptTick < DYNAMIC_MOVE_REPATH_COOLDOWN_TICKS) continue;

    if (attempts >= MAX_DYNAMIC_MOVE_REPATH_ATTEMPTS) {
      clearUnitMovePath(unit);
      unit.movementBlockedTicks = 0;
      unit.order = {
        ...order,
        blockedReason: order.blockedReason ?? DYNAMIC_MOVE_BLOCKED_REASON
      };
      if (unit.activity !== "Idle") setUnitActivity(unit, "Idle");
      continue;
    }

    const route = planWorldPath(grid, unit, order.destination);
    const nextAttempts = attempts + 1;
    if (route.found) {
      setUnitNavigationPath(unit, route);
      unit.movementBlockedTicks = 0;
      unit.order = {
        ...order,
        repathAttempts: nextAttempts,
        lastRepathTick: tick,
        blockedReason: null
      };
      if (unit.target || unit.path) setUnitActivity(unit, "Moving");
    } else {
      clearUnitMovePath(unit);
      unit.movementBlockedTicks = 0;
      unit.order = {
        ...order,
        repathAttempts: nextAttempts,
        lastRepathTick: tick,
        blockedReason: DYNAMIC_MOVE_BLOCKED_REASON
      };
      setUnitActivity(unit, "Idle");
    }
  }
}

function getCommandTeam(playerId) {
  if (playerId === 1) return "player";
  if (playerId === 2) return "enemy";
  return null;
}

function getOpposingTeam(team) {
  return team === "player" ? "enemy" : team === "enemy" ? "player" : null;
}

function validateOwnedUnits(game, playerId, unitIds) {
  const team = getCommandTeam(playerId);
  if (!team) return { accepted: false, reason: "Command player ID must identify the player or opponent." };
  if (!Array.isArray(unitIds) || unitIds.length === 0
    || unitIds.some((id) => !Number.isSafeInteger(id) || id <= 0)
    || new Set(unitIds).size !== unitIds.length) {
    return { accepted: false, reason: "Unit IDs must be a non-empty list of unique positive integers." };
  }

  const units = unitIds.map((id) =>
    game.units.find((unit) => unit.id === id && unit.team === team && unit.hp > 0 && isUnitAlive(unit)) ?? null
  );
  if (units.some((unit) => unit === null)) {
    return { accepted: false, reason: `The complete selection must contain only living units owned by ${team}.` };
  }
  return { accepted: true, units };
}

function getPrototypeAttackProfile(unit) {
  return getUnitCombatDefinition(unit);
}

function applyAttackOrder(game, envelope, target, targetType, {
  automatic = false,
  automaticMode = null,
  acquiredAt = null
} = {}) {
  const { unitIds } = envelope.command;
  const selection = validateOwnedUnits(game, envelope.playerId, unitIds);
  if (!selection.accepted) return selection;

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
    unit.resourceTask = null;
    unit.constructionTask = null;
    unit.target = null;
    unit.formationMove = null;
    unit.path = null;
    unit.pathIndex = 0;
    unit.attackTargetId = targetType === "unit" ? target.id : null;
    unit.attackTargetBuildingId = targetType === "building" ? target.id : null;
    unit.attackLastTargetPosition = { x: target.x, y: target.y };
    unit.attackStartedTick = null;
    unit.attackImpactTick = null;
    unit.attackNextTick = 0;
    unit.attackImpactApplied = false;
    unit.attackIsAutomatic = automatic;
    unit.attackAutomaticMode = automatic ? (automaticMode ?? "offence") : null;
    unit.attackAcquiredAt = automatic && acquiredAt ? { ...acquiredAt } : null;
    const profile = profiles[index];
    const angle = averageAngle + (2 * Math.PI * index) / selection.units.length;
    const approachRadius = profile.attackRange * 0.72;
    unit.attackApproach = {
      x: target.x + Math.cos(angle) * approachRadius,
      y: target.y + Math.sin(angle) * approachRadius
    };
    unit.order = targetType === "unit"
      ? { type: "Attack", targetId: target.id }
      : { type: "Attack", targetId: target.id, targetType: "building" };
    setUnitActivity(unit, "Moving");
  }
  if (targetType === "unit") {
    beginDefensiveRetaliation(game, target, selection.units[0]);
  }
  return { accepted: true };
}

/**
 * A Bow/Sword unit that is newly targeted by an enemy automatically fights
 * back unless it already has a valid combat order. This replaces any stale
 * movement order, so military units do not keep walking away while under fire.
 * Villagers intentionally have no attack profile and therefore never retaliate.
 */
function beginDefensiveRetaliation(game, defender, attacker) {
  if (!defender || !attacker || defender.hp <= 0 || !isUnitAlive(defender)
    || defender.team === attacker.team || !getPrototypeAttackProfile(defender)) return;

  const currentTarget = defender.attackTargetBuildingId
    ? game.buildings.find((building) => building.id === defender.attackTargetBuildingId
      && building.team !== defender.team && building.hp > 0 && !building.construction)
    : defender.attackTargetId
      ? game.units.find((unit) => unit.id === defender.attackTargetId
        && unit.team !== defender.team && unit.hp > 0 && isUnitAlive(unit))
      : null;
  if (currentTarget) return;

  const playerId = defender.team === "player" ? 1 : defender.team === "enemy" ? 2 : null;
  if (!playerId) return;

  applyAttackOrder(game, {
    playerId,
    command: { unitIds: [defender.id] }
  }, attacker, "unit", {
    automatic: true,
    automaticMode: "retaliation",
    acquiredAt: { x: defender.x, y: defender.y }
  });
}

function applyAttackCommand(game, envelope) {
  const { targetId } = envelope.command;
  if (!Number.isSafeInteger(targetId) || targetId <= 0) {
    return { accepted: false, reason: "Attack target ID must be a positive integer." };
  }
  const team = getCommandTeam(envelope.playerId);
  const targetTeam = getOpposingTeam(team);
  if (!targetTeam) return { accepted: false, reason: "Attack command has an unsupported player ID." };
  const target = game.units.find((unit) =>
    unit.id === targetId && unit.team === targetTeam && unit.hp > 0 && isUnitAlive(unit)
  );
  if (!target) return { accepted: false, reason: `Attack target must be a living ${targetTeam} unit.` };
  return applyAttackOrder(game, envelope, target, "unit");
}

function clearCombatAttack(unit) {
  unit.attackTargetId = null;
  unit.attackTargetBuildingId = null;
  unit.attackApproach = null;
  unit.attackStartedTick = null;
  unit.attackImpactTick = null;
  unit.attackNextTick = 0;
  unit.attackImpactApplied = false;
  unit.attackIsAutomatic = false;
  unit.attackAutomaticMode = null;
  unit.attackAcquiredAt = null;
  unit.target = null;
  unit.order = null;
  if (unit.lifeState !== "Dying" && unit.lifeState !== "Dead" && unit.activity !== "Idle") setUnitActivity(unit, "Idle");
}

function findAutomaticCombatTarget(game, unit, profile) {
  const targetTeam = getOpposingTeam(unit.team);
  const nearest = (entities) => entities
    .filter((entity) => entity.team === targetTeam && entity.hp > 0
      && (entity.lifeState === undefined || isUnitAlive(entity))
      && !entity.construction)
    .map((entity) => ({ entity, distance: Math.hypot(entity.x - unit.x, entity.y - unit.y) }))
    .filter((candidate) => candidate.distance <= profile.recognitionRadius)
    .sort((a, b) => a.distance - b.distance || a.entity.id - b.entity.id)[0]?.entity ?? null;

  // Units take priority over structures. Once the nearby opposing force is
  // cleared, an offensive unit can acquire a completed enemy building.
  const target = nearest(game.units);
  if (target) return { target, targetType: "unit" };
  const building = nearest(game.buildings);
  return building ? { target: building, targetType: "building" } : null;
}

/**
 * Offence stance automatically acquires the nearest visible hostile target
 * inside this unit's own recognition radius. Defence stance holds fire unless
 * an enemy explicitly attacks the unit, in which case the retaliation path
 * returns fire.
 */
function processAutomaticCombatTargeting(game) {
  const units = [...game.units].sort((a, b) => a.id - b.id);
  for (const unit of units) {
    if (unit.hp <= 0 || !isUnitAlive(unit) || !getPrototypeAttackProfile(unit)) continue;
    if ((unit.combatStance ?? getDefaultCombatStance(unit)) !== COMBAT_STANCES.OFFENCE) continue;
    if (unit.attackTargetId || unit.attackTargetBuildingId) continue;

    const profile = getPrototypeAttackProfile(unit);
    const candidate = findAutomaticCombatTarget(game, unit, profile);
    if (!candidate) continue;
    const playerId = unit.team === "player" ? 1 : unit.team === "enemy" ? 2 : null;
    if (!playerId) continue;

    const result = applyAttackOrder(game, {
      playerId,
      command: { unitIds: [unit.id] }
    }, candidate.target, candidate.targetType, {
      automatic: true,
      automaticMode: "offence",
      acquiredAt: { x: unit.x, y: unit.y }
    });
    if (!result.accepted) throw new Error(`Automatic combat targeting failed: ${result.reason}`);
  }
}

function applyAttackBuildingCommand(game, envelope) {
  const { targetId } = envelope.command;
  if (!Number.isSafeInteger(targetId) || targetId <= 0) {
    return { accepted: false, reason: "Attack target ID must be a positive integer." };
  }
  const team = getCommandTeam(envelope.playerId);
  const targetTeam = getOpposingTeam(team);
  if (!targetTeam) return { accepted: false, reason: "Attack command has an unsupported player ID." };
  const target = game.buildings.find((building) =>
    building.id === targetId && building.team === targetTeam && building.hp > 0 && !building.construction
  );
  if (!target) return { accepted: false, reason: `Attack target must be a completed ${targetTeam} building.` };
  return applyAttackOrder(game, envelope, target, "building");
}

function findOpponentBuildingPosition(game, buildingType, builder, mapSize = 64) {
  const townCenter = (game.buildings ?? [])
    .filter((building) => building.team === "enemy" && building.type === "town-center"
      && building.hp > 0 && !building.construction)
    .sort((a, b) => a.id - b.id)[0];
  if (!townCenter || typeof game.canPlaceBuilding !== "function") return null;

  for (let radius = 2; radius <= 10; radius += 1) {
    const candidates = [];
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const x = townCenter.x + dx;
        const y = townCenter.y + dy;
        if (x < 0 || y < 0 || x >= mapSize || y >= mapSize) continue;
        candidates.push({ x, y });
      }
    }
    candidates.sort((a, b) =>
      Math.hypot(a.x - builder.x, a.y - builder.y) - Math.hypot(b.x - builder.x, b.y - builder.y)
      || a.y - b.y || a.x - b.x
    );

    for (const point of candidates) {
      if ((game.units ?? []).some((unit) => unit.hp > 0
        && Math.hypot(unit.x - point.x, unit.y - point.y) < 0.65)) continue;
      if (!game.canPlaceBuilding(buildingType, point.x, point.y, "enemy")) continue;

      const preview = {
        id: game.nextId,
        type: buildingType,
        x: point.x,
        y: point.y,
        hp: 1,
        maxHp: 1,
        team: "enemy",
        construction: { progressSeconds: 0, workRequiredSeconds: 1 }
      };
      game.buildings.push(preview);
      let plan;
      try {
        plan = planConstructionRoutes(game, [builder], preview, mapSize);
      } finally {
        game.buildings.pop();
      }
      if (plan.accepted) return point;
    }
  }
  return null;
}

export function processPrototypeAi(game, tick, { decisionIntervalTicks = 20, mapSize = 64 } = {}) {
  if (!Number.isSafeInteger(tick) || tick < 0) throw new RangeError("AI tick must be a non-negative integer.");
  if (!Number.isSafeInteger(decisionIntervalTicks) || decisionIntervalTicks <= 0) {
    throw new RangeError("AI decision interval must be a positive number of ticks.");
  }
  if (game.status !== "playing" || tick % decisionIntervalTicks !== 0) return [];

  const commands = [];
  const commandedUnitIds = new Set();
  const enemyVillagers = [...(game.units ?? [])]
    .filter((unit) => unit.team === "enemy" && unit.type === "villager" && unit.hp > 0 && isUnitAlive(unit))
    .sort((a, b) => a.id - b.id);

  // The opponent uses the same placement/construction commands and enemy
  // stockpile as the player. Build a House before population is exhausted,
  // then build its own Mining Camp before adding Gold/Stone workers.
  const enemyHasConstructionSite = (game.buildings ?? []).some((building) =>
    building.team === "enemy" && building.construction
  );
  if (!enemyHasConstructionSite && enemyVillagers.length) {
    const hasHouse = (game.buildings ?? []).some((building) =>
      building.team === "enemy" && building.type === "house" && building.hp > 0
    );
    const hasAnyMiningCamp = (game.buildings ?? []).some((building) =>
      building.team === "enemy" && building.type === "mining-camp" && building.hp > 0
    );
    const hasBarracks = (game.buildings ?? []).some((building) =>
      building.team === "enemy" && building.type === "barracks" && building.hp > 0
    );
    const needsHouse = !hasHouse
      && typeof game.populationCap === "function"
      && typeof game.reservedPopulation === "function"
      && game.reservedPopulation("enemy") >= Math.max(1, game.populationCap("enemy") - 1);
    const buildingType = needsHouse ? "house"
      : hasHouse && !hasAnyMiningCamp && !hasMiningCamp(game, "enemy") ? "mining-camp"
        : hasMiningCamp(game, "enemy") && !hasBarracks ? "barracks"
          : null;

    if (buildingType) {
      const builder = enemyVillagers.find((unit) =>
        !unit.constructionTask && !unit.attackTargetId && !unit.attackTargetBuildingId
        && !(unit.inventory?.amount > 0)
      );
      const position = builder
        ? findOpponentBuildingPosition(game, buildingType, builder, mapSize)
        : null;
      if (builder && position) {
        commands.push({
          type: "PlaceBuilding",
          fields: {
            unitIds: [builder.id],
            buildingType,
            x: position.x,
            y: position.y
          }
        });
        commandedUnitIds.add(builder.id);
      }
    }
  }

  // Resource targets and worker limits are provisional EoA AI policy, not
  // hidden resource grants. Gold/Stone become available only after its camp
  // has been fully completed by the enemy's own Villagers.
  const resourceTargets = [
    { resourceType: "food", targetStockpile: 550, maxWorkers: 2, priority: 0 },
    { resourceType: "wood", targetStockpile: 550, maxWorkers: 2, priority: 1 },
    ...(hasMiningCamp(game, "enemy") ? [
      { resourceType: "gold", targetStockpile: 450, maxWorkers: 1, priority: 2 },
      { resourceType: "stone", targetStockpile: 450, maxWorkers: 1, priority: 3 }
    ] : [])
  ];
  const assignedWorkers = new Map(resourceTargets.map(({ resourceType }) => [resourceType, 0]));
  for (const villager of enemyVillagers) {
    if (villager.resourceTask && assignedWorkers.has(villager.resourceTask.resourceType)) {
      assignedWorkers.set(
        villager.resourceTask.resourceType,
        assignedWorkers.get(villager.resourceTask.resourceType) + 1
      );
    }
  }

  for (const villager of enemyVillagers) {
    if (commandedUnitIds.has(villager.id) || villager.resourceTask || villager.constructionTask
      || villager.attackTargetId || villager.attackTargetBuildingId
      || villager.target || villager.order || villager.activity !== "Idle") continue;

    const options = resourceTargets.map((target) => {
      const currentWorkers = assignedWorkers.get(target.resourceType) ?? 0;
      const stockpile = game.enemyResources?.[target.resourceType] ?? 0;
      if (currentWorkers >= target.maxWorkers || stockpile >= target.targetStockpile) return null;

      const node = [...(game.resourceNodes ?? [])]
        .filter((candidate) => candidate.amount > 0 && resourceKeyForNode(candidate) === target.resourceType)
        .sort((a, b) =>
          Math.hypot(a.x - villager.x, a.y - villager.y) - Math.hypot(b.x - villager.x, b.y - villager.y)
          || a.id - b.id
        )[0];
      if (!node) return null;

      return {
        ...target,
        node,
        score: stockpile / target.targetStockpile
          + (currentWorkers / target.maxWorkers) * 0.45
          + target.priority * 0.001
      };
    }).filter(Boolean).sort((a, b) => a.score - b.score || a.priority - b.priority || a.node.id - b.node.id);

    const choice = options[0];
    if (!choice) continue;
    commands.push({
      type: "GatherResources",
      fields: { unitIds: [villager.id], nodeId: choice.node.id }
    });
    assignedWorkers.set(choice.resourceType, (assignedWorkers.get(choice.resourceType) ?? 0) + 1);
  }

  // Once its own Barracks is complete, the opponent trains the available
  // Bow/Sword visual families using the same queue, costs, population and
  // training time as the player. Desired army sizes are provisional tuning.
  const barracks = [...(game.buildings ?? [])]
    .filter((building) => building.team === "enemy" && building.type === "barracks"
      && building.hp > 0 && !building.construction)
    .sort((a, b) => a.id - b.id)[0];

  if (barracks && typeof game.reservedPopulation === "function"
    && typeof game.populationCap === "function") {
    let reservedPopulation = game.reservedPopulation("enemy");
    const populationCap = game.populationCap("enemy");
    let queueSlots = Math.max(0, PRODUCTION_QUEUE_CAPACITY - (barracks.productionQueue?.length ?? 0));

    for (const unitType of ["swordsman", "archer"]) {
      const definition = UNIT_PRODUCTION_DEFINITIONS[unitType];
      if (!definition || queueSlots <= 0 || reservedPopulation >= populationCap) break;

      const currentCount = (game.units ?? []).filter((unit) =>
        unit.team === "enemy" && unit.hp > 0
        && getPrototypeVisualFamily(unit) === definition.prototypeVisualFamily
      ).length;
      const queuedCount = (game.buildings ?? [])
        .filter((building) => building.team === "enemy")
        .reduce((count, building) => count + (building.productionQueue ?? [])
          .filter((item) => item.unitType === unitType).length, 0);
      if (currentCount + queuedCount >= 2) continue;

      const canAfford = Object.entries(definition.cost).every(([resource, amount]) =>
        (game.enemyResources?.[resource] ?? 0) >= amount
      );
      if (!canAfford) continue;

      commands.push({
        type: "QueueUnit",
        fields: { buildingId: barracks.id, unitType }
      });
      reservedPopulation += definition.populationCost ?? 1;
      queueSlots -= 1;
    }
  }

  // Target acquisition is handled by the shared combat system for both teams.
  // The opponent's Offence stance uses each unit's own recognition radius.
  return commands;
}

export function processPrototypeAttacks(game, tick) {
  if (!Number.isSafeInteger(tick) || tick < 0) throw new RangeError("Combat tick must be a non-negative integer.");

  processAutomaticCombatTargeting(game);
  const units = [...game.units].sort((a, b) => a.id - b.id);
  for (const unit of units) {
    if (unit.lifeState === "Dead") continue;
    if (unit.lifeState === "Dying") {
      unit.deathStartedTick ??= tick;
      if (tick - unit.deathStartedTick >= 50) finishUnitDeath(unit);
      continue;
    }
    if ((unit.team !== "player" && unit.team !== "enemy")
      || (!unit.attackTargetId && !unit.attackTargetBuildingId) || unit.hp <= 0 || !isUnitAlive(unit)) continue;

    const targetType = unit.attackTargetBuildingId ? "building" : "unit";
    const target = targetType === "building"
      ? game.buildings.find((candidate) =>
        candidate.id === unit.attackTargetBuildingId && candidate.team !== unit.team
        && candidate.hp > 0 && !candidate.construction
      )
      : game.units.find((candidate) =>
        candidate.id === unit.attackTargetId && candidate.team !== unit.team
        && candidate.hp > 0 && isUnitAlive(candidate)
      );
    const profile = getPrototypeAttackProfile(unit);
    if (!target || !profile) {
      clearCombatAttack(unit);
      continue;
    }
    if (unit.attackIsAutomatic && unit.attackAcquiredAt
      && Math.hypot(target.x - unit.attackAcquiredAt.x, target.y - unit.attackAcquiredAt.y)
        > profile.recognitionRadius) {
      // Offensive units stop chasing once the target has escaped the radius
      // in which it was originally detected. Manual attack orders are exempt.
      clearCombatAttack(unit);
      continue;
    }

    const dx = target.x - unit.x;
    const dy = target.y - unit.y;
    const distance = Math.hypot(dx, dy);

    const lastTargetPosition = unit.attackLastTargetPosition;
    if (!lastTargetPosition
      || Math.hypot(target.x - lastTargetPosition.x, target.y - lastTargetPosition.y) > 0.15) {
      const angle = Math.atan2(unit.y - target.y, unit.x - target.x);
      const approachRadius = profile.attackRange * 0.72;
      unit.attackApproach = {
        x: target.x + Math.cos(angle) * approachRadius,
        y: target.y + Math.sin(angle) * approachRadius
      };
      unit.attackLastTargetPosition = { x: target.x, y: target.y };
    }
    const approach = unit.attackApproach ?? {
      x: target.x - (dx / Math.max(distance, 1e-8)) * profile.attackRange * 0.72,
      y: target.y - (dy / Math.max(distance, 1e-8)) * profile.attackRange * 0.72
    };
    // Attack range is the real stopping condition. Requiring every unit to
    // reach its exact approach waypoint can make two opposing units converge
    // on the same cell and block each other during an automatic retaliation.
    if (distance > profile.attackRange) {
      unit.target = approach;
      setUnitActivity(unit, "Moving");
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
      setUnitActivity(unit, "Attacking");
      unit.attackStartedTick = tick;
      unit.attackImpactTick = tick + profile.impactDelayTicks;
      unit.attackNextTick = tick + profile.cooldownTicks;
      unit.attackImpactApplied = false;
    } else {
      setUnitActivity(unit, "Attacking");
    }

    if (!unit.attackImpactApplied && tick >= unit.attackImpactTick) {
      target.hp = Math.max(0, target.hp - profile.damage);
      unit.attackImpactApplied = true;
      if (target.hp <= 0) {
        if (targetType === "building") {
          game.buildings = game.buildings.filter((building) => building.id !== target.id);
          unit.attackTargetBuildingId = null;
          unit.attackApproach = null;
          unit.attackStartedTick = null;
          unit.attackImpactTick = null;
          unit.attackIsAutomatic = false;
          unit.attackAutomaticMode = null;
          unit.attackAcquiredAt = null;
          unit.order = null;
          setUnitActivity(unit, "Idle");
        } else {
          beginUnitDeath(target, tick);
        }
      }
    }
  }

  game.units = game.units.filter((unit) => unit.lifeState !== "Dead");
}

function resourceDefinitionForNode(node) {
  return RESOURCE_SOURCE_NODE_DEFINITIONS[node?.type] ?? null;
}

function resourceKeyForNode(node) {
  return resourceDefinitionForNode(node)?.resourceType ?? null;
}

const RESOURCE_WORK_RADIUS = 1.45;
const RESOURCE_DROPOFF_RADIUS = 1.45;
const ADJACENT_WORK_OFFSETS = Object.freeze([
  { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 },
  { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }, { x: -1, y: -1 }
]);

function dropOffAccepts(building, resourceType) {
  if (building.type === "town-center") return true;
  if (building.type === "mill") return resourceType === "food";
  if (building.type === "lumber-camp") return resourceType === "wood";
  if (building.type === "mining-camp") return resourceType === "gold" || resourceType === "stone";
  return false;
}

function hasMiningCamp(game, team) {
  return (game.buildings ?? []).some((building) =>
    building.team === team && building.type === "mining-camp" && building.hp > 0 && !building.construction
  );
}

function reservedCellsToArray(reservedCells) {
  return [...reservedCells].map((key) => {
    const [x, y] = key.split(",").map(Number);
    return { x, y };
  });
}

function findAdjacentRoute(game, unit, target, mapSize, ignoredUnitIds, reservedCells = new Set()) {
  const grid = createPrototypeNavigationGrid(game, mapSize, ignoredUnitIds);
  const targetIsBuilding = (game.buildings ?? []).some((building) => building.id === target.id);
  const candidateTiles = targetIsBuilding
    ? getBuildingFootprintPerimeterTiles(target.type, target.x, target.y, target.footprint)
    : ADJACENT_WORK_OFFSETS.map((offset) => ({
      x: Math.round(target.x + offset.x),
      y: Math.round(target.y + offset.y)
    }));
  const candidates = candidateTiles.map((point, index) => ({ ...point, index }))
    .filter((point) => point.x >= 0 && point.y >= 0 && point.x < mapSize && point.y < mapSize)
    .sort((a, b) => {
      const distanceA = Math.hypot(a.x - unit.x, a.y - unit.y);
      const distanceB = Math.hypot(b.x - unit.x, b.y - unit.y);
      return distanceA - distanceB || a.index - b.index;
    });

  let best = null;
  for (const candidate of candidates) {
    const key = `${candidate.x},${candidate.y}`;
    if (reservedCells.has(key)) continue;
    const route = planWorldPath(grid, unit, candidate, {
      blockedCells: reservedCellsToArray(reservedCells)
    });
    if (!route.found) continue;
    if (!best || route.distance < best.route.distance - 1e-8
      || (Math.abs(route.distance - best.route.distance) <= 1e-8 && candidate.index < best.index)) {
      best = { position: { x: candidate.x, y: candidate.y }, route, index: candidate.index, key };
    }
  }
  if (best) reservedCells.add(best.key);
  return best;
}

function setTaskRoute(unit, route) {
  setUnitNavigationPath(unit, route.route);
  unit.formationMove = null;
  unit.movementBlockedTicks = 0;
}

function distanceToBuildingFootprint(unit, building) {
  const tiles = getBuildingFootprintTiles(building.type, building.x, building.y, building.footprint);
  return tiles.length
    ? Math.min(...tiles.map((tile) => Math.hypot(tile.x - unit.x, tile.y - unit.y)))
    : Math.hypot(building.x - unit.x, building.y - unit.y);
}

const BUILDING_WORK_RADIUS = 1.45;

function planConstructionRoutes(game, units, building, mapSize) {
  if (!units.length || units.some((unit) => unit.type !== "villager")) {
    return { accepted: false, reason: "Only selected Villagers can construct buildings." };
  }
  const ignoredUnitIds = new Set(units.map((unit) => unit.id));
  const reservedCells = new Set();
  const assignments = [];
  for (const unit of [...units].sort((a, b) => a.id - b.id)) {
    const route = findAdjacentRoute(game, unit, building, mapSize, ignoredUnitIds, reservedCells);
    if (!route) return { accepted: false, reason: `No clear construction position is reachable for Villager ${unit.id}.` };
    assignments.push({ unit, route });
  }
  return { accepted: true, assignments };
}

function applyConstructionAssignments(assignments, building) {
  for (const { unit, route } of assignments) {
    unit.resource = null;
    unit.resourceTask = null;
    unit.constructionTask = { buildingId: building.id, state: "MovingToSite", blockedReason: null };
    unit.attackTargetId = null;
      unit.attackTargetBuildingId = null;
    unit.attackStartedTick = null;
    unit.attackImpactTick = null;
    unit.attackNextTick = 0;
    unit.attackImpactApplied = false;
    unit.attackApproach = null;
    setTaskRoute(unit, route);
  }
}

function getSelectionTeam(selection) {
  const team = selection?.units?.[0]?.team;
  if (!team || selection.units.some((unit) => unit.team !== team)) return null;
  return team;
}

function applyPlaceBuildingCommand(game, selection, command, mapSize) {
  if (selection.units.some((unit) => unit.type !== "villager")) {
    return { accepted: false, reason: "Only Villagers can place and construct buildings." };
  }
  const team = getSelectionTeam(selection);
  if (!team) return { accepted: false, reason: "Builders must all belong to the same team." };

  const { buildingType, x, y } = command;
  if (!game.canPlaceBuilding(buildingType, x, y, team)) {
    return { accepted: false, reason: "The building cannot be placed there or the owning team lacks its resources." };
  }
  const preview = { id: game.nextId, type: buildingType, x, y, hp: 1, maxHp: 1, team,
    construction: { progressSeconds: 0, workRequiredSeconds: 1 } };
  game.buildings.push(preview);
  let plan;
  try {
    plan = planConstructionRoutes(game, selection.units, preview, mapSize);
  } finally {
    game.buildings.pop();
  }
  if (!plan.accepted) return plan;
  const building = game.placeBuilding(buildingType, x, y, team);
  if (!building) return { accepted: false, reason: "Building placement became invalid before it could be accepted." };
  applyConstructionAssignments(plan.assignments, building);
  return { accepted: true, buildingId: building.id };
}

function applyBuildBuildingCommand(game, selection, buildingId, mapSize) {
  if (!Number.isSafeInteger(buildingId) || buildingId <= 0) {
    return { accepted: false, reason: "Construction target must be a valid building ID." };
  }
  const team = getSelectionTeam(selection);
  if (!team) return { accepted: false, reason: "Builders must all belong to the same team." };
  const building = game.buildings.find((candidate) => candidate.id === buildingId
    && candidate.team === team && candidate.hp > 0 && candidate.construction);
  if (!building) return { accepted: false, reason: "The selected building is not an unfinished construction site owned by the builders." };
  const plan = planConstructionRoutes(game, selection.units, building, mapSize);
  if (!plan.accepted) return plan;
  applyConstructionAssignments(plan.assignments, building);
  return { accepted: true, buildingId: building.id };
}

const WORKER_TASK_REPATH_COOLDOWN_TICKS = 10;

export function processConstructionTasks(game, dt, { mapSize = 64, tick = 0 } = {}) {
  // Destroyed unfinished sites must leave the world so their footprints become buildable again.
  game.buildings = (game.buildings ?? []).filter((building) =>
    !(building.construction && building.hp <= 0)
  );
  const workers = [...(game.units ?? [])].sort((a, b) => a.id - b.id);
  const contributorsByBuilding = new Map();
  for (const unit of workers) {
    const task = unit.constructionTask;
    if (!task || unit.type !== "villager" || unit.hp <= 0) continue;
    const building = game.buildings.find((candidate) => candidate.id === task.buildingId
      && candidate.team === unit.team && candidate.hp > 0 && candidate.construction);
    if (!building) {
      unit.constructionTask = null;
      clearUnitMovePath(unit);
      continue;
    }
    if (task.state === "Blocked" && Number.isSafeInteger(task.lastRepathTick)
      && tick - task.lastRepathTick < WORKER_TASK_REPATH_COOLDOWN_TICKS) continue;

    const distance = distanceToBuildingFootprint(unit, building);
    const hasRouteInProgress = Boolean(unit.target || (Array.isArray(unit.path) && unit.pathIndex < unit.path.length));
    if (distance <= BUILDING_WORK_RADIUS && !hasRouteInProgress) {
      task.state = "Building";
      task.blockedReason = null;
      const list = contributorsByBuilding.get(building.id) ?? [];
      list.push(unit);
      contributorsByBuilding.set(building.id, list);
      continue;
    }
    if (hasRouteInProgress) {
      task.state = "MovingToSite";
      continue;
    }
    const route = findAdjacentRoute(game, unit, building, mapSize, new Set([unit.id]));
    if (route) {
      task.state = "MovingToSite";
      task.blockedReason = null;
      task.repathAttempts = 0;
      task.lastRepathTick = tick;
      setTaskRoute(unit, route);
    } else {
      task.state = "Blocked";
      task.blockedReason = "No reachable construction position.";
      task.repathAttempts = (task.repathAttempts ?? 0) + 1;
      task.lastRepathTick = tick;
      clearUnitMovePath(unit);
    }
  }
  for (const [buildingId, contributors] of contributorsByBuilding) {
    const building = game.buildings.find((candidate) => candidate.id === buildingId
      && candidate.hp > 0 && candidate.construction);
    if (!building) continue;
    const construction = building.construction;
    construction.progressSeconds = Math.min(construction.workRequiredSeconds,
      construction.progressSeconds + contributors.length * BUILDER_WORK_RATE_PER_SECOND * dt);
    if (construction.progressSeconds + 1e-9 >= construction.workRequiredSeconds) {
      building.construction = null;
      building.hp = building.maxHp;
      for (const unit of workers) {
        if (unit.constructionTask?.buildingId === buildingId) unit.constructionTask = null;
      }
    }
  }
}

function findDropoffRoute(game, unit, resourceType, mapSize, ignoredUnitIds, reservedCells = new Set()) {
  const buildings = (game.buildings ?? []).filter((building) =>
    building.team === unit.team && building.hp > 0 && !building.construction && dropOffAccepts(building, resourceType)
  );
  let best = null;
  for (const building of buildings.sort((a, b) => a.id - b.id)) {
    const trialReservations = new Set(reservedCells);
    const approach = findAdjacentRoute(game, unit, building, mapSize, ignoredUnitIds, trialReservations);
    if (!approach) continue;
    if (!best || approach.route.distance < best.approach.route.distance - 1e-8
      || (Math.abs(approach.route.distance - best.approach.route.distance) <= 1e-8 && building.id < best.building.id)) {
      best = { building, approach, reservations: trialReservations };
    }
  }
  if (best) {
    reservedCells.clear();
    for (const key of best.reservations) reservedCells.add(key);
  }
  return best;
}

function clearResourceTask(unit) {
  unit.resourceTask = null;
  unit.resource = null;
  unit.target = null;
  unit.path = null;
  unit.pathIndex = 0;
  setUnitActivity(unit, "Idle");
  unit.order = null;
}

function assignGatherCommand(game, selection, node, mapSize) {
  if (selection.units.some((unit) => unit.type !== "villager")) {
    return { accepted: false, reason: "Only Villagers can receive a gather order." };
  }
  const resourceType = resourceKeyForNode(node);
  if (!resourceType || !(node.amount > 0)) {
    return { accepted: false, reason: "The selected resource node is empty or unsupported." };
  }
  const team = selection.units[0]?.team;
  if (!team) return { accepted: false, reason: "Gather selection has no valid owning team." };
  if ((resourceType === "gold" || resourceType === "stone") && !hasMiningCamp(game, team)) {
    return { accepted: false, reason: "Build a Mining Camp before mining Gold or Stone." };
  }

  const ignoredUnitIds = new Set(selection.units.map((unit) => unit.id));
  const reservedCells = new Set();
  const assignments = [];
  for (const unit of [...selection.units].sort((a, b) => a.id - b.id)) {
    const inventory = unit.inventory ?? {
      resourceType: null,
      amount: 0,
      capacity: RESOURCE_CARRY_CAPACITY
    };
    if (!Number.isFinite(inventory.amount) || inventory.amount < 0
      || !Number.isFinite(inventory.capacity) || inventory.capacity <= 0) {
      return { accepted: false, reason: `Villager ${unit.id} has invalid carried inventory.` };
    }

    if (inventory.amount > 0) {
      if (!inventory.resourceType) {
        return { accepted: false, reason: `Villager ${unit.id} has carried resources without a resource type.` };
      }
      const dropoff = findDropoffRoute(game, unit, inventory.resourceType, mapSize, ignoredUnitIds, reservedCells);
      if (!dropoff) {
        return { accepted: false, reason: `No eligible drop-off is reachable for Villager ${unit.id}'s carried resources.` };
      }
      assignments.push({ unit, inventory, returning: true, dropoff });
    } else {
      const route = findAdjacentRoute(game, unit, node, mapSize, ignoredUnitIds, reservedCells);
      if (!route) return { accepted: false, reason: `No clear route to the selected ${node.type} resource node.` };
      assignments.push({ unit, inventory, returning: false, route });
    }
  }

  for (const assignment of assignments) {
    const { unit, inventory } = assignment;
    unit.inventory = inventory;
    unit.resource = resourceType;
    unit.constructionTask = null;
    unit.resourceTask = {
      nodeId: node.id,
      resourceType,
      state: assignment.returning ? "Returning" : "MovingToResource",
      dropOffId: assignment.returning ? assignment.dropoff.building.id : null,
      blockedReason: null
    };
    if (assignment.returning) setTaskRoute(unit, assignment.dropoff.approach);
    else setTaskRoute(unit, assignment.route);
    unit.attackTargetId = null;
      unit.attackTargetBuildingId = null;
    unit.attackStartedTick = null;
    unit.attackImpactTick = null;
    unit.attackNextTick = 0;
    unit.attackImpactApplied = false;
    unit.attackApproach = null;
  }

  return { accepted: true, resourceType, unitIds: assignments.map(({ unit }) => unit.id) };
}

function beginReturnToDropoff(game, unit, mapSize) {
  const task = unit.resourceTask;
  const inventory = unit.inventory;
  if (!task || !inventory || inventory.amount <= 0 || !inventory.resourceType) return false;
  const dropoff = findDropoffRoute(game, unit, inventory.resourceType, mapSize, new Set([unit.id]));
  if (!dropoff) {
    task.state = "Blocked";
    task.blockedReason = "No eligible drop-off is reachable.";
    unit.target = null;
    unit.path = null;
    unit.pathIndex = 0;
    return false;
  }
  task.state = "Returning";
  task.dropOffId = dropoff.building.id;
  task.blockedReason = null;
  setTaskRoute(unit, dropoff.approach);
  return true;
}

function beginReturnToResource(game, unit, mapSize) {
  const task = unit.resourceTask;
  const node = game.resourceNodes.find((candidate) => candidate.id === task?.nodeId);
  if (!task || !node || node.amount <= 0) {
    clearResourceTask(unit);
    return false;
  }
  const route = findAdjacentRoute(game, unit, node, mapSize, new Set([unit.id]));
  if (!route) {
    task.state = "Blocked";
    task.blockedReason = "No clear route back to the resource node.";
    unit.target = null;
    unit.path = null;
    unit.pathIndex = 0;
    return false;
  }
  task.state = "MovingToResource";
  task.dropOffId = null;
  task.blockedReason = null;
  setTaskRoute(unit, route);
  return true;
}

function processResourceTasks(game, dt, { mapSize = 64 } = {}) {
  const units = [...(game.units ?? [])].sort((a, b) => a.id - b.id);
  for (const unit of units) {
    const task = unit.resourceTask;
    if (!task || unit.type !== "villager" || (unit.team !== "player" && unit.team !== "enemy") || unit.hp <= 0 || !isUnitAlive(unit)) continue;
    const inventory = unit.inventory ?? {
      resourceType: null,
      amount: 0,
      capacity: RESOURCE_CARRY_CAPACITY
    };
    unit.inventory = inventory;

    if (task.state === "MovingToResource") {
      const node = game.resourceNodes.find((candidate) => candidate.id === task.nodeId && candidate.amount > 0);
      if (!node) {
        if (inventory.amount > 0) beginReturnToDropoff(game, unit, mapSize);
        else clearResourceTask(unit);
        continue;
      }
      if (!unit.target && (!unit.path || unit.pathIndex >= unit.path.length)) {
        if (Math.hypot(node.x - unit.x, node.y - unit.y) <= RESOURCE_WORK_RADIUS) {
          task.state = "Gathering";
        } else {
          const route = findAdjacentRoute(game, unit, node, mapSize, new Set([unit.id]));
          if (route) setTaskRoute(unit, route);
          else {
            task.state = "Blocked";
            task.blockedReason = "No clear route to the resource node.";
          }
        }
      }
    }

    if (task.state === "Gathering") {
      const node = game.resourceNodes.find((candidate) => candidate.id === task.nodeId && candidate.amount > 0);
      if (!node) {
        if (inventory.amount > 0) beginReturnToDropoff(game, unit, mapSize);
        else clearResourceTask(unit);
        continue;
      }
      if (Math.hypot(node.x - unit.x, node.y - unit.y) > RESOURCE_WORK_RADIUS) {
        const route = findAdjacentRoute(game, unit, node, mapSize, new Set([unit.id]));
        if (route) {
          task.state = "MovingToResource";
          task.blockedReason = null;
          setTaskRoute(unit, route);
        } else {
          task.state = "Blocked";
          task.blockedReason = "Villager cannot reach the resource node.";
          clearUnitMovePath(unit);
        }
        continue;
      }
      if (inventory.amount > 0 && inventory.resourceType !== task.resourceType) {
        beginReturnToDropoff(game, unit, mapSize);
        continue;
      }
      inventory.resourceType = task.resourceType;
      const gatheringDefinition = RESOURCE_GATHERING_DEFINITIONS[task.resourceType];
      if (!gatheringDefinition || !Number.isFinite(gatheringDefinition.gatherRatePerSecond)
        || gatheringDefinition.gatherRatePerSecond <= 0) {
        task.state = "Blocked";
        task.blockedReason = "No valid gathering rate is defined for this resource.";
        continue;
      }
      const gathered = Math.min(
        gatheringDefinition.gatherRatePerSecond * dt,
        node.amount,
        inventory.capacity - inventory.amount
      );
      if (gathered > 0) {
        node.amount -= gathered;
        inventory.amount += gathered;
      }
      if (inventory.amount >= inventory.capacity - 1e-8 || node.amount <= 1e-8) {
        beginReturnToDropoff(game, unit, mapSize);
      }
    }

    if (task.state === "Returning") {
      let dropoff = game.buildings.find((building) =>
        building.id === task.dropOffId && building.team === unit.team && building.hp > 0
        && dropOffAccepts(building, inventory.resourceType)
      );
      if (!dropoff) {
        if (!beginReturnToDropoff(game, unit, mapSize)) continue;
        dropoff = game.buildings.find((building) =>
          building.id === task.dropOffId && building.team === unit.team && building.hp > 0
          && !building.construction && dropOffAccepts(building, inventory.resourceType)
        );
      }
      if (!dropoff) continue;

      const dropoffDistance = distanceToBuildingFootprint(unit, dropoff);
      if (!unit.target && (!unit.path || unit.pathIndex >= unit.path.length)
        && dropoffDistance > RESOURCE_DROPOFF_RADIUS) {
        const route = findAdjacentRoute(game, unit, dropoff, mapSize, new Set([unit.id]));
        if (route) setTaskRoute(unit, route);
        else {
          task.state = "Blocked";
          task.blockedReason = "No clear route to an eligible drop-off.";
          clearUnitMovePath(unit);
        }
        continue;
      }

      if (dropoffDistance <= RESOURCE_DROPOFF_RADIUS
        && inventory.amount > 0 && inventory.resourceType) {
        const stockpile = unit.team === "player" ? game.resources : game.enemyResources;
        stockpile[inventory.resourceType] = (stockpile[inventory.resourceType] ?? 0) + inventory.amount;
        inventory.amount = 0;
        inventory.resourceType = null;
        const nextNode = game.resourceNodes.find((candidate) =>
          candidate.id === task.nodeId && candidate.amount > 0
        );
        if (nextNode) beginReturnToResource(game, unit, mapSize);
        else clearResourceTask(unit);
      } else if (inventory.amount <= 0) {
        clearResourceTask(unit);
      }
    }
  }
}

/**
 * Recover Villager task routes when a live waypoint becomes occupied. Re-routing
 * changes only movement/task metadata: carried inventory, node amounts and
 * construction progress stay authoritative and untouched.
 */
function processBlockedWorkerTaskMoves(game, tick, mapSize) {
  const workers = [...(game.units ?? [])]
    .filter((unit) => unit.type === "villager" && unit.hp > 0 && isUnitAlive(unit))
    .sort((a, b) => a.id - b.id);

  for (const unit of workers) {
    const task = unit.constructionTask ?? unit.resourceTask;
    if (!task) continue;
    const hasRouteInProgress = Boolean(unit.target
      || (Array.isArray(unit.path) && unit.pathIndex < unit.path.length));
    const retryBlockedTask = task.state === "Blocked" && !hasRouteInProgress;
    const movementIsStuck = (unit.movementBlockedTicks ?? 0) >= UNIT_MOVEMENT_STUCK_TICKS;
    if (!hasRouteInProgress && !retryBlockedTask && !movementIsStuck) continue;

    const grid = createPrototypeNavigationGrid(game, mapSize, new Set([unit.id]));
    const pathBlocked = hasRouteInProgress && hasBlockedMoveWaypoint(unit, grid);
    if (!pathBlocked && !retryBlockedTask && !movementIsStuck) continue;

    const lastRepathTick = Number.isSafeInteger(task.lastRepathTick)
      ? task.lastRepathTick
      : tick - WORKER_TASK_REPATH_COOLDOWN_TICKS;
    if (tick - lastRepathTick < WORKER_TASK_REPATH_COOLDOWN_TICKS) continue;
    task.lastRepathTick = tick;
    task.repathAttempts = (Number.isSafeInteger(task.repathAttempts) ? task.repathAttempts : 0) + 1;

    if (unit.constructionTask) {
      const building = game.buildings.find((candidate) => candidate.id === task.buildingId
        && candidate.team === unit.team && candidate.hp > 0 && candidate.construction);
      if (!building) {
        unit.constructionTask = null;
        clearUnitMovePath(unit);
        continue;
      }
      if (distanceToBuildingFootprint(unit, building) <= BUILDING_WORK_RADIUS) {
        clearUnitMovePath(unit);
        unit.movementBlockedTicks = 0;
        task.state = "Building";
        task.blockedReason = null;
        task.repathAttempts = 0;
        continue;
      }
      const route = findAdjacentRoute(game, unit, building, mapSize, new Set([unit.id]));
      if (route) {
        task.state = "MovingToSite";
        task.blockedReason = null;
        task.repathAttempts = 0;
        setTaskRoute(unit, route);
      } else {
        task.state = "Blocked";
        task.blockedReason = "No reachable construction position.";
        clearUnitMovePath(unit);
        unit.movementBlockedTicks = 0;
      }
      continue;
    }

    const resourceTask = unit.resourceTask;
    const inventory = unit.inventory ?? {
      resourceType: null,
      amount: 0,
      capacity: RESOURCE_CARRY_CAPACITY
    };
    unit.inventory = inventory;

    if (inventory.amount > 0) {
      const currentDropoff = game.buildings.find((building) =>
        building.id === resourceTask.dropOffId && building.team === unit.team
        && building.hp > 0 && !building.construction
        && dropOffAccepts(building, inventory.resourceType)
      );
      if (currentDropoff
        && distanceToBuildingFootprint(unit, currentDropoff) <= RESOURCE_DROPOFF_RADIUS) {
        clearUnitMovePath(unit);
        resourceTask.state = "Returning";
        resourceTask.blockedReason = null;
        continue;
      }
      if (!inventory.resourceType) {
        resourceTask.state = "Blocked";
        resourceTask.blockedReason = "Carried resources have no resource type.";
        clearUnitMovePath(unit);
        continue;
      }
      const dropoff = findDropoffRoute(game, unit, inventory.resourceType, mapSize, new Set([unit.id]));
      if (!dropoff) {
        resourceTask.state = "Blocked";
        resourceTask.blockedReason = "No eligible drop-off is reachable.";
        clearUnitMovePath(unit);
        unit.movementBlockedTicks = 0;
        continue;
      }
      resourceTask.state = "Returning";
      resourceTask.dropOffId = dropoff.building.id;
      resourceTask.blockedReason = null;
      resourceTask.repathAttempts = 0;
      setTaskRoute(unit, dropoff.approach);
      continue;
    }

    const node = game.resourceNodes.find((candidate) =>
      candidate.id === resourceTask.nodeId && candidate.amount > 0
    );
    if (!node) {
      clearResourceTask(unit);
      continue;
    }
    if ((resourceTask.resourceType === "gold" || resourceTask.resourceType === "stone")
      && !hasMiningCamp(game, unit.team)) {
      resourceTask.state = "Blocked";
      resourceTask.blockedReason = "Build a Mining Camp before mining Gold or Stone.";
      clearUnitMovePath(unit);
      continue;
    }
    if (Math.hypot(node.x - unit.x, node.y - unit.y) <= RESOURCE_WORK_RADIUS) {
      clearUnitMovePath(unit);
      resourceTask.state = "Gathering";
      resourceTask.blockedReason = null;
      resourceTask.repathAttempts = 0;
      continue;
    }
    const route = findAdjacentRoute(game, unit, node, mapSize, new Set([unit.id]));
    if (!route) {
      resourceTask.state = "Blocked";
      resourceTask.blockedReason = "No clear route to the resource node.";
      clearUnitMovePath(unit);
      continue;
    }
    resourceTask.state = "MovingToResource";
    resourceTask.dropOffId = null;
    resourceTask.blockedReason = null;
    resourceTask.repathAttempts = 0;
    setTaskRoute(unit, route);
  }
}


export function applyLegacyPlayerCommand(game, envelope, { mapSize = 64, tickRate = 20 } = {}) {
  const command = envelope.command;
  const team = getCommandTeam(envelope.playerId);
  if (!team) return { accepted: false, reason: "Command player ID must identify the player or opponent." };
  if (envelope.playerId === 2 && ![
    "AttackUnits", "AttackBuildings", "GatherResources", "PlaceBuilding", "BuildBuilding",
    "QueueUnit", "CancelProduction"
  ].includes(command.type)) {
    return { accepted: false, reason: "The opponent command bridge does not support this command type yet." };
  }
  if (command.type === "QueueUnit") {
    if (!Number.isSafeInteger(command.buildingId) || command.buildingId <= 0) return { accepted: false, reason: "Production building ID must be a positive integer." };
    const rejectionReason = game.getProductionQueueRejectionReason(command.buildingId, command.unitType, team);
    if (rejectionReason) return { accepted: false, reason: rejectionReason };
    const item = game.queueProduction(command.buildingId, command.unitType, team);
    return item ? { accepted: true, productionItemId: item.id }
      : { accepted: false, reason: "Production could not be queued. Check the selected building and try again." };
  }
  if (command.type === "CancelProduction") {
    return game.cancelProduction(command.buildingId, command.itemId, team)
      ? { accepted: true } : { accepted: false, reason: "The production item could not be cancelled." };
  }
  const selection = validateOwnedUnits(game, envelope.playerId, command.unitIds);
  if (!selection.accepted) return selection;
  if (command.type === "PlaceBuilding") return applyPlaceBuildingCommand(game, selection, command, mapSize);
  if (command.type === "BuildBuilding") return applyBuildBuildingCommand(game, selection, command.buildingId, mapSize);

  if (command.type === "GatherResources") {
    const nodeId = command.nodeId ?? command.targetNodeId;
    if (!Number.isSafeInteger(nodeId) || nodeId <= 0) {
      return { accepted: false, reason: "Gather target node ID must be a positive integer." };
    }
    const node = game.resourceNodes.find((candidate) => candidate.id === nodeId);
    if (!node) return { accepted: false, reason: "The selected resource node no longer exists." };
    return assignGatherCommand(game, selection, node, mapSize);
  }

  if (command.type === "SetCombatStance") {
    const { stance } = command;
    if (stance !== COMBAT_STANCES.OFFENCE && stance !== COMBAT_STANCES.DEFENCE) {
      return { accepted: false, reason: "Combat stance must be Offence or Defence." };
    }
    const selection = validateOwnedUnits(game, envelope.playerId, command.unitIds);
    if (!selection.accepted) return selection;
    if (selection.units.some((unit) => !getPrototypeAttackProfile(unit))) {
      return { accepted: false, reason: "Combat stances are only available to Bow and Sword units." };
    }
    for (const unit of selection.units) {
      unit.combatStance = stance;
      if (stance === COMBAT_STANCES.DEFENCE && unit.attackAutomaticMode === "offence") {
        clearCombatAttack(unit);
      }
    }
    return { accepted: true, stance };
  }

  if (command.type === "MoveUnits") {
    const destination = command.destination;
    if (!destination || !Number.isFinite(destination.x) || !Number.isFinite(destination.y)
      || destination.x < 0 || destination.y < 0 || destination.x >= mapSize || destination.y >= mapSize) {
      return { accepted: false, reason: "Move destination must be inside the playable map." };
    }

    const plan = createSelectionMovePlan(selection.units, destination, { mapSize });
    if (!plan.accepted) return plan;

    const selectedIds = new Set(selection.units.map((unit) => unit.id));
    const navigationGrid = createPrototypeNavigationGrid(game, mapSize, selectedIds);
    const formedAssignments = plan.assignments.filter((assignment) => assignment.role === "formation");
    const individualAssignments = plan.assignments.filter((assignment) => assignment.role === "individual");
    const formationRoute = formedAssignments.length
      ? planWorldPath(navigationGrid, plan.formationCenter, destination, {
        clearanceOffsets: formedAssignments.map((assignment) => assignment.offset)
      })
      : null;
    if (formationRoute && !formationRoute.found) {
      return {
        accepted: false,
        reason: "The complete formation has no clear route to that destination. Choose another point."
      };
    }

    const individualRoutes = new Map();
    for (const assignment of individualAssignments) {
      const unit = selection.units.find((candidate) => candidate.id === assignment.unitId);
      const route = planWorldPath(navigationGrid, unit, assignment.destination);
      if (!route.found) {
        return {
          accepted: false,
          reason: `Unit ${unit.id} has no clear route to its assigned destination. Choose another point.`
        };
      }
      individualRoutes.set(unit.id, route);
    }

    const formationId = `p${envelope.playerId}-s${envelope.sequence ?? 0}`;
    const assemblyDistance = formedAssignments.reduce((maximum, assignment) => {
      const unit = selection.units.find((candidate) => candidate.id === assignment.unitId);
      const slot = { x: plan.formationCenter.x + assignment.offset.x, y: plan.formationCenter.y + assignment.offset.y };
      return Math.max(maximum, Math.hypot(slot.x - unit.x, slot.y - unit.y));
    }, 0);
    const assemblyTicks = Math.max(1, Math.ceil(assemblyDistance / UNIT_MOVE_SPEED * tickRate));
    const travelTicks = formedAssignments.length
      ? formationRoute.waypoints.reduce((ticks, waypoint, index) => {
        const previous = index === 0 ? plan.formationCenter : formationRoute.waypoints[index - 1];
        const segmentDistance = Math.hypot(
          waypoint.x - previous.x,
          waypoint.y - previous.y
        );
        return ticks + Math.max(1, Math.ceil(segmentDistance / UNIT_MOVE_SPEED * tickRate));
      }, 0)
      : 0;

    for (const assignment of plan.assignments) {
      const unit = selection.units.find((candidate) => candidate.id === assignment.unitId);
      unit.resource = null;
      unit.resourceTask = null;
      unit.constructionTask = null;
      unit.attackTargetId = null;
      unit.attackTargetBuildingId = null;
      unit.attackStartedTick = null;
      unit.attackImpactTick = null;
      unit.attackNextTick = 0;
      unit.attackImpactApplied = false;
      unit.attackApproach = null;
      unit.attackIsAutomatic = false;
      unit.attackAutomaticMode = null;
      unit.attackAcquiredAt = null;
      unit.path = null;
      unit.pathIndex = 0;
      // SimGame.update() derives facing from the actual per-tick displacement.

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
          route: formationRoute.waypoints.map((point) => ({ ...point })),
          routeIndex: 0,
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
        setUnitNavigationPath(unit, individualRoutes.get(unit.id));
        unit.order = {
          type: "Move",
          destination: { ...assignment.destination },
          formation: null,
          repathAttempts: 0,
          lastRepathTick: -DYNAMIC_MOVE_REPATH_COOLDOWN_TICKS,
          blockedReason: null
        };
      }
      setUnitActivity(unit, "Moving");
    }
    return { accepted: true, formationType: plan.formationType, assignments: plan.assignments };
  }

  if (command.type === "AttackUnits") return applyAttackCommand(game, envelope);
  if (command.type === "AttackBuildings") return applyAttackBuildingCommand(game, envelope);

  if (command.type === "StopUnits") {
    for (const unit of selection.units) {
      unit.target = null;
      unit.resource = null;
      unit.resourceTask = null;
      unit.constructionTask = null;
      unit.attackTargetId = null;
      unit.attackTargetBuildingId = null;
      unit.attackApproach = null;
      unit.attackStartedTick = null;
      unit.attackImpactTick = null;
      unit.attackNextTick = 0;
      unit.attackImpactApplied = false;
      unit.attackIsAutomatic = false;
      unit.attackAutomaticMode = null;
      unit.attackAcquiredAt = null;
      unit.formationMove = null;
      unit.path = null;
      unit.pathIndex = 0;
      unit.order = null;
      setUnitActivity(unit, "Idle");
    }
    return { accepted: true };
  }

  return { accepted: false, reason: `Unsupported prototype command: ${command.type}.` };
}

export function createLegacySimulation(game, {
  tickRate = 20,
  mapSize = 64,
  opponentAiEnabled = false,
  aiDecisionIntervalTicks = 20
} = {}) {
  if (!game || typeof game.update !== "function" || typeof game.setMoveTarget !== "function") {
    throw new TypeError("A compatible SimGame instance is required.");
  }
  if (!Number.isFinite(tickRate) || tickRate <= 0) throw new RangeError("Tick rate must be positive.");
  if (typeof opponentAiEnabled !== "boolean") throw new TypeError("Opponent AI enabled must be a boolean.");
  if (!Number.isSafeInteger(aiDecisionIntervalTicks) || aiDecisionIntervalTicks <= 0) {
    throw new RangeError("AI decision interval must be a positive number of ticks.");
  }

  const stepSeconds = 1 / tickRate;
  const nextSequenceByPlayer = new Map([[1, 1], [2, 1]]);
  let simulation = null;
  syncLegacyUnitStates(game, 0);

  function enqueueMatchCommand(playerId, type, fields) {
    if (!simulation) throw new Error("The simulation command queue is not initialized.");
    if (!getCommandTeam(playerId)) {
      return { accepted: false, reason: "Command player ID must identify the player or opponent." };
    }
    const sequence = nextSequenceByPlayer.get(playerId) ?? 1;
    const envelope = {
      tick: simulation.tick + 1,
      playerId,
      sequence,
      command: { ...fields, type }
    };
    const result = simulation.enqueue(envelope);
    if (result.accepted) nextSequenceByPlayer.set(playerId, sequence + 1);
    return result;
  }

  simulation = createFixedTickSimulation({
    initialState: { tick: 0 },
    applyCommand: (_state, envelope) => applyLegacyPlayerCommand(game, envelope, { mapSize, tickRate }),
    systems: [
      (_state, tick) => {
        processBlockedFormationMoves(game, tick, mapSize);
        processBlockedMoveOrders(game, tick, mapSize);
        processBlockedWorkerTaskMoves(game, tick, mapSize);
        game.update(stepSeconds);
        processConstructionTasks(game, stepSeconds, { mapSize, tick });
        processResourceTasks(game, stepSeconds, { mapSize });
        if (opponentAiEnabled) {
          const decisions = processPrototypeAi(game, tick, { decisionIntervalTicks: aiDecisionIntervalTicks, mapSize });
          for (const decision of decisions) {
            const queued = enqueueMatchCommand(2, decision.type, decision.fields);
            if (!queued.accepted) {
              throw new Error(`Opponent AI generated an invalid command: ${queued.reason}`);
            }
          }
        }
        syncLegacyUnitStates(game, tick);
        processPrototypeAttacks(game, tick);
      }
    ],
    snapshot: (state) => createLegacySimulationSnapshot(game, state.tick, {
      tickRate, mapSize, opponentAiEnabled, aiDecisionIntervalTicks
    })
  });

  function enqueuePlayerCommand(type, fields) {
    return enqueueMatchCommand(1, type, fields);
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

export function createLegacySimulationSnapshot(game, tick, {
  tickRate = 20,
  mapSize = 64,
  opponentAiEnabled = false,
  aiDecisionIntervalTicks = 20
} = {}) {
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
      ...(Object.hasOwn(entity, "inventory") ? { inventory: entity.inventory ? { ...entity.inventory } : null } : {}),
      ...(Object.hasOwn(entity, "resourceTask") ? {
        resourceTask: entity.resourceTask ? { ...entity.resourceTask } : null
      } : {}),
      ...(Object.hasOwn(entity, "constructionTask") ? {
        constructionTask: entity.constructionTask ? { ...entity.constructionTask } : null
      } : {}),
      ...(Object.hasOwn(entity, "construction") ? {
        construction: entity.construction ? { ...entity.construction } : null
      } : {}),
      ...(Array.isArray(entity.productionQueue) ? {
        productionQueue: entity.productionQueue.map((item) => ({ ...item, cost: { ...(item.cost ?? {}) } }))
      } : {}),
      ...(Object.hasOwn(entity, "path") ? {
        path: entity.path ? entity.path.map((point) => ({ ...point })) : null,
        pathIndex: entity.pathIndex ?? 0
      } : {}),
      ...(Object.hasOwn(entity, "order") ? {
        order: entity.order ? {
          ...entity.order,
          ...(entity.order.destination ? { destination: { ...entity.order.destination } } : {})
        } : null
      } : {}),
      ...(Object.hasOwn(entity, "activity") ? { activity: entity.activity } : {}),
      ...(Object.hasOwn(entity, "lifeState") ? { lifeState: entity.lifeState } : {}),
      ...(Object.hasOwn(entity, "movementBlockedTicks") ? { movementBlockedTicks: entity.movementBlockedTicks } : {}),
      ...(Object.hasOwn(entity, "attackTargetId") ? { attackTargetId: entity.attackTargetId } : {}),
      ...(Object.hasOwn(entity, "attackTargetBuildingId") ? { attackTargetBuildingId: entity.attackTargetBuildingId } : {}),
      ...(Object.hasOwn(entity, "combatStance") ? { combatStance: entity.combatStance } : {}),
      ...(Object.hasOwn(entity, "attackIsAutomatic") ? { attackIsAutomatic: entity.attackIsAutomatic } : {}),
      ...(Object.hasOwn(entity, "attackAutomaticMode") ? { attackAutomaticMode: entity.attackAutomaticMode } : {}),
      ...(Object.hasOwn(entity, "attackAcquiredAt") ? {
        attackAcquiredAt: entity.attackAcquiredAt ? { ...entity.attackAcquiredAt } : null
      } : {}),
      ...(Object.hasOwn(entity, "attackLastTargetPosition") ? {
        attackLastTargetPosition: entity.attackLastTargetPosition ? { ...entity.attackLastTargetPosition } : null
      } : {}),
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
        offset: { ...entity.formationMove.offset },
        route: (entity.formationMove.route ?? []).map((point) => ({ ...point }))
      } : null } : {}),
      ...(Object.hasOwn(entity, "attackApproach") ? { attackApproach: entity.attackApproach ? { ...entity.attackApproach } : null } : {})
    }));

  const orderedResources = (resources) => Object.fromEntries(
    Object.keys(resources).sort().map((key) => [key, resources[key]])
  );

  return {
    tick,
    configuration: {
      tickRate,
      mapSize,
      ...(opponentAiEnabled ? { opponentAiEnabled, aiDecisionIntervalTicks } : {})
    },
    time: game.time,
    status: game.status,
    resources: orderedResources(game.resources),
    enemyResources: orderedResources(game.enemyResources),
    units: orderEntities(game.units),
    buildings: orderEntities(game.buildings),
    resourceNodes: [...(game.resourceNodes ?? [])].sort((a, b) => a.id - b.id).map((node) => ({
      id: node.id, type: node.type, x: node.x, y: node.y, amount: node.amount,
      maxAmount: node.maxAmount ?? node.amount
    })),
    resourceRemnants: [...(game.resourceRemnants ?? [])].sort((a, b) => a.sourceId - b.sourceId).map((remnant) => ({
      sourceId: remnant.sourceId,
      type: remnant.type,
      x: remnant.x,
      y: remnant.y,
      remnantType: remnant.remnantType
    })),
    nextEntityId: game.nextId,
    nextProductionItemId: game.nextProductionItemId ?? 1,
    populationLimit: game.populationLimit,
    aiTimer: game.aiTimer,
    aiPhase: game.aiPhase
  };
}
