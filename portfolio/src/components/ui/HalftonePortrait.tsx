"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface HalftonePortraitProps {
  imageSrc?: string;
  className?: string;
}

// Dedicated Bright Mode Halftone Palette (Deep Ink + Forest Green primary + Moss + #DCE3D5 highlights)
const HALFTONE_PALETTE = {
  deepInk: "#1D3027",     // Darkest dots, shadows, pupils & hair
  forestGreen: "#334B3D", // Primary portrait tone & strong facial contours
  moss: "#526C57",        // Intermediate mid-tones & suit/tie detail
  mutedSage: "#84977C",   // Secondary light tones
  highlight: "#DCE3D5",   // Lighter highlights
} as const;

// Photographic S-curve tone mapper preserving eye, nose, lip, hair & suit/tie detail
function mapPhotographicTones(rawLum: number): number {
  if (rawLum < 0.20) {
    return (rawLum / 0.20) * 0.16;
  } else if (rawLum < 0.75) {
    return 0.16 + ((rawLum - 0.20) / 0.55) * 0.64;
  } else {
    return 0.80 + ((rawLum - 0.75) / 0.25) * 0.20;
  }
}

function getToneColor(lum: number): string {
  if (lum < 0.25) return HALFTONE_PALETTE.deepInk;
  if (lum < 0.54) return HALFTONE_PALETTE.forestGreen;
  if (lum < 0.74) return HALFTONE_PALETTE.moss;
  if (lum < 0.88) return HALFTONE_PALETTE.mutedSage;
  return HALFTONE_PALETTE.highlight;
}

export function HalftonePortrait({
  imageSrc = "/images/akash-portrait.png",
  className = "",
}: HalftonePortraitProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [isReady, setIsReady] = useState(false);

  const renderHalftone = useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!container || !canvas || !img || !img.complete || img.naturalWidth === 0) {
      return;
    }

    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Sample source image at full DPR-matched resolution (zero downsampling blur)
    const sampleW = Math.round(width * dpr);
    const sampleH = Math.round(height * dpr);
    const offCanvas = document.createElement("canvas");
    offCanvas.width = sampleW;
    offCanvas.height = sampleH;
    const offCtx = offCanvas.getContext("2d", { willReadFrequently: true });
    if (!offCtx) return;
    offCtx.imageSmoothingEnabled = true;
    offCtx.imageSmoothingQuality = "high";

    const imgAspect = img.naturalWidth / img.naturalHeight;
    const boxAspect = sampleW / sampleH;
    let drawW = sampleW;
    let drawH = sampleH;
    let drawX = 0;
    let drawY = 0;

    if (imgAspect > boxAspect) {
      drawW = sampleW;
      drawH = sampleW / imgAspect;
      drawY = sampleH - drawH; // Align to bottom of hero
    } else {
      drawH = sampleH;
      drawW = sampleH * imgAspect;
      drawX = (sampleW - drawW) / 2;
    }

    offCtx.drawImage(img, drawX, drawY, drawW, drawH);
    const pixels = offCtx.getImageData(0, 0, sampleW, sampleH).data;

    // Fine hexagonal print-screen lattice for crisp editorial halftone clarity
    const step = width < 460 ? 3.2 : width < 700 ? 3.4 : 3.6;
    const rowStep = step * 0.866;

    // Group dots by colour so we minimize ctx.fillStyle state changes
    const buckets: Record<string, [number, number, number][]> = {
      [HALFTONE_PALETTE.deepInk]: [],
      [HALFTONE_PALETTE.forestGreen]: [],
      [HALFTONE_PALETTE.moss]: [],
      [HALFTONE_PALETTE.mutedSage]: [],
      [HALFTONE_PALETTE.highlight]: [],
    };

    const sampleLumAt = (px: number, py: number): number => {
      const cx = Math.min(sampleW - 1, Math.max(0, px));
      const cy = Math.min(sampleH - 1, Math.max(0, py));
      const pIdx = (cy * sampleW + cx) * 4;
      if (pixels[pIdx + 3] < 35) return -1;
      const raw =
        (0.299 * pixels[pIdx] + 0.587 * pixels[pIdx + 1] + 0.114 * pixels[pIdx + 2]) / 255;
      return mapPhotographicTones(raw);
    };

    const sharpOffset = Math.max(1, Math.round(dpr));
    let rowIndex = 0;
    for (let y = step * 0.5; y < height; y += rowStep) {
      const xOffset = rowIndex % 2 === 1 ? step * 0.5 : 0;
      const py = Math.min(sampleH - 1, Math.round(y * dpr));

      for (let x = step * 0.5 + xOffset; x < width; x += step) {
        const px = Math.min(sampleW - 1, Math.round(x * dpr));
        const idx = (py * sampleW + px) * 4;
        const alpha = pixels[idx + 3];

        // Preserve clean transparent cutout background
        if (alpha < 35) continue;

        const baseLum = sampleLumAt(px, py);
        if (baseLum < 0) continue;

        // Crisp 1-pixel micro-sharpen around eyes, eyebrows, nose, mouth, hairline & jawline
        const n1 = sampleLumAt(px - sharpOffset, py);
        const n2 = sampleLumAt(px + sharpOffset, py);
        const n3 = sampleLumAt(px, py - sharpOffset);
        const n4 = sampleLumAt(px, py + sharpOffset);
        let sum = baseLum;
        let cnt = 1;
        if (n1 >= 0) { sum += n1; cnt++; }
        if (n2 >= 0) { sum += n2; cnt++; }
        if (n3 >= 0) { sum += n3; cnt++; }
        if (n4 >= 0) { sum += n4; cnt++; }
        const localAvg = sum / cnt;
        const lum = Math.min(1, Math.max(0, baseLum + (baseLum - localAvg) * 0.55));

        // Uniform dot radius bounds across face, hair, and chest so tonal weight stays consistent
        const maxRadius = step * 0.47;
        const minRadius = step * 0.15;

        // Larger dots for darker source pixels, finer dots for highlights
        const radius = minRadius + (1 - lum) * (maxRadius - minRadius);
        const edgeFade = alpha < 180 ? alpha / 180 : 1;
        const finalR = radius * edgeFade;

        if (finalR < 0.35) continue;

        const color = getToneColor(lum);
        buckets[color].push([x, y, finalR]);
      }
      rowIndex++;
    }

    // Batch-draw each tonal bucket at full opacity for razor-sharp ink print clarity
    for (const [color, dots] of Object.entries(buckets)) {
      if (dots.length === 0) continue;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < dots.length; i++) {
        const [dx, dy, dr] = dots[i];
        ctx.moveTo(dx + dr, dy);
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    setIsReady(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      imgRef.current = img;
      renderHalftone();
    };
    img.src = imageSrc;

    if (img.complete && img.naturalWidth > 0) {
      imgRef.current = img;
      renderHalftone();
    }

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderHalftone, 120);
    };

    const container = containerRef.current;
    const resizeObserver = container
      ? new ResizeObserver(() => {
          if (container.clientWidth > 0 && container.clientHeight > 0) {
            renderHalftone();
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
      if (resizeTimer) clearTimeout(resizeTimer);
    };
  }, [imageSrc, renderHalftone]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full flex items-end justify-center select-none ${className}`}
    >
      {/* Subtle Technical Geometry behind the portrait */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        className="pointer-events-none absolute inset-0 w-full h-full -z-10 text-[#84977C]/35"
      >
        <circle
          cx="300"
          cy="280"
          r="235"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <circle
          cx="300"
          cy="280"
          r="182"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.75"
          opacity="0.7"
        />
        <line
          x1="30"
          y1="280"
          x2="570"
          y2="280"
          stroke="currentColor"
          strokeWidth="0.6"
          opacity="0.45"
        />
        <line
          x1="300"
          y1="20"
          x2="300"
          y2="540"
          stroke="currentColor"
          strokeWidth="0.6"
          opacity="0.45"
        />
        {[0, 30, 60, 120, 150, 180, 210, 240, 300, 330].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x1 = 300 + Math.cos(rad) * 228;
          const y1 = 280 + Math.sin(rad) * 228;
          const x2 = 300 + Math.cos(rad) * 242;
          const y2 = 280 + Math.sin(rad) * 242;
          return (
            <line
              key={deg}
              x1={x1.toFixed(1)}
              y1={y1.toFixed(1)}
              x2={x2.toFixed(1)}
              y2={y2.toFixed(1)}
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.65"
            />
          );
        })}
      </svg>

      {/* High-Definition Halftone Canvas (reduced bottom fade so suit & jacket stay clearly defined) */}
      <canvas
        ref={canvasRef}
        aria-label="Halftone photographic portrait of Akash Anderson"
        role="img"
        className="block w-full h-full [mask-image:linear-gradient(to_bottom,black_88%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,black_88%,transparent_100%)]"
        style={{
          opacity: isReady ? 1 : 0,
        }}
      />
    </div>
  );
}

export default HalftonePortrait;
