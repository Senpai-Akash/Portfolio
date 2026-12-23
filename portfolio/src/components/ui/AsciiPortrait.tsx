"use client";

import { useEffect, useRef, useState, useCallback } from "react";

// Carefully calibrated character density ramp from lowest to highest optical density
const DENSITY_RAMP = " .,:;irsXA253hMHGS#9B&@";

// Dedicated Bright Mode ASCII Portrait palette — full-opacity ink-like richness
const BRIGHT_PALETTE = {
  deepMidnight: "#102630", // Deepest shadows, hair & dark facial regions
  darkPetrol: "#183F4B",   // Main shadows & facial contours
  richTeal: "#246273",     // Dominant mid-tone characters
  mutedTeal: "#397F87",    // Secondary highlights & illuminated regions
  burntCopper: "#A34F3C",  // Restrained warm facial & clothing accents
  warmCopper: "#C18A68",   // Small, selective highlights
  hover: "#102630",        // Cursor highlight
} as const;

interface AsciiParticle {
  x0: number; // Home grid X
  y0: number; // Home grid Y
  x: number;  // Dynamic X
  y: number;  // Dynamic Y
  vx: number; // Velocity X
  vy: number; // Velocity Y
  baseChar: string;
  char: string;
  lum: number; // 0 to 1
  baseColor: string;
  highlightColor: string;
}

interface AsciiPortraitProps {
  imageSrc?: string;
  className?: string;
  active?: boolean;
}

export function AsciiPortrait({
  imageSrc = "/images/akash-portrait.png",
  className = "",
  active = true,
}: AsciiPortraitProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isReady, setIsReady] = useState(false);
  const isVisibleRef = useRef(true);
  const isActiveRef = useRef(active);

  // Mouse interaction state in ref to avoid re-renders during 60FPS loop
  const mouseRef = useRef({
    x: -9999,
    y: -9999,
    prevX: -9999,
    prevY: -9999,
    speed: 0,
    isHovered: false,
    radius: 130,
  });

  const particlesRef = useRef<AsciiParticle[]>([]);
  const animFrameIdRef = useRef<number | null>(null);
  const imgDataRef = useRef<HTMLImageElement | null>(null);
  const cellWidthRef = useRef<number>(3.6);

  // Piecewise tonal mapping to extract rich facial detail from skin and shadow ranges
  const mapTones = useCallback((rawLum: number): number => {
    if (rawLum < 0.20) {
      // Shadows (hair, dark suit): gentle separation
      return (rawLum / 0.20) * 0.22;
    } else if (rawLum < 0.72) {
      // Facial midtones (eyes, eyelids, nose contours, lips, cheekbones): expanded dynamic range!
      return 0.22 + ((rawLum - 0.20) / 0.52) * 0.56;
    } else {
      // High specular highlights (forehead, nose tip, shirt collar): clean compression
      return 0.78 + ((rawLum - 0.72) / 0.28) * 0.22;
    }
  }, []);

  // Build the high-resolution particle grid from the source image
  const buildGrid = useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const img = imgDataRef.current;
    if (!container || !canvas || !img || !img.complete || img.naturalWidth === 0) return;

    const width = container.clientWidth;
    const height = container.clientHeight || Math.round(width * 1.25);
    if (width === 0 || height === 0) return;

    const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    ctx.scale(dpr, dpr);

    // High-density adaptive columns for laptops, tablets, and mobile phones
    let cols = 225;
    if (width < 380) {
      cols = 105; // Was 50 -> 2.1x density on small phones
    } else if (width < 500) {
      cols = 125; // Was 65 -> 1.9x density on standard phones
    } else if (width < 768) {
      cols = 160; // Was 105 -> 1.5x density on tablets
    } else if (width < 1024) {
      cols = 190; // Was 145 -> higher tablet density
    } else if (width < 1440) {
      cols = 225; // Was 155 -> 1.45x density on laptops
    } else {
      cols = 255; // Ultra-high density on large displays
    }

    // Monospace aspect ratio (width-to-height is approx 0.55)
    const charAspect = 0.55;
    const cellWidth = width / cols;
    const cellHeight = cellWidth / charAspect;
    cellWidthRef.current = cellWidth;
    const rows = Math.floor(height / cellHeight);

    // Offscreen canvas for fast pixel sampling
    const offCanvas = document.createElement("canvas");
    offCanvas.width = cols;
    offCanvas.height = rows;
    const offCtx = offCanvas.getContext("2d", { willReadFrequently: true });
    if (!offCtx) return;

    // Preserve natural portrait proportions without squishing or stretching
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const gridAspect = width / height;

    let srcW = img.naturalWidth;
    let srcH = img.naturalHeight;
    let srcX = 0;
    let srcY = 0;

    if (imgAspect > gridAspect) {
      srcW = img.naturalHeight * gridAspect;
      srcX = (img.naturalWidth - srcW) / 2;
    } else {
      srcH = img.naturalWidth / gridAspect;
      srcY = 0; // Anchor to top so the face and hair are never cropped
    }

    offCtx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, cols, rows);
    const pixelData = offCtx.getImageData(0, 0, cols, rows).data;

    const isLight = false; // AsciiPortrait is dedicated to Dark Mode; Bright Mode uses HalftonePortrait

    const newParticles: AsciiParticle[] = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = (r * cols + c) * 4;
        const red = pixelData[idx];
        const green = pixelData[idx + 1];
        const blue = pixelData[idx + 2];
        const alpha = pixelData[idx + 3];

        // Transparent background in the source cut-out is skipped
        if (alpha < 35) continue;

        // Use the exact same tone mapping curve as Dark Mode for crisp facial fidelity
        const rawLum = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
        const lum = mapTones(rawLum);

        // On light backgrounds, darker source pixels map to denser ink characters while
        // keeping mid-tone and highlight facial planes substantial (0.28..1.0) for ink-like weight.
        const brightDensity = Math.min(1, Math.max(0.28, 1 - lum * 0.72));
        const rampIdx = isLight
          ? Math.floor(brightDensity * DENSITY_RAMP.length)
          : Math.floor(lum * DENSITY_RAMP.length);
        const char =
          DENSITY_RAMP[Math.min(DENSITY_RAMP.length - 1, Math.max(0, rampIdx))];

        // Cell center coordinates
        const x = c * cellWidth + cellWidth / 2;
        const y = r * cellHeight + cellHeight / 2;

        // Multi-tonal color mapping (Bright Mode uses full-opacity dark-dominant palette; Dark Mode untouched)
        let baseColor: string;
        if (isLight) {
          const isWarmAccent =
            (red > 120 && red > green * 1.5 && red > blue * 1.8) ||
            (red > blue * 1.45 && green < red * 0.78 && lum >= 0.30 && lum < 0.65);

          if (isWarmAccent) {
            baseColor = BRIGHT_PALETTE.burntCopper;
          } else if (lum < 0.34) {
            baseColor = BRIGHT_PALETTE.deepMidnight;
          } else if (lum < 0.56) {
            baseColor = BRIGHT_PALETTE.darkPetrol;
          } else if (lum < 0.76) {
            baseColor = BRIGHT_PALETTE.richTeal;
          } else if (lum < 0.89) {
            baseColor = BRIGHT_PALETTE.mutedTeal;
          } else {
            baseColor = BRIGHT_PALETTE.warmCopper;
          }
        } else {
          // Accent red detection for lapel badge:
          if (red > 120 && red > green * 1.5 && red > blue * 1.8) {
            baseColor = "rgba(239, 68, 68, 0.95)"; // lapel badge accent
          } else if (lum < 0.22) {
            baseColor = "rgba(15, 76, 117, 0.75)"; // deep navy shadow
          } else if (lum < 0.52) {
            baseColor = "rgba(50, 130, 184, 0.9)"; // electric accent
          } else if (lum < 0.78) {
            baseColor = "rgba(187, 225, 250, 0.95)"; // highlight
          } else {
            baseColor = "rgba(255, 255, 255, 1.0)"; // pure white specular
          }
        }

        const highlightColor = isLight
          ? BRIGHT_PALETTE.hover
          : "rgba(187, 225, 250, 1.0)";

        newParticles.push({
          x0: x,
          y0: y,
          x,
          y,
          vx: 0,
          vy: 0,
          baseChar: char,
          char,
          lum,
          baseColor,
          highlightColor,
        });
      }
    }

    particlesRef.current = newParticles;
    mouseRef.current.radius = width < 500 ? 95 : 135;

    // Paint initial static frame synchronously so the canvas is never blank when revealed
    ctx.clearRect(0, 0, width, height);
    const initFontSize = Math.max(3.8, Math.min(8.5, cellWidth * 1.55));
    ctx.font = `600 ${initFontSize}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < newParticles.length; i++) {
      const p = newParticles[i];
      ctx.fillStyle = p.baseColor;
      ctx.fillText(p.char, p.x, p.y);
    }

    setIsReady(true);
  }, [mapTones]);

  // Preload and sample image with font readiness check + ResizeObserver for hidden/initial mount
  useEffect(() => {
    let cancelled = false;
    const triggerBuild = () => {
      if (cancelled) return;
      if (document.fonts?.ready) {
        document.fonts.ready.then(() => {
          if (!cancelled) buildGrid();
        });
      } else {
        buildGrid();
      }
    };

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      imgDataRef.current = img;
      triggerBuild();
    };
    img.src = imageSrc;

    if (img.complete && img.naturalWidth > 0) {
      imgDataRef.current = img;
      triggerBuild();
    }

    const handleResize = () => {
      buildGrid();
    };

    const container = containerRef.current;
    const resizeObserver = container
      ? new ResizeObserver(() => {
          if (container.clientWidth > 0 && container.clientHeight > 0 && imgDataRef.current) {
            buildGrid();
          }
        })
      : null;
    if (container && resizeObserver) {
      resizeObserver.observe(container);
    }

    window.addEventListener("resize", handleResize);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", handleResize);
      resizeObserver?.disconnect();
    };
  }, [imageSrc, buildGrid]);

  // Keep active ref synchronized and draw immediately when becoming active
  useEffect(() => {
    isActiveRef.current = active;
  }, [active]);

  // Pause animation when component scrolls out of view
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisibleRef.current = entry.isIntersecting;
      },
      { threshold: 0.05 }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Main animation, physics & render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const startTime = performance.now();
    let lastFrameTime = 0;

    const render = (time: number) => {
      // Skip rendering when inactive or scrolled out of view — saves CPU/battery
      if (!isActiveRef.current || !isVisibleRef.current) {
        animFrameIdRef.current = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const isMobilePerf = width < 520 || (navigator.hardwareConcurrency ?? 4) <= 2;

      // Throttle mobile/low-end devices to ~30fps to save battery & prevent jank
      if (isMobilePerf && time - lastFrameTime < 33) {
        animFrameIdRef.current = requestAnimationFrame(render);
        return;
      }
      lastFrameTime = time;

      const elapsed = (time - startTime) * 0.001;

      ctx.clearRect(0, 0, width, height);

      const particles = particlesRef.current;
      const mouse = mouseRef.current;
      const mouseRadius = mouse.radius;
      const mouseRadiusSq = mouseRadius * mouseRadius;

      // Crisp monospace typography matched strictly to cell width for zero horizontal bleeding
      const isLightMode =
        typeof document !== "undefined" &&
        document.documentElement.getAttribute("data-theme") === "light";
      const cellW = cellWidthRef.current || (width / 200);
      const fontSize = Math.max(3.8, Math.min(8.8, cellW * (isLightMode ? 1.66 : 1.55)));
      ctx.font = `${isLightMode ? 700 : 600} ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const hasMouse = mouse.isHovered && mouse.x >= 0 && mouse.y >= 0;

      // Update cursor speed
      if (hasMouse) {
        const mdx = mouse.x - mouse.prevX;
        const mdy = mouse.y - mouse.prevY;
        mouse.speed = Math.min(Math.sqrt(mdx * mdx + mdy * mdy), 35);
        mouse.prevX = mouse.x;
        mouse.prevY = mouse.y;
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // ─── 1. MOUSE ATTRACTION / REPULSION & RIPPLE WAVE ───
        if (hasMouse) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const distSq = dx * dx + dy * dy;

          if (distSq < mouseRadiusSq && distSq > 0.01) {
            const dist = Math.sqrt(distSq);
            const norm = dist / mouseRadius; // 0 (cursor center) to 1 (outer edge)

            // Dynamic repulsion with cursor speed boost
            const speedBoost = 1.0 + mouse.speed * 0.06;
            const repelPower = (1 - norm) * (1 - norm) * 8.5 * speedBoost;

            // Fluid ripple wave disturbance propagating outward
            const wave = Math.sin(dist * 0.12 - elapsed * 9) * (1 - norm) * 3.0;

            const nx = dx / dist;
            const ny = dy / dist;

            p.vx += nx * (repelPower + wave);
            p.vy += ny * (repelPower + wave);

            // Subtle matrix shimmer near cursor
            if (norm < 0.45 && Math.random() < 0.08) {
              const rampIdx = Math.floor(Math.random() * DENSITY_RAMP.length);
              p.char = DENSITY_RAMP[rampIdx];
            }
          }
        }

        // ─── 2. ELASTIC SPRING RETURN TO HOME ORIGIN ───
        const dxHome = p.x0 - p.x;
        const dyHome = p.y0 - p.y;

        p.vx += dxHome * 0.088;
        p.vy += dyHome * 0.088;
        p.vx *= 0.82;
        p.vy *= 0.82;

        p.x += p.vx;
        p.y += p.vy;

        // Reset glyph back to baseChar
        if (p.char !== p.baseChar && Math.random() < 0.06) {
          p.char = p.baseChar;
        }

        // ─── 3. IDLE ORGANIC BREATHING & MICRO-SHIMMER ───
        // Very subtle micro-flow so portrait feels alive at rest
        const idleX = Math.sin(elapsed * 1.2 + p.y0 * 0.012) * 0.6;
        const idleY = Math.cos(elapsed * 1.4 + p.x0 * 0.012) * 0.45;

        // Subtle ambient micro-flicker on 0.25% of characters
        if (Math.random() < 0.0025) {
          const offset = Math.random() > 0.5 ? 1 : -1;
          const curIdx = DENSITY_RAMP.indexOf(p.baseChar);
          if (curIdx !== -1) {
            const newIdx = Math.max(0, Math.min(DENSITY_RAMP.length - 1, curIdx + offset));
            p.char = DENSITY_RAMP[newIdx];
          }
        }

        // ─── 4. COLOR ILLUMINATION ON DISPLACEMENT ───
        const distFromHome = Math.sqrt(dxHome * dxHome + dyHome * dyHome);
        let color = p.baseColor;

        if (distFromHome > 2.0) {
          // Glows with highlight accent when scattered / disturbed
          color = p.highlightColor;
        }

        // ─── 5. DRAW TEXT GLYPH ───
        ctx.fillStyle = color;
        ctx.fillText(p.char, p.x + idleX, p.y + idleY);
      }

      animFrameIdRef.current = requestAnimationFrame(render);
    };

    animFrameIdRef.current = requestAnimationFrame(render);

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, []);

  // Global cursor tracking (mouse only — prevents synthetic mobile tap mousemove from sticking)
  useEffect(() => {
    const resetHover = () => {
      mouseRef.current.isHovered = false;
      mouseRef.current.x = -9999;
      mouseRef.current.y = -9999;
      mouseRef.current.prevX = -9999;
      mouseRef.current.prevY = -9999;
      mouseRef.current.speed = 0;
    };

    const handleGlobalPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const curX = e.clientX - rect.left;
      const curY = e.clientY - rect.top;

      // Extended threshold so moving cursor over overlaying text or approaching canvas smoothly engages the portrait
      const paddingX = 140;
      const paddingY = 80;
      const isInside = (
        curX >= -paddingX &&
        curX <= rect.width + paddingX &&
        curY >= -paddingY &&
        curY <= rect.height + paddingY
      );

      if (isInside) {
        if (mouseRef.current.prevX === -9999) {
          mouseRef.current.prevX = curX;
          mouseRef.current.prevY = curY;
        }
        mouseRef.current.x = curX;
        mouseRef.current.y = curY;
        mouseRef.current.isHovered = true;
      } else if (mouseRef.current.isHovered) {
        resetHover();
      }
    };

    window.addEventListener("pointermove", handleGlobalPointerMove, { passive: true });
    window.addEventListener("blur", resetHover);
    document.addEventListener("mouseleave", resetHover);

    return () => {
      window.removeEventListener("pointermove", handleGlobalPointerMove);
      window.removeEventListener("blur", resetHover);
      document.removeEventListener("mouseleave", resetHover);
    };
  }, []);

  // Mobile / touch handlers
  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || e.touches.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const curX = e.touches[0].clientX - rect.left;
    const curY = e.touches[0].clientY - rect.top;
    if (mouseRef.current.prevX === -9999) {
      mouseRef.current.prevX = curX;
      mouseRef.current.prevY = curY;
    }
    mouseRef.current.x = curX;
    mouseRef.current.y = curY;
    mouseRef.current.isHovered = true;
  };

  const handleTouchEnd = () => {
    mouseRef.current.isHovered = false;
    mouseRef.current.x = -9999;
    mouseRef.current.y = -9999;
    mouseRef.current.prevX = -9999;
    mouseRef.current.prevY = -9999;
    mouseRef.current.speed = 0;
  };

  return (
    <div
      ref={containerRef}
      onTouchMove={handleTouchMove}
      onTouchStart={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className={`relative w-full h-full flex items-center justify-center cursor-default select-none ${className}`}
      style={{ touchAction: "pan-y" }}
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full pointer-events-auto [mask-image:linear-gradient(to_bottom,black_75%,transparent_98%)] [-webkit-mask-image:linear-gradient(to_bottom,black_75%,transparent_98%)]"
        style={{
          opacity: isReady ? 1 : 0,
        }}
      />

      {/* Fallback loader during sampling */}
      {!isReady && (
        <div className="absolute inset-0 flex items-center justify-center text-accent/60 font-mono text-xs animate-pulse">
          <span>&gt; compiling_highres_ascii_matrix...</span>
        </div>
      )}
    </div>
  );
}
