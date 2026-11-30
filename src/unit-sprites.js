const DIRECTIONS = Object.freeze([
  "000", "022", "045", "067", "090", "112", "135", "157",
  "180", "202", "225", "247", "270", "292", "315", "337"
]);

// Render-only stand-ins for the legacy prototype entities. This mapping does
// not define the 0.1 roster or change any gameplay type/rules.
export function getPrototypeVisualFamily(unit) {
  if (!unit || typeof unit.type !== "string") return null;
  if (["Unarmed", "Bow", "Sword"].includes(unit.prototypeVisualFamily)) {
    return unit.prototypeVisualFamily;
  }
  if (unit.type === "villager") return "Unarmed";
  if (unit.type === "spearman") return unit.team === "player" ? "Sword" : "Bow";
  return null;
}

export function getUnitSpriteClip(family, activity) {
  if (!["Unarmed", "Bow", "Sword"].includes(family)) return null;
  const state = typeof activity === "boolean" ? (activity ? "Moving" : "Idle") : activity;
  if (state === "Moving") return `WalkForward_${family}`;
  if (state === "Attacking" && family !== "Unarmed") return `Attack_${family}`;
  if (state === "Dying") return `Death_${family}`;
  if (state === "Idle" || state === "Gathering") return `Idle_${family}`;
  return null;
}

export function getSpriteSheetLayout(clip) {
  if (typeof clip !== "string") return null;
  if (clip.startsWith("Idle_")) return Object.freeze({ columns: 4, rows: 4, looping: true });
  if (clip.startsWith("WalkForward_")) return Object.freeze({ columns: 6, rows: 4, looping: true });
  if (clip.startsWith("Attack_")) return Object.freeze({ columns: 6, rows: 4, looping: false });
  if (clip.startsWith("Death_")) return Object.freeze({ columns: 6, rows: 5, looping: false });
  return null;
}

// Walk clips use a slightly faster playback rate than idle and one-shot combat clips.
export function getSpriteAnimationFps(clip) {
  if (typeof clip !== "string") return null;
  return clip.startsWith("WalkForward_") ? 16 : 12;
}

export function getFacingSuffix(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    throw new TypeError("Facing direction requires finite screen-space deltas.");
  }
  if (Math.hypot(dx, dy) < 1e-8) return "000";
  const angle = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
  const directionIndex = Math.round(angle / 22.5) % DIRECTIONS.length;
  return DIRECTIONS[directionIndex];
}

// Convert logical map movement into the screen-space vector produced by the
// 2:1 isometric projection before selecting one of the 16 directional sheets.
export function getIsometricFacingSuffix(worldDx, worldDy) {
  if (!Number.isFinite(worldDx) || !Number.isFinite(worldDy)) {
    throw new TypeError("Isometric facing requires finite world-space deltas.");
  }
  const screenDx = worldDx - worldDy;
  const screenDy = (worldDx + worldDy) * 0.5;
  return getFacingSuffix(screenDx, screenDy);
}

export function getSpriteFrameIndex(elapsedMs, fps, columns, rows, looping = true) {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0
    || !Number.isFinite(fps) || fps <= 0
    || !Number.isInteger(columns) || columns <= 0
    || !Number.isInteger(rows) || rows <= 0) {
    throw new RangeError("Animation time, FPS and sprite grid dimensions must be positive.");
  }
  if (typeof looping !== "boolean") throw new TypeError("Looping must be a boolean.");
  const frameCount = columns * rows;
  const frame = Math.floor(elapsedMs / 1000 * fps);
  return looping ? frame % frameCount : Math.min(frameCount - 1, frame);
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
