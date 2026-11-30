const VALID_SUBFORMATIONS = new Set([1, 2, 3, 4]);

function vectorLength(x, y) {
  return Math.hypot(x, y);
}

function isFormedMilitaryUnit(unit) {
  return Number.isInteger(unit?.prototypeFormationSubformation)
    && VALID_SUBFORMATIONS.has(unit.prototypeFormationSubformation);
}

function slotIsInsideMap(slot, mapSize) {
  return Number.isFinite(slot.x) && Number.isFinite(slot.y)
    && slot.x >= 0 && slot.y >= 0 && slot.x < mapSize && slot.y < mapSize;
}

export function createSelectionMovePlan(units, destination, {
  mapSize = 64,
  unitSpacing = 0.9,
  marchingThreshold = 10
} = {}) {
  if (!Array.isArray(units) || units.length === 0) {
    return { accepted: false, reason: "A move plan needs at least one selected unit." };
  }
  if (!destination || !Number.isFinite(destination.x) || !Number.isFinite(destination.y)
    || !Number.isFinite(mapSize) || mapSize <= 0
    || !Number.isFinite(unitSpacing) || unitSpacing <= 0
    || !Number.isFinite(marchingThreshold) || marchingThreshold < 0) {
    return { accepted: false, reason: "Move plan configuration or destination is invalid." };
  }

  const formedUnits = units.filter(isFormedMilitaryUnit);
  const individualUnits = units.filter((unit) => !isFormedMilitaryUnit(unit));
  const assignments = [];
  let center = null;
  let formationType = null;
  let forward = null;
  let right = null;
  let activeSubformations = [];

  if (formedUnits.length) {
    center = {
      x: formedUnits.reduce((sum, unit) => sum + unit.x, 0) / formedUnits.length,
      y: formedUnits.reduce((sum, unit) => sum + unit.y, 0) / formedUnits.length
    };
    const dx = destination.x - center.x;
    const dy = destination.y - center.y;
    const distance = vectorLength(dx, dy);
    forward = distance > 1e-8 ? { x: dx / distance, y: dy / distance } : { x: 0, y: -1 };
    right = { x: -forward.y, y: forward.x };
    formationType = distance > marchingThreshold ? "marching" : "line";

    const groups = new Map();
    for (const unit of formedUnits) {
      const index = unit.prototypeFormationSubformation;
      if (!groups.has(index)) groups.set(index, []);
      groups.get(index).push(unit);
    }
    activeSubformations = [...groups.keys()].sort((a, b) => a - b);

    if (formationType === "line") {
      let row = 0;
      for (const subformation of activeSubformations) {
        const members = groups.get(subformation);
        members.forEach((unit, index) => {
          const lateral = (index - (members.length - 1) / 2) * unitSpacing;
          assignments.push({
            unitId: unit.id,
            role: "formation",
            subformation,
            offset: {
              x: right.x * lateral - forward.x * row * unitSpacing,
              y: right.y * lateral - forward.y * row * unitSpacing
            }
          });
        });
        row += 1;
      }
    } else {
      const members = activeSubformations.flatMap((index) => groups.get(index));
      members.forEach((unit, index) => {
        assignments.push({
          unitId: unit.id,
          role: "formation",
          subformation: unit.prototypeFormationSubformation,
          offset: {
            x: -forward.x * index * unitSpacing,
            y: -forward.y * index * unitSpacing
          }
        });
      });
    }
  }

  // Villagers and units without verified formation metadata move independently.
  // They receive distinct nearby approach points so this prototype's lack of
  // collision avoidance cannot stack them on a single destination coordinate.
  individualUnits.forEach((unit, index) => {
    let offset = { x: 0, y: 0 };
    if (individualUnits.length > 1 || formedUnits.length > 0) {
      const radius = unitSpacing * (formedUnits.length ? activeSubformations.length + 1 : 1);
      const angle = -Math.PI / 2 + (2 * Math.PI * index) / individualUnits.length;
      offset = { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
    }
    assignments.push({
      unitId: unit.id,
      role: "individual",
      subformation: null,
      offset
    });
  });

  const destinationByUnitId = new Map(assignments.map((assignment) => [
    assignment.unitId,
    {
      x: destination.x + assignment.offset.x,
      y: destination.y + assignment.offset.y
    }
  ]));
  const outOfBounds = [...destinationByUnitId.values()].find((slot) => !slotIsInsideMap(slot, mapSize));
  if (outOfBounds) {
    return {
      accepted: false,
      reason: "The complete formation would extend beyond the playable map. Choose a destination with more room."
    };
  }

  const occupiedSlots = new Set();
  for (const slot of destinationByUnitId.values()) {
    const key = `${slot.x.toFixed(5)},${slot.y.toFixed(5)}`;
    if (occupiedSlots.has(key)) {
      return { accepted: false, reason: "The move plan produced overlapping unit destinations." };
    }
    occupiedSlots.add(key);
  }

  return {
    accepted: true,
    destination: { x: destination.x, y: destination.y },
    formationType,
    formationCenter: center,
    forward,
    right,
    assignments: assignments.map((assignment) => ({
      ...assignment,
      destination: destinationByUnitId.get(assignment.unitId)
    }))
  };
}
