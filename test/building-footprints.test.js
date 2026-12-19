import test from "node:test";
import assert from "node:assert/strict";
import {
  BUILDING_FOOTPRINTS,
  getBuildingFootprint,
  getBuildingFootprintTiles,
  getBuildingFootprintPerimeterTiles
} from "../src/building-footprints.js";

test("first-match buildings have explicit logical tile footprints", () => {
  assert.deepEqual(BUILDING_FOOTPRINTS, {
    "town-center": { width: 4, height: 4 },
    house: { width: 2, height: 2 },
    "mining-camp": { width: 2, height: 2 },
    barracks: { width: 3, height: 3 }
  });
  assert.deepEqual(getBuildingFootprint("house"), { width: 2, height: 2 });
  assert.deepEqual(getBuildingFootprint("barracks"), { width: 3, height: 3 });
});

test("footprint cells are centred consistently around the building anchor", () => {
  assert.deepEqual(getBuildingFootprintTiles("house", 10, 10), [
    { x: 9, y: 9 }, { x: 10, y: 9 },
    { x: 9, y: 10 }, { x: 10, y: 10 }
  ]);
  assert.equal(getBuildingFootprintTiles("barracks", 10, 10).length, 9);
  assert.equal(getBuildingFootprintTiles("town-center", 10, 10).length, 16);
  assert.deepEqual(getBuildingFootprintTiles("house", 0, 0), [
    { x: -1, y: -1 }, { x: 0, y: -1 },
    { x: -1, y: 0 }, { x: 0, y: 0 }
  ]);
});

test("construction workers can approach every side of a multi-tile footprint", () => {
  const perimeter = getBuildingFootprintPerimeterTiles("house", 10, 10);
  assert.equal(perimeter.length, 12);
  for (const tile of perimeter) {
    assert.ok(!getBuildingFootprintTiles("house", 10, 10)
      .some((cell) => cell.x === tile.x && cell.y === tile.y));
  }
  assert.ok(perimeter.some((tile) => tile.x === 8 && tile.y === 9));
  assert.ok(perimeter.some((tile) => tile.x === 11 && tile.y === 10));
});

test("footprint geometry rejects invalid definitions and fractional anchors", () => {
  assert.throws(() => getBuildingFootprint("custom", { width: 1.5, height: 2 }), /Invalid building footprint/);
  assert.deepEqual(getBuildingFootprintTiles("house", 2.5, 3), []);
});
