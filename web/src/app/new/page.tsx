"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Onboard, friendly } from "@/components/Onboard";
import { useWallet } from "@/hooks/useWallet";
import { Note } from "@/components/Note";
import { CURRENCIES, type CurrencyCode, noteLabel } from "@/lib/config";
import { loadSaved, openCelebration, type Saved } from "@/lib/wallet";

const KINDS = [
  "Wedding",
  "Birthday",
  "Naming ceremony",
  "Graduation",
  "Celebration of life",
  "House warming",
  "Party",
];

export default function NewCelebration() {
  const router = useRouter();
  const { saved, ready } = useWallet();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState(KINDS[0]);
  const [stream, setStream] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("USDC");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const hasTitle = !!title.trim();

  const create = async (wallet: Saved | null) => {
    if (!wallet || !hasTitle) return;
    setBusy(true);
    setErr("");
    try {
      const { result } = await openCelebration(
        wallet,
        title.trim(),
        kind,
        stream.trim(),
        currency,
      );
      router.push(`/e/${result}/host?new=1`);
    } catch (e) {
      setErr(friendly(e));
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 md:max-w-5xl md:px-8 md:py-10">
      <nav className="flex items-center justify-between">
        <Link href="/" className="font-display text-xl font-extrabold">
          spray<span className="text-gold">.</span>
        </Link>
        <Link
          href="/dashboard"
          className="text-sm font-semibold opacity-80 hover:opacity-100"
        >
          My celebrations →
        </Link>
      </nav>
      <h1 className="mt-6 font-display text-4xl font-extrabold leading-tight md:text-5xl">
        Open your celebration
      </h1>
      <p className="mt-2 opacity-70">
        Guests spray into your own wallet. You get every note the moment it
        lands, in dollars or lumens.
      </p>

      <div className="mt-6 grid items-start gap-6 md:mt-10 md:grid-cols-2">
        <section>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-gold/80">
            1 · The celebration
          </p>
          <div className="card space-y-4 p-5">
            <div>
              <label htmlFor="title" className="text-sm opacity-70">
                Event name
              </label>
              <input
                id="title"
                className="field mt-1"
                placeholder="Tolu & Dayo's Wedding"
                maxLength={80}
                value={title}
                autoFocus
                onChange={(e) => setTitle(e.target.value)}
              />
              <p className="mt-1 text-xs opacity-50">
                Shown on the big screen and on every guest&apos;s phone.
              </p>
            </div>
            <div>
              <label htmlFor="kind" className="text-sm opacity-70">
                What are we celebrating?
              </label>
              <select
                id="kind"
                className="field mt-1"
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                {KINDS.map((k) => (
                  <option key={k} className="text-black">
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-sm opacity-70">Guests spray in</p>
              <div
                className="mt-1 grid grid-cols-2 gap-2"
                role="radiogroup"
                aria-label="Currency"
              >
                {(["USDC", "XLM"] as const).map((code) => {
                  const c = CURRENCIES[code];
                  const on = currency === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setCurrency(code)}
                      className={`flex flex-col items-center gap-2 rounded-2xl border p-3 text-left transition ${
                        on
                          ? "border-gold bg-gold/10"
                          : "border-cream/15 opacity-70 hover:opacity-100"
                      }`}
                    >
                      <Note value={c.notes[3]} currency={code} width={110} />
                      <span className="text-center text-sm font-semibold">
                        {code === "USDC" ? "Dollars (USDC)" : "Lumens (XLM)"}
                        <span className="block text-xs font-normal opacity-60">
                          {c.notes.map((n) => noteLabel(n, c)).join(" · ")}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label htmlFor="stream" className="text-sm opacity-70">
                YouTube livestream link (optional)
              </label>
              <input
                id="stream"
                className="field mt-1"
                placeholder="https://youtube.com/live/…"
                maxLength={200}
                value={stream}
                onChange={(e) => setStream(e.target.value)}
              />
              <p className="mt-1 text-xs opacity-50">
                Family abroad watch here and spray in real time. You can add it
                later.
              </p>
            </div>
          </div>
        </section>

        <section>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-gold/80">
            2 · Your wallet
          </p>
          {!ready ? null : saved ? (
            <div className="card space-y-3 p-5">
              <p className="text-sm opacity-70">
                Signed in as <b className="opacity-100">{saved.name}</b>. The
                money lands in this wallet.
              </p>
              <button
                className="btn btn-gold w-full"
                disabled={!hasTitle || busy}
                onClick={() => create(saved)}
              >
                {busy ? "Opening on Stellar…" : "Open celebration"}
              </button>
            </div>
          ) : busy ? (
            <div className="card p-5 text-center pop">
              Wallet ready. Opening your celebration on Stellar…
            </div>
          ) : (
            <Onboard
              cta="Create wallet & open celebration"
              nameLabel="Your name (the host)"
              namePlaceholder="e.g. Tolu Adebayo"
              originLabel="Where you are"
              blocked={!hasTitle}
              onDone={() => create(loadSaved())}
            />
          )}
          {!hasTitle && (
            <p className="mt-2 text-xs opacity-50">Add the event name first.</p>
          )}
          {err && <p className="mt-3 text-sm text-coral">{err}</p>}
        </section>
      </div>
    </main>
  );
}
