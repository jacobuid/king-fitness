import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import appConfig from "./app.config.js";
import { initializeTheme } from "./src/lib/theme.js";

const repository = process.env.GITHUB_REPOSITORY?.split("/")[1];
const escapeHtml = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

function appMetadata() {
  let base;
  let manifest;
  return {
    name: "app-metadata",
    configResolved(config) {
      if (!/^#[0-9a-f]{6}$/i.test(appConfig.theme.primary)) {
        throw new Error(
          "app.config.js: theme.primary must be a six-digit hex color.",
        );
      }
      if (!["light", "dark", "system"].includes(appConfig.theme.defaultMode)) {
        throw new Error(
          "app.config.js: theme.defaultMode must be light, dark, or system.",
        );
      }
      base = config.base;
      manifest = JSON.stringify(
        {
          name: appConfig.name,
          short_name: appConfig.name,
          description: appConfig.description,
          id: base,
          start_url: base,
          scope: base,
          display: "standalone",
          background_color: "#ffffff",
          theme_color: "#ffffff",
          icons: appConfig.icons.map((icon) => ({
            ...icon, src: `${base}${icon.src}`, purpose: "any",
          })),
        },
        null,
        2,
      );
    },
    transformIndexHtml() {
      const theme = JSON.stringify({
        storageKey: `app-theme:${base}`,
        defaultMode: appConfig.theme.defaultMode,
        primary: appConfig.theme.primary,
      }).replaceAll("<", "\\u003c");
      return [
        { tag: "title", children: escapeHtml(appConfig.name) },
        {
          tag: "meta",
          attrs: { name: "description", content: appConfig.description },
        },
        { tag: "meta", attrs: { name: "theme-color", content: "#ffffff" } },
        {
          tag: "link",
          attrs: { rel: "icon", href: `${base}${appConfig.favicon}`, sizes: "any" },
        },
        ...appConfig.faviconSizes.map((icon) => ({
          tag: "link",
          attrs: { rel: "icon", type: "image/png", sizes: icon.sizes,
            href: `${base}${icon.src}` },
        })),
        {
          tag: "link",
          attrs: { rel: "apple-touch-icon", sizes: "180x180",
            href: `${base}${appConfig.appleTouchIcon}` },
        },
        {
          tag: "link",
          attrs: { rel: "manifest", href: `${base}manifest.webmanifest` },
        },
        {
          tag: "script",
          children: `(${initializeTheme.toString()})(${theme});`,
          injectTo: "head",
        },
      ];
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split("?")[0] !== `${base}manifest.webmanifest`)
          return next();
        response.setHeader("Content-Type", "application/manifest+json");
        response.end(manifest);
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "manifest.webmanifest",
        source: manifest,
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, fileURLToPath(new URL(".", import.meta.url)), "VITE_");
  const proxyTarget = environment.VITE_API_PROXY_TARGET || appConfig.api.localTarget;
  return {
  base:
    process.env.VITE_BASE_PATH ||
    (repository && !repository.endsWith(".github.io")
      ? `/${repository}/`
      : "/"),
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": {
        target: proxyTarget,
        changeOrigin: true,
        configure(proxy) {
          proxy.on("proxyReq", (proxyRequest) => {
            proxyRequest.setHeader("Origin", "http://localhost:5173");
          });
        },
      },
    },
  },
  plugins: [
    tailwindcss(),
    appMetadata(),
    {
      name: "github-pages-routes",
      enforce: "post",
      generateBundle(_, bundle) {
        const html = bundle["index.html"];
        if (!html) throw new Error("Missing page entry");
        for (const route of [
          "signin",
          "verify-email",
          "forgot-password",
          "private",
          "home",
          "workouts",
          "workouts/air-squats",
          "workouts/lateral-shuffle",
          "workouts/lunges",
          "workouts/vertical-hopps",
          "workouts/knee-crunches",
          "workouts/plank",
          "workouts/plank-side",
          "workouts/sprint",
        ]) {
          this.emitFile({
            type: "asset",
            fileName: `page/${route}/index.html`,
            source: html.source,
          });
        }
      },
    },
  ],
  };
});
