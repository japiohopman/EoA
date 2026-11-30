import test from "node:test";
import assert from "node:assert/strict";
import { getResourceAtlasBackgroundPositions, getResourceAtlasMetrics } from "../src/resource-atlas.js";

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
  assert.deepEqual(getResourceAtlasBackgroundPositions(0, 0, metrics), {
    source: "0px 0px",
    frame: "-160px -120px"
  });
  assert.deepEqual(getResourceAtlasBackgroundPositions(0, 1, metrics), {
    source: "0px -60px",
    frame: "-160px -120px"
  });
  assert.deepEqual(getResourceAtlasBackgroundPositions(1, 0, metrics), {
    source: "-160px 0px",
    frame: "-160px -120px"
  });
  assert.deepEqual(getResourceAtlasBackgroundPositions(1, 1, metrics), {
    source: "-160px -60px",
    frame: "-160px -120px"
  });
  assert.deepEqual(getResourceAtlasBackgroundPositions(0, 2, metrics), {
    source: "0px -120px",
    frame: "-160px -120px"
  });
});

test("rejects atlases that do not divide into an exact 2 by 3 grid", () => {
  assert.throws(() => getResourceAtlasMetrics(321, 180), /2 columns and 3 rows/);
  assert.throws(() => getResourceAtlasMetrics(320, 181), /2 columns and 3 rows/);
});

test("rejects a crop outside the resource atlas grid", () => {
  const metrics = getResourceAtlasMetrics(320, 180);
  assert.throws(() => getResourceAtlasBackgroundPositions(2, 0, metrics), /inside the 2×3/);
});
