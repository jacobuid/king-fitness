// Public app settings. Never put secrets here or in VITE_* variables.
export default {
  name: "King Fitness",
  description:
    "Your strength. Your pace. Your kingdom. Make room for a stronger you with King Fitness.",
  // Brand assets relative to public/.
  logo: "images/logo.png",
  favicon: "favicon/favicon.ico",
  faviconSizes: [
    { src: "favicon/favicon-16x16.png", sizes: "16x16" },
    { src: "favicon/favicon-32x32.png", sizes: "32x32" },
  ],
  appleTouchIcon: "favicon/apple-touch-icon.png",
  icons: [
    { src: "favicon/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
    { src: "favicon/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
  ],
  theme: {
    primary: "#ff0000", // Logo red; button text contrast is calculated automatically.
    defaultMode: "system", // light | dark | system
  },
  api: {
    url: "", // Production Worker origin; separate from the hosted development API.
    localTarget: "https://king-fitness-api-dev.jacobuid-king-videos.workers.dev",
    timeoutMs: 15000,
  },
  auth: {
    url: "https://kingauth.app/api/browser",
  },
};
