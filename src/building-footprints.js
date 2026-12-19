/**
 * Logical tile footprints for structures in the first playable EoA match.
 * Entity x/y coordinates remain the centre anchor used by the isometric renderer.
 * Even-sized footprints span the same number of cells to either side of that anchor.
 */
export const BUILDING_FOOTPRINTS = Object.freeze({
  "town-center": Object.freeze({ width: 4, height: 4 }),
  house: Object.freeze({ width: 2, height: 2 }),
  "mining-camp": Object.freeze({ width: 2, height: 2 }),
  barracks: Object.freeze({ width: 3, height: 3 })
});

export function getBuildingFootprint(type, override = null) {
  const footprint = override ?? BUILDING_FOOTPRINTS[type] ?? { width: 1, height: 1 };
  if (!Number.isSafeInteger(footprint.width) || footprint.width < 1
    || !Number.isSafeInteger(footprint.height) || footprint.height < 1) {
    throw new RangeError(`Invalid building footprint for "${type}".`);
  }
  return footprint;
}

export function getBuildingFootprintTiles(type, x, y, override = null) {
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return [];
  const { width, height } = getBuildingFootprint(type, override);
  const left = x - Math.floor(width / 2);
  const top = y - Math.floor(height / 2);
  return Array.from({ length: height }, (_, row) =>
    Array.from({ length: width }, (_, col) => ({ x: left + col, y: top + row }))
  ).flat();
}

export function getBuildingFootprintPerimeterTiles(type, x, y, override = null) {
  const footprint = getBuildingFootprintTiles(type, x, y, override);
  const occupied = new Set(footprint.map(({ x: col, y: row }) => `${col},${row}`));
  const perimeter = new Map();
  for (const tile of footprint) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const x = tile.x + dx;
        const y = tile.y + dy;
        const key = `${x},${y}`;
        if (!occupied.has(key)) perimeter.set(key, { x, y });
      }
    }
  }
  return [...perimeter.values()].sort((a, b) => a.y - b.y || a.x - b.x);
}
