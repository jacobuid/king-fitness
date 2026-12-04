import { useAuth } from "@jacobuid/king-auth";
import { useMemo } from "react";
import { appConfig } from "@/lib/app-config";
import { createApiClient } from "@/lib/api-client";

// Call useApi at the component's top level, then call api in handlers/effects:
// const api = useApi();
// await api('/api/profiles');
// await api('/api/profiles', { method: 'POST', json: { name: 'Alex' } });
export function useApi() {
  const { getToken } = useAuth();
  // A stable client can safely appear in a data-loading effect's dependencies.
  return useMemo(
    () =>
      createApiClient({
        baseUrl: appConfig.api.url,
        timeoutMs: appConfig.api.timeoutMs,
        allowSameOrigin: import.meta.env.DEV,
        getToken,
      }),
    [getToken],
  );
}
