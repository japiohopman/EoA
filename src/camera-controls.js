import { ISO_TILE } from "./terrain.js";

export const CAMERA_EDGE_SCROLL_DEFAULTS = Object.freeze({
  edgeSizePx: 44,
  speedPxPerSecond: 540,
  maxFrameDeltaMs: 50
});

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function validatePositiveOption(value, name) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number.`);
  }
}

/**
 * Move the world camera while the pointer is held near a game-viewport edge.
 * The scroll rate is defined in screen pixels/second, then converted through
 * the isometric projection so all four edges feel equally fast at any zoom.
 *
 * The pointer must be inside the actual game canvas; coordinates over the HUD
 * or outside the viewport never trigger scrolling.
 */
export function advanceCameraAtViewportEdge(
  camera,
  pointer,
  elapsedMs,
  viewport,
  zoom,
  mapSize,
  options = {}
) {
  if (!camera || !Number.isFinite(camera.x) || !Number.isFinite(camera.y)) {
    throw new TypeError("Camera position must contain finite x/y coordinates.");
  }
  if (!viewport || !Number.isFinite(viewport.width) || !Number.isFinite(viewport.height)
    || viewport.width <= 0 || viewport.height <= 0) {
    throw new RangeError("Camera viewport must have positive finite dimensions.");
  }
  validatePositiveOption(zoom, "Camera zoom");
  validatePositiveOption(mapSize, "Map size");
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    throw new RangeError("Elapsed frame time must be a non-negative finite number.");
  }

  const edgeSizePx = options.edgeSizePx ?? CAMERA_EDGE_SCROLL_DEFAULTS.edgeSizePx;
  const speedPxPerSecond = options.speedPxPerSecond ?? CAMERA_EDGE_SCROLL_DEFAULTS.speedPxPerSecond;
  const maxFrameDeltaMs = options.maxFrameDeltaMs ?? CAMERA_EDGE_SCROLL_DEFAULTS.maxFrameDeltaMs;
  validatePositiveOption(edgeSizePx, "Edge scroll activation size");
  validatePositiveOption(speedPxPerSecond, "Edge scroll speed");
  validatePositiveOption(maxFrameDeltaMs, "Maximum camera frame delta");

  if (!pointer || !Number.isFinite(pointer.x) || !Number.isFinite(pointer.y)
    || pointer.x < 0 || pointer.y < 0
    || pointer.x > viewport.width || pointer.y > viewport.height
    || elapsedMs === 0) {
    return { x: camera.x, y: camera.y };
  }

  const activeBand = Math.min(edgeSizePx, viewport.width / 2, viewport.height / 2);
  const horizontal = pointer.x < activeBand
    ? -(((activeBand - pointer.x) / activeBand) ** 2)
    : pointer.x > viewport.width - activeBand
      ? (((pointer.x - (viewport.width - activeBand)) / activeBand) ** 2)
      : 0;
  const vertical = pointer.y < activeBand
    ? -(((activeBand - pointer.y) / activeBand) ** 2)
    : pointer.y > viewport.height - activeBand
      ? (((pointer.y - (viewport.height - activeBand)) / activeBand) ** 2)
      : 0;

  const edgeMagnitude = Math.hypot(horizontal, vertical);
  if (edgeMagnitude <= 1e-10) return { x: camera.x, y: camera.y };

  // Normalize corner movement so diagonal scrolling is not faster than edge scrolling.
  const intensity = Math.min(1, edgeMagnitude);
  const screenX = (horizontal / edgeMagnitude) * intensity;
  const screenY = (vertical / edgeMagnitude) * intensity;
  const deltaSeconds = Math.min(elapsedMs, maxFrameDeltaMs) / 1000;
  const screenDeltaX = screenX * speedPxPerSecond * deltaSeconds;
  const screenDeltaY = screenY * speedPxPerSecond * deltaSeconds;

  // Invert the isometric screen projection to move the camera in world space.
  const isoDeltaX = screenDeltaX / ((ISO_TILE.width / 2) * zoom);
  const isoDeltaY = screenDeltaY / ((ISO_TILE.height / 2) * zoom);
  const worldDeltaX = (isoDeltaX + isoDeltaY) / 2;
  const worldDeltaY = (isoDeltaY - isoDeltaX) / 2;

  return {
    x: clamp(camera.x + worldDeltaX, 0, mapSize),
    y: clamp(camera.y + worldDeltaY, 0, mapSize)
  };
}
