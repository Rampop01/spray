"use client";

import { useEffect, useState } from "react";
import { Note } from "@/components/Note";
import { Ankara } from "@/components/Vibe";

type Slide = {
  city: string;
  flag: string;
  kind: string;
  title: string;
  total: string;
  feed: [string, string, number][];
  guest: [string, string];
  bundle: number;
  note: 1 | 5 | 10 | 20;
};

const SLIDES: Slide[] = [
  {
    city: "Lagos",
    flag: "🇳🇬",
    kind: "Wedding",
    title: "Tolu & Dayo",
    total: "$2,480",
    feed: [
      ["🇬🇧", "Aunty Bisi", 20],
      ["🇳🇬", "Chioma", 5],
    ],
    guest: ["🇺🇸", "Uncle Femi"],
    bundle: 38,
    note: 20,
  },
  {
    city: "London",
    flag: "🇬🇧",
    kind: "30th Birthday",
    title: "Ada at 30",
    total: "$1,145",
    feed: [
      ["🇳🇬", "Mummy Ada", 20],
      ["🇬🇭", "Kwame", 10],
    ],
    guest: ["🇬🇧", "Tunde"],
    bundle: 45,
    note: 10,
  },
  {
    city: "Houston",
    flag: "🇺🇸",
    kind: "Naming ceremony",
    title: "Baby Ifeoluwa",
    total: "$860",
    feed: [
      ["🇨🇦", "Uncle Segun", 10],
      ["🇳🇬", "Grandma Ronke", 20],
    ],
    guest: ["🇳🇬", "Grandma Ronke"],
    bundle: 25,
    note: 5,
  },
];

const EVERY_MS = 4200;

export function HeroCarousel() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % SLIDES.length), EVERY_MS);
    return () => clearInterval(t);
  }, [paused]);

  const s = SLIDES[i];

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Spray at celebrations around the world"
    >
      {/* City tabs */}
      <div className="relative z-20 mx-auto mb-4 flex w-fit gap-1 rounded-full border border-cream/15 bg-ink/70 p-1 backdrop-blur">
        {SLIDES.map((x, n) => (
          <button
            key={x.city}
            onClick={() => setI(n)}
            aria-label={`Show ${x.city}`}
            aria-current={n === i}
            className={`relative overflow-hidden rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              n === i ? "bg-gold text-ink" : "text-cream/70 hover:text-cream"
            }`}
          >
            {x.flag} {x.city}
            {n === i && !paused && (
              <span
                key={`bar-${i}`}
                className="carousel-bar absolute bottom-0 left-0 h-0.5 bg-ink/40"
                style={{ animationDuration: `${EVERY_MS}ms` }}
              />
            )}
          </button>
        ))}
      </div>

      <div key={s.city} className="carousel-in">
        <Devices s={s} />
      </div>
    </div>
  );
}

function Devices({ s }: { s: Slide }) {
  return (
    <div className="relative mx-auto h-[540px] w-full max-w-[460px]">
      {/* Big screen behind */}
      <div className="absolute right-0 top-6 w-[330px] rotate-[4deg] rounded-2xl border border-cream/15 bg-ink/90 p-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <p className="text-[10px] uppercase tracking-[0.3em] text-gold/80">
            {s.kind}
          </p>
          <p className="text-[10px] text-cream/60">
            📍 {s.city} {s.flag}
          </p>
        </div>
        <p className="font-display text-xl font-extrabold leading-tight">
          {s.title}
        </p>
        <p className="mt-6 text-[10px] uppercase tracking-[0.25em] text-cream/50">
          Sprayed so far
        </p>
        <p className="font-display text-5xl font-extrabold text-gold">
          {s.total}
        </p>
        <div className="mt-3 space-y-1.5 text-xs">
          {s.feed.map(([f, name, amt]) => (
            <p key={name} className="w-fit rounded-lg bg-cream/10 px-2 py-1">
              {f} <b>{name}</b> sprayed <b className="text-gold">${amt}</b>
            </p>
          ))}
        </div>
        <Note
          value={10}
          width={100}
          className="absolute -right-6 top-24 rotate-[25deg] drop-shadow-xl"
        />
      </div>

      {/* Phone in front */}
      <div className="absolute bottom-0 left-0 w-[245px] -rotate-[5deg] rounded-[2.4rem] border-[6px] border-[#0d0619] bg-ink p-3 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.8)]">
        <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-cream/20" />
        <Ankara height={8} className="rounded" />
        <p className="mt-3 text-[9px] uppercase tracking-[0.25em] text-gold/80">
          {s.kind} · live
        </p>
        <p className="font-display text-base font-extrabold">{s.title}</p>
        <div className="mt-2 flex justify-between text-[10px]">
          <span>
            {s.guest[0]} {s.guest[1]}
          </span>
          <span>
            Bundle <b className="text-gold">${s.bundle}</b>
          </span>
        </div>
        <div className="gele mt-2 grid h-40 place-items-center rounded-2xl border border-cream/10 bg-cream/5">
          <Note value={s.note} width={180} className="wobble drop-shadow-2xl" />
        </div>
        <p className="mt-2 text-center text-[9px] uppercase tracking-[0.25em] text-cream/50">
          Swipe up to spray
        </p>
        <div className="mt-2 grid grid-cols-4 gap-1">
          {([1, 5, 10, 20] as const).map((v) => (
            <div
              key={v}
              className={
                v === s.note ? "rounded-md ring-1 ring-gold" : "opacity-60"
              }
            >
              <Note value={v} width={50} />
            </div>
          ))}
        </div>
      </div>

      {/* Notes flying off the phone */}
      <Note
        value={s.note}
        width={120}
        className="absolute -left-4 top-44 -rotate-12 opacity-95 drop-shadow-xl"
      />
      <Note
        value={5}
        width={90}
        className="absolute left-10 top-6 rotate-12 opacity-75 drop-shadow-xl"
      />
    </div>
  );
}
