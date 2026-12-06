import { useAuth } from "@jacobuid/king-auth";
import { useMemo } from "react";
import { appConfig } from "@/lib/app-config";
import { createApiClient } from "@/lib/api-client";

// Call useApi at the component's top level, then call api in handlers/effects:
// const api = useApi();
// await api('/api/profiles');
// await api('/api/profiles', { method: 'POST', json: { name: 'Alex' } });
export function useApi() {
  const { getAccessToken, refresh, user } = useAuth();
  const userId = user?.id;
  // A stable client can safely appear in a data-loading effect's dependencies.
  return useMemo(
    () => {
      const request = createApiClient({
        baseUrl: appConfig.api.url,
        timeoutMs: appConfig.api.timeoutMs,
        allowSameOrigin: import.meta.env.DEV,
        getToken: () => userId ? getAccessToken() : null,
      });
      return async (path, options) => {
        try { return await request(path, options); }
        catch (failure) {
          // Revalidate centrally; never replay a mutation or revive an expired session.
          if (failure.status === 401) await refresh().catch(() => {});
          throw failure;
        }
      };
    },
    [getAccessToken, refresh, userId],
  );
}
