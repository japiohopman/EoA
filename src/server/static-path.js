import { extname, resolve, sep } from "node:path";

const MIME_TYPES = Object.freeze({
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".cur": "image/vnd.microsoft.icon",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".flac": "audio/flac"
});

export function getStaticMimeType(filePath) {
  return MIME_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream";
}

export function resolveStaticFilePath(root, requestUrl) {
  if (typeof root !== "string" || !root || typeof requestUrl !== "string") {
    throw new TypeError("Static file root and request URL must be strings.");
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, "http://localhost").pathname);
  } catch {
    return { ok: false, status: 400, reason: "Malformed request URL encoding." };
  }

  if (pathname.includes(String.fromCharCode(0)) || pathname.includes(String.fromCharCode(92))) {
    return { ok: false, status: 400, reason: "Request path contains an invalid character." };
  }

  const relativePath = pathname === "/"
    ? "index.html"
    : pathname.startsWith("/") ? pathname.slice(1) : pathname;
  const rootPath = resolve(root);
  const filePath = resolve(rootPath, relativePath);
  const rootPrefix = rootPath.endsWith(sep) ? rootPath : rootPath + sep;
  if (filePath !== rootPath && !filePath.startsWith(rootPrefix)) {
    return { ok: false, status: 403, reason: "Request path escapes the static asset root." };
  }

  return { ok: true, filePath };
}
