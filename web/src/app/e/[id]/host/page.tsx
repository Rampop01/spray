"use client";

import Link from "next/link";
import { Logo } from "@/components/Logo";
import { QRCodeSVG } from "qrcode.react";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CashOut } from "@/components/CashOut";
import { friendly } from "@/components/Onboard";
import { useCelebration } from "@/hooks/useCelebration";
import { useWallet } from "@/hooks/useWallet";
import {
  CONFIG,
  currencyOf,
  explorerContract,
  explorerTx,
  flag,
  money,
} from "@/lib/config";
import { closeCelebration, setStream, withdraw } from "@/lib/wallet";

export default function HostPage() {
  return (
    <Suspense>
      <Host />
    </Suspense>
  );
}

function Host() {
  const id = Number(useParams<{ id: string }>().id);
  const isNew = useSearchParams().get("new") === "1";
  const { event, total, sprayers, leaders, recent, countries } =
    useCelebration(id);
  const cur = currencyOf(event?.token);
  const { saved, balance, refresh } = useWallet(cur.id);
  const [origin, setOrigin] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{
    ok: boolean;
    text: string;
    tx?: string;
  } | null>(null);
  const [stream, setStreamUrl] = useState("");
  const [to, setTo] = useState("");
  const [amt, setAmt] = useState("");

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => setStreamUrl(event?.stream_url ?? ""), [event?.stream_url]);

  const isHost = !!saved && saved.contractId === event?.host;
  const guestUrl = `${origin}/e/${id}`;

  const run = async (
    label: string,
    fn: () => Promise<string | { hash: string }>,
    ok: string,
  ) => {
    setBusy(label);
    setMsg(null);
    try {
      const r = await fn();
      const tx = typeof r === "string" ? r : r.hash;
      setMsg({ ok: true, text: ok, tx });
      refresh();
    } catch (e) {
      setMsg({ ok: false, text: friendly(e) });
    } finally {
      setBusy("");
    }
  };

  const [copied, setCopied] = useState(false);
  const inviteText = `You're invited to spray at ${event?.title ?? "our celebration"}! 💸 Watch live and spray from anywhere, no app needed: ${guestUrl}`;
  const copy = async () => {
    await navigator.clipboard.writeText(guestUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const whatsapp = () =>
    window.open(
      `https://wa.me/?text=${encodeURIComponent(inviteText)}`,
      "_blank",
    );
  const share = async () => {
    if (navigator.share)
      await navigator
        .share({ title: event?.title, text: inviteText, url: guestUrl })
        .catch(() => {});
    else copy();
  };

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <nav className="flex items-center justify-between">
        <Link href="/" aria-label="Spray home">
          <Logo height={46} />
        </Link>
        <Link
          href="/dashboard"
          className="text-sm font-semibold opacity-80 hover:opacity-100"
        >
          My celebrations →
        </Link>
      </nav>

      {isNew && (
        <div className="mt-4 rounded-2xl bg-leaf/15 p-4 text-leaf pop">
          🎉 Your celebration is open on Stellar. Share the link, put the screen
          on the projector, and let it rain.
        </div>
      )}

      <section className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-gold/80">
            {event?.kind}
          </p>
          <h1 className="font-display text-4xl font-extrabold">
            {event?.title ?? "…"}
          </h1>
          <p className="mt-1 text-sm opacity-70">
            {event?.open === false ? "Closed" : "Open"} · {sprayers} sprayers
            {countries.length > 0 && <> · {countries.map(flag).join(" ")}</>}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm opacity-60">Sprayed</p>
          <p className="font-display text-5xl font-extrabold text-gold">
            {money(total, cur)}
          </p>
        </div>
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-[auto_1fr]">
        <div className="card flex flex-col items-center p-5">
          <div className="rounded-xl bg-cream p-3">
            {origin && <QRCodeSVG value={guestUrl} size={150} />}
          </div>
          <p className="mt-2 text-xs opacity-60">
            Guests at the venue scan to spray
          </p>
        </div>
        <div className="card space-y-3 p-5">
          <div>
            <p className="text-sm font-semibold">Invite link</p>
            <p className="text-xs opacity-60">
              For guests who can&apos;t scan, and family watching from abroad.
            </p>
          </div>
          <div className="flex gap-2">
            <input
              readOnly
              value={guestUrl.replace(/^https?:\/\//, "")}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Invite link"
              className="field min-w-0 flex-1 font-mono text-sm"
            />
            <button className="btn btn-ghost shrink-0" onClick={copy}>
              {copied ? "Copied ✓" : "Copy"}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button className="btn btn-gold" onClick={whatsapp}>
              Send on WhatsApp
            </button>
            <button className="btn btn-ghost" onClick={share}>
              Share…
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Link
              className="btn btn-ghost"
              href={`/e/${id}/screen`}
              target="_blank"
            >
              Open big screen
            </Link>
            <Link className="btn btn-ghost" href={`/e/${id}`} target="_blank">
              Guest view
            </Link>
          </div>
        </div>
      </section>

      {isHost && (
        <section className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="card space-y-3 p-5">
            <h2 className="font-display text-xl font-bold">Your wallet</h2>
            <p className="font-display text-3xl font-extrabold">
              {balance === null ? "…" : money(balance, cur, 2)}
            </p>
            <p className="text-xs opacity-60">
              Every spray lands here directly, minus a 1% Spray fee. Send it to
              any Stellar address, or cash out to your bank.
            </p>
            <input
              className="field"
              placeholder="G… or C… address"
              value={to}
              onChange={(e) => setTo(e.target.value.trim())}
            />
            <input
              className="field"
              placeholder={`Amount in ${cur.code === "USDC" ? "USD" : "XLM"}`}
              inputMode="decimal"
              value={amt}
              onChange={(e) => setAmt(e.target.value)}
            />
            <button
              className="btn btn-gold w-full"
              disabled={!to || !(Number(amt) > 0) || !!busy}
              onClick={() =>
                run(
                  "withdraw",
                  () => withdraw(saved!, to, Number(amt), cur.id),
                  "Sent.",
                )
              }
            >
              {busy === "withdraw" ? "Sending…" : "Withdraw"}
            </button>
          </div>
          <CashOut
            saved={saved!}
            cur={cur}
            balance={balance}
            onDone={refresh}
          />
          <div className="card space-y-3 p-5">
            <h2 className="font-display text-xl font-bold">Livestream</h2>
            <input
              className="field"
              placeholder="https://youtube.com/live/…"
              value={stream}
              onChange={(e) => setStreamUrl(e.target.value)}
            />
            <button
              className="btn btn-ghost w-full"
              disabled={!!busy}
              onClick={() =>
                run(
                  "stream",
                  () => setStream(saved!, id, stream.trim()),
                  "Livestream updated.",
                )
              }
            >
              {busy === "stream" ? "Saving…" : "Save livestream link"}
            </button>
            <hr className="border-cream/10" />
            <button
              className="btn btn-ghost w-full text-coral"
              disabled={!!busy || event?.open === false}
              onClick={() =>
                confirm(
                  "Close the celebration? Guests will no longer be able to spray.",
                ) &&
                run(
                  "close",
                  () => closeCelebration(saved!, id),
                  "Celebration closed.",
                )
              }
            >
              {event?.open === false
                ? "Closed"
                : busy === "close"
                  ? "Closing…"
                  : "Close celebration"}
            </button>
          </div>
        </section>
      )}

      {msg && (
        <p
          className={`mt-4 rounded-xl p-3 text-sm ${msg.ok ? "bg-leaf/15 text-leaf" : "bg-coral/15 text-coral"}`}
        >
          {msg.text}{" "}
          {msg.tx && (
            <a className="underline" href={explorerTx(msg.tx)} target="_blank">
              View on Stellar ↗
            </a>
          )}
        </p>
      )}

      <section className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-sm uppercase tracking-[0.2em] opacity-60">
            Top sprayers
          </h2>
          <ol className="mt-3 space-y-2">
            {leaders.slice(0, 10).map((l, i) => (
              <li key={l.guest} className="flex justify-between">
                <span>
                  {i + 1}. {flag(l.origin)} {l.name}
                </span>
                <b className="text-gold">{money(l.total, cur)}</b>
              </li>
            ))}
            {!leaders.length && <li className="opacity-50">No sprays yet.</li>}
          </ol>
        </div>
        <div className="card p-5">
          <h2 className="text-sm uppercase tracking-[0.2em] opacity-60">
            Every note, on-chain
          </h2>
          <ul className="mt-3 max-h-72 space-y-2 overflow-auto text-sm">
            {recent.map((s) => (
              <li key={s.key} className="flex justify-between gap-2">
                <span className="truncate">
                  {flag(s.origin)} {s.name} · {money(s.amount, cur)}
                </span>
                <a
                  className="shrink-0 text-gold/80 underline"
                  href={explorerTx(s.txHash)}
                  target="_blank"
                >
                  tx ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <p className="mt-8 text-center text-xs opacity-40">
        Contract{" "}
        <a
          className="underline"
          href={explorerContract(CONFIG.sprayId)}
          target="_blank"
        >
          {CONFIG.sprayId.slice(0, 6)}…{CONFIG.sprayId.slice(-4)}
        </a>{" "}
        · Stellar {CONFIG.network}
      </p>
    </main>
  );
}
