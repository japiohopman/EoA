import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { spawn } from "node:child_process";
import { createServer } from "node:net";

const cssUrl = new URL("../src/style.css", import.meta.url);
const atlasUrl = new URL("../public/assets/ui/resorce-ui.webp", import.meta.url);

test("resource atlas is referenced directly from CSS as two clipped sprite layers", async () => {
  const css = await readFile(cssUrl, "utf8");
  assert.match(css, /background-image:[\s\S]*url\("\.\.\/public\/assets\/ui\/resorce-ui\.webp"\)[\s\S]*url\("\.\.\/public\/assets\/ui\/resorce-ui\.webp"\)/);
  assert.match(css, /background-size:\s*200% 300%, 200% 300%/);
  assert.match(css, /background-position:\s*100% 100%, var\(--resource-cell-position, 0% 0%\)/);
});

test("resource slots have no padding and keep the compact 2:1 atlas proportion", async () => {
  const css = await readFile(cssUrl, "utf8");
  assert.match(css, /--resource-cell-width:\s*56\.4px/);
  assert.match(css, /--resource-cell-height:\s*28px/);
  const resourceBlock = css.match(/\.resource-item\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(resourceBlock, /padding:\s*0/);
  assert.match(resourceBlock, /overflow:\s*hidden/);
  assert.match(css, /\.resource-item strong\s*\{[\s\S]*right:\s*5px/);
});

test("the five HTML resource cells select the correct 2x3 atlas cells", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  for (const [resource, col, row] of [
    ["wood", 0, 0], ["food", 0, 1], ["gold", 0, 2], ["stone", 1, 0], ["units", 1, 1]
  ]) {
    assert.match(html, new RegExp(`data-resource="${resource}"[^>]*data-atlas-col="${col}"[^>]*data-atlas-row="${row}"`));
  }
});

test("the checked-in resource atlas exists at its exact path", async () => {
  await access(atlasUrl);
  const bytes = await readFile(atlasUrl);
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
});

test("static server serves the resource atlas at the URL used by CSS", async () => {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));

  const server = spawn(process.execPath, ["server.js"], {
    cwd: new URL("..", import.meta.url),
    env: { ...process.env, PORT: String(port) },
    stdio: "ignore"
  });
  try {
    let response;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      try {
        response = await fetch(`http://127.0.0.1:${port}/public/assets/ui/resorce-ui.webp`);
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    assert.ok(response);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /image\/webp/);
  } finally {
    server.kill();
  }
});
