import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE_ROOT = fileURLToPath(new URL("../src/", import.meta.url));

async function collectJavaScriptFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectJavaScriptFiles(fullPath));
    else if (entry.isFile() && entry.name.endsWith(".js")) files.push(fullPath);
  }
  return files;
}

test("runtime unit activity and lifecycle fields are only assigned by the state-transition module", async () => {
  const files = await collectJavaScriptFiles(SOURCE_ROOT);
  const violations = [];

  for (const file of files) {
    if (relative(SOURCE_ROOT, file) === join("core", "model", "state-machines.js")) continue;
    const source = await readFile(file, "utf8");
    const assignment = /\b[A-Za-z_$][\w$]*\.(?:lifeState|activity)\s*=(?!=|>)/g;
    for (const match of source.matchAll(assignment)) {
      const line = source.slice(0, match.index).split("\n").length;
      violations.push(`${relative(SOURCE_ROOT, file)}:${line}`);
    }
  }

  assert.deepEqual(violations, [], "Use transitionUnitLifeState / transitionUnitActivity instead of direct unit-state writes.");
});
