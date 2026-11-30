export function getResourceAtlasMetrics(naturalWidth, naturalHeight) {
  if (!Number.isInteger(naturalWidth) || !Number.isInteger(naturalHeight) || naturalWidth <= 0 || naturalHeight <= 0) {
    throw new TypeError("Resource atlas dimensions must be positive integers.");
  }
  if (naturalWidth % 2 !== 0 || naturalHeight % 3 !== 0) {
    throw new RangeError("Resource atlas must divide evenly into 2 columns and 3 rows.");
  }

  return Object.freeze({
    sourceWidth: naturalWidth,
    sourceHeight: naturalHeight,
    cellWidth: naturalWidth / 2,
    cellHeight: naturalHeight / 3,
    overlayCol: 1,
    overlayRow: 2
  });
}

export function getResourceAtlasLayout(metrics, availableWidth, maxHeight, itemCount = 5) {
  if (!metrics || !Number.isFinite(metrics.cellWidth) || !Number.isFinite(metrics.cellHeight)
    || metrics.cellWidth <= 0 || metrics.cellHeight <= 0) {
    throw new TypeError("Validated resource atlas metrics are required.");
  }
  if (!Number.isFinite(availableWidth) || availableWidth <= 0
    || !Number.isFinite(maxHeight) || maxHeight <= 0
    || !Number.isInteger(itemCount) || itemCount <= 0) {
    throw new RangeError("Available dimensions and item count must be positive.");
  }

  const widthScale = availableWidth / (metrics.cellWidth * itemCount);
  const heightScale = maxHeight / metrics.cellHeight;
  const scale = Math.min(1, widthScale, heightScale);

  return Object.freeze({
    scale,
    cellWidth: metrics.cellWidth * scale,
    cellHeight: metrics.cellHeight * scale,
    atlasWidth: metrics.sourceWidth * scale,
    atlasHeight: metrics.sourceHeight * scale,
    itemCount
  });
}

export function getResourceAtlasCropPositions(col, row, metrics, scale = 1) {
  if (!Number.isInteger(col) || col < 0 || col > 1 || !Number.isInteger(row) || row < 0 || row > 2) {
    throw new RangeError("Resource atlas cell must be inside the 2×3 source grid.");
  }
  if (!metrics || !Number.isFinite(metrics.cellWidth) || !Number.isFinite(metrics.cellHeight)) {
    throw new TypeError("Validated resource atlas metrics are required.");
  }
  if (!Number.isFinite(scale) || scale <= 0 || scale > 1) {
    throw new RangeError("Resource atlas scale must be greater than zero and at most one.");
  }

  const offset = (index, cellSize) => index === 0 ? 0 : -index * cellSize * scale;

  return Object.freeze({
    source: Object.freeze({
      left: offset(col, metrics.cellWidth),
      top: offset(row, metrics.cellHeight)
    }),
    frame: Object.freeze({
      left: offset(metrics.overlayCol, metrics.cellWidth),
      top: offset(metrics.overlayRow, metrics.cellHeight)
    })
  });
}
