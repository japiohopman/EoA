import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { getResourceAtlasDrawRects,getResourceAtlasLayout,getResourceAtlasMetrics } from "../src/resource-atlas.js";

test("resource atlas cells use the exact 2x3 source dimensions",()=>{
 const metrics=getResourceAtlasMetrics(1024,762);
 assert.deepEqual({cellWidth:metrics.cellWidth,cellHeight:metrics.cellHeight},{cellWidth:512,cellHeight:254});
});
test("each resource uses its correct atlas cell and the shared sixth frame cell",()=>{
 const metrics=getResourceAtlasMetrics(1024,762);
 for(const [col,row] of [[0,0],[0,1],[0,2],[1,0],[1,1]]){
  const rects=getResourceAtlasDrawRects(col,row,metrics);
  assert.deepEqual(rects.resource,{x:col*512,y:row*254,width:512,height:254});
  assert.deepEqual(rects.frame,{x:512,y:508,width:512,height:254});
 }
});
test("rejects atlases that do not divide into an exact 2 by 3 grid",()=>{
 assert.throws(()=>getResourceAtlasMetrics(1025,762),/2 columns and 3 rows/);
 assert.throws(()=>getResourceAtlasMetrics(1024,763),/2 columns and 3 rows/);
});
test("rejects a crop outside the resource atlas grid",()=>{
 const metrics=getResourceAtlasMetrics(1024,762);
 assert.throws(()=>getResourceAtlasDrawRects(2,0,metrics),/inside the 2×3/);
});
test("resource atlas scales down proportionally to fit one compact navigation row",()=>{
 const metrics=getResourceAtlasMetrics(1024,762);
 const layout=getResourceAtlasLayout(metrics,500,28,5);
 assert.equal(layout.cellHeight,28);
 assert.ok(Math.abs(layout.cellWidth/layout.cellHeight-512/254)<1e-10);
 assert.equal(layout.cellWidth*5,layout.atlasWidth/2*5);
});
test("resource atlas is never enlarged and respects available width and height",()=>{
 const metrics=getResourceAtlasMetrics(1024,762);
 assert.equal(getResourceAtlasLayout(metrics,5000,1000,5).scale,1);
 const narrow=getResourceAtlasLayout(metrics,250,28,5);
 assert.ok(Math.abs(narrow.cellWidth*5-250)<1e-10);
 assert.ok(narrow.cellHeight<=28);
});
test("the runtime resource atlas exists at its exact case-sensitive repository path",async()=>{
 await access(new URL("../public/assets/ui/resorce-ui.webp",import.meta.url));
});

test("the checked-in WebP atlas is exactly 1024 by 762 pixels",async()=>{
 const bytes=await readFile(new URL("../public/assets/ui/resorce-ui.webp",import.meta.url));
 assert.equal(bytes.toString("ascii",12,16),"VP8X");
 const width=1+bytes.readUIntLE(24,3);
 const height=1+bytes.readUIntLE(27,3);
 assert.deepEqual({width,height},{width:1024,height:762});
});

test("the WebP atlas declares alpha transparency for the decorative frame overlay",async()=>{
 const bytes=await readFile(new URL("../public/assets/ui/resorce-ui.webp",import.meta.url));
 assert.equal(bytes.toString("ascii",12,16),"VP8X");
 assert.notEqual(bytes[20]&0x10,0,"VP8X alpha feature flag must be set");
});

test("static server serves the checked-in resource atlas as image/webp", async () => {
  const { spawn } = await import("node:child_process");
  const { createServer } = await import("node:net");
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

    assert.ok(response, "static server should start and accept HTTP requests");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /image\/webp/);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
  } finally {
    server.kill();
  }
});
