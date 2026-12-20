"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { accentChain } from "glimm";
import { GlimmScope, type GlimmScopeHandle } from "glimm/react";

type Theme = "dark" | "light";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: (origin?: [number, number]) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const GLIMM_PALETTES = {
  dark: accentChain(["#1B262C", "#0F4C75", "#3282B8", "#BBE1FA"]),
  light: accentChain(["#F4F5EF", "#DCE3D5", "#84977C", "#334B3D"]),
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const isMounted = useRef(false);
  const scopeRef = useRef<GlimmScopeHandle>(null);

  useEffect(() => {
    // Read saved preference or system preference
    const saved = localStorage.getItem("theme") as Theme | null;
    if (saved === "dark" || saved === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTheme(saved);
    } else if (window.matchMedia("(prefers-color-scheme: light)").matches) {
      setTheme("light");
    }
    isMounted.current = true;
  }, []);

  useEffect(() => {
    if (!isMounted.current) return;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = (origin?: [number, number]) => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || !scopeRef.current) {
      setTheme(next);
      return;
    }

    scopeRef.current.play({
      at: origin,
      change: () => setTheme(next),
    });
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <GlimmScope
        ref={scopeRef}
        palette={GLIMM_PALETTES[theme === "dark" ? "light" : "dark"]}
        sweepMs={1350}
        fade={[0.25, 0.85]}
        peakAlpha={0.85}
        pageEffect={false}
      >
        {children}
      </GlimmScope>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
