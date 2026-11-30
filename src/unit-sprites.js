const DIRECTIONS = Object.freeze([
  "000", "022", "045", "067", "090", "112", "135", "157",
  "180", "202", "225", "247", "270", "292", "315", "337"
]);

// Render-only stand-ins for the legacy prototype entities. This mapping does
// not define the 0.1 roster or change any gameplay type/rules.
export function getPrototypeVisualFamily(unit) {
  if (!unit || typeof unit.type !== "string") return null;
  if (unit.type === "villager") return "Unarmed";
  if (unit.type === "spearman") return unit.team === "player" ? "Sword" : "Bow";
  return null;
}

export function getUnitSpriteClip(family, moving) {
  if (!["Unarmed", "Bow", "Sword"].includes(family)) return null;
  return moving ? `WalkForward_${family}` : `Idle_${family}`;
}

export function getFacingSuffix(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    throw new TypeError("Facing direction requires finite world-space deltas.");
  }
  if (Math.hypot(dx, dy) < 1e-8) return "000";
  const angle = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
  const directionIndex = Math.round(angle / 22.5) % DIRECTIONS.length;
  return DIRECTIONS[directionIndex];
}

export function getSpriteFrameIndex(elapsedMs, fps, columns, rows) {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0
    || !Number.isFinite(fps) || fps <= 0
    || !Number.isInteger(columns) || columns <= 0
    || !Number.isInteger(rows) || rows <= 0) {
    throw new RangeError("Animation time, FPS and sprite grid dimensions must be positive.");
  }
  const frameCount = columns * rows;
  return Math.floor(elapsedMs / 1000 * fps) % frameCount;
}

export function getSpriteSourceRect(imageWidth, imageHeight, columns, rows, frameIndex) {
  if (![imageWidth, imageHeight].every(Number.isFinite)
    || imageWidth <= 0 || imageHeight <= 0
    || !Number.isInteger(columns) || columns <= 0
    || !Number.isInteger(rows) || rows <= 0
    || imageWidth % columns !== 0 || imageHeight % rows !== 0
    || !Number.isInteger(frameIndex) || frameIndex < 0 || frameIndex >= columns * rows) {
    throw new RangeError("Sprite sheet dimensions or frame index do not match the declared grid.");
  }
  const frameWidth = imageWidth / columns;
  const frameHeight = imageHeight / rows;
  return Object.freeze({
    x: (frameIndex % columns) * frameWidth,
    y: Math.floor(frameIndex / columns) * frameHeight,
    width: frameWidth,
    height: frameHeight
  });
}
