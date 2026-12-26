"use client";

import { QRCodeSVG } from "qrcode.react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Note } from "@/components/Note";
import { useCelebration } from "@/hooks/useCelebration";
import type { Spray } from "@/lib/chain";
import { flag, usd } from "@/lib/config";

type Drop = { key: string; value: number; left: number; dur: number; drift: number; r0: number; r1: number; w: number };

const DENOMS = [1, 5, 10, 20];

/** The projector view: notes rain for every spray that lands on Stellar. */
export default function ScreenPage() {
  const id = Number(useParams<{ id: string }>().id);
  const [drops, setDrops] = useState<Drop[]>([]);
  const [url, setUrl] = useState("");
  const [glow, setGlow] = useState(0);

  const onNew = useCallback((fresh: Spray[]) => {
    const add: Drop[] = [];
    for (const s of fresh) {
      const v = Number(s.note) / 1e7;
      const value = DENOMS.includes(v) ? v : 1;
      for (let i = 0; i < Math.min(s.count, 25); i++) {
        add.push({
          key: `${s.key}-${i}`,
          value,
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
  }, []);

  const { event, total, sprayers, leaders, countries, recent } = useCelebration(id, onNew);
  // Until something new lands, show the latest few from history.
  const board = recent.slice(0, 5).map((s) => ({ key: s.key, s }));
  const shown = useTicker(total);

  useEffect(() => setUrl(`${window.location.origin}/e/${id}`), [id]);

  return (
    <main className="relative h-screen w-screen overflow-hidden gele">
      <div className="pointer-events-none absolute inset-0 z-20">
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
            <Note value={d.value} width={d.w} className="drop-shadow-[0_12px_20px_rgba(0,0,0,0.5)]" />
          </div>
        ))}
      </div>

      <div className="relative z-10 grid h-full grid-cols-[1fr_360px] gap-8 p-10">
        <section className="flex min-h-0 flex-col">
          <p className="text-xl uppercase tracking-[0.35em] text-gold/80">{event?.kind}</p>
          <h1 className="font-display text-6xl font-extrabold leading-[1.02] xl:text-7xl">{event?.title ?? " "}</h1>

          <div className="mt-6 flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-hidden pb-6">
            {board.map(({ key, s }) => (
              <div key={key} className="card flex w-fit items-center gap-3 px-5 py-3 text-2xl pop">
                <span className="text-3xl">{flag(s.origin)}</span>
                <b>{s.name}</b>
                <span className="opacity-70">sprayed</span>
                <b className="text-gold">{usd(s.amount)}</b>
              </div>
            ))}
          </div>
          <div>
            <p className="text-lg uppercase tracking-[0.3em] opacity-60">Sprayed so far</p>
            <p key={glow} className="font-display text-[9rem] font-extrabold leading-none text-gold glow tabular-nums">
              {usd(shown)}
            </p>
            <p className="mt-3 text-2xl opacity-80">
              {sprayers} {sprayers === 1 ? "guest" : "guests"}
              {countries.length > 0 && (
                <>
                  {" "}
                  · live from <span className="text-3xl">{countries.map(flag).join(" ")}</span>
                </>
              )}
            </p>
          </div>

        </section>

        <aside className="flex flex-col gap-6">
          <div className="card p-6">
            <h2 className="text-sm uppercase tracking-[0.3em] text-gold/80">Top sprayers</h2>
            <ol className="mt-3 space-y-3">
              {leaders.slice(0, 5).map((l, i) => (
                <li key={l.guest} className="flex items-center justify-between text-xl">
                  <span className="truncate">
                    <span className="mr-2 opacity-60">{i === 0 ? "👑" : i + 1}</span>
                    {flag(l.origin)} {l.name}
                  </span>
                  <b className="text-gold tabular-nums">{usd(l.total)}</b>
                </li>
              ))}
              {!leaders.length && <li className="text-lg opacity-50">Waiting for the first note…</li>}
            </ol>
          </div>

          <div className="card mt-auto flex flex-col items-center p-6 text-center">
            <div className="rounded-2xl bg-cream p-4">{url && <QRCodeSVG value={url} size={220} />}</div>
            <p className="mt-4 font-display text-3xl font-extrabold">Scan to spray</p>
            <p className="mt-1 text-sm opacity-70">No app. Face ID and you&apos;re in.</p>
            <p className="mt-3 break-all text-xs opacity-50">{url.replace(/^https?:\/\//, "")}</p>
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
      setV(k < 1 ? BigInt(Math.round((a + (b - a) * e) / 1e7)) * 10_000_000n : target);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}
