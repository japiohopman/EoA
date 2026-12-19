import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { getStaticMimeType, resolveStaticFilePath } from "../src/server/static-path.js";

const ROOT = "/srv/eoa";

test("static path resolver decodes escaped spaces in asset names", () => {
  const result = resolveStaticFilePath(
    ROOT,
    "/public/assets/sounds/units/Taunts/English/01%20yes.mp3"
  );
  assert.equal(result.ok, true);
  assert.equal(
    result.filePath,
    resolve(ROOT, "public/assets/sounds/units/Taunts/English/01 yes.mp3")
  );
});

test("static path resolver maps the site root to index.html", () => {
  assert.deepEqual(resolveStaticFilePath(ROOT, "/"), {
    ok: true,
    filePath: resolve(ROOT, "index.html")
  });
});

test("static path resolver rejects traversal, backslashes and malformed encodings", () => {
  assert.equal(resolveStaticFilePath(ROOT, "/%2e%2e%2Fsecrets.txt").status, 403);
  assert.equal(resolveStaticFilePath(ROOT, "/%5C%5Cserver%5Cshare").status, 400);
  assert.equal(resolveStaticFilePath(ROOT, "/bad%ZZpath").status, 400);
});

test("static server declares browser-compatible audio and cursor MIME types", () => {
  assert.equal(getStaticMimeType("voice.mp3"), "audio/mpeg");
  assert.equal(getStaticMimeType("work.ogg"), "audio/ogg");
  assert.equal(getStaticMimeType("effect.wav"), "audio/wav");
  assert.equal(getStaticMimeType("Hammer.cur"), "image/vnd.microsoft.icon");
  assert.equal(getStaticMimeType("archive.unknown"), "application/octet-stream");
});
