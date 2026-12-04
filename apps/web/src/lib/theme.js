export const themeModes = ["light", "dark", "system"];

// Also injected into <head> by Vite, before the page renders, to avoid a theme flash.
// Keep this function self-contained so it can run without module imports.
export function initializeTheme({
  storageKey,
  defaultMode,
  primary,
  mode: preferredMode,
}) {
  const root = document.documentElement;
  let mode = preferredMode || defaultMode;
  try {
    const saved = localStorage.getItem(storageKey);
    if (!preferredMode && ["light", "dark", "system"].includes(saved))
      mode = saved;
  } catch {
    /* Storage may be disabled; use the configured default. */
  }
  const dark =
    mode === "dark" ||
    (mode === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
  root.dataset.themeMode = mode;
  root.style.colorScheme = dark ? "dark" : "light";
  root.style.setProperty("--primary", primary);
  const channels = primary
    .slice(1)
    .match(/.{2}/g)
    .map((value) => {
      const channel = parseInt(value, 16) / 255;
      return channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
  const luminance =
    channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  root.style.setProperty(
    "--primary-foreground",
    luminance > 0.179 ? "#000000" : "#ffffff",
  );
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", dark ? "#09090b" : "#ffffff");
  return mode;
}
