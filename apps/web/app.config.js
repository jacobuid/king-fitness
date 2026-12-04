// Public app settings. Never put secrets here or in VITE_* variables.
export default {
  name: "King Bootstrap",
  description:
    "A simple foundation for your next project, with King Auth and a private workspace.",
  // Relative to public/; used in the header, favicon, and app manifest.
  logo: "logo.svg",
  theme: {
    primary: "#4338ca", // Buttons only; text contrast is calculated automatically.
    defaultMode: "system", // light | dark | system
  },
  api: {
    url: "", // Production Worker origin. Local dev uses the proxy unless VITE_API_URL is set.
    localTarget: "http://127.0.0.1:8787",
    timeoutMs: 15000,
  },
  auth: {
    url: "https://kingauth.app/api/browser",
  },
};
