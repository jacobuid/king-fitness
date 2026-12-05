// Public app settings. Never put secrets here or in VITE_* variables.
export default {
  name: "King Fitness",
  description:
    "Your strength. Your pace. Your kingdom. Make room for a stronger you with King Fitness.",
  // Relative to public/; used in the header, favicon, and app manifest.
  logo: "images/logo.png",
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
