export function getZoomKeyboardAction(key, code = "") {
  if (key === "+" || key === "=" || code === "NumpadAdd") return "in";
  if (key === "-" || key === "_" || code === "NumpadSubtract") return "out";
  if (key === "0" || code === "Numpad0") return "reset";
  return null;
}

/**
 * Convert cursor pressure at the world viewport edges into an isometric
 * camera delta. Camera movement accelerates smoothly toward the outer edge.
 * Returned values are world-tile deltas for the camera centre.
 */
export function getEdgeScrollCameraDelta(
  pointer,
  viewport,
  zoom,
  elapsedSeconds,
  { edgeSize = 44, maxScreenSpeed = 540 } = {}
) {
  const zero = { x: 0, y: 0 };
  if (!pointer || !viewport
    || !Number.isFinite(pointer.x) || !Number.isFinite(pointer.y)
    || !Number.isFinite(viewport.width) || !Number.isFinite(viewport.height)
    || viewport.width <= 0 || viewport.height <= 0
    || !Number.isFinite(zoom) || zoom <= 0
    || !Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0
    || !Number.isFinite(edgeSize) || edgeSize <= 0
    || !Number.isFinite(maxScreenSpeed) || maxScreenSpeed <= 0) return zero;

  if (pointer.x < 0 || pointer.y < 0
    || pointer.x > viewport.width || pointer.y > viewport.height) return zero;

  const edgeStrength = (position, size) => {
    const margin = Math.min(edgeSize, size / 3);
    if (position < margin) return -(((margin - position) / margin) ** 2);
    if (position > size - margin) return ((position - (size - margin)) / margin) ** 2;
    return 0;
  };

  const horizontal = edgeStrength(pointer.x, viewport.width);
  const vertical = edgeStrength(pointer.y, viewport.height);
  if (horizontal === 0 && vertical === 0) return zero;

  // Normalize corner movement so diagonal scrolling is not faster than a single edge.
  const edgeMagnitude = Math.hypot(horizontal, vertical);
  const edgeIntensity = Math.min(1, edgeMagnitude);
  const edgeScale = edgeIntensity / edgeMagnitude;

  // A left-edge cursor moves the map right on screen, and vice versa.
  const screenShiftX = -horizontal * edgeScale * maxScreenSpeed * elapsedSeconds;
  const screenShiftY = -vertical * edgeScale * maxScreenSpeed * elapsedSeconds;
  const isoX = screenShiftX / (32 * zoom);
  const isoY = screenShiftY / (16 * zoom);

  return {
    x: -(isoX + isoY) / 2,
    y: (isoX - isoY) / 2
  };
}
