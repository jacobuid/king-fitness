// Deliberately no SPA fallback: missing route entries must fail like static hosting.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, sep, extname } from "node:path";
const root = resolve("dist");
createServer(async (request, response) => {
  try {
    const url = new URL(request.url, "http://localhost");
    if (!url.pathname.startsWith("/king-bootstrap/")) throw Error("Not found");
    let path = resolve(
      root,
      "." + decodeURIComponent(url.pathname.slice("/king-bootstrap".length)),
    );
    if (path !== root && !path.startsWith(root + sep)) throw Error("Not found");
    if ((await stat(path)).isDirectory()) path = resolve(path, "index.html");
    response.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".webmanifest": "application/manifest+json",
      }[extname(path)] || "application/octet-stream",
    );
    response.end(await readFile(path));
  } catch {
    response.writeHead(404).end("Not found");
  }
}).listen(4173, "localhost");
