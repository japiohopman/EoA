export const UNIT_MOVE_SPEED = 0.40; // world tiles per second

export class SimGame {
  constructor({ aiEnabled = true, ambientCombatEnabled = true } = {}) {
    this.aiEnabled = aiEnabled;
    this.ambientCombatEnabled = ambientCombatEnabled;
    this.resources = { food: 300, wood: 200, gold: 100, stone: 100 };
    this.enemyResources = { food: 300, wood: 200, gold: 100, stone: 100 };
    this.units = [
      { id: 1, type: "villager", x: 8, y: 8, hp: 30, maxHp: 30, team: "player", target: null, resource: null },
      { id: 2, type: "villager", x: 9, y: 8, hp: 30, maxHp: 30, team: "player", target: null, resource: null },
      { id: 3, type: "spearman", x: 7, y: 9, hp: 55, maxHp: 55, team: "player", target: null, resource: null, prototypeVisualFamily: "Sword", prototypeFormationSubformation: 2 },
      { id: 4, type: "spearman", x: 5, y: 5, hp: 55, maxHp: 55, team: "enemy", target: null, resource: null, prototypeVisualFamily: "Bow", prototypeFormationSubformation: 3 },
      { id: 5, type: "spearman", x: 6, y: 5, hp: 55, maxHp: 55, team: "enemy", target: null, resource: null, prototypeVisualFamily: "Sword", prototypeFormationSubformation: 2 },
      { id: 6, type: "spearman", x: 11, y: 12, hp: 55, maxHp: 55, team: "player", target: null, resource: null, prototypeVisualFamily: "Bow", prototypeFormationSubformation: 3 }
    ];
    this.buildings = [
      { id: 10, type: "town-center", x: 10, y: 10, hp: 400, maxHp: 400, team: "player" },
      { id: 11, type: "town-center", x: 5, y: 3, hp: 400, maxHp: 400, team: "enemy" },
      { id: 12, type: "house", x: 12, y: 8, hp: 180, maxHp: 180, team: "player" },
      { id: 13, type: "house", x: 3, y: 3, hp: 180, maxHp: 180, team: "enemy" }
    ];
    this.resourceNodes = [
      { id: 30, type: "berries", x: 3, y: 3, amount: 1200 },
      { id: 31, type: "tree", x: 14, y: 4, amount: 1200 },
      { id: 32, type: "gold", x: 4, y: 14, amount: 800 },
      { id: 33, type: "stone", x: 14, y: 13, amount: 800 }
    ];
    this.selected = [];
    this.nextId = 20;
    this.time = 0;
    this.status = "playing";
    this.aiTimer = 0;
    this.aiPhase = 0;
    this.populationLimit = 5;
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
      building.team === team && (building.type === "house" || building.type === "town-center")
    ).length;
    return team === "player" ? houses * 5 : houses * 5;
  }

  train(type, team = "player") {
    const specs = {
      villager: { cost: { food: 50 }, hp: 30 },
      spearman: { cost: { food: 60 }, hp: 55 }
    };
    const spec = specs[type];
    if (!spec || this.population(team) >= this.populationCap(team)) return null;
    const townCenter = this.buildings.find((building) =>
      building.team === team && building.type === "town-center"
    );
    const spawn = this.findSpawnPosition(townCenter ? townCenter.x : 10, townCenter ? townCenter.y : 10);
    if (!spawn) return null;
    if (team === "player") {
      if (!this.spend(spec.cost)) return null;
    } else {
      if (!this.spendEnemy(spec.cost)) return null;
    }
    const unit = {
      id: this.nextId++,
      type,
      x: spawn.x,
      y: spawn.y,
      hp: spec.hp,
      maxHp: spec.hp,
      team,
      target: null,
      resource: null
    };
    this.units.push(unit);
    return unit;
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

  buildHouse(x, y, team = "player") {
    if (this.isOccupied(x, y)) return null;
    if (team === "player") {
      if (!this.spend({ wood: 25 })) return null;
    } else if (!this.spendEnemy({ wood: 25 })) return null;
    const house = { id: this.nextId++, type: "house", x, y, hp: 180, maxHp: 180, team };
    this.buildings.push(house);
    return house;
  }

  buildBarracks(x, y) {
    if (this.isOccupied(x, y) || !this.spend({ wood: 175 })) return null;
    const barracks = { id: this.nextId++, type: "barracks", x, y, hp: 280, maxHp: 280, team: "player" };
    this.buildings.push(barracks);
    return barracks;
  }

  isOccupied(x, y) {
    return [...this.buildings, ...this.resourceNodes].some((entity) =>
      Math.abs(entity.x - x) <= 0.5 && Math.abs(entity.y - y) <= 0.5
    );
  }

  assignResource(entityId, nodeId) {
    const unit = this.units.find((candidate) => candidate.id === entityId);
    const node = this.resourceNodes.find((candidate) => candidate.id === nodeId);
    if (!unit || !node || unit.type !== "villager") return false;
    unit.resource = node.type;
    unit.path = null;
    unit.pathIndex = 0;
    unit.formationMove = null;
    unit.target = { x: node.x, y: node.y };
    return true;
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

    for (const unit of this.units) {
      if (unit.hp <= 0) continue;
      const previousX = unit.x;
      const previousY = unit.y;
      if (unit.formationMove) {
        const movement = unit.formationMove;
        movement.elapsedTicks += 1;

        if (movement.phase === "assemble") {
          const progress = Math.min(1, movement.elapsedTicks / movement.totalTicks);
          const slotX = movement.center.x + movement.offset.x;
          const slotY = movement.center.y + movement.offset.y;
          unit.x = movement.start.x + (slotX - movement.start.x) * progress;
          unit.y = movement.start.y + (slotY - movement.start.y) * progress;
          if (progress >= 1) {
            movement.phase = "travel";
            movement.elapsedTicks = 0;
            movement.totalTicks = movement.travelTicks;
          }
        } else {
          const waypoint = movement.route?.[movement.routeIndex ?? 0];
          if (waypoint) {
            const dx = waypoint.x - movement.center.x;
            const dy = waypoint.y - movement.center.y;
            const distance = Math.hypot(dx, dy);
            const step = UNIT_MOVE_SPEED * dt;
            if (distance <= step + 1e-10 || distance < 1e-8) {
              movement.center = { x: waypoint.x, y: waypoint.y };
              movement.routeIndex = (movement.routeIndex ?? 0) + 1;
            } else {
              movement.center = {
                x: movement.center.x + (dx / distance) * step,
                y: movement.center.y + (dy / distance) * step
              };
            }
            unit.x = movement.center.x + movement.offset.x;
            unit.y = movement.center.y + movement.offset.y;
          }

          if (!waypoint || (movement.routeIndex ?? 0) >= (movement.route?.length ?? 0)) {
            unit.x = movement.destination.x + movement.offset.x;
            unit.y = movement.destination.y + movement.offset.y;
            unit.formationMove = null;
            unit.target = null;
          }
        }
      } else if (unit.target) {
        const target = unit.target;
        const dx = target.x - unit.x;
        const dy = target.y - unit.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 0.08) {
          if (Array.isArray(unit.path) && unit.pathIndex < unit.path.length) {
            unit.target = { ...unit.path[unit.pathIndex] };
            unit.pathIndex += 1;
          } else {
            unit.target = null;
            unit.path = null;
            unit.pathIndex = 0;
          }
        } else {
          const speed = UNIT_MOVE_SPEED * dt;
          const step = Math.min(speed, distance);
          unit.x += dx / distance * step;
          unit.y += dy / distance * step;
          if (step >= distance - 1e-8) {
            if (Array.isArray(unit.path) && unit.pathIndex < unit.path.length) {
              unit.target = { ...unit.path[unit.pathIndex] };
              unit.pathIndex += 1;
            } else {
              unit.target = null;
              unit.path = null;
              unit.pathIndex = 0;
            }
          }
        }
      }

      const movedX = unit.x - previousX;
      const movedY = unit.y - previousY;
      const movedDistance = Math.hypot(movedX, movedY);
      if (movedDistance > 1e-8) {
        unit.facing = { x: movedX / movedDistance, y: movedY / movedDistance };
      }

      if (unit.type === "villager" && unit.resource) {
        const node = this.resourceNodes.find((candidate) => candidate.type === unit.resource);
        if (node && node.amount > 0 && Math.hypot(node.x - unit.x, node.y - unit.y) < 0.8) {
          const gathered = Math.min(8 * dt, node.amount);
          node.amount -= gathered;
          if (unit.team === "player") {
            const resource = node.type === "berries" ? "food"
              : node.type === "tree" ? "wood"
              : node.type === "gold" ? "gold"
              : "stone";
            this.resources[resource] += gathered;
          } else {
            const resource = node.type === "berries" ? "food"
              : node.type === "tree" ? "wood"
              : node.type === "gold" ? "gold"
              : "stone";
            this.enemyResources[resource] += gathered;
          }
        }
      }
    }

    this.resourceNodes = this.resourceNodes.filter((node) => node.amount > 0);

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
        const berries = this.resourceNodes.find((node) => node.type === "berries");
        if (berries) this.assignResource(villager.id, berries.id);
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
      building.team === "player" && building.type === "town-center"
    ).length;
    const enemyTownCenters = this.buildings.filter((building) =>
      building.team === "enemy" && building.type === "town-center"
    ).length;
    if (playerTownCenters === 0) this.status = "defeat";
    else if (enemyTownCenters === 0) this.status = "victory";
  }
}
