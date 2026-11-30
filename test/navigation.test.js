import test from "node:test";
import assert from "node:assert/strict";
import {
  createNavigationGrid,
  createNavigationGridFromCornerMap,
  findGridPath,
  planWorldPath
} from "../src/navigation.js";

test("A* finds a deterministic route around a wall", () => {
  const blockedCells = Array.from({ length: 6 }, (_, y) => ({ x: 3, y }));
  const grid = createNavigationGrid({ width: 7, height: 7, blockedCells });
  const first = findGridPath(grid, { x: 1, y: 2 }, { x: 5, y: 2 });
  const second = findGridPath(grid, { x: 1, y: 2 }, { x: 5, y: 2 });

  assert.equal(first.found, true);
  assert.deepEqual(first, second);
  assert.ok(first.path.some((cell) => cell.y === 6));
  assert.ok(first.path.every((cell) => !(cell.x === 3 && cell.y < 6)));
});

test("A* cannot cut diagonally between two blocked orthogonal cells", () => {
  const grid = createNavigationGrid({
    width: 2,
    height: 2,
    blockedCells: [{ x: 1, y: 0 }, { x: 0, y: 1 }]
  });
  const result = findGridPath(grid, { x: 0, y: 0 }, { x: 1, y: 1 });
  assert.equal(result.found, false);
  assert.equal(result.reason, "unreachable");
});

test("A* reports blocked and out-of-bounds goals without returning partial paths", () => {
  const grid = createNavigationGrid({ width: 4, height: 4, blockedCells: [{ x: 2, y: 2 }] });
  assert.deepEqual(
    findGridPath(grid, { x: 0, y: 0 }, { x: 2, y: 2 }),
    { found: false, reason: "blocked-goal", path: [], cost: null }
  );
  assert.equal(findGridPath(grid, { x: 0, y: 0 }, { x: 4, y: 2 }).reason, "out-of-bounds");
});

test("dynamic occupied cells are avoided during path calculation", () => {
  const grid = createNavigationGrid({ width: 5, height: 5 });
  const result = findGridPath(grid, { x: 0, y: 2 }, { x: 4, y: 2 }, {
    blockedCells: [{ x: 2, y: 2 }]
  });
  assert.equal(result.found, true);
  assert.ok(result.path.every((cell) => !(cell.x === 2 && cell.y === 2)));
});

test("formation clearance offsets route every member around the same obstacle", () => {
  const grid = createNavigationGrid({ width: 8, height: 8, blockedCells: [{ x: 4, y: 4 }] });
  const offsets = [{ x: 0, y: 0 }, { x: 0, y: 1 }];
  const result = findGridPath(grid, { x: 1, y: 4 }, { x: 6, y: 4 }, {
    clearanceOffsets: offsets
  });
  assert.equal(result.found, true);
  for (const center of result.path.slice(1)) {
    for (const offset of offsets) {
      const occupied = { x: Math.round(center.x + offset.x), y: Math.round(center.y + offset.y) };
      assert.notDeepEqual(occupied, { x: 4, y: 4 });
    }
  }
});

test("corner terrain map blocks tiles with at least two water corners", () => {
  const corners = Array.from({ length: 4 }, () => Array(4).fill("grass"));
  corners[1][1] = "water";
  corners[1][2] = "water";
  corners[2][2] = "water";
  corners[2][1] = "water";
  const grid = createNavigationGridFromCornerMap(corners);
  assert.equal(grid.width, 3);
  assert.equal(grid.height, 3);
  assert.equal(grid.blocked[1 * 3 + 1], 1);
});

test("world path preserves the exact clicked destination after grid routing", () => {
  const grid = createNavigationGrid({ width: 10, height: 10 });
  const result = planWorldPath(grid, { x: 1.2, y: 1.1 }, { x: 7.25, y: 6.5 });
  assert.equal(result.found, true);
  assert.deepEqual(result.waypoints.at(-1), { x: 7.25, y: 6.5 });
  assert.ok(result.distance > 0);
});

test("grid constructors reject malformed dimensions and terrain rows", () => {
  assert.throws(() => createNavigationGrid({ width: 0, height: 4 }), /positive integers/);
  assert.throws(() => createNavigationGridFromCornerMap([["grass", "grass"], ["grass"]]), /equal lengths/);
});


test("world path rejects a formation when the exact destination offset is occupied", () => {
  const grid = createNavigationGrid({
    width: 6,
    height: 6,
    blockedCells: [{ x: 3, y: 2 }]
  });
  const result = planWorldPath(
    grid,
    { x: 1, y: 2 },
    { x: 2.49, y: 2 },
    { clearanceOffsets: [{ x: 0, y: 0 }, { x: 0.6, y: 0 }] }
  );
  assert.equal(result.found, false);
  assert.equal(result.reason, "blocked-goal");
});
