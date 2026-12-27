"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { friendly } from "@/components/Onboard";
import { Ankara } from "@/components/Vibe";
import { useWallet } from "@/hooks/useWallet";
import { getEventsByHost, type SprayEvent } from "@/lib/chain";
import { CURRENCIES, currencyOf, flag, money } from "@/lib/config";
import { getBalance } from "@/lib/chain";
import { connectWallet, loadSaved } from "@/lib/wallet";

type Row = { id: number; event: SprayEvent };

export default function Dashboard() {
  const { saved, ready, balance } = useWallet();
  const [xlm, setXlm] = useState<bigint | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!saved?.contractId) return;
    let live = true;
    setRows(null);
    getEventsByHost(saved.contractId)
      .then((r) => live && setRows(r))
      .catch((e) => live && setErr(friendly(e)));
    return () => {
      live = false;
    };
  }, [saved?.contractId]);

  const signIn = async () => {
    setBusy(true);
    setErr("");
    try {
      await connectWallet(loadSaved());
    } catch (e) {
      setErr(friendly(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!saved?.contractId) return;
    getBalance(saved.contractId, CURRENCIES.XLM.id)
      .then(setXlm)
      .catch(() => {});
  }, [saved?.contractId, balance]);

  // Totals per currency: "$310 · 1,200 XLM".
  const sumOf = (code: "USDC" | "XLM") =>
    rows
      ?.filter((r) => currencyOf(r.event.token).code === code)
      .reduce((a, r) => a + BigInt(r.event.total), 0n) ?? 0n;
  const both = (usdc: bigint | null, lumens: bigint | null) =>
    [
      usdc !== null && money(usdc, "USDC", 2),
      lumens ? money(lumens, "XLM", 2) : null,
    ]
      .filter(Boolean)
      .join(" · ") || "…";

  return (
    <main className="w-full">
      <Ankara height={12} />
      <div className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-10">
        <nav className="flex items-center justify-between">
          <Link href="/" className="font-display text-xl font-extrabold">
            spray<span className="text-gold">.</span>
          </Link>
          <Link href="/new" className="btn btn-gold py-2.5 text-sm">
            + New celebration
          </Link>
        </nav>

        <h1 className="mt-8 font-display text-4xl font-extrabold md:text-5xl">
          My celebrations
        </h1>

        {ready && !saved && (
          <div className="card mt-6 max-w-md space-y-4 p-6">
            <p className="opacity-80">
              Sign in with the passkey you used to open your celebration. Your
              parties are read straight from Stellar, so this works on any
              device your passkey is on.
            </p>
            <button
              className="btn btn-gold w-full"
              disabled={busy}
              onClick={signIn}
            >
              {busy ? "Unlocking…" : "Sign in with Face ID"}
            </button>
            {err && <p className="text-sm text-coral">{err}</p>}
          </div>
        )}

        {saved && (
          <>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <Stat
                label="Signed in as"
                value={`${flag(saved.origin)} ${saved.name || "Host"}`}
              />
              <Stat
                label="In your wallet"
                value={balance === null ? "…" : both(balance, xlm)}
                gold
              />
              <Stat
                label="Sprayed across your parties"
                value={
                  rows
                    ? both(sumOf("USDC"), sumOf("XLM")).replace(/\.00/g, "")
                    : "…"
                }
                gold
              />
            </div>

            <div className="mt-8 space-y-3">
              {rows === null && !err && (
                <p className="opacity-60">
                  Finding your celebrations on Stellar…
                </p>
              )}
              {err && <p className="text-sm text-coral">{err}</p>}
              {rows?.length === 0 && (
                <div className="card p-6">
                  <p className="opacity-80">
                    No celebrations yet on this wallet.
                  </p>
                  <Link href="/new" className="btn btn-gold mt-4 inline-flex">
                    Open your first celebration
                  </Link>
                </div>
              )}
              {rows?.map(({ id, event: e }) => (
                <div
                  key={id}
                  className="card flex flex-col gap-4 p-5 md:flex-row md:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs uppercase tracking-[0.25em] text-gold/80">
                      {e.kind} ·{" "}
                      <span className={e.open ? "text-leaf" : "opacity-60"}>
                        {e.open ? "● Open" : "Closed"}
                      </span>
                    </p>
                    <p className="truncate font-display text-2xl font-extrabold">
                      {e.title}
                    </p>
                    <p className="text-sm opacity-60">
                      {e.sprayers} {e.sprayers === 1 ? "guest" : "guests"} ·{" "}
                      {new Date(Number(e.created_at) * 1000).toLocaleDateString(
                        undefined,
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        },
                      )}
                    </p>
                  </div>
                  <p className="font-display text-4xl font-extrabold text-gold">
                    {money(e.total, currencyOf(e.token))}
                  </p>
                  <div className="flex gap-2">
                    <Link
                      href={`/e/${id}/host`}
                      className="btn btn-gold py-2.5 text-sm"
                    >
                      Dashboard
                    </Link>
                    <Link
                      href={`/e/${id}/screen`}
                      target="_blank"
                      className="btn btn-ghost py-2.5 text-sm"
                    >
                      Big screen
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function Stat({
  label,
  value,
  gold,
}: {
  label: string;
  value: string;
  gold?: boolean;
}) {
  return (
    <div className="card p-5">
      <p className="text-xs uppercase tracking-[0.25em] opacity-60">{label}</p>
      <p
        className={`mt-1 truncate font-display text-2xl font-extrabold ${gold ? "text-gold" : ""}`}
      >
        {value}
      </p>
    </div>
  );
}
