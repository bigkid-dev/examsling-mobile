import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";

import {
  getThemePreference,
  setThemePreference,
  subscribeTheme,
  type ThemePreference,
} from "@/lib/store";
import { dark, light, type Palette } from "./tokens";

export * from "./tokens";

type ThemeValue = {
  c: Palette;
  /** The resolved scheme actually on screen, after "system" is settled. */
  scheme: "light" | "dark";
  /** What the user picked; "system" defers to the OS. */
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  // Synchronous first read: expo-sqlite's localStorage lets this stay a lazy
  // initializer, so the first paint is already the right palette -- no flash
  // of light theme the way an async hydrate would give.
  const [preference, setPref] = useState<ThemePreference>(getThemePreference);

  // setThemePreference() calls applyTheme(), which on native publishes to
  // subscribers. Listening here means a change made anywhere -- including the
  // Account screen's toggle -- repaints the tree.
  useEffect(() => subscribeTheme(setPref), []);

  const value = useMemo<ThemeValue>(() => {
    const scheme: "light" | "dark" =
      preference === "system" ? (system === "dark" ? "dark" : "light") : preference;
    return {
      c: scheme === "dark" ? dark : light,
      scheme,
      preference,
      setPreference: setThemePreference,
    };
  }, [preference, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
