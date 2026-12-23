"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

type Theme = "dark" | "light";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: (origin?: [number, number]) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

// Pre-defined static organic ink silhouette (radius ~100 centered at 0,0)
const ORGANIC_INK_PATH =
  "M 102 0 C 103 24 94 46 82 64 C 70 82 50 96 28 101 C 6 106 -18 99 -38 89 C -58 79 -79 65 -90 45 C -101 25 -103 1 -97 -21 C -91 -43 -76 -63 -58 -77 C -40 -91 -18 -102 5 -102 C 28 -102 52 -92 70 -76 C 88 -60 101 -24 102 0 Z";

// Phase A: Ink Expansion (~350-450ms), Phase B: Theme Sync (<100ms bounded), Phase C: Reveal (~200-300ms)
const EXPAND_MS = 380;
const REVEAL_MS = 250;
const SYNC_MAX_WAIT_MS = 160;
const EXPAND_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
const REVEAL_EASING = "cubic-bezier(0.4, 0, 0.2, 1)";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const isMounted = useRef(false);
  const isTransitioningRef = useRef(false);

  useEffect(() => {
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

  const applyThemeSync = (next: Theme) => {
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
    flushSync(() => {
      setTheme(next);
    });
  };

  const toggleTheme = (origin?: [number, number]) => {
    if (isTransitioningRef.current) return;

    const next: Theme = theme === "dark" ? "light" : "dark";
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || typeof document === "undefined") {
      applyThemeSync(next);
      return;
    }

    isTransitioningRef.current = true;

    const ox = origin?.[0] ?? window.innerWidth - 64;
    const oy = origin?.[1] ?? 32;
    const maxR = Math.hypot(
      Math.max(ox, window.innerWidth - ox),
      Math.max(oy, window.innerHeight - oy),
    );
    const targetScale = (maxR * 1.18) / 88;

    const isLowEnd = (navigator.hardwareConcurrency ?? 4) <= 2;
    const expandDuration = isLowEnd ? 280 : EXPAND_MS;
    const revealDuration = isLowEnd ? 180 : REVEAL_MS;

    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.style.cssText =
      "position:fixed;inset:0;z-index:9999;pointer-events:none;overflow:hidden;will-change:opacity;";

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    svg.style.cssText = "display:block;width:100%;height:100%;overflow:visible;";

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", ORGANIC_INK_PATH);
    path.setAttribute("fill", next === "dark" ? "#1B262C" : "#F4F5EF");
    path.setAttribute("stroke", next === "dark" ? "#334B3D" : "#DCE3D5");
    path.setAttribute("stroke-width", "3");
    path.setAttribute("vector-effect", "non-scaling-stroke");
    path.style.cssText = "will-change:transform;transform-origin:0 0;";

    svg.appendChild(path);
    host.appendChild(svg);
    document.body.appendChild(host);

    const cleanup = () => {
      host.remove();
      isTransitioningRef.current = false;
    };

    // Phase A: Organic Ink Expansion
    const expandAnim = path.animate(
      [
        { transform: `translate3d(${ox}px, ${oy}px, 0) scale(0.08)` },
        {
          transform: `translate3d(${ox}px, ${oy}px, 0) scale(${targetScale.toFixed(2)})`,
        },
      ],
      {
        duration: expandDuration,
        easing: EXPAND_EASING,
        fill: "forwards",
      },
    );

    const startReveal = () => {
      // Phase C: Reveal new theme smoothly
      const revealAnim = host.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: revealDuration,
        easing: REVEAL_EASING,
        fill: "forwards",
      });
      revealAnim.onfinish = cleanup;
      revealAnim.oncancel = cleanup;
    };

    expandAnim.onfinish = () => {
      // Phase B: Synchronize DOM, CSS tokens & Hero state while covered by ink
      applyThemeSync(next);

      let revealed = false;
      const triggerReveal = () => {
        if (revealed) return;
        revealed = true;
        clearTimeout(safetyTimer);
        startReveal();
      };

      // Bounded fallback so the transition can never stall
      const safetyTimer = window.setTimeout(triggerReveal, SYNC_MAX_WAIT_MS);

      // Wait 2 frames so style recalc + Hero canvas visibility settle before dissolving ink
      requestAnimationFrame(() => {
        requestAnimationFrame(triggerReveal);
      });
    };

    expandAnim.oncancel = cleanup;
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
