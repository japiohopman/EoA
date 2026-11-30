import test from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { getResourceAtlasCropPositions, getResourceAtlasLayout, getResourceAtlasMetrics } from "../src/resource-atlas.js";

test("resource atlas cells keep their exact source pixel dimensions", () => {
  const metrics = getResourceAtlasMetrics(320, 180);
  assert.deepEqual(
    { cellWidth: metrics.cellWidth, cellHeight: metrics.cellHeight },
    { cellWidth: 160, cellHeight: 60 }
  );
  assert.equal(metrics.sourceWidth, 320);
  assert.equal(metrics.sourceHeight, 180);
});

test("resource cells crop from their own atlas position and share the sixth overlay", () => {
  const metrics = getResourceAtlasMetrics(320, 180);
  assert.deepEqual(getResourceAtlasCropPositions(0, 0, metrics), {
    source: { left: 0, top: 0 },
    frame: { left: -160, top: -120 }
  });
  assert.deepEqual(getResourceAtlasCropPositions(0, 1, metrics), {
    source: { left: 0, top: -60 },
    frame: { left: -160, top: -120 }
  });
  assert.deepEqual(getResourceAtlasCropPositions(1, 0, metrics), {
    source: { left: -160, top: 0 },
    frame: { left: -160, top: -120 }
  });
  assert.deepEqual(getResourceAtlasCropPositions(1, 1, metrics), {
    source: { left: -160, top: -60 },
    frame: { left: -160, top: -120 }
  });
  assert.deepEqual(getResourceAtlasCropPositions(0, 2, metrics), {
    source: { left: 0, top: -120 },
    frame: { left: -160, top: -120 }
  });
});

test("rejects atlases that do not divide into an exact 2 by 3 grid", () => {
  assert.throws(() => getResourceAtlasMetrics(321, 180), /2 columns and 3 rows/);
  assert.throws(() => getResourceAtlasMetrics(320, 181), /2 columns and 3 rows/);
});

test("rejects a crop outside the resource atlas grid", () => {
  const metrics = getResourceAtlasMetrics(320, 180);
  assert.throws(() => getResourceAtlasCropPositions(2, 0, metrics), /inside the 2×3/);
});


test("resource atlas scales down proportionally to fit one navigation row", () => {
  const metrics = getResourceAtlasMetrics(320, 180);
  const layout = getResourceAtlasLayout(metrics, 500, 28, 5);
  assert.ok(Math.abs(layout.scale - (28 / 60)) < 1e-10);
  assert.ok(Math.abs(layout.cellWidth - (160 * 28 / 60)) < 1e-10);
  assert.equal(layout.cellHeight, 28);
  assert.ok(Math.abs(layout.atlasWidth - (320 * 28 / 60)) < 1e-10);
  assert.ok(Math.abs(layout.atlasHeight - (180 * 28 / 60)) < 1e-10);
  assert.ok(Math.abs(
    layout.cellWidth / layout.cellHeight - metrics.cellWidth / metrics.cellHeight
  ) < 1e-10);
});

test("resource atlas is never enlarged and respects the available height", () => {
  const metrics = getResourceAtlasMetrics(320, 180);
  const wide = getResourceAtlasLayout(metrics, 1200, 100, 5);
  assert.equal(wide.scale, 1);

  const short = getResourceAtlasLayout(metrics, 1200, 28, 5);
  assert.ok(Math.abs(short.scale - (28 / 60)) < 1e-10);
  assert.equal(short.cellHeight, 28);
});

test("resource atlas uses horizontal space as the limiting factor on narrow navigation", () => {
  const metrics = getResourceAtlasMetrics(320, 180);
  const layout = getResourceAtlasLayout(metrics, 250, 28, 5);
  assert.equal(layout.scale, 0.3125);
  assert.equal(layout.cellWidth * 5, 250);
});

test("background offsets scale with the complete atlas, preserving exact cell crops", () => {
  const metrics = getResourceAtlasMetrics(320, 180);
  assert.deepEqual(getResourceAtlasCropPositions(0, 1, metrics, 0.5), {
    source: { left: 0, top: -30 },
    frame: { left: -80, top: -60 }
  });
});


test("the runtime resource atlas exists at its exact case-sensitive repository path", async () => {
  await access(new URL("../public/assets/ui/resorce-ui.webp", import.meta.url));
});
