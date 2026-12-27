"use client";

import { useId } from "react";

/**
 * The Spray wordmark: "spray" filled with the Ankara print, a thin outline so
 * it holds on any background, and a gold note flying off the "y".
 */
export function Logo({
  height = 36,
  tone = "dark",
  className = "",
}: {
  height?: number;
  /** "dark" = on the dark site (cream outline); "light" = on cream/white. */
  tone?: "dark" | "light";
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const outline = tone === "dark" ? "#fff6e5" : "#1a0b2e";
  return (
    <svg
      viewBox="0 0 400 140"
      height={height}
      width={(height * 400) / 140}
      className={className}
      role="img"
      aria-label="Spray"
    >
      <defs>
        <pattern
          id={`${id}a`}
          width="56"
          height="28"
          patternUnits="userSpaceOnUse"
          patternTransform="scale(0.8)"
        >
          <rect width="56" height="28" fill="#f5c542" />
          <path d="M0 14 L14 0 L28 14 L14 28 Z" fill="#6a35c9" />
          <path d="M28 14 L42 0 L56 14 L42 28 Z" fill="#ff6b5b" />
          <circle cx="14" cy="14" r="5" fill="#f5c542" />
          <circle cx="42" cy="14" r="5" fill="#3ddc97" />
          <circle cx="14" cy="14" r="2" fill="#1a0b2e" />
          <circle cx="42" cy="14" r="2" fill="#1a0b2e" />
          <path d="M28 0 L28 28" stroke="#1a0b2e" strokeWidth="2" />
        </pattern>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe07a" />
          <stop offset="1" stopColor="#d99a1e" />
        </linearGradient>
      </defs>

      <text
        x="10"
        y="100"
        fontSize="108"
        fontWeight="800"
        letterSpacing="-2"
        fill={`url(#${id}a)`}
        stroke={outline}
        strokeWidth="3"
        paintOrder="stroke"
        style={{ fontFamily: "var(--font-bric), system-ui, sans-serif" }}
      >
        spray
      </text>

      {/* The note, flying off the "y" */}
      <g transform="translate(300 8) rotate(18)">
        <rect x="1" y="1" width="90" height="44" rx="7" fill={`url(#${id}g)`} />
        <rect
          x="5"
          y="5"
          width="82"
          height="36"
          rx="5"
          fill="none"
          stroke="#3a2604"
          strokeOpacity=".35"
          strokeWidth="1.4"
          strokeDasharray="3 2.2"
        />
        <circle cx="68" cy="23" r="13" fill="#fff" fillOpacity=".3" />
        <path
          d="M68 14v18M72.5 17.5c-1-1.4-2.6-2-4.5-2-2.7 0-4.5 1.3-4.5 3.2 0 4.6 9.4 2.2 9.4 6.9 0 2-1.9 3.4-4.9 3.4-2.1 0-3.9-.8-5-2.2"
          fill="none"
          stroke="#3a2604"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <rect
          x="13"
          y="13"
          width="28"
          height="5"
          rx="2.5"
          fill="#3a2604"
          fillOpacity=".55"
        />
        <rect
          x="13"
          y="22"
          width="18"
          height="3"
          rx="1.5"
          fill="#3a2604"
          fillOpacity=".35"
        />
        <rect
          x="13"
          y="30"
          width="24"
          height="3"
          rx="1.5"
          fill="#3a2604"
          fillOpacity=".35"
        />
      </g>
    </svg>
  );
}
