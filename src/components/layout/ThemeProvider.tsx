"use client";

import * as React from "react";

type Theme = "light" | "dark";

interface ThemeContextValue {
  resolvedTheme: Theme;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = React.createContext<ThemeContextValue>({
  resolvedTheme: "light",
  setTheme: () => {},
});

export function useTheme() {
  return React.useContext(ThemeContext);
}

export function ThemeProvider({
  children,
  defaultTheme = "light",
}: {
  children: React.ReactNode;
  defaultTheme?: Theme;
  attribute?: string;
  enableSystem?: boolean;
  disableTransitionOnChange?: boolean;
}) {
  const [override, setOverride] = React.useState<Theme | null>(null);

  const getSnapshot = React.useCallback(() => {
    const stored = localStorage.getItem("bt-theme");
    const valid = stored === "dark" || stored === "light" ? stored : null;
    return override ?? valid ?? defaultTheme;
  }, [override, defaultTheme]);

  const resolvedTheme = React.useSyncExternalStore(
    React.useCallback((onStoreChange: () => void) => {
      window.addEventListener("storage", onStoreChange);
      return () => window.removeEventListener("storage", onStoreChange);
    }, []),
    getSnapshot,
    () => defaultTheme
  );

  const setTheme = React.useCallback((next: Theme) => {
    setOverride(next);
    localStorage.setItem("bt-theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  }, []);

  return (
    <ThemeContext.Provider value={{ resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
