"use client";

import { useEffect, useRef, useState } from "react";
import { friendly } from "@/components/Onboard";
import {
  ANCHOR,
  type AnchorTx,
  anchorError,
  anchorLogin,
  getAnchorTx,
  startDeposit,
} from "@/lib/anchor";
import { CONFIG, type Currency, explorerTx, money } from "@/lib/config";
import type { Saved } from "@/lib/wallet";

type Step = "idle" | "signing" | "form" | "waiting" | "done";

const STATUS: Record<string, string> = {
  incomplete: "Waiting for your payment details…",
  pending_user_transfer_start: "Waiting for your payment to reach the partner…",
  pending_user_transfer_complete: "Payment received…",
  pending_anchor: "Payment received. Sending it to your wallet…",
  pending_stellar: "Settling on Stellar…",
  pending_external: "Waiting for your bank…",
  pending_trust: "Getting your wallet ready…",
  completed: "Added to your wallet",
};

/** "Add money" from a bank or card through a Stellar anchor (SEP-45 sign-in, SEP-24 deposit). */
export function AddMoney({
  saved,
  cur,
  onDone,
  onClose,
}: {
  saved: Saved;
  cur: Currency;
  onDone?: () => void;
  onClose?: () => void;
}) {
  const [amt, setAmt] = useState("10");
  const [step, setStep] = useState<Step>("idle");
  const [err, setErr] = useState("");
  const [tx, setTx] = useState<AnchorTx | null>(null);
  const job = useRef<{ token: string; id: string; url: string } | null>(null);
  const popup = useRef<Window | null>(null);

  const amount = Number(amt);
  const okAmount = amount >= ANCHOR.min && amount <= ANCHOR.max;
  const local = "USD";

  useEffect(() => {
    if (!job.current || !["form", "waiting"].includes(step)) return;
    let live = true;
    const tick = async () => {
      try {
        const t = await getAnchorTx(job.current!.token, job.current!.id);
        if (!live) return;
        setTx(t);
        if (t.status !== "incomplete") popup.current?.close();
        if (t.status !== "incomplete" && step === "form") setStep("waiting");
        if (t.status === "completed") {
          setStep("done");
          onDone?.();
        } else if (
          t.status.startsWith("error") ||
          ["refunded", "expired", "no_market"].includes(t.status)
        ) {
          setErr(anchorError(t, cur));
          job.current = null;
          setStep("idle");
        }
      } catch {}
    };
    tick();
    const i = setInterval(tick, 3000);
    return () => {
      live = false;
      clearInterval(i);
    };
  }, [step, onDone, cur]);

  const begin = async () => {
    setErr("");
    setTx(null);
    setStep("signing");
    try {
      const token = await anchorLogin(saved);
      const { id, url } = await startDeposit(token, saved, cur, amount);
      job.current = { token, id, url };
      setStep("form");
    } catch (e) {
      setErr(friendly(e));
      setStep("idle");
    }
  };

  const openForm = () => {
    if (!job.current) return;
    popup.current = window.open(
      job.current.url,
      "spray-addmoney",
      "width=480,height=760",
    );
    if (!popup.current) window.location.href = job.current.url;
    setStep("waiting");
  };

  const reset = () => {
    job.current = null;
    setTx(null);
    setErr("");
    setStep("idle");
  };

  const got = (t: AnchorTx) =>
    money(BigInt(Math.round(Number(t.amount_out ?? 0) * 1e7)), cur, 2);

  return (
    <div className="pop mt-4 space-y-3 rounded-2xl bg-cream/5 p-4 text-left">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold">Add money</h3>
        <span className="rounded-full bg-cream/10 px-2.5 py-1 text-[11px] opacity-70">
          via {ANCHOR.name}
        </span>
      </div>
      <p className="text-xs opacity-60">
        Pay from your bank or card on a licensed Stellar anchor&apos;s page, in
        your own currency. They send {cur.code} straight to your Spray wallet.
        {CONFIG.network === "testnet" && (
          <>
            {" "}
            On testnet this is SDF&apos;s test anchor: the payment is simulated,{" "}
            {ANCHOR.min}–{ANCHOR.max} {local} each time.
          </>
        )}
      </p>

      {step === "idle" && (
        <>
          <div className="flex gap-2">
            <input
              className="field min-w-0 flex-1"
              inputMode="decimal"
              aria-label={`Amount in ${local}`}
              value={amt}
              onChange={(e) => setAmt(e.target.value)}
            />
            <span className="grid place-items-center px-2 text-sm opacity-70">
              {local}
            </span>
          </div>
          <button
            className="btn btn-gold w-full"
            disabled={!okAmount}
            onClick={begin}
          >
            Add {okAmount ? `${amount} ${local}` : "money"} with Face ID
          </button>
          {!okAmount && (
            <p className="text-xs opacity-60">
              Between {ANCHOR.min} and {ANCHOR.max} {local} each time.
            </p>
          )}
        </>
      )}

      {step === "signing" && (
        <p className="text-sm">Signing in to the partner with Face ID…</p>
      )}

      {step === "form" && (
        <div className="space-y-2">
          <p className="text-sm">
            ✓ Signed in. Now pay on the partner&apos;s secure page, with{" "}
            <b>
              {amt} {local}
            </b>{" "}
            as the amount.
          </p>
          <button className="btn btn-gold w-full" onClick={openForm}>
            Pay on the partner&apos;s page ↗
          </button>
        </div>
      )}

      {step === "waiting" && (
        <div className="space-y-2">
          <p className="text-sm">
            {STATUS[tx?.status ?? "incomplete"] ?? tx?.status}
          </p>
          <p className="text-xs opacity-60">
            Finish in the window that opened (amount: {amt} {local}). This
            updates on its own.
          </p>
          {(!tx || tx.status === "incomplete") && (
            <button className="text-xs underline opacity-70" onClick={openForm}>
              Open the page again
            </button>
          )}
        </div>
      )}

      {step === "done" && tx && (
        <div className="space-y-2">
          <p className="rounded-2xl bg-leaf/15 p-3 text-leaf">
            🎉 <b>{got(tx)}</b> added to your wallet.
          </p>
          <div className="flex gap-4 text-xs">
            {tx.stellar_transaction_id && (
              <a
                className="text-gold/80 underline"
                href={explorerTx(tx.stellar_transaction_id)}
                target="_blank"
              >
                Payment on Stellar ↗
              </a>
            )}
            {tx.more_info_url && (
              <a
                className="text-gold/80 underline"
                href={tx.more_info_url}
                target="_blank"
              >
                Partner receipt ↗
              </a>
            )}
          </div>
          <button className="btn btn-ghost w-full py-2 text-sm" onClick={reset}>
            Add more
          </button>
        </div>
      )}

      {err && <p className="text-sm text-coral">{err}</p>}
      {onClose && step !== "signing" && (
        <button className="w-full text-xs underline opacity-60" onClick={onClose}>
          Close
        </button>
      )}
    </div>
  );
}
