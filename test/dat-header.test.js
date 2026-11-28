import test from "node:test";
import assert from "node:assert/strict";
import { analyzeDat } from "../tools/dat-header.js";

test("reports a short binary container without claiming a format", () => {
  const buffer = Buffer.from([0xec, 0xbd, 0x07, 0x78, 0xff, 0x00]);
  const analysis = analyzeDat(buffer);
  assert.equal(analysis.size, 6);
  assert.equal(analysis.interpretation, "unknown-encoded-or-binary");
  assert.equal(analysis.entropy > 0, true);
});
