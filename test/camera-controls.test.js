import test from "node:test";
import assert from "node:assert/strict";
import { advanceCameraAtViewportEdge } from "../src/camera-controls.js";
import { worldToScreen } from "../src/terrain.js";

const VIEWPORT = { width: 1000, height: 800 };
const CAMERA = { x: 32, y: 32 };
const ZOOM = 1.15;
const MAP_SIZE = 64;

function advance(pointer, elapsedMs = 100, camera = CAMERA, zoom = ZOOM, options = {}) {
  return advanceCameraAtViewportEdge(
    camera,
    pointer,
    elapsedMs,
    VIEWPORT,
    zoom,
    MAP_SIZE,
    options
  );
}

function scenePixelMovement(cameraBefore, cameraAfter, zoom = ZOOM) {
  const before = worldToScreen(40, 40, cameraBefore, VIEWPORT, zoom);
  const after = worldToScreen(40, 40, cameraAfter, VIEWPORT, zoom);
  return {
    x: after.x - before.x,
    y: after.y - before.y,
    distance: Math.hypot(after.x - before.x, after.y - before.y)
  };
}

test("all four viewport edges scroll the map toward the pointer edge", () => {
  const middleX = VIEWPORT.width / 2;
  const middleY = VIEWPORT.height / 2;
  const left = advance({ x: 0, y: middleY });
  const right = advance({ x: VIEWPORT.width, y: middleY });
  const top = advance({ x: middleX, y: 0 });
  const bottom = advance({ x: middleX, y: VIEWPORT.height });

  assert.ok(left.x < CAMERA.x && left.y > CAMERA.y);
  assert.ok(right.x > CAMERA.x && right.y < CAMERA.y);
  assert.ok(top.x < CAMERA.x && top.y < CAMERA.y);
  assert.ok(bottom.x > CAMERA.x && bottom.y > CAMERA.y);

  assert.ok(scenePixelMovement(CAMERA, left).x > 0, "the world should move right when the pointer is at the left edge");
  assert.ok(scenePixelMovement(CAMERA, right).x < 0, "the world should move left when the pointer is at the right edge");
  assert.ok(scenePixelMovement(CAMERA, top).y > 0, "the world should move down when the pointer is at the top edge");
  assert.ok(scenePixelMovement(CAMERA, bottom).y < 0, "the world should move up when the pointer is at the bottom edge");
});

test("camera does not scroll in the middle or when the pointer is outside the viewport", () => {
  assert.deepEqual(advance({ x: middle(VIEWPORT.width), y: middle(VIEWPORT.height) }), CAMERA);
  assert.deepEqual(advance({ x: -1, y: 200 }), CAMERA);
  assert.deepEqual(advance({ x: VIEWPORT.width + 1, y: 200 }), CAMERA);
  assert.deepEqual(advance({ x: 200, y: -1 }), CAMERA);
  assert.deepEqual(advance({ x: 200, y: VIEWPORT.height + 1 }), CAMERA);
});

function middle(value) {
  return value / 2;
}

test("edge scrolling ramps smoothly with pointer distance from the edge", () => {
  const full = advance({ x: 0, y: 400 });
  const half = advance({ x: 18, y: 400 });
  const fullDistance = Math.hypot(full.x - CAMERA.x, full.y - CAMERA.y);
  const halfDistance = Math.hypot(half.x - CAMERA.x, half.y - CAMERA.y);
  assert.ok(fullDistance > 0);
  assert.ok(Math.abs(halfDistance / fullDistance - 0.5) < 1e-8);
});

test("edge scrolling is frame-time based and caps long frame pauses", () => {
  const short = advance({ x: 0, y: 400 }, 50);
  const double = advance({ x: 0, y: 400 }, 100);
  const long = advance({ x: 0, y: 400 }, 1000);
  const shortDistance = Math.hypot(short.x - CAMERA.x, short.y - CAMERA.y);
  const doubleDistance = Math.hypot(double.x - CAMERA.x, double.y - CAMERA.y);
  const longDistance = Math.hypot(long.x - CAMERA.x, long.y - CAMERA.y);

  assert.ok(Math.abs(doubleDistance / shortDistance - 2) < 1e-8);
  assert.ok(Math.abs(longDistance / doubleDistance - 1) < 1e-8);
});

test("all edge directions and corners have the same maximum screen scroll speed", () => {
  const pointers = [
    { x: 0, y: 400 },
    { x: 1000, y: 400 },
    { x: 500, y: 0 },
    { x: 500, y: 800 },
    { x: 0, y: 0 },
    { x: 1000, y: 800 }
  ];
  const movements = pointers.map((pointer) => scenePixelMovement(CAMERA, advance(pointer)).distance);

  for (const distance of movements) {
    assert.ok(Math.abs(distance - 36) < 1e-8, `expected 36px movement but received ${distance}`);
  }
});

test("edge scrolling preserves the same apparent rate when zoom changes", () => {
  const atDefaultZoom = advance({ x: 1000, y: 400 }, 100, CAMERA, 1.15);
  const zoomedIn = advance({ x: 1000, y: 400 }, 100, CAMERA, 2.0);
  const defaultPixels = scenePixelMovement(CAMERA, atDefaultZoom, 1.15).distance;
  const zoomedPixels = scenePixelMovement(CAMERA, zoomedIn, 2.0).distance;

  assert.ok(Math.abs(defaultPixels - zoomedPixels) < 1e-8);
});

test("edge scrolling stays within the playable map bounds", () => {
  const leftBoundary = advance({ x: 0, y: 400 }, 100, { x: 0, y: 32 });
  const rightBoundary = advance({ x: 1000, y: 400 }, 100, { x: MAP_SIZE, y: 32 });
  const topBoundary = advance({ x: 500, y: 0 }, 100, { x: 32, y: 0 });
  const bottomBoundary = advance({ x: 500, y: 800 }, 100, { x: 32, y: MAP_SIZE });

  for (const result of [leftBoundary, rightBoundary, topBoundary, bottomBoundary]) {
    assert.ok(result.x >= 0 && result.x <= MAP_SIZE);
    assert.ok(result.y >= 0 && result.y <= MAP_SIZE);
  }
  assert.equal(leftBoundary.x, 0);
  assert.equal(rightBoundary.x, MAP_SIZE);
  assert.equal(topBoundary.y, 0);
  assert.equal(bottomBoundary.y, MAP_SIZE);
});

test("zero elapsed time leaves the camera unchanged", () => {
  assert.deepEqual(advance({ x: 0, y: 400 }, 0), CAMERA);
});
