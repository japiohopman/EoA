import test from "node:test";
import assert from "node:assert/strict";
import {
  createSelectionRect,
  isPointInsideSelectionRect,
  selectOwnedUnitsInRect
} from "../src/selection.js";
import { getZoomKeyboardAction } from "../src/controls.js";

test("selection rectangle normalises a drag in any direction", () => {
  assert.deepEqual(
    createSelectionRect({ x: 90, y: 80 }, { x: 20, y: 15 }),
    { left: 20, top: 15, right: 90, bottom: 80, width: 70, height: 65 }
  );
});

test("rectangle edges are inclusive", () => {
  const rect = createSelectionRect({ x: 10, y: 20 }, { x: 50, y: 60 });
  assert.equal(isPointInsideSelectionRect({ x: 10, y: 20 }, rect), true);
  assert.equal(isPointInsideSelectionRect({ x: 51, y: 60 }, rect), false);
});

test("drag selection selects every owned unit inside the screen rectangle, not enemy units", () => {
  const units = [
    { id: 1, team: "player", x: 10, y: 10 },
    { id: 2, team: "player", x: 20, y: 20 },
    { id: 3, team: "player", x: 80, y: 80 },
    { id: 4, team: "enemy", x: 25, y: 25 }
  ];
  const rect = createSelectionRect({ x: 0, y: 0 }, { x: 50, y: 50 });

  const selected = selectOwnedUnitsInRect(units, rect, (unit) => ({ x: unit.x, y: unit.y }));
  assert.deepEqual(selected, [1, 2]);
});

test("keyboard zoom supports plus, minus, numpad and reset", () => {
  assert.equal(getZoomKeyboardAction("+"), "in");
  assert.equal(getZoomKeyboardAction("=", "Equal"), "in");
  assert.equal(getZoomKeyboardAction("", "NumpadAdd"), "in");
  assert.equal(getZoomKeyboardAction("-"), "out");
  assert.equal(getZoomKeyboardAction("", "NumpadSubtract"), "out");
  assert.equal(getZoomKeyboardAction("0"), "reset");
  assert.equal(getZoomKeyboardAction("a"), null);
});
