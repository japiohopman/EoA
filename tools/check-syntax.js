import { readdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const roots = ["server.js", "src", "test", "tools", "scripts"];
const javascriptFiles = [];

async function collect(path) {
  let entries;
  try {
    entries = await readdir(path, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }

  for (const entry of entries) {
    const fullPath = join(path, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && !entry.name.startsWith(".")) await collect(fullPath);
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      javascriptFiles.push(fullPath);
    }
  }
}

for (const item of roots) {
  const fullPath = join(root, item);
  if (item.endsWith(".js")) javascriptFiles.push(fullPath);
  else await collect(fullPath);
}

javascriptFiles.sort();
for (const file of javascriptFiles) {
  execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
}

process.stdout.write(`Syntax check passed for ${javascriptFiles.length} JavaScript files.\n`);
