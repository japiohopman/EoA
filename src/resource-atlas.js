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

export function getResourceAtlasBackgroundPositions(col, row, metrics) {
  if (!Number.isInteger(col) || col < 0 || col > 1 || !Number.isInteger(row) || row < 0 || row > 2) {
    throw new RangeError("Resource atlas cell must be inside the 2×3 source grid.");
  }
  if (!metrics || !Number.isFinite(metrics.cellWidth) || !Number.isFinite(metrics.cellHeight)) {
    throw new TypeError("Validated resource atlas metrics are required.");
  }

  const source = `${-col * metrics.cellWidth}px ${-row * metrics.cellHeight}px`;
  const frame = `${-metrics.overlayCol * metrics.cellWidth}px ${-metrics.overlayRow * metrics.cellHeight}px`;
  return Object.freeze({ source, frame });
}
