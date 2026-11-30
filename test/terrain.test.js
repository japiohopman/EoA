import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTerrainCells,
  createDemoCornerMap,
  maskForCorners,
  miniMapToWorld,
  resolveTerrainTile,
  screenToWorld,
  worldToMiniMap,
  worldToScreen
} from "../src/terrain.js";

const manifest = {
  size_192: {
    tiles: {
      grass: ["grass.png", "grass-variant.png"],
      dirt: ["dirt.png"],
      water: ["water.png"]
    },
    transitions: {
      "grass__dirt": Array.from({ length: 16 }, (_, index) => `grass-dirt-${String(index).padStart(2, "0")}.png`),
      "grass__water": Array.from({ length: 16 }, (_, index) => `grass-water-${String(index).padStart(2, "0")}.png`)
    }
  }
};

test("corner mask uses NW, NE, SE, SW bit weights", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((mask) => {
      const corners = [8, 4, 2, 1].map((bit) => (mask & bit) ? "dirt" : "grass");
      return maskForCorners(corners, "grass", "dirt");
    }),
    Array.from({ length: 16 }, (_, index) => index)
  );
});

test("resolves all 16 masks to the matching manifest file", () => {
  for (let mask = 0; mask < 16; mask += 1) {
    const corners = [8, 4, 2, 1].map((bit) => (mask & bit) ? "dirt" : "grass");
    const cornerMap = [corners.slice(0, 2), corners.slice(3, 1, -1)];
    const cell = [
      [corners[0], corners[1]],
      [corners[3], corners[2]]
    ];
    const result = resolveTerrainTile(manifest, cell, 0, 0);
    assert.equal(result.mask, mask);
    assert.equal(result.file, `grass-dirt-${String(mask).padStart(2, "0")}.png`);
    void cornerMap;
  }
});

test("demo map uses only supported two-terrain transitions", () => {
  const size = 28;
  const corners = createDemoCornerMap(size);
  const cells = buildTerrainCells({
    size_192: {
      tiles: { grass: manifest.size_192.tiles.grass, dirt: ["dirt.png"], water: ["water.png"] },
      transitions: {
        ...manifest.size_192.transitions
      }
    }
  }, corners, size);
  assert.equal(cells.length, size * size);
  assert.ok(cells.some((cell) => cell.kind === "transition" && cell.terrainA === "grass" && cell.terrainB === "dirt"));
  assert.ok(cells.some((cell) => cell.kind === "transition" && cell.terrainA === "grass" && cell.terrainB === "water"));
});

test("isometric world projection round-trips", () => {
  const camera = { x: 14, y: 14 };
  const viewport = { width: 1280, height: 480 };
  const original = { x: 8.25, y: 19.5 };
  const screen = worldToScreen(original.x, original.y, camera, viewport, 0.62);
  const world = screenToWorld(screen.x, screen.y, camera, viewport, 0.62);
  assert.ok(Math.abs(world.x - original.x) < 1e-10);
  assert.ok(Math.abs(world.y - original.y) < 1e-10);
});

test("minimap projection round-trips", () => {
  const viewport = { left: 9, top: 7, width: 240, height: 120 };
  const point = worldToMiniMap(7.5, 18.25, 28, viewport);
  const world = miniMapToWorld(point.x, point.y, 28, viewport);
  assert.ok(Math.abs(world.x - 7.5) < 1e-10);
  assert.ok(Math.abs(world.y - 18.25) < 1e-10);
});
