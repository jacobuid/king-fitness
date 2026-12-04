import { createServer } from "node:http";
import { once } from "node:events";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createServer as createViteServer } from "vite";
import { createApiClient } from "../src/lib/api-client.js";
import appConfig from "../app.config.js";

// Exercise the real Vite proxy with an isolated local Worker stand-in.
const requests = [];
const upstream = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  requests.push({
    headers: request.headers,
    method: request.method,
    url: request.url,
    body,
  });
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify({ ok: true }));
});
upstream.listen(0, "127.0.0.1");
await once(upstream, "listening");
let vite;
try {
  const target = `http://127.0.0.1:${upstream.address().port}`;
  vite = await createViteServer({
    root: fileURLToPath(new URL("../", import.meta.url)),
    logLevel: "error",
    optimizeDeps: { noDiscovery: true, include: [] },
    server: {
      port: 0,
      strictPort: false,
      proxy: { "/api": { target } },
    },
  });
  await vite.listen();
  const origin = `http://localhost:${vite.httpServer.address().port}`;
  const api = createApiClient({
    baseUrl: origin,
    allowSameOrigin: true,
    getToken: () => "proxy-test-credential",
  });
  assert.deepEqual(await api("/api/profiles"), { ok: true });
  assert.deepEqual(
    await api("/api/profiles", {
      method: "POST",
      json: { name: "Test" },
    }),
    { ok: true },
  );
  assert.equal(requests.length, 2);
  for (const request of requests) {
    assert.equal(request.url, "/api/profiles");
    assert.equal(request.headers.origin, "http://localhost:5173");
    assert.equal(request.headers.authorization, "Bearer proxy-test-credential");
  }
  assert.equal(requests[1].body, '{"name":"Test"}');
  const manifest = await (await fetch(`${origin}/manifest.webmanifest`)).json();
  assert.equal(manifest.name, appConfig.name);
  console.log(
    "Local API proxy: authenticated GET/POST, origin forwarding, and dev manifest passed.",
  );
} finally {
  await vite?.close();
  upstream.closeAllConnections();
  await new Promise((resolve) => upstream.close(resolve));
}
