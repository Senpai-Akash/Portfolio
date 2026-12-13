"use client";

import { useEffect, useRef, useState } from "react";

interface EditorialDuotonePortraitProps {
  imageSrc?: string;
  className?: string;
}

// 5-stop Editorial Duotone LUT (Deep Forest -> Dark Olive -> Moss Green -> Muted Sage -> Pale Sage)
// Darker forest & olive tones dominate (0..0.56); highlights stay controlled without washing out.
const DUOTONE_STOPS = [
  { stop: 0.0, r: 29, g: 48, b: 39 },    // Deep Forest (#1D3027)
  { stop: 0.30, r: 51, g: 75, b: 61 },   // Dark Olive (#334B3D)
  { stop: 0.56, r: 82, g: 108, b: 87 },  // Moss Green (#526C57)
  { stop: 0.80, r: 132, g: 151, b: 124 },// Muted Sage (#84977C)
  { stop: 1.0, r: 183, g: 194, b: 173 }, // Pale Sage (#B7C2AD)
] as const;

function sampleDuotoneLUT(lum: number): [number, number, number] {
  const t = Math.min(1, Math.max(0, lum));
  for (let i = 0; i < DUOTONE_STOPS.length - 1; i++) {
    const a = DUOTONE_STOPS[i];
    const b = DUOTONE_STOPS[i + 1];
    if (t <= b.stop) {
      const k = (t - a.stop) / (b.stop - a.stop || 1);
      return [
        Math.round(a.r + (b.r - a.r) * k),
        Math.round(a.g + (b.g - a.g) * k),
        Math.round(a.b + (b.b - a.b) * k),
      ];
    }
  }
  const last = DUOTONE_STOPS[DUOTONE_STOPS.length - 1];
  return [last.r, last.g, last.b];
}

// Photographic S-curve tone mapper: deepens facial shadows & preserves eye/nose/lip definition
function mapPhotographicTones(rawLum: number): number {
  if (rawLum < 0.22) {
    return (rawLum / 0.22) * 0.18;
  } else if (rawLum < 0.72) {
    return 0.18 + ((rawLum - 0.22) / 0.50) * 0.60;
  } else {
    return 0.78 + ((rawLum - 0.72) / 0.28) * 0.22;
  }
}

// Deterministic subtle editorial print grain
function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n) - 0.5; // -0.5 .. +0.5
}

export function EditorialDuotonePortrait({
  imageSrc = "/images/akash-portrait.png",
  className = "",
}: EditorialDuotonePortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    let cancelled = false;
    const img = new Image();
    img.src = imageSrc;
    img.crossOrigin = "anonymous";

    img.onload = () => {
      if (cancelled || !img.naturalWidth || !img.naturalHeight) return;

      const w = img.naturalWidth;
      const h = img.naturalHeight;
      canvas.width = w;
      canvas.height = h;

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      // Prebuild 256-entry LUT for ultra-fast single-pass pixel mapping
      const lutR = new Uint8Array(256);
      const lutG = new Uint8Array(256);
      const lutB = new Uint8Array(256);
      for (let i = 0; i < 256; i++) {
        const mapped = mapPhotographicTones(i / 255);
        const [r, g, b] = sampleDuotoneLUT(mapped);
        lutR[i] = r;
        lutG[i] = g;
        lutB[i] = b;
      }

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          const alpha = data[idx + 3];
          if (alpha < 12) {
            data[idx + 3] = 0;
            continue;
          }

          // Luminance + subtle printed-editorial micro-grain
          const rawLum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
          const grain = hash2D(x, y) * 5.5;
          const lumIdx = Math.min(255, Math.max(0, Math.round(rawLum + grain)));

          data[idx] = lutR[lumIdx];
          data[idx + 1] = lutG[lumIdx];
          data[idx + 2] = lutB[lumIdx];

          // Clean edge alpha ramp to eliminate any residual cutout halo against #F4F5EF
          if (alpha < 210) {
            data[idx + 3] = Math.round(alpha * 0.92);
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
      setIsReady(true);
    };

    return () => {
      cancelled = true;
    };
  }, [imageSrc]);

  return (
    <div
      className={`relative w-full h-full flex items-end justify-center select-none ${className}`}
    >
      {/* Subtle Technical Geometry behind the portrait */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        className="pointer-events-none absolute inset-0 w-full h-full -z-10 text-[#84977C]/35"
      >
        {/* Outer concentric orbital ring */}
        <circle
          cx="300"
          cy="280"
          r="235"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        {/* Inner structural ring */}
        <circle
          cx="300"
          cy="280"
          r="182"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.75"
          opacity="0.7"
        />
        {/* Fine axis crosshairs */}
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
        {/* Minimal radial degree ticks */}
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

      {/* Processed Editorial Duotone Portrait Canvas */}
      <canvas
        ref={canvasRef}
        aria-label="Editorial duotone portrait of Akash Anderson"
        role="img"
        className="w-full h-full object-contain object-bottom transition-opacity duration-500 [mask-image:linear-gradient(to_bottom,black_78%,transparent_99%)] [-webkit-mask-image:linear-gradient(to_bottom,black_78%,transparent_99%)]"
        style={{
          opacity: isReady ? 1 : 0,
        }}
      />
    </div>
  );
}

export default EditorialDuotonePortrait;
