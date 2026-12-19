import test from "node:test";
import assert from "node:assert/strict";
import { getBuildingConstructionVisual } from "../src/building-visuals.js";

test("construction starts with a foundation and reveals walls before the roof", () => {
  const foundation = getBuildingConstructionVisual(0);
  assert.equal(foundation.foundation, true);
  assert.equal(foundation.wallProgress, 0);
  assert.equal(foundation.doorwayProgress, 0);
  assert.equal(foundation.roofProgress, 0);
  assert.equal(foundation.scaffolding, true);

  const walls = getBuildingConstructionVisual(0.5);
  assert.ok(walls.wallProgress > 0);
  assert.equal(walls.roofProgress, 0);
  assert.equal(walls.scaffolding, true);

  const roof = getBuildingConstructionVisual(0.85);
  assert.equal(roof.wallProgress, 1);
  assert.ok(roof.roofProgress > 0);
  assert.ok(roof.roofProgress < 1);

  const complete = getBuildingConstructionVisual(1);
  assert.equal(complete.wallProgress, 1);
  assert.equal(complete.doorwayProgress, 1);
  assert.equal(complete.roofProgress, 1);
  assert.equal(complete.scaffolding, false);
});

test("construction visuals reject invalid simulation progress", () => {
  assert.throws(() => getBuildingConstructionVisual(-0.1), /between 0 and 1/);
  assert.throws(() => getBuildingConstructionVisual(1.1), /between 0 and 1/);
  assert.throws(() => getBuildingConstructionVisual(Number.NaN), /between 0 and 1/);
});
