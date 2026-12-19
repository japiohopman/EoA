import { BUILDING_CONSTRUCTION_DEFINITIONS, PRODUCTION_QUEUE_CAPACITY, UNIT_PRODUCTION_DEFINITIONS } from "./content/production-definitions.js";
import { transitionMatchState } from "./core/model/state-machines.js";
import { createDemoCornerMap } from "./terrain.js";
import { getBuildingFootprint, getBuildingFootprintTiles } from "./building-footprints.js";
import { RESOURCE_SOURCE_NODE_DEFINITIONS } from "./content/resource-definitions.js";

export const UNIT_MOVE_SPEED = 0.50; // world tiles per second; provisional 25% pacing increase
export const UNIT_MIN_SEPARATION = 0.50; // minimum centre-to-centre spacing in world tiles
export const UNIT_MOVEMENT_STUCK_TICKS = 10;

function canUnitMoveTo(unit, x, y, units) {
  return units.every((other) => {
    if (other === unit || other.hp <= 0 || other.lifeState === "Dead" || other.lifeState === "Dying") return true;
    const currentDistance = Math.hypot(unit.x - other.x, unit.y - other.y);
    const nextDistance = Math.hypot(x - other.x, y - other.y);
    if (nextDistance >= UNIT_MIN_SEPARATION - 1e-8) return true;
    return nextDistance > currentDistance + 1e-8;
  });
}

/**
 * Find a deterministic, collision-safe step toward a waypoint. When the direct
 * step is blocked by another unit, try small angular detours instead of leaving
 * the unit frozen against the obstacle. Static obstacles remain the pathfinder's
 * responsibility; the detour is limited to one simulation step.
 */
function findSafeMovementStep(unit, target, maxDistance, units, mapSize) {
  const dx = target.x - unit.x;
  const dy = target.y - unit.y;
  const distance = Math.hypot(dx, dy);
  if (!Number.isFinite(distance) || maxDistance <= 0) return null;
  if (distance < 1e-10) {
    return canUnitMoveTo(unit, target.x, target.y, units)
      ? { x: target.x, y: target.y, reachedTarget: true }
      : null;
  }

  const step = Math.min(maxDistance, distance);
  const directionX = dx / distance;
  const directionY = dy / distance;
  const rotations = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 3, -Math.PI / 3, Math.PI / 2, -Math.PI / 2];

  for (const angle of rotations) {
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const moveX = directionX * cosine - directionY * sine;
    const moveY = directionX * sine + directionY * cosine;
    const x = unit.x + moveX * step;
    const y = unit.y + moveY * step;
    if (x < 0 || y < 0 || x >= mapSize || y >= mapSize) continue;
    if (!canUnitMoveTo(unit, x, y, units)) continue;

    return {
      x,
      y,
      reachedTarget: angle === 0 && distance <= maxDistance + 1e-10
    };
  }
  return null;
}

function recordMovementBlocked(unit, blocked) {
  if (!unit.order) return;
  const current = Number.isSafeInteger(unit.order.movementBlockedTicks)
    ? unit.order.movementBlockedTicks
    : 0;
  const next = blocked ? current + 1 : 0;
  if (next !== current) unit.order = { ...unit.order, movementBlockedTicks: next };
}

export class SimGame {
  constructor({ aiEnabled = true, ambientCombatEnabled = true, initialState = null } = {}) {
    this.aiEnabled = aiEnabled;
    this.ambientCombatEnabled = ambientCombatEnabled;

    const defaults = {
      resources: { food: 300, wood: 200, gold: 100, stone: 100 },
      enemyResources: { food: 300, wood: 200, gold: 100, stone: 100 },
      units: [
        { id: 1, type: "villager", x: 7, y: 10, hp: 25, maxHp: 25, team: "player", target: null, resource: null },
        { id: 2, type: "villager", x: 10, y: 7, hp: 25, maxHp: 25, team: "player", target: null, resource: null },
        { id: 3, type: "spearman", x: 13, y: 10, hp: 55, maxHp: 55, team: "player", target: null, resource: null, prototypeVisualFamily: "Sword", prototypeFormationSubformation: 2 },
        { id: 4, type: "spearman", x: 5, y: 5, hp: 55, maxHp: 55, team: "enemy", target: null, resource: null, prototypeVisualFamily: "Bow", prototypeFormationSubformation: 3 },
        { id: 5, type: "spearman", x: 6, y: 5, hp: 55, maxHp: 55, team: "enemy", target: null, resource: null, prototypeVisualFamily: "Sword", prototypeFormationSubformation: 2 },
        { id: 6, type: "spearman", x: 11, y: 12, hp: 55, maxHp: 55, team: "player", target: null, resource: null, prototypeVisualFamily: "Bow", prototypeFormationSubformation: 3 }
      ],
      buildings: [
        { id: 10, type: "town-center", x: 10, y: 10, hp: 400, maxHp: 400, team: "player" },
        { id: 11, type: "town-center", x: 5, y: 3, hp: 400, maxHp: 400, team: "enemy" },
        { id: 12, type: "house", x: 12, y: 8, hp: 180, maxHp: 180, team: "player" },
        { id: 13, type: "house", x: 3, y: 3, hp: 180, maxHp: 180, team: "enemy" }
      ],
      resourceNodes: [
        { id: 30, type: "berries", x: 6, y: 7, amount: 1200 },
        { id: 31, type: "tree", x: 14, y: 4, amount: 1200 },
        { id: 32, type: "gold", x: 4, y: 14, amount: 800 },
        { id: 33, type: "stone", x: 14, y: 13, amount: 800 }
      ]
    };
    const start = initialState ?? defaults;

    this.resources = { ...(start.resources ?? defaults.resources) };
    this.enemyResources = { ...(start.enemyResources ?? defaults.enemyResources) };
    this.units = (start.units ?? defaults.units).map((unit) => ({
      ...unit,
      ...(unit.prototypeVisualFamily ? {
        combatStance: unit.combatStance ?? (unit.team === "enemy" ? "offence" : "defence")
      } : {}),
      lifeState: unit.lifeState ?? "Alive",
      activity: unit.activity ?? "Idle"
    }));
    this.buildings = (start.buildings ?? defaults.buildings).map((building) => ({ ...building }));
    this.resourceNodes = (start.resourceNodes ?? defaults.resourceNodes).map((node) => ({
      ...node,
      maxAmount: node.maxAmount ?? node.amount
    }));
    this.resourceRemnants = (start.resourceRemnants ?? []).map((remnant) => ({ ...remnant }));
    this.selected = [];
    this.nextId = start.nextId ?? 20;
    this.nextProductionItemId = start.nextProductionItemId ?? 1;
    this.time = 0;
    this.status = "playing";
    this.aiTimer = 0;
    this.aiPhase = 0;
    this.populationLimit = start.populationLimit ?? 5;
    this.mapSize = start.mapSize ?? 64;
    this.terrainCorners = createDemoCornerMap(this.mapSize);
  }

  getEntity(id) {
    return this.units.find((unit) => unit.id === id)
      ?? this.buildings.find((building) => building.id === id)
      ?? null;
  }

  spend(cost) {
    for (const [key, amount] of Object.entries(cost)) {
      if ((this.resources[key] ?? 0) < amount) return false;
    }
    for (const [key, amount] of Object.entries(cost)) this.resources[key] -= amount;
    return true;
  }

  population(team = "player") {
    return this.units.filter((unit) => unit.team === team).length;
  }

  populationCap(team = "player") {
    const houses = this.buildings.filter((building) =>
      building.team === team && !building.construction
      && (building.type === "house" || building.type === "town-center")
    ).length;
    return houses * 5;
  }

  reservedPopulation(team = "player") {
    const queued = this.buildings
      .filter((building) => building.team === team && !building.construction)
      .reduce((total, building) => total + (building.productionQueue?.length ?? 0), 0);
    return this.population(team) + queued;
  }

  getProductionQueueRejectionReason(buildingId, unitType, team = "player") {
    const building = this.buildings.find((candidate) => candidate.id === buildingId);
    if (!building) return "The selected production building no longer exists.";
    if (building.team !== team) return "That production building is not owned by your side.";
    if (building.construction) return "Wait until the production building is fully constructed.";

    const definition = UNIT_PRODUCTION_DEFINITIONS[unitType];
    if (!definition) return "This unit type is not available for production.";
    if (!definition.productionBuildingTypes.includes(building.type)) {
      return `This building cannot train ${definition.displayName}.`;
    }

    const queuedCount = building.productionQueue?.length ?? 0;
    if (queuedCount >= PRODUCTION_QUEUE_CAPACITY) {
      return `Production queue is full (${queuedCount}/${PRODUCTION_QUEUE_CAPACITY}).`;
    }

    const population = this.reservedPopulation(team);
    const populationCap = this.populationCap(team);
    if (population >= populationCap) {
      return `Population cap reached (${population}/${populationCap}). Build a House to increase capacity.`;
    }

    const stockpile = team === "player" ? this.resources : this.enemyResources;
    const resourceNames = { food: "Food", wood: "Wood", gold: "Gold", stone: "Stone" };
    const shortages = Object.entries(definition.cost)
      .filter(([resource, amount]) => (stockpile[resource] ?? 0) < amount)
      .map(([resource, amount]) => `${resourceNames[resource] ?? resource}: ${stockpile[resource] ?? 0}/${amount}`);
    if (shortages.length) return `Not enough resources — ${shortages.join(", ")}.`;

    return null;
  }

  queueProduction(buildingId, unitType, team = "player") {
    const rejectionReason = this.getProductionQueueRejectionReason(buildingId, unitType, team);
    if (rejectionReason) return null;
    const building = this.buildings.find((candidate) =>
      candidate.id === buildingId && candidate.team === team && !candidate.construction
    );
    const definition = UNIT_PRODUCTION_DEFINITIONS[unitType];
    building.productionQueue ??= [];

    const spend = team === "player" ? this.spend.bind(this) : this.spendEnemy.bind(this);
    if (!spend(definition.cost)) return null;

    const item = {
      id: this.nextProductionItemId++,
      unitType,
      cost: { ...definition.cost },
      durationSeconds: definition.trainingTimeSeconds,
      progressSeconds: 0,
      status: building.productionQueue.length ? "queued" : "training"
    };
    building.productionQueue.push(item);
    return item;
  }

  cancelProduction(buildingId, itemId, team = "player") {
    const building = this.buildings.find((candidate) =>
      candidate.id === buildingId && candidate.team === team
    );
    if (!building?.productionQueue?.length) return false;
    const index = building.productionQueue.findIndex((item) => item.id === itemId);
    if (index < 0) return false;
    const [item] = building.productionQueue.splice(index, 1);
    const pool = team === "player" ? this.resources : this.enemyResources;
    for (const [resource, amount] of Object.entries(item.cost)) {
      pool[resource] = (pool[resource] ?? 0) + amount;
    }
    if (building.productionQueue[0]) building.productionQueue[0].status = "training";
    return true;
  }

  updateProduction(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError("Production delta must be a non-negative number.");
    const buildings = [...this.buildings].sort((a, b) => a.id - b.id);
    for (const building of buildings) {
      if (building.construction || !building.productionQueue?.length) continue;
      let remaining = dt;
      while (building.productionQueue.length) {
        const item = building.productionQueue[0];
        const definition = UNIT_PRODUCTION_DEFINITIONS[item.unitType];
        if (!definition) {
          item.status = "blocked";
          break;
        }
        item.status = "training";
        const needed = Math.max(0, item.durationSeconds - item.progressSeconds);
        const consumed = Math.min(remaining, needed);
        item.progressSeconds += consumed;
        remaining -= consumed;
        if (item.progressSeconds + 1e-9 < item.durationSeconds) break;

        const spawn = this.findSpawnPosition(building.x, building.y);
        if (!spawn) {
          item.progressSeconds = item.durationSeconds;
          item.status = "blocked";
          break;
        }

        this.units.push({
          id: this.nextId++,
          type: item.unitType,
          x: spawn.x,
          y: spawn.y,
          hp: definition.maxHp,
          maxHp: definition.maxHp,
          team: building.team,
          target: null,
          resource: null,
          ...(definition.prototypeVisualFamily
            ? {
              prototypeVisualFamily: definition.prototypeVisualFamily,
              combatStance: building.team === "enemy" ? "offence" : "defence"
            }
            : {}),
          ...(definition.prototypeFormationSubformation !== undefined
            ? { prototypeFormationSubformation: definition.prototypeFormationSubformation }
            : {}),
          lifeState: "Alive",
          activity: "Idle"
        });
        building.productionQueue.shift();
        if (building.productionQueue[0]) building.productionQueue[0].status = "training";
        if (remaining <= 1e-9) break;
      }
    }
  }

  // Compatibility entry point: training now queues an item and never spawns instantly.
  train(type, team = "player") {
    const townCenter = this.buildings.find((building) =>
      building.team === team && building.type === "town-center" && !building.construction
    );
    return townCenter ? this.queueProduction(townCenter.id, type, team) : null;
  }

  findSpawnPosition(originX, originY) {
    const rings = [1.1, 1.8, 2.5, 3.2, 4.0];
    for (const radius of rings) {
      for (let index = 0; index < 12; index += 1) {
        const angle = -Math.PI / 2 + (2 * Math.PI * index) / 12;
        const x = Math.round((originX + Math.cos(angle) * radius) * 100) / 100;
        const y = Math.round((originY + Math.sin(angle) * radius) * 100) / 100;
        if (x < 0 || y < 0 || x >= 64 || y >= 64 || this.isOccupied(x, y)) continue;
        const unitOccupied = this.units.some((unit) => Math.hypot(unit.x - x, unit.y - y) < 0.7);
        if (!unitOccupied) return { x, y };
      }
    }
    return null;
  }

  spendEnemy(cost) {
    for (const [key, amount] of Object.entries(cost)) {
      if ((this.enemyResources[key] ?? 0) < amount) return false;
    }
    for (const [key, amount] of Object.entries(cost)) this.enemyResources[key] -= amount;
    return true;
  }

  canPlaceBuilding(type, x, y, team = "player") {
    const definition = BUILDING_CONSTRUCTION_DEFINITIONS[type];
    if (!definition || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return false;

    const footprint = getBuildingFootprint(type, definition.footprint);
    const tiles = getBuildingFootprintTiles(type, x, y, footprint);
    if (!tiles.length || tiles.some((tile) =>
      tile.x < 0 || tile.y < 0 || tile.x >= this.mapSize || tile.y >= this.mapSize
      || !this.isBuildableTerrainTile(tile.x, tile.y)
      || this.isOccupied(tile.x, tile.y)
    )) return false;

    const pool = team === "player" ? this.resources : this.enemyResources;
    return Object.entries(definition.cost).every(([resource, amount]) => (pool[resource] ?? 0) >= amount);
  }

  placeBuilding(type, x, y, team = "player") {
    const definition = BUILDING_CONSTRUCTION_DEFINITIONS[type];
    if (!definition || !this.canPlaceBuilding(type, x, y, team)) return null;
    const spend = team === "player" ? this.spend.bind(this) : this.spendEnemy.bind(this);
    if (!spend(definition.cost)) return null;
    const building = {
      id: this.nextId++,
      type,
      x,
      y,
      hp: definition.maxHp,
      maxHp: definition.maxHp,
      team,
      footprint: { ...getBuildingFootprint(type, definition.footprint) },
      construction: {
        progressSeconds: 0,
        workRequiredSeconds: definition.workRequiredSeconds
      },
      productionQueue: []
    };
    this.buildings.push(building);
    return building;
  }

  buildHouse(x, y, team = "player") {
    return this.placeBuilding("house", x, y, team);
  }

  buildBarracks(x, y, team = "player") {
    return this.placeBuilding("barracks", x, y, team);
  }

  buildMiningCamp(x, y, team = "player") {
    return this.placeBuilding("mining-camp", x, y, team);
  }

  isBuildableTerrainTile(x, y) {
    const corners = [
      this.terrainCorners[y]?.[x],
      this.terrainCorners[y]?.[x + 1],
      this.terrainCorners[y + 1]?.[x + 1],
      this.terrainCorners[y + 1]?.[x]
    ];
    return corners.every((terrain) => terrain === "grass" || terrain === "dirt");
  }

  isOccupied(x, y) {
    const tileX = Math.round(x);
    const tileY = Math.round(y);
    const buildingOccupied = this.buildings.some((building) =>
      getBuildingFootprintTiles(building.type, building.x, building.y, building.footprint)
        .some((tile) => tile.x === tileX && tile.y === tileY)
    );
    const resourceOccupied = this.resourceNodes.some((node) =>
      Math.round(node.x) === tileX && Math.round(node.y) === tileY
    );
    const unitOccupied = this.units.some((unit) =>
      unit.hp > 0 && unit.lifeState !== "Dead"
      && Math.round(unit.x) === tileX && Math.round(unit.y) === tileY
    );
    return buildingOccupied || resourceOccupied || unitOccupied;
  }

  setMoveTarget(entityId, x, y) {
    const unit = this.units.find((candidate) => candidate.id === entityId);
    if (unit) {
      unit.path = null;
      unit.pathIndex = 0;
      unit.formationMove = null;
      unit.target = { x, y };
    }
  }

  update(dt) {
    if (this.status !== "playing") return;
    this.time += dt;
    if (this.aiEnabled) this.aiTimer += dt;
    this.updateProduction(dt);

    for (const unit of this.units) {
      if (unit.hp <= 0) continue;
      const previousX = unit.x;
      const previousY = unit.y;
      if (unit.formationMove) {
        const movement = unit.formationMove;
        if (movement.phase === "assemble") {
          const nextElapsedTicks = movement.elapsedTicks + 1;
          const progress = Math.min(1, nextElapsedTicks / movement.totalTicks);
          const slotX = movement.center.x + movement.offset.x;
          const slotY = movement.center.y + movement.offset.y;
          const nextX = movement.start.x + (slotX - movement.start.x) * progress;
          const nextY = movement.start.y + (slotY - movement.start.y) * progress;
          if (canUnitMoveTo(unit, nextX, nextY, this.units)) {
            recordMovementBlocked(unit, false);
            movement.elapsedTicks = nextElapsedTicks;
            unit.x = nextX;
            unit.y = nextY;
            if (progress >= 1) {
              movement.phase = "travel";
              movement.elapsedTicks = 0;
              movement.totalTicks = movement.travelTicks;
            }
          } else {
            recordMovementBlocked(unit, true);
          }
        } else {
          const waypoint = movement.route?.[movement.routeIndex ?? 0];
          if (waypoint) {
            const dx = waypoint.x - movement.center.x;
            const dy = waypoint.y - movement.center.y;
            const distance = Math.hypot(dx, dy);
            const step = UNIT_MOVE_SPEED * dt;
            const reached = distance <= step + 1e-10 || distance < 1e-8;
            const nextCenter = reached
              ? { x: waypoint.x, y: waypoint.y }
              : {
                x: movement.center.x + (dx / distance) * step,
                y: movement.center.y + (dy / distance) * step
              };
            const nextX = nextCenter.x + movement.offset.x;
            const nextY = nextCenter.y + movement.offset.y;
            if (canUnitMoveTo(unit, nextX, nextY, this.units)) {
              recordMovementBlocked(unit, false);
              movement.center = nextCenter;
              if (reached) movement.routeIndex = (movement.routeIndex ?? 0) + 1;
              unit.x = nextX;
              unit.y = nextY;
            } else {
              recordMovementBlocked(unit, true);
            }
          }

          if (unit.formationMove && (movement.routeIndex ?? 0) >= (movement.route?.length ?? 0)) {
            const destinationX = movement.destination.x + movement.offset.x;
            const destinationY = movement.destination.y + movement.offset.y;
            if (canUnitMoveTo(unit, destinationX, destinationY, this.units)) {
              recordMovementBlocked(unit, false);
              unit.x = destinationX;
              unit.y = destinationY;
              unit.formationMove = null;
              unit.target = null;
            } else {
              recordMovementBlocked(unit, true);
            }
          }
        }
      } else if (unit.target) {
        const target = unit.target;
        const dx = target.x - unit.x;
        const dy = target.y - unit.y;
        const distance = Math.hypot(dx, dy);
        const maxStep = distance < 0.08 ? distance : UNIT_MOVE_SPEED * dt;
        const nextPosition = findSafeMovementStep(unit, target, maxStep, this.units, this.mapSize);
        if (nextPosition) {
          recordMovementBlocked(unit, false);
          unit.x = nextPosition.x;
          unit.y = nextPosition.y;
          if (nextPosition.reachedTarget) {
            if (Array.isArray(unit.path) && unit.pathIndex < unit.path.length) {
              unit.target = { ...unit.path[unit.pathIndex] };
              unit.pathIndex += 1;
            } else {
              unit.target = null;
              unit.path = null;
              unit.pathIndex = 0;
            }
          }
        } else {
          recordMovementBlocked(unit, true);
        }
      }

      const movedX = unit.x - previousX;
      const movedY = unit.y - previousY;
      const movedDistance = Math.hypot(movedX, movedY);
      if (movedDistance > 1e-8) {
        unit.facing = { x: movedX / movedDistance, y: movedY / movedDistance };
      }

      // The fixed-tick resource task system owns gathering and stockpile delivery.
    }

    // Exhausted sources leave the active economy, but keep a visual remnant in the world.
    const exhaustedNodes = this.resourceNodes.filter((node) =>
      !Number.isFinite(node.amount) || node.amount <= 1e-8
    );
    for (const node of exhaustedNodes) {
      node.amount = 0;
      if (this.resourceRemnants.some((remnant) => remnant.sourceId === node.id)) continue;
      const sourceDefinition = RESOURCE_SOURCE_NODE_DEFINITIONS[node.type];
      this.resourceRemnants.push({
        sourceId: node.id,
        type: node.type,
        x: node.x,
        y: node.y,
        remnantType: sourceDefinition?.remnantType ?? "depleted-resource"
      });
    }
    this.resourceNodes = this.resourceNodes.filter((node) => node.amount > 1e-8);

    if (this.aiEnabled) this.updateAi(dt);
    if (this.ambientCombatEnabled) this.updateCombat();
    this.checkVictory();
  }

  updateCombat() {
    for (const attacker of this.units) {
      if (attacker.hp <= 0) continue;
      const targetTeam = attacker.team === "player" ? "enemy" : "player";
      const enemies = this.units.filter((unit) => unit.team === targetTeam && unit.hp > 0);
      for (const enemy of enemies) {
        if (Math.hypot(enemy.x - attacker.x, enemy.y - attacker.y) <= 0.75) {
          enemy.hp -= attacker.type === "spearman" ? 8 : 3;
        }
      }

      const enemyBuildings = this.buildings.filter((building) =>
        building.team === targetTeam && building.hp > 0
      );
      for (const building of enemyBuildings) {
        if (attacker.type === "spearman" && Math.hypot(building.x - attacker.x, building.y - attacker.y) <= 1.1) {
          building.hp -= 12;
        }
      }
    }

    this.units = this.units.filter((unit) => unit.hp > 0);
    this.buildings = this.buildings.filter((building) => building.hp > 0);
  }

  updateAi() {
    if (this.aiTimer < 4) return;
    this.aiTimer = 0;

    const enemyVillagers = this.units.filter((unit) => unit.team === "enemy" && unit.type === "villager");
    if (enemyVillagers.length < 3) {
      const villager = this.train("villager", "enemy");
      if (villager) {
        // AI gathering will use the same fixed-tick GatherResources command in the AI migration.
      }
      return;
    }

    if (this.aiPhase === 0) {
      this.buildHouse(3, 4, "enemy");
      this.aiPhase = 1;
      return;
    }

    if (this.population("enemy") < 8) {
      const unit = this.train("spearman", "enemy");
      if (unit) unit.target = { x: 10, y: 10 };
    } else {
      for (const unit of this.units) {
        if (unit.team === "enemy" && unit.type === "spearman") {
          unit.target = { x: 10, y: 10 };
        }
      }
    }
  }

  checkVictory() {
    const playerTownCenters = this.buildings.filter((building) =>
      building.team === "player" && building.type === "town-center" && !building.construction
    ).length;
    const enemyTownCenters = this.buildings.filter((building) =>
      building.team === "enemy" && building.type === "town-center" && !building.construction
    ).length;
    if (playerTownCenters === 0) transitionMatchState(this, "defeat");
    else if (enemyTownCenters === 0) transitionMatchState(this, "victory");
  }
}
