import { test } from "node:test";
import assert from "node:assert/strict";
import { createApiClient } from "./api-client.js";

function client(options = {}) {
  return createApiClient({
    baseUrl: "https://api.example.com",
    getToken: () => "test-credential",
    ...options,
  });
}

test("adds the current session to JSON requests without allowing header overrides", async () => {
  let token = "first";
  const request = client({
    getToken: () => token,
    fetchImpl: async (url, options) => {
      assert.equal(url, "https://api.example.com/api/profiles");
      assert.equal(options.headers.get("Authorization"), `Bearer ${token}`);
      assert.equal(options.headers.get("Content-Type"), "application/json");
      assert.equal(options.headers.get("X-Request-ID"), "test");
      assert.equal(options.body, '{"name":"Test"}');
      assert.equal(options.redirect, "error");
      assert.equal(options.credentials, "omit");
      return Response.json({ ok: true });
    },
  });
  const options = {
    method: "POST",
    json: { name: "Test" },
    headers: new Headers({ Authorization: "wrong", "X-Request-ID": "test" }),
  };
  assert.deepEqual(await request("/api/profiles", options), { ok: true });
  token = "second";
  await request("/api/profiles", options);
});

test("does not send anonymous requests or credentials to arbitrary URLs", async () => {
  const fetchImpl = () => assert.fail("A request must not be sent");
  await assert.rejects(
    client({ fetchImpl, getToken: () => null })("/api/profiles"),
    {
      status: 401,
      code: "AUTH_REQUIRED",
    },
  );
  for (const path of [
    "https://other.example/api/profiles",
    "//other.example/api/x",
    "/api/../other",
    "/api/%2e%2e/other",
    "/api/\\other",
  ]) {
    await assert.rejects(client({ fetchImpl })(path), {
      code: "API_CONFIG_ERROR",
    });
  }
  await assert.rejects(client({ fetchImpl, baseUrl: "" })("/api/profiles"), {
    code: "API_NOT_CONFIGURED",
  });
  await assert.rejects(
    client({ fetchImpl, baseUrl: "http://api.example" })("/api/profiles"),
    {
      code: "API_CONFIG_ERROR",
    },
  );
});

test("uses same-origin /api in local development and handles empty responses", async () => {
  const request = client({
    baseUrl: "",
    allowSameOrigin: true,
    fetchImpl: async (url, options) => {
      assert.equal(url, "/api/profiles");
      assert.equal(options.headers.has("Content-Type"), false);
      return new Response(null, { status: 204 });
    },
  });
  assert.equal(await request("/api/profiles"), null);
});

test("preserves server status, code, and retry guidance without automatic retries", async () => {
  let calls = 0;
  const request = client({
    fetchImpl: async () => {
      calls++;
      return Response.json(
        { error: "Try later", code: "RATE_LIMITED" },
        {
          status: 429,
          headers: { "Retry-After": "60" },
        },
      );
    },
  });
  await assert.rejects(request("/api/profiles", { method: "POST" }), {
    message: "Try later",
    status: 429,
    code: "RATE_LIMITED",
    retryAfter: "60",
  });
  assert.equal(calls, 1);
});

test("explains HTML responses, malformed JSON, expired sessions, and network failures", async () => {
  const cases = [
    [
      () =>
        new Response("<html>Wrong server</html>", {
          headers: { "Content-Type": "text/html" },
        }),
      "API_INVALID_RESPONSE",
    ],
    [
      () =>
        new Response("{", { headers: { "Content-Type": "application/json" } }),
      "API_INVALID_RESPONSE",
    ],
    [() => Response.json({}, { status: 401 }), undefined],
    [
      () => {
        throw new TypeError("Failed to fetch");
      },
      "API_NETWORK_ERROR",
    ],
  ];
  for (const [fetchImpl, code] of cases) {
    await assert.rejects(client({ fetchImpl })("/api/profiles"), (error) => {
      assert.equal(error.name, "ApiError");
      assert.equal(error.code, code);
      if (!code) assert.equal(error.status, 401);
      return true;
    });
  }
});

test("timeouts cover token retrieval and caller cancellation prevents requests", async () => {
  await assert.rejects(
    client({
      getToken: () => new Promise(() => {}),
      timeoutMs: 10,
      fetchImpl: () => assert.fail("Timed out before fetch"),
    })("/api/profiles"),
    { code: "API_TIMEOUT" },
  );
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    client({
      fetchImpl: () => assert.fail("Cancelled before fetch"),
    })("/api/profiles", { signal: controller.signal }),
    { code: "API_CANCELLED" },
  );
});
