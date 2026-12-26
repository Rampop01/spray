"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Onboard, friendly } from "@/components/Onboard";
import { useWallet } from "@/hooks/useWallet";
import { openCelebration } from "@/lib/wallet";

const KINDS = ["Wedding", "Birthday", "Naming ceremony", "Graduation", "Celebration of life", "House warming", "Party"];

export default function NewCelebration() {
  const router = useRouter();
  const { saved, ready } = useWallet();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState(KINDS[0]);
  const [stream, setStream] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const create = async () => {
    if (!saved) return;
    setBusy(true);
    setErr("");
    try {
      const { result } = await openCelebration(saved, title.trim(), kind, stream.trim());
      router.push(`/e/${result}/host?new=1`);
    } catch (e) {
      setErr(friendly(e));
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6">
      <Link href="/" className="font-display text-xl font-extrabold">
        spray<span className="text-gold">.</span>
      </Link>
      <h1 className="mt-6 font-display text-4xl font-extrabold leading-tight">Open your celebration</h1>
      <p className="mt-2 opacity-70">
        Guests spray into your own wallet. You get every note the moment it lands, in dollars.
      </p>

      {ready && !saved && (
        <div className="mt-6">
          <p className="mb-3 text-sm opacity-70">First, your wallet. This is where the money lands.</p>
          <Onboard cta="Create my wallet with Face ID" />
        </div>
      )}

      {saved && (
        <div className="card mt-6 space-y-4 p-5 pop">
          <div>
            <label className="text-sm opacity-70">Name of the celebration</label>
            <input
              className="field mt-1"
              placeholder="Tolu & Dayo's Wedding"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm opacity-70">What are we celebrating?</label>
            <select className="field mt-1" value={kind} onChange={(e) => setKind(e.target.value)}>
              {KINDS.map((k) => (
                <option key={k} className="text-black">
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm opacity-70">YouTube livestream link (optional)</label>
            <input
              className="field mt-1"
              placeholder="https://youtube.com/live/…"
              maxLength={200}
              value={stream}
              onChange={(e) => setStream(e.target.value)}
            />
            <p className="mt-1 text-xs opacity-50">Family abroad watch here and spray in real time. You can add it later.</p>
          </div>
          <button className="btn btn-gold w-full" disabled={!title.trim() || busy} onClick={create}>
            {busy ? "Opening on Stellar…" : "Open celebration"}
          </button>
          {err && <p className="text-sm text-coral">{err}</p>}
        </div>
      )}
    </main>
  );
}
