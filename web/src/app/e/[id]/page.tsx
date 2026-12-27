"use client";

import Link from "next/link";
import { Logo } from "@/components/Logo";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Note } from "@/components/Note";
import { Ankara } from "@/components/Vibe";
import { Onboard, friendly } from "@/components/Onboard";
import { AddMoney } from "@/components/AddMoney";
import { useCelebration } from "@/hooks/useCelebration";
import { useWallet } from "@/hooks/useWallet";
import {
  CONFIG,
  UNIT,
  currencyOf,
  explorerTx,
  flag,
  money,
  noteLabel,
} from "@/lib/config";
import { embedUrl, swish } from "@/lib/media";
import { getBudgetLeft } from "@/lib/chain";
import {
  SESSION_HOURS,
  faucet,
  sessionFor,
  spray,
  startSession,
} from "@/lib/wallet";

type Flying = { key: number; value: number; dx: number; rot: number };

export default function GuestPage() {
  const id = Number(useParams<{ id: string }>().id);
  const { event, total, sprayers, recent, countries } = useCelebration(id);
  const cur = currencyOf(event?.token);
  const { saved, ready, balance, setBalance, refresh } = useWallet(cur.id);

  const [noteIdx, setNoteIdx] = useState(1);
  const note = cur.notes[noteIdx];
  const smallest = cur.notes[0];
  const [flying, setFlying] = useState<Flying[]>([]);
  const [pendingUsd, setPendingUsd] = useState(0);
  const [mine, setMine] = useState(0);
  const [lastTx, setLastTx] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [atVenue, setAtVenue] = useState(false);
  const [bundleIdx, setBundleIdx] = useState(1);
  const bundle = cur.bundles[bundleIdx];
  const [picking, setPicking] = useState(false);
  const [adding, setAdding] = useState(false);
  const [left, setLeft] = useState<bigint | null>(null);

  const queue = useRef(new Map<number, number>());
  const inflight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reserved = useRef(0); // dollars tapped but not yet confirmed
  const nextKey = useRef(0);
  const [combo, setCombo] = useState(0);
  const comboTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const session = sessionFor(saved, id);
  const live = !!session && !picking;
  const leftUsd = left === null ? null : Number(left) / 1e7;

  const refreshLeft = useCallback(async () => {
    if (!saved?.contractId || !session) return setLeft(null);
    try {
      setLeft(await getBudgetLeft(saved.contractId, cur.id));
    } catch {}
  }, [saved?.contractId, session, cur.id]);

  useEffect(() => {
    refreshLeft();
    const t = setInterval(refreshLeft, 8000);
    return () => clearInterval(t);
  }, [refreshLeft]);
  const stream = embedUrl(event?.stream_url ?? "");
  const balUsd = balance === null ? null : Number(balance) / 1e7;

  const flush = useCallback(async () => {
    if (inflight.current || !saved || queue.current.size === 0) return;
    inflight.current = true;
    const batch = [...queue.current.entries()];
    queue.current.clear();
    for (const [value, count] of batch) {
      try {
        const hash = await spray(saved, value, count);
        setLastTx(hash);
        setMine((m) => m + value * count);
      } catch (e) {
        setErr(friendly(e));
        refresh();
      } finally {
        reserved.current -= value * count;
        setPendingUsd(reserved.current);
      }
    }
    inflight.current = false;
    refresh();
    refreshLeft();
    if (queue.current.size) flush();
  }, [saved, refresh, refreshLeft]);

  const tap = useCallback(() => {
    setErr("");
    if (!saved || !live) return;
    if (leftUsd !== null && leftUsd - reserved.current < note) {
      setErr(
        leftUsd - reserved.current < smallest
          ? "Your bundle is finished. Add more to keep spraying."
          : "Not enough left in your bundle for that note.",
      );
      return;
    }
    if (balUsd !== null && balUsd - reserved.current < note) {
      setErr(
        balUsd < smallest
          ? "Your wallet is empty. Add money to keep spraying."
          : "Not enough in your wallet for that note.",
      );
      setAdding(true);
      return;
    }
    swish();
    setCombo((c) => c + 1);
    if (comboTimer.current) clearTimeout(comboTimer.current);
    comboTimer.current = setTimeout(() => setCombo(0), 1400);
    reserved.current += note;
    setPendingUsd(reserved.current);
    const f = {
      key: nextKey.current++,
      value: note,
      dx: (Math.random() - 0.5) * 160,
      rot: (Math.random() - 0.5) * 70,
    };
    setFlying((xs) => [...xs.slice(-14), f]);
    setTimeout(() => setFlying((xs) => xs.filter((x) => x.key !== f.key)), 950);
    queue.current.set(note, (queue.current.get(note) ?? 0) + 1);
    if (timer.current) clearTimeout(timer.current);
    // Taps in quick succession ride in one transaction.
    timer.current = setTimeout(flush, 900);
  }, [saved, live, balUsd, leftUsd, note, smallest, flush]);

  // Swipe up or tap on the note.
  const start = useRef<number | null>(null);
  const onDown = (e: React.PointerEvent) => (start.current = e.clientY);
  const onUp = (e: React.PointerEvent) => {
    if (start.current === null) return;
    const dy = start.current - e.clientY;
    start.current = null;
    if (dy > 30 || Math.abs(dy) < 10) tap();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Spacebar sprays, but never steal a space typed into a field.
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable]")) return;
      if (e.code === "Space" && live) {
        e.preventDefault();
        tap();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tap, live]);

  const unlock = async () => {
    if (!saved) return;
    setBusy("unlock");
    setErr("");
    try {
      // Adding to an open bundle keeps what was left of it.
      const total = (picking && leftUsd ? leftUsd : 0) + bundle;
      await startSession(saved, id, total);
      setPicking(false);
      setLeft(BigInt(Math.round(total * 1e7)));
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 },
        colors: ["#f5c542", "#ff6b5b", "#3ddc97", "#b88cff"],
      });
    } catch (e) {
      setErr(friendly(e));
    } finally {
      setBusy("");
    }
  };

  const topUp = async () => {
    if (!saved) return;
    setBusy("faucet");
    setErr("");
    try {
      const r = await faucet(saved.contractId, cur.code);
      setLastTx(r.hash);
      setBalance((b) => (b ?? 0n) + BigInt(r.amount) * UNIT);
      refresh();
    } catch (e) {
      setErr(friendly(e));
    } finally {
      setBusy("");
    }
  };

  if (event === null) return <Missing />;

  return (
    <>
      <Ankara height={8} />
      <main className="mx-auto w-full max-w-md px-4 pb-10 pt-4 select-none">
        <header className="flex items-center justify-between">
          <Link href="/" aria-label="Spray home">
            <Logo height={46} />
          </Link>
          <span className="rounded-full bg-leaf/15 px-3 py-1 text-xs font-semibold text-leaf">
            ● LIVE
          </span>
        </header>

        <section className="mt-4">
          <p className="text-sm uppercase tracking-[0.2em] text-gold/80">
            {event?.kind ?? "…"}
          </p>
          <h1 className="font-display text-4xl font-extrabold leading-[1.05]">
            {event?.title ?? "Loading…"}
          </h1>
          <p className="mt-1 text-sm opacity-70">
            <b className="text-cream">{money(total, cur)}</b> sprayed by{" "}
            {sprayers} {sprayers === 1 ? "guest" : "guests"}
            {countries.length > 1 && <> from {countries.map(flag).join(" ")}</>}
          </p>
        </section>

        {stream && !atVenue && (
          <div className="mt-4 overflow-hidden rounded-2xl border border-cream/10 bg-black aspect-video">
            <iframe
              src={stream}
              className="h-full w-full"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              title="Livestream"
            />
          </div>
        )}
        {stream && (
          <button
            className="mt-2 text-xs opacity-60 underline"
            onClick={() => setAtVenue((v) => !v)}
          >
            {atVenue
              ? "Show the livestream"
              : "I'm at the venue, hide the livestream"}
          </button>
        )}

        {ready && !saved && (
          <div className="mt-6">
            <div className="relative mb-5 h-28">
              <Note
                value={cur.notes[0]}
                currency={cur.code}
                width={130}
                className="absolute left-2 top-6 -rotate-12 drop-shadow-xl"
              />
              <Note
                value={cur.notes[2]}
                currency={cur.code}
                width={140}
                className="absolute right-4 top-0 rotate-12 drop-shadow-xl"
              />
              <Note
                value={cur.notes[3]}
                currency={cur.code}
                width={170}
                className="wobble absolute left-1/2 top-8 -translate-x-1/2 drop-shadow-2xl"
              />
            </div>
            <p className="mb-4 text-center font-display text-2xl font-extrabold">
              Join the party.{" "}
              <span className="serif-i text-gold">Make it rain.</span>
            </p>
            <Onboard cta="Join and spray with Face ID" />
          </div>
        )}

        {saved && !live && (
          <div className="card mt-6 p-5 pop">
            <p className="font-display text-2xl font-bold">
              How much are you bringing tonight, {saved.name || "friend"}?
            </p>
            <p className="mt-1 text-sm opacity-70">
              Like a bundle of notes in your pocket. One Face ID sets it, then
              every tap sprays with no prompts for {SESSION_HOURS} hours. Spray
              can never take more than this, and only for this celebration.
            </p>
            <div className="mt-4 grid grid-cols-4 gap-2">
              {cur.bundles.map((b, i) => (
                <button
                  key={b}
                  onClick={() => setBundleIdx(i)}
                  className={`rounded-2xl py-3 font-display text-lg font-bold transition ${
                    bundle === b ? "bg-gold text-ink" : "bg-cream/10"
                  }`}
                >
                  {noteLabel(b, cur)}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs opacity-60">
              In your wallet: {balUsd === null ? "…" : money(balance!, cur, 2)}
              {balUsd !== null &&
                balUsd < bundle &&
                CONFIG.network === "testnet" && (
                  <>
                    {" · "}
                    <button
                      className="underline"
                      onClick={topUp}
                      disabled={!!busy}
                    >
                      {busy === "faucet"
                        ? "adding…"
                        : `get ${noteLabel(cur.faucet, cur)} test ${cur.code === "USDC" ? "dollars" : "lumens"}`}
                    </button>
                  </>
                )}
              {" · "}
              <button
                className="underline"
                onClick={() => setAdding((a) => !a)}
              >
                add money
              </button>
            </p>
            {adding && saved && (
              <AddMoney
                saved={saved}
                cur={cur}
                onDone={refresh}
                onClose={() => setAdding(false)}
              />
            )}
            <button
              className="btn btn-gold mt-4 w-full"
              onClick={unlock}
              disabled={!!busy}
            >
              {busy === "unlock"
                ? "Confirm with Face ID…"
                : picking
                  ? `Add ${noteLabel(bundle, cur)} to my bundle`
                  : `Bring ${noteLabel(bundle, cur)} and start spraying`}
            </button>
            {picking && (
              <button
                className="mt-2 w-full text-sm opacity-60 underline"
                onClick={() => setPicking(false)}
              >
                Keep my current bundle
              </button>
            )}
          </div>
        )}

        {saved && live && (
          <>
            <div className="mt-5 flex items-center justify-between text-sm">
              <span className="opacity-70">
                {flag(saved.origin)} {saved.name}
              </span>
              <span>
                Bundle left{" "}
                <b className="text-gold">
                  {leftUsd === null
                    ? "…"
                    : money(
                        Math.max(
                          0,
                          Math.min(leftUsd, balUsd ?? leftUsd) - pendingUsd,
                        ) * 1e7,
                        cur,
                        2,
                      )}
                </b>
              </span>
            </div>

            <div
              className="relative mt-4 flex h-64 cursor-pointer touch-none items-center justify-center rounded-3xl gele card"
              onPointerDown={onDown}
              onPointerUp={onUp}
            >
              <div className="absolute inset-x-0 top-3 text-center text-xs uppercase tracking-[0.25em] opacity-60">
                Tap or swipe up to spray
              </div>
              <Note
                value={note}
                currency={cur.code}
                width={260}
                className={`drop-shadow-[0_20px_30px_rgba(0,0,0,0.45)] ${combo === 0 ? "wobble" : ""}`}
              />
              {combo >= 2 && (
                <div
                  key={combo}
                  className="pop absolute right-4 top-10 rotate-6 rounded-full bg-coral px-3 py-1 font-display text-lg font-extrabold text-ink shadow-lg"
                >
                  ×{combo} {combo >= 5 ? "🔥" : ""}
                </div>
              )}
              {pendingUsd > 0 && (
                <div className="absolute bottom-3 rounded-full bg-black/40 px-3 py-1 text-xs">
                  sending {money(pendingUsd * 1e7, cur)}…
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2">
              {cur.notes.map((v, i) => (
                <button
                  key={v}
                  onClick={() => setNoteIdx(i)}
                  className={`rounded-2xl p-1 transition ${note === v ? "ring-2 ring-gold bg-cream/10" : "opacity-70"}`}
                >
                  <Note value={v} currency={cur.code} width={80} />
                </button>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="opacity-70">
                You sprayed{" "}
                <b className="text-cream">{money(mine * 1e7, cur)}</b>
              </span>
              <span className="flex gap-2">
                <button
                  className="btn btn-ghost py-2 text-xs"
                  onClick={() => setAdding((a) => !a)}
                >
                  Add money
                </button>
                <button
                  className="btn btn-ghost py-2 text-xs"
                  onClick={() => setPicking(true)}
                >
                  Add to my bundle
                </button>
              </span>
            </div>
            {adding && !picking && (
              <AddMoney
                saved={saved}
                cur={cur}
                onDone={refresh}
                onClose={() => setAdding(false)}
              />
            )}
            {lastTx && (
              <a
                className="mt-2 block text-xs text-gold/80 underline"
                href={explorerTx(lastTx)}
                target="_blank"
              >
                Last transaction on Stellar ↗
              </a>
            )}
          </>
        )}

        {err && (
          <p className="mt-3 rounded-xl bg-coral/15 p-3 text-sm text-coral">
            {err}
          </p>
        )}

        <section className="mt-8">
          <h2 className="text-sm uppercase tracking-[0.2em] opacity-60">
            Just sprayed
          </h2>
          <ul className="mt-2 space-y-2">
            {recent.slice(0, 12).map((s) => (
              <li
                key={s.key}
                className="card flex items-center justify-between px-4 py-2 text-sm pop"
              >
                <span>
                  {flag(s.origin)} <b>{s.name}</b>
                </span>
                <span className="text-gold">
                  {money(s.amount, cur)}{" "}
                  <span className="opacity-60">
                    ({s.count}×{noteLabel(Number(s.note) / 1e7, cur)})
                  </span>
                </span>
              </li>
            ))}
            {!recent.length && (
              <li className="text-sm opacity-50">Be the first to spray.</li>
            )}
          </ul>
        </section>

        {flying.map((f) => (
          <div
            key={f.key}
            className="flying"
            style={
              {
                "--dx": `${f.dx}px`,
                "--rot": `${f.rot}deg`,
              } as React.CSSProperties
            }
          >
            <Note value={f.value} currency={cur.code} width={200} />
          </div>
        ))}
      </main>
    </>
  );
}

function Missing() {
  return (
    <main className="mx-auto max-w-md p-8 text-center">
      <h1 className="font-display text-2xl font-bold">No celebration here</h1>
      <p className="mt-2 opacity-70">
        Check the link or QR code you were given.
      </p>
      <Link className="btn btn-gold mt-6" href="/">
        Go home
      </Link>
    </main>
  );
}
