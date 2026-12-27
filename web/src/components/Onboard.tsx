"use client";

import { useEffect, useState } from "react";
import { COUNTRIES, flag, guessCountry } from "@/lib/config";
import { connectWallet, createWallet, loadSaved } from "@/lib/wallet";

/** Name, country, then a passkey. No app, no seed phrase. */
export function Onboard({
  cta = "Continue with Face ID",
  onDone,
  nameLabel = "Your name on the big screen",
  namePlaceholder = "e.g. Aunty Bisi",
  originLabel = "Spraying from",
  blocked = false,
}: {
  cta?: string;
  onDone?: () => void;
  nameLabel?: string;
  namePlaceholder?: string;
  originLabel?: string;
  /** Keep the buttons disabled (e.g. until the rest of a form is filled). */
  blocked?: boolean;
}) {
  const [name, setName] = useState("");
  const [origin, setOrigin] = useState("NG");
  const [busy, setBusy] = useState<"" | "create" | "connect">("");
  const [err, setErr] = useState("");

  useEffect(() => setOrigin(guessCountry()), []);

  const go = async (mode: "create" | "connect") => {
    setErr("");
    setBusy(mode);
    try {
      if (mode === "create") await createWallet(name.trim(), origin);
      else await connectWallet(loadSaved());
      onDone?.();
    } catch (e) {
      setErr(friendly(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="card p-5 space-y-4 pop">
      <div>
        <label className="text-sm opacity-70">{nameLabel}</label>
        <input
          className="field mt-1"
          placeholder={namePlaceholder}
          maxLength={32}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div>
        <label className="text-sm opacity-70">{originLabel}</label>
        <select
          className="field mt-1"
          value={origin}
          onChange={(e) => setOrigin(e.target.value)}
        >
          {COUNTRIES.map(([cc, n]) => (
            <option key={cc} value={cc} className="text-black">
              {flag(cc)} {n}
            </option>
          ))}
        </select>
      </div>
      <button
        className="btn btn-gold w-full"
        disabled={blocked || !name.trim() || !!busy}
        onClick={() => go("create")}
      >
        {busy === "create" ? "Setting up your wallet…" : cta}
      </button>
      <button
        className="w-full text-sm opacity-70 underline underline-offset-4"
        disabled={blocked || !!busy}
        onClick={() => go("connect")}
      >
        {busy === "connect" ? "Unlocking…" : "I already have a Spray wallet"}
      </button>
      {err && <p className="text-coral text-sm">{err}</p>}
      <p className="text-xs opacity-50 leading-relaxed">
        Your fingerprint or Face ID creates a wallet that only you control. No
        app to install, no seed phrase, no network fees.
      </p>
    </div>
  );
}

export function friendly(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/NotAllowed|cancel|abort/i.test(m))
    return "Cancelled. Tap again when you're ready.";
  if (/balance|resulting balance|#10\b/i.test(m))
    return "Not enough dollars in your wallet.";
  return m.length > 160 ? m.slice(0, 160) + "…" : m;
}
