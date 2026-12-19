import test from "node:test";
import assert from "node:assert/strict";
import { getEdgeScrollCameraDelta } from "../src/controls.js";

const viewport = { width: 1000, height: 600 };

test("edge scrolling is idle away from the screen edges", () => {
  assert.deepEqual(getEdgeScrollCameraDelta({ x: 500, y: 300 }, viewport, 1, 0.05), { x: 0, y: 0 });
});

test("each of the four edges pans the isometric world in the expected direction", () => {
  const left = getEdgeScrollCameraDelta({ x: 0, y: 300 }, viewport, 1, 0.05);
  const right = getEdgeScrollCameraDelta({ x: 1000, y: 300 }, viewport, 1, 0.05);
  const top = getEdgeScrollCameraDelta({ x: 500, y: 0 }, viewport, 1, 0.05);
  const bottom = getEdgeScrollCameraDelta({ x: 500, y: 600 }, viewport, 1, 0.05);

  assert.ok(left.x < 0 && left.y > 0, "left edge pans the map right");
  assert.ok(right.x > 0 && right.y < 0, "right edge pans the map left");
  assert.ok(top.x < 0 && top.y < 0, "top edge pans the map down");
  assert.ok(bottom.x > 0 && bottom.y > 0, "bottom edge pans the map up");
});

test("edge scroll accelerates toward the edge and supports diagonal corners", () => {
  const near = getEdgeScrollCameraDelta({ x: 22, y: 300 }, viewport, 1, 0.05);
  const atEdge = getEdgeScrollCameraDelta({ x: 0, y: 300 }, viewport, 1, 0.05);
  const corner = getEdgeScrollCameraDelta({ x: 0, y: 0 }, viewport, 1, 0.05);
  assert.ok(Math.hypot(atEdge.x, atEdge.y) > Math.hypot(near.x, near.y));
  assert.ok(corner.x < 0 && corner.y < 0);
});

test("edge scroll scales with zoom and elapsed time, and ignores pointers outside the viewport", () => {
  const oneFrame = getEdgeScrollCameraDelta({ x: 0, y: 300 }, viewport, 1, 0.05);
  const twoFrames = getEdgeScrollCameraDelta({ x: 0, y: 300 }, viewport, 1, 0.1);
  const zoomed = getEdgeScrollCameraDelta({ x: 0, y: 300 }, viewport, 2, 0.05);
  assert.ok(Math.abs(twoFrames.x) > Math.abs(oneFrame.x));
  assert.ok(Math.abs(zoomed.x) < Math.abs(oneFrame.x));
  assert.deepEqual(getEdgeScrollCameraDelta({ x: -1, y: 300 }, viewport, 1, 0.05), { x: 0, y: 0 });
});
