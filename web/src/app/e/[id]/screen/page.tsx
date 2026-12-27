"use client";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Note } from "@/components/Note";
import { Ankara, hypeLine } from "@/components/Vibe";
import { useCelebration } from "@/hooks/useCelebration";
import type { Spray } from "@/lib/chain";
import {
  CURRENCIES,
  type Currency,
  type CurrencyCode,
  currencyOf,
  flag,
  money,
} from "@/lib/config";

type Drop = {
  key: string;
  value: number;
  currency: CurrencyCode;
  left: number;
  dur: number;
  drift: number;
  r0: number;
  r1: number;
  w: number;
};

/** The projector view: notes rain for every spray that lands on Stellar. */
export default function ScreenPage() {
  const id = Number(useParams<{ id: string }>().id);
  const [drops, setDrops] = useState<Drop[]>([]);
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const copyUrl = () => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const [glow, setGlow] = useState(0);
  const [hype, setHype] = useState<{
    key: number;
    line: string;
    s: Spray;
  } | null>(null);
  const hypeN = useRef(0);
  // onNew is created before the event loads; read the currency through a ref.
  const curRef = useRef<Currency>(CURRENCIES.USDC);

  const onNew = useCallback((fresh: Spray[]) => {
    const add: Drop[] = [];
    for (const s of fresh) {
      const notes = curRef.current.notes;
      const v = Number(s.note) / 1e7;
      const value = notes.includes(v) ? v : notes[0];
      for (let i = 0; i < Math.min(s.count, 25); i++) {
        add.push({
          key: `${s.key}-${i}`,
          value,
          currency: curRef.current.code,
          left: Math.random() * 92,
          dur: 3.8 + Math.random() * 3,
          drift: (Math.random() - 0.5) * 200,
          r0: (Math.random() - 0.5) * 90,
          r1: (Math.random() - 0.5) * 540,
          w: 130 + Math.random() * 70,
        });
      }
    }
    setDrops((d) => [...d, ...add].slice(-160));
    setTimeout(() => setDrops((d) => d.filter((x) => !add.includes(x))), 7500);
    setGlow((g) => g + 1);

    // Big moments get the crowd going.
    const big = fresh.reduce<Spray | null>(
      (m, s) => (!m || s.amount > m.amount ? s : m),
      null,
    );
    const top = BigInt(curRef.current.notes[3]) * 10_000_000n;
    if (big && (big.amount >= top || big.count >= 5)) {
      const n = ++hypeN.current;
      setHype({ key: n, line: hypeLine(n), s: big });
      const colors = ["#f5c542", "#ff6b5b", "#3ddc97", "#b88cff", "#fff6e5"];
      confetti({
        particleCount: 140,
        spread: 100,
        origin: { x: 0.35, y: 0.55 },
        colors,
        scalar: 1.2,
      });
      setTimeout(
        () =>
          confetti({
            particleCount: 90,
            angle: 120,
            spread: 70,
            origin: { x: 1, y: 0.8 },
            colors,
          }),
        250,
      );
      setTimeout(() => setHype((h) => (h?.key === n ? null : h)), 2700);
    }
  }, []);

  const { event, total, sprayers, leaders, countries, recent } = useCelebration(
    id,
    onNew,
  );
  // Until something new lands, show the latest few from history.
  const board = recent.slice(0, 5).map((s) => ({ key: s.key, s }));
  const cur = currencyOf(event?.token);
  curRef.current = cur;
  const shown = useTicker(total);

  useEffect(() => setUrl(`${window.location.origin}/e/${id}`), [id]);

  return (
    <main className="relative flex min-h-screen w-full flex-col overflow-x-hidden gele">
      <div className="absolute inset-x-0 top-0 z-30">
        <Ankara height={12} />
      </div>
      <div className="absolute inset-x-0 bottom-0 z-30">
        <Ankara height={12} />
      </div>
      {hype && (
        <div
          key={hype.key}
          className="pointer-events-none fixed inset-0 z-40 grid place-items-center px-4 bg-[radial-gradient(ellipse_at_center,rgba(26,11,46,0.85)_0%,rgba(26,11,46,0.55)_35%,transparent_65%)]"
        >
          <div className="hype text-center">
            <p className="font-display text-6xl font-extrabold leading-none text-shine proj:text-[8rem] drop-shadow-[0_10px_40px_rgba(0,0,0,0.6)]">
              {hype.line}
            </p>
            <p className="mt-4 text-2xl font-bold drop-shadow-lg proj:text-4xl">
              {flag(hype.s.origin)} {hype.s.name} sprayed{" "}
              <span className="text-gold">{money(hype.s.amount, cur)}</span>
            </p>
          </div>
        </div>
      )}
      <div className="pointer-events-none fixed inset-0 z-20">
        {drops.map((d) => (
          <div
            key={d.key}
            className="raining"
            style={
              {
                left: `${d.left}%`,
                "--dur": `${d.dur}s`,
                "--drift": `${d.drift}px`,
                "--r0": `${d.r0}deg`,
                "--r1": `${d.r1}deg`,
              } as React.CSSProperties
            }
          >
            <Note
              value={d.value}
              currency={d.currency}
              width={d.w}
              className="drop-shadow-[0_12px_20px_rgba(0,0,0,0.5)]"
            />
          </div>
        ))}
      </div>

      <div className="relative z-10 grid flex-1 gap-8 px-5 pb-16 pt-10 lg:grid-cols-[1fr_360px] proj:grid-cols-[1fr_380px] proj:px-10 proj:pb-12 proj:pt-14">
        <section className="flex min-h-0 flex-col">
          <nav className="mb-4 flex items-center gap-3 text-sm">
            <Link
              href="/"
              className="rounded-full border border-cream/15 bg-ink/60 px-3 py-1.5 opacity-70 backdrop-blur transition hover:opacity-100"
            >
              ← Back
            </Link>
            <Link
              href={`/e/${id}`}
              className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1.5 font-semibold text-gold opacity-80 transition hover:opacity-100"
            >
              Join &amp; spray →
            </Link>
          </nav>
          <p className="text-base uppercase tracking-[0.35em] text-gold/80 proj:text-xl">
            {event?.kind}
          </p>
          <h1 className="font-display text-4xl font-extrabold leading-[1.02] sm:text-5xl proj:text-6xl xl:proj:text-7xl">
            {event?.title ?? " "}
          </h1>

          <div className="mt-6 flex flex-1 flex-col justify-end gap-3 pb-6">
            {board.map(({ key, s }) => (
              <div
                key={key}
                className="card flex w-fit items-center gap-3 px-4 py-2.5 text-lg pop proj:px-5 proj:py-3 proj:text-2xl"
              >
                <span className="text-2xl proj:text-3xl">{flag(s.origin)}</span>
                <b>{s.name}</b>
                <span className="opacity-70">sprayed</span>
                <b className="text-gold">{money(s.amount, cur)}</b>
              </div>
            ))}
          </div>
          <div>
            <p className="text-lg uppercase tracking-[0.3em] opacity-60">
              Sprayed so far
            </p>
            <p
              key={glow}
              className="font-display text-7xl font-extrabold leading-none text-gold glow tabular-nums sm:text-8xl proj:text-[9rem]"
            >
              {money(shown, cur)}
            </p>
            <p className="mt-3 text-lg opacity-80 proj:text-2xl">
              {sprayers} {sprayers === 1 ? "guest" : "guests"}
              {countries.length > 0 && (
                <>
                  {" "}
                  · live from{" "}
                  <span className="text-3xl">
                    {countries.map(flag).join(" ")}
                  </span>
                </>
              )}
            </p>
          </div>
        </section>

        <aside className="flex flex-col gap-6">
          <div className="card p-6">
            <h2 className="text-sm uppercase tracking-[0.3em] text-gold/80">
              Top sprayers
            </h2>
            {leaders[0] && (
              <div className="mt-3 rounded-2xl bg-gradient-to-r from-gold/25 to-coral/20 p-4">
                <p className="text-xs uppercase tracking-[0.3em] text-gold">
                  👑 Odogwu of the night
                </p>
                <p className="mt-1 truncate font-display text-3xl font-extrabold">
                  {flag(leaders[0].origin)} {leaders[0].name}
                </p>
                <p className="font-display text-2xl font-bold text-gold">
                  {money(leaders[0].total, cur)}
                </p>
              </div>
            )}
            <ol className="mt-3 space-y-3">
              {leaders.slice(1, 6).map((l, i) => (
                <li
                  key={l.guest}
                  className="flex items-center justify-between text-xl"
                >
                  <span className="truncate">
                    <span className="mr-2 opacity-60">{i + 2}</span>
                    {flag(l.origin)} {l.name}
                  </span>
                  <b className="text-gold tabular-nums">
                    {money(l.total, cur)}
                  </b>
                </li>
              ))}
              {!leaders.length && (
                <li className="text-lg opacity-50">
                  Waiting for the first note…
                </li>
              )}
            </ol>
          </div>

          <div className="card mt-auto flex flex-col items-center p-5 text-center">
            <div className="rounded-2xl bg-cream p-4">
              {url && (
                <QRCodeSVG
                  value={url}
                  size={160}
                  className="proj:h-[200px] proj:w-[200px]"
                />
              )}
            </div>
            <p className="mt-4 font-display text-3xl font-extrabold">
              Scan to spray
            </p>
            <p className="mt-1 text-sm opacity-70">
              No app. Face ID and you&apos;re in.
            </p>
            <p className="mt-3 text-xs uppercase tracking-[0.25em] opacity-50">
              or open
            </p>
            <p className="mt-1 font-mono text-base font-semibold text-gold xl:text-lg">
              {url.replace(/^https?:\/\//, "")}
            </p>
            <button
              onClick={copyUrl}
              className="mt-2 rounded-full border border-gold/40 px-4 py-1 text-sm font-semibold text-gold transition hover:bg-gold/10"
            >
              {copied ? "Copied ✓" : "Copy invite link"}
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
}

/** Count up smoothly to the new total. */
function useTicker(target: bigint) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = Number(from.current);
    const b = Number(target);
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 1200);
      const e = 1 - (1 - k) ** 3;
      // Tick in whole dollars; land exactly on the target.
      setV(
        k < 1
          ? BigInt(Math.round((a + (b - a) * e) / 1e7)) * 10_000_000n
          : target,
      );
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}
