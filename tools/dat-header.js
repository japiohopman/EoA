import { readFile } from "node:fs/promises";

export function analyzeDat(buffer) {
  const frequencies = new Array(256).fill(0);
  for (const byte of buffer) frequencies[byte]++;

  let entropy = 0;
  for (const count of frequencies) {
    if (count === 0) continue;
    const probability = count / buffer.length;
    entropy -= probability * Math.log2(probability);
  }

  const printableRuns = [];
  let run = "";
  for (const byte of buffer.subarray(0, Math.min(buffer.length, 65536))) {
    if (byte >= 32 && byte <= 126) {
      run += String.fromCharCode(byte);
      if (run.length > 0 && run.length % 128 === 0) {
        printableRuns.push(run);
        run = "";
      }
    } else if (run.length >= 5) {
      printableRuns.push(run);
      run = "";
    } else {
      run = "";
    }
  }
  if (run.length >= 5) printableRuns.push(run);

  const knownMarkers = ["1.00", "tribe", "Empires", "Age", "villager", "castle"]
    .filter((marker) => buffer.includes(Buffer.from(marker, "latin1")));

  return {
    size: buffer.length,
    prefixHex: buffer.subarray(0, 128).toString("hex"),
    entropy,
    knownMarkers,
    printableRuns: printableRuns.slice(0, 20),
    interpretation: "unknown-encoded-or-binary"
  };
}

const inputPath = process.argv[2];
if (inputPath) {
  const buffer = await readFile(inputPath);
  console.log(JSON.stringify(analyzeDat(buffer), null, 2));
}
