export class ApiError extends Error {
  constructor(message, { status = 0, code, retryAfter } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export function createApiClient({
  baseUrl = "",
  getToken,
  allowSameOrigin = false,
  timeoutMs = 15000,
  fetchImpl = globalThis.fetch,
}) {
  return async function request(path, options = {}) {
    if (!path.startsWith("/api/") || /[\\#]/.test(path)) {
      throw new ApiError("Use an API path such as /api/profiles.", {
        code: "API_CONFIG_ERROR",
      });
    }
    const normalized = new URL(path, "https://api.invalid");
    if (!normalized.pathname.startsWith("/api/")) {
      throw new ApiError("The API path leaves /api/.", {
        code: "API_CONFIG_ERROR",
      });
    }
    const base = baseUrl.trim().replace(/\/+$/, "");
    if (!base && !allowSameOrigin) {
      throw new ApiError(
        "Set api.url in app.config.js or VITE_API_URL to connect your backend.",
        {
          code: "API_NOT_CONFIGURED",
        },
      );
    }
    if (base) {
      let url;
      try {
        url = new URL(base);
      } catch {
        /* Report one consistent configuration error. */
      }
      const local =
        url && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
      if (
        !url ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        (url.protocol !== "https:" &&
          !(allowSameOrigin && local && url.protocol === "http:"))
      ) {
        throw new ApiError(
          "The backend URL must use HTTPS (or local HTTP in development).",
          {
            code: "API_CONFIG_ERROR",
          },
        );
      }
    }

    const { json, headers: suppliedHeaders, signal, ...fetchOptions } = options;
    const controller = new AbortController();
    const abort = () => controller.abort(signal.reason);
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(
      () => controller.abort(new DOMException("Timed out", "TimeoutError")),
      timeoutMs,
    );
    let rejectAbort;
    const aborted = new Promise((_, reject) => {
      rejectAbort = reject;
    });
    const onAbort = () => rejectAbort(controller.signal.reason);
    controller.signal.addEventListener("abort", onAbort, { once: true });

    async function execute() {
      const token = await getToken();
      controller.signal.throwIfAborted();
      if (!token)
        throw new ApiError("Sign in to continue.", {
          status: 401,
          code: "AUTH_REQUIRED",
        });
      const headers = new Headers(suppliedHeaders);
      headers.set("Authorization", `Bearer ${token}`);
      headers.set("Accept", "application/json");
      if (json !== undefined) headers.set("Content-Type", "application/json");
      const response = await fetchImpl(`${base}${path}`, {
        ...fetchOptions,
        headers,
        body: json === undefined ? fetchOptions.body : JSON.stringify(json),
        signal: controller.signal,
        redirect: "error",
        credentials: "omit",
      });
      if (response.status === 204) return null;
      const isJson = /\bapplication\/(?:[\w.-]+\+)?json\b/i.test(
        response.headers.get("Content-Type") || "",
      );
      let data;
      if (isJson) {
        try {
          data = await response.json();
        } catch {
          throw new ApiError(
            "The API returned invalid JSON. Please try again.",
            {
              status: response.status,
              code: "API_INVALID_RESPONSE",
            },
          );
        }
      }
      if (!response.ok) {
        const fallback =
          response.status === 401
            ? "Your session has expired. Sign in again."
            : `The API request failed (${response.status}). Please try again.`;
        throw new ApiError(data?.error || data?.message || fallback, {
          status: response.status,
          code: data?.code,
          retryAfter: response.headers.get("Retry-After"),
        });
      }
      if (!isJson)
        throw new ApiError(
          "The API returned a page instead of JSON. Check the backend URL.",
          {
            status: response.status,
            code: "API_INVALID_RESPONSE",
          },
        );
      return data;
    }

    try {
      return await Promise.race([execute(), aborted]);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (controller.signal.aborted) {
        const timedOut = controller.signal.reason?.name === "TimeoutError";
        throw new ApiError(
          timedOut
            ? "The API request timed out. Please try again."
            : "The API request was cancelled.",
          {
            code: timedOut ? "API_TIMEOUT" : "API_CANCELLED",
          },
        );
      }
      throw new ApiError(
        "Cannot reach the API. Check your connection; locally, start npm run api.",
        {
          code: "API_NETWORK_ERROR",
        },
      );
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      controller.signal.removeEventListener("abort", onAbort);
    }
  };
}
