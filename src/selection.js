export function createSelectionRect(start, end) {
  if (![start?.x, start?.y, end?.x, end?.y].every(Number.isFinite)) {
    throw new TypeError("Selection rectangle endpoints must have finite x/y coordinates.");
  }

  const left = Math.min(start.x, end.x);
  const top = Math.min(start.y, end.y);
  const right = Math.max(start.x, end.x);
  const bottom = Math.max(start.y, end.y);

  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

export function isPointInsideSelectionRect(point, rect) {
  return Number.isFinite(point?.x) && Number.isFinite(point?.y)
    && point.x >= rect.left
    && point.x <= rect.right
    && point.y >= rect.top
    && point.y <= rect.bottom;
}

export function selectOwnedUnitsInRect(units, rect, projectToScreen, team = "player") {
  if (!Array.isArray(units) || typeof projectToScreen !== "function") {
    throw new TypeError("Units and a screen projection function are required.");
  }

  return units
    .filter((unit) => unit.team === team && isPointInsideSelectionRect(projectToScreen(unit), rect))
    .map((unit) => unit.id);
}
