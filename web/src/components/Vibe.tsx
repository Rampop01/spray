"use client";

import { useEffect, useMemo, useState } from "react";
import { Note } from "./Note";

/**
 * Spray's own wax-print-inspired band: an original geometric pattern of
 * diamonds, circles and zigzags in the party palette. Not a copy of any
 * specific textile.
 */
export function Ankara({
  className = "",
  height = 28,
}: {
  className?: string;
  height?: number;
}) {
  return (
    <svg
      className={className}
      width="100%"
      height={height}
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <pattern
          id={`ank${height}`}
          width="56"
          height="28"
          patternUnits="userSpaceOnUse"
          patternTransform={`scale(${height / 28})`}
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
      </defs>
      <rect width="100%" height={height} fill={`url(#ank${height})`} />
    </svg>
  );
}

/** Endless soft note rain for backgrounds. Pure CSS once mounted. */
export function NoteRain({
  count = 18,
  opacity = 0.9,
}: {
  count?: number;
  opacity?: number;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(true), []);
  const notes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        i,
        value: [1, 5, 10, 20, 5, 1][i % 6],
        left: (i * 97) % 100,
        delay: -((i * 1.7) % 12),
        dur: 9 + ((i * 3.3) % 7),
        w: 90 + ((i * 37) % 80),
        drift: ((i % 5) - 2) * 60,
        r0: ((i * 53) % 90) - 45,
        r1: ((i * 71) % 720) - 360,
      })),
    [count],
  );
  if (!on) return null;
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ opacity }}
      aria-hidden
    >
      {notes.map((n) => (
        <div
          key={n.i}
          className="rain-loop"
          style={
            {
              left: `${n.left}%`,
              animationDuration: `${n.dur}s`,
              animationDelay: `${n.delay}s`,
              "--drift": `${n.drift}px`,
              "--r0": `${n.r0}deg`,
              "--r1": `${n.r1}deg`,
            } as React.CSSProperties
          }
        >
          <Note
            value={n.value}
            width={n.w}
            className="drop-shadow-[0_14px_18px_rgba(0,0,0,0.45)]"
          />
        </div>
      ))}
    </div>
  );
}

/** A horizontal marquee: children are repeated so the loop is seamless. */
export function Marquee({
  children,
  speed = 40,
}: {
  children: React.ReactNode;
  speed?: number;
}) {
  return (
    <div className="relative flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
      {[0, 1].map((k) => (
        <div
          key={k}
          className="marquee flex shrink-0 items-center gap-8 pr-8"
          style={{ animationDuration: `${speed}s` }}
          aria-hidden={k === 1}
        >
          {children}
        </div>
      ))}
    </div>
  );
}

const HYPE = [
  "Owo ti de! 💸",
  "Odogwu! 👑",
  "E don rain! 🌧️",
  "Spray am! 🔥",
  "Ijo ti bere! 💃🏾",
  "Na you biko! 🙌🏾",
];
export function hypeLine(seed: number) {
  return HYPE[seed % HYPE.length];
}
