import React, { createContext, useContext, useEffect, useState } from "react";
import { appConfig } from "@/lib/app-config";
import { initializeTheme, themeModes } from "@/lib/theme";

const ThemeContext = createContext(null);
const settings = {
  storageKey: appConfig.storageKey,
  defaultMode: appConfig.theme.defaultMode,
  primary: appConfig.theme.primary,
};

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(
    () => document.documentElement.dataset.themeMode || settings.defaultMode,
  );

  function setTheme(next) {
    if (!themeModes.includes(next)) return;
    try {
      localStorage.setItem(settings.storageKey, next);
    } catch {
      /* Session-only preference. */
    }
    initializeTheme({ ...settings, mode: next });
    setMode(next);
  }

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystem = () => {
      if (mode === "system") initializeTheme({ ...settings, mode });
    };
    const updateStorage = (event) => {
      if (event.key !== settings.storageKey && event.key !== null) return;
      const next = initializeTheme(settings);
      setMode(next);
    };
    media.addEventListener("change", updateSystem);
    window.addEventListener("storage", updateStorage);
    return () => {
      media.removeEventListener("change", updateSystem);
      window.removeEventListener("storage", updateStorage);
    };
  }, [mode]);

  return (
    <ThemeContext.Provider value={{ mode, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme requires ThemeProvider");
  return context;
}
