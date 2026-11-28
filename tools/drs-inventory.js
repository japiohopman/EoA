import { readFile } from "node:fs/promises";

function ascii(buffer, offset, length) {
  return buffer.toString("latin1", offset, offset + length).replace(/\0+$/, "");
}

export function inventoryDrs(buffer) {
  if (buffer.length < 48) {
    throw new Error("DRS file is too short");
  }

  const copyright = ascii(buffer, 0, 40);
  const version = ascii(buffer, 40, 4);
  const format = ascii(buffer, 44, 12);
  const tableCountOffset = 56;
  const tableCount = buffer.length >= tableCountOffset + 4
    ? buffer.readUInt32LE(tableCountOffset)
    : null;
  const tables = [];

  for (let index = 0; index < (tableCount ?? 0); index++) {
    const descriptorOffset = 64 + index * 12;
    if (descriptorOffset + 12 > buffer.length) break;
    const extension = ascii(buffer, descriptorOffset, 4);
    const entriesOffset = buffer.readUInt32LE(descriptorOffset + 4);
    const entryCount = buffer.readUInt32LE(descriptorOffset + 8);
    const entries = [];

    for (let entryIndex = 0; entryIndex < entryCount; entryIndex++) {
      const entryOffset = entriesOffset + entryIndex * 12;
      if (entryOffset + 12 > buffer.length) break;
      const id = buffer.readInt32LE(entryOffset);
      const size = buffer.readUInt32LE(entryOffset + 4);
      const payloadOffset = buffer.readUInt32LE(entryOffset + 8);
      entries.push({ id, size, payloadOffset });
    }

    tables.push({
      descriptorOffset,
      extension,
      entriesOffset,
      entryCount,
      parsedEntryCount: entries.length,
      entries,
      interpretation: "12-byte-record-table"
    });
  }

  return {
    copyright,
    version,
    format,
    tableCount,
    tables,
    payloadInventory: null
  };
}

const inputPath = process.argv[2];
if (inputPath) {
  const buffer = await readFile(inputPath);
  console.log(JSON.stringify(inventoryDrs(buffer), null, 2));
}
