import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { getStaticMimeType, resolveStaticFilePath } from "./src/server/static-path.js";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT ?? 4173);

createServer((request, response) => {
  const resolved = resolveStaticFilePath(root, request.url ?? "/");
  if (!resolved.ok) {
    response.writeHead(resolved.status);
    response.end(resolved.status === 403 ? "Forbidden" : "Bad request");
    return;
  }

  const filePath = resolved.filePath;
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }

  response.writeHead(200, { "Content-Type": getStaticMimeType(filePath) });
  createReadStream(filePath).pipe(response);
}).listen(port, "127.0.0.1", () => {
  console.log("EoA: http://127.0.0.1:" + port);
});
