import test from "node:test";
import assert from "node:assert/strict";
import { inventoryDrs } from "../tools/drs-inventory.js";

test("rejects a DRS container shorter than its header", () => {
  assert.throws(() => inventoryDrs(Buffer.alloc(32)), /too short/);
});

test("reads copyright, version and table metadata", () => {
  const buffer = Buffer.alloc(88);
  const copyright = "Copyright (c) 1997 Ensemble Studios.";
  Buffer.from(copyright).copy(buffer, 0);
  buffer.write("1.00", 40, "ascii");
  buffer.write("tribe", 44, "ascii");
  buffer.writeUInt32LE(1, 56);
  buffer.writeUInt32LE(652, 60);
  Buffer.from("anib").copy(buffer, 64);
  buffer.writeUInt32LE(76, 68);
  buffer.writeUInt32LE(1, 72);
  buffer.writeInt32LE(48, 76);
  buffer.writeUInt32LE(54000, 80);
  buffer.writeUInt32LE(652, 84);

  const inventory = inventoryDrs(buffer);
  assert.equal(inventory.copyright, copyright);
  assert.equal(inventory.version, "1.00");
  assert.equal(inventory.format, "tribe");
  assert.equal(inventory.tableCount, 1);
  assert.equal(inventory.tables[0].extension, "anib");
  assert.equal(inventory.tables[0].parsedEntryCount, 1);
  assert.equal(inventory.tables[0].entries[0].id, 48);
  assert.equal(inventory.tables[0].entries[0].size, 54000);
});
