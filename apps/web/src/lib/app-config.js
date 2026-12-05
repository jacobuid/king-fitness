import settings from "../../app.config.js";

export const appConfig = {
  ...settings,
  basePath: import.meta.env.BASE_URL,
  logoUrl: `${import.meta.env.BASE_URL}${settings.logo.replace(/^\/+/, "")}`,
  storageKey: `app-theme:${import.meta.env.BASE_URL}`,
  api: {
    ...settings.api,
    enabled: import.meta.env.DEV || Boolean(import.meta.env.VITE_API_URL || settings.api.url),
    url: import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "" : settings.api.url),
  },
  auth: {
    ...settings.auth,
    url: import.meta.env.VITE_KING_AUTH_API_URL || settings.auth.url,
  },
};
