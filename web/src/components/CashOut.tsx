"use client";

import { useEffect, useRef, useState } from "react";
import { friendly } from "@/components/Onboard";
import {
  ANCHOR,
  type AnchorTx,
  anchorLogin,
  getCashOut,
  payCashOut,
  startCashOut,
} from "@/lib/anchor";
import {
  CONFIG,
  type Currency,
  explorerTx,
  money,
  noteLabel,
} from "@/lib/config";
import type { Saved } from "@/lib/wallet";

type Step =
  | "idle"
  | "signing"
  | "form"
  | "waiting"
  | "confirm"
  | "paying"
  | "settling"
  | "done";

const STATUS: Record<string, string> = {
  incomplete: "Waiting for your bank details…",
  pending_user_transfer_start: "Ready for you to send",
  pending_anchor: "Bank partner is processing…",
  pending_stellar: "Settling on Stellar…",
  pending_external: "Sending to your bank…",
  completed: "Paid to your bank",
  error: "Something went wrong",
  refunded: "Refunded to your wallet",
};

/** "Cash out to bank" through a Stellar anchor (SEP-45 sign-in, SEP-24 withdrawal). */
export function CashOut({
  saved,
  cur,
  balance,
  onDone,
}: {
  saved: Saved;
  cur: Currency;
  balance: bigint | null;
  onDone?: () => void;
}) {
  const [amt, setAmt] = useState(String(cur.code === "XLM" ? 10 : 5));
  const [step, setStep] = useState<Step>("idle");
  const [err, setErr] = useState("");
  const [tx, setTx] = useState<AnchorTx | null>(null);
  const [payHash, setPayHash] = useState("");
  const job = useRef<{ token: string; id: string; url: string } | null>(null);
  const popup = useRef<Window | null>(null);

  const amount = Number(amt);
  const okAmount = amount >= ANCHOR.min && amount <= ANCHOR.max;
  const enough =
    balance === null || BigInt(Math.round(amount * 1e7)) <= balance;

  // Follow the anchor's status while a cash-out is open.
  useEffect(() => {
    if (!job.current || !["form", "waiting", "settling"].includes(step)) return;
    let live = true;
    const tick = async () => {
      try {
        const t = await getCashOut(job.current!.token, job.current!.id);
        if (!live) return;
        setTx(t);
        if (t.status === "pending_user_transfer_start" && step !== "settling") {
          popup.current?.close();
          setStep("confirm");
        } else if (t.status === "completed") {
          setStep("done");
          onDone?.();
        } else if (t.status === "error" || t.status === "refunded") {
          setErr(t.message || STATUS[t.status]);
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
  }, [step, onDone]);

  const begin = async () => {
    setErr("");
    setTx(null);
    setPayHash("");
    setStep("signing");
    try {
      const token = await anchorLogin(saved);
      const { id, url } = await startCashOut(token, saved, cur, amount);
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
      "spray-cashout",
      "width=480,height=760",
    );
    if (!popup.current) window.location.href = job.current.url;
    setStep("waiting");
  };

  const send = async () => {
    if (!tx) return;
    setErr("");
    setStep("paying");
    try {
      setPayHash(await payCashOut(saved, tx, cur));
      setStep("settling");
    } catch (e) {
      setErr(friendly(e));
      setStep("confirm");
    }
  };

  const reset = () => {
    job.current = null;
    setTx(null);
    setStep("idle");
  };

  const outLabel = (t: AnchorTx) =>
    `${Number(t.amount_out ?? 0).toFixed(2)} ${(t.amount_out_asset ?? "").replace("iso4217:", "")}`;

  return (
    <div className="card space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold">Cash out to bank</h2>
        <span className="rounded-full bg-cream/10 px-2.5 py-1 text-[11px] opacity-70">
          via {ANCHOR.name}
        </span>
      </div>
      <p className="text-xs opacity-60">
        A licensed Stellar anchor turns your {cur.code} into money in your bank
        account. You enter your bank details on their page, then confirm with
        Face ID.
        {CONFIG.network === "testnet" && (
          <>
            {" "}
            On testnet this is SDF&apos;s test anchor: the payout is simulated,{" "}
            {ANCHOR.min}–{ANCHOR.max} {cur.code} per cash-out.
          </>
        )}
      </p>

      {step === "idle" && (
        <>
          <div className="flex gap-2">
            <input
              className="field min-w-0 flex-1"
              inputMode="decimal"
              aria-label={`Amount in ${cur.code}`}
              value={amt}
              onChange={(e) => setAmt(e.target.value)}
            />
            <span className="grid place-items-center px-2 text-sm opacity-70">
              {cur.code}
            </span>
          </div>
          <button
            className="btn btn-gold w-full"
            disabled={!okAmount || !enough}
            onClick={begin}
          >
            Cash out {okAmount ? noteLabel(amount, cur) : ""} to bank
          </button>
          {!okAmount && (
            <p className="text-xs opacity-60">
              Between {ANCHOR.min} and {ANCHOR.max} {cur.code} per cash-out.
            </p>
          )}
          {okAmount && !enough && (
            <p className="text-xs text-coral">
              That&apos;s more than your wallet holds.
            </p>
          )}
        </>
      )}

      {step === "signing" && (
        <p className="pop text-sm">
          Signing in to the bank partner with Face ID…
        </p>
      )}

      {step === "form" && (
        <div className="pop space-y-2">
          <p className="text-sm">
            ✓ Signed in. Now add your bank details on the partner&apos;s secure
            page, with{" "}
            <b>
              {amt} {cur.code}
            </b>{" "}
            as the amount.
          </p>
          <button className="btn btn-gold w-full" onClick={openForm}>
            Add bank details ↗
          </button>
        </div>
      )}

      {step === "waiting" && (
        <div className="pop space-y-2">
          <p className="text-sm">
            {STATUS[tx?.status ?? "incomplete"] ?? tx?.status}
          </p>
          <p className="text-xs opacity-60">
            Finish the form in the window that opened (amount: {amt} {cur.code}
            ). This updates on its own.
          </p>
          <button className="text-xs underline opacity-70" onClick={openForm}>
            Open the form again
          </button>
        </div>
      )}

      {(step === "confirm" || step === "paying") && tx && (
        <div className="pop space-y-3">
          <div className="rounded-2xl bg-cream/5 p-4 text-sm">
            <Row
              k="You send"
              v={money(BigInt(Math.round(Number(tx.amount_in) * 1e7)), cur, 2)}
            />
            <Row
              k="Partner fee"
              v={`${Number(tx.fee_details?.total ?? tx.amount_fee ?? 0).toFixed(2)} ${cur.code}`}
            />
            <Row k="To your bank" v={outLabel(tx)} strong />
          </div>
          <button
            className="btn btn-gold w-full"
            disabled={step === "paying"}
            onClick={send}
          >
            {step === "paying" ? "Confirm with Face ID…" : "Confirm and send"}
          </button>
          <button
            className="w-full text-xs underline opacity-60"
            onClick={reset}
            disabled={step === "paying"}
          >
            Cancel
          </button>
        </div>
      )}

      {step === "settling" && (
        <div className="pop space-y-1 text-sm">
          <p>{STATUS[tx?.status ?? "pending_anchor"] ?? tx?.status}</p>
          {payHash && (
            <a
              className="text-xs text-gold/80 underline"
              href={explorerTx(payHash)}
              target="_blank"
            >
              Payment on Stellar ↗
            </a>
          )}
        </div>
      )}

      {step === "done" && tx && (
        <div className="pop space-y-2">
          <p className="rounded-2xl bg-leaf/15 p-4 text-leaf">
            🎉 <b>{outLabel(tx)}</b> paid to your bank.
          </p>
          <div className="flex gap-4 text-xs">
            {payHash && (
              <a
                className="text-gold/80 underline"
                href={explorerTx(payHash)}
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
            Cash out again
          </button>
        </div>
      )}

      {err && <p className="text-sm text-coral">{err}</p>}
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="flex justify-between py-0.5">
      <span className="opacity-70">{k}</span>
      <span className={strong ? "font-bold text-gold" : ""}>{v}</span>
    </div>
  );
}
