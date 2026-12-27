"use client";

/**
 * Add money from a bank or card, and cash out to a bank, through a Stellar anchor.
 *
 *  - SEP-45: the host's passkey smart wallet signs the anchor's login challenge.
 *  - SEP-24: the anchor's own page collects payment or bank details (opens in a popup).
 *    Deposits: the anchor pays USDC/XLM straight into the passkey wallet.
 *  - Payment: the wallet sends USDC/XLM to the anchor. The anchor's memo rides
 *    in a muxed (M…) address, which Stellar asset contracts accept since
 *    Protocol 23, so smart wallets can pay it.
 *
 * Testnet uses SDF's reference anchor, which simulates a payout to a bank in USD.
 */
import { Buffer } from "buffer";
import { Account, MuxedAccount, StrKey, xdr } from "@stellar/stellar-sdk";
import { server } from "./chain";
import { CONFIG, type Currency } from "./config";
import { connectWallet, getKit, relay, type Saved } from "./wallet";

export const ANCHOR = {
  home: process.env.NEXT_PUBLIC_ANCHOR_DOMAIN ?? "testanchor.stellar.org",
  name: process.env.NEXT_PUBLIC_ANCHOR_NAME ?? "Stellar test anchor",
  /** The test anchor allows 1 to 10 per deposit or withdrawal. */
  min: 1,
  max: 10,
};
const BASE = `https://${ANCHOR.home}`;

export type AnchorTx = {
  id: string;
  status: string;
  amount_in?: string;
  amount_out?: string;
  amount_out_asset?: string;
  amount_fee?: string;
  fee_details?: { total?: string };
  withdraw_anchor_account?: string;
  withdraw_memo?: string;
  withdraw_memo_type?: string;
  more_info_url?: string;
  message?: string;
  stellar_transaction_id?: string;
  to?: string;
};

/** SEP-45 sends a XDR var-array of auth entries: a u32 count, then the entries. */
function splitEntries(b64: string): xdr.SorobanAuthorizationEntry[] {
  const buf = Buffer.from(b64, "base64");
  const n = buf.readUInt32BE(0);
  const out: xdr.SorobanAuthorizationEntry[] = [];
  let off = 4;
  for (let k = 0; k < n; k++) {
    let end = off + 8;
    for (; end <= buf.length; end += 4) {
      try {
        out.push(xdr.SorobanAuthorizationEntry.fromXDR(buf.subarray(off, end)));
        break;
      } catch {}
    }
    if (end > buf.length)
      throw new Error("The bank partner sent a challenge we could not read");
    off = end;
  }
  return out;
}

function joinEntries(es: xdr.SorobanAuthorizationEntry[]): string {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(es.length);
  return Buffer.concat([head, ...es.map((e) => e.toXDR())]).toString("base64");
}

const tokenKey = (c: string) => `spray:anchor:${ANCHOR.home}:${c}`;

/** Sign in to the anchor with the host's passkey (one Face ID). Cached for the session. */
export async function anchorLogin(s: Saved): Promise<string> {
  const cached = sessionStorage.getItem(tokenKey(s.contractId));
  if (cached) {
    const { token, exp } = JSON.parse(cached) as { token: string; exp: number };
    if (exp > Date.now() / 1000 + 60) return token;
  }
  const ch = await (
    await fetch(
      `${BASE}/sep45/auth?account=${s.contractId}&home_domain=${ANCHOR.home}`,
    )
  ).json();
  if (!ch.authorization_entries)
    throw new Error(ch.error ?? "The bank partner is not answering");

  const k = getKit();
  if (k.contractId !== s.contractId) await connectWallet(s);
  const latest = (await server.getLatestLedger()).sequence;
  const signed: xdr.SorobanAuthorizationEntry[] = [];
  for (const e of splitEntries(ch.authorization_entries)) {
    const cred = e.credentials();
    const mine =
      cred.switch() ===
        xdr.SorobanCredentialsType.sorobanCredentialsAddress() &&
      cred.address().address().switch() ===
        xdr.ScAddressType.scAddressTypeContract() &&
      StrKey.encodeContract(
        cred.address().address().contractId() as unknown as Buffer,
      ) === s.contractId;
    signed.push(
      mine
        ? await k.signAuthEntry(e, undefined, { expiration: latest + 60 })
        : e,
    );
  }
  const r = await fetch(`${BASE}/sep45/auth`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ authorization_entries: joinEntries(signed) }),
  });
  const j = await r.json();
  if (!j.token)
    throw new Error(j.error ?? "The bank partner refused the sign-in");
  const exp =
    JSON.parse(
      atob(j.token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    ).exp ?? 0;
  sessionStorage.setItem(
    tokenKey(s.contractId),
    JSON.stringify({ token: j.token, exp }),
  );
  return j.token;
}

/** Start a withdrawal. Returns the anchor's page for bank details. */
export async function startCashOut(
  token: string,
  s: Saved,
  cur: Currency,
  amount: number,
) {
  const r = await fetch(`${BASE}/sep24/transactions/withdraw/interactive`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      asset_code: cur.code === "XLM" ? "native" : "USDC",
      account: s.contractId,
      amount: String(amount),
      lang: "en",
    }),
  });
  const j = await r.json();
  if (!j.url) throw new Error(j.error ?? "Could not start the cash-out");
  return { id: j.id as string, url: j.url as string };
}

/** Start a deposit: the guest pays the anchor (bank or card), the anchor pays the wallet. */
export async function startDeposit(
  token: string,
  s: Saved,
  cur: Currency,
  amount: number,
) {
  const r = await fetch(`${BASE}/sep24/transactions/deposit/interactive`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      asset_code: cur.code === "XLM" ? "native" : "USDC",
      account: s.contractId,
      amount: String(amount),
      lang: "en",
    }),
  });
  const j = await r.json();
  if (!j.url) throw new Error(j.error ?? "Could not start adding money");
  return { id: j.id as string, url: j.url as string };
}

export async function getAnchorTx(token: string, id: string): Promise<AnchorTx> {
  const r = await fetch(`${BASE}/sep24/transaction?id=${id}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const j = await r.json();
  if (!j.transaction)
    throw new Error(j.error ?? "Could not read the bank partner's status");
  return j.transaction;
}
export const getCashOut = getAnchorTx;

/** The anchor's own error, in words a guest understands. */
export function anchorError(t: AnchorTx, cur: Currency): string {
  const m = t.message ?? "";
  if (/Error\(Contract, #10\)/.test(m))
    return `${ANCHOR.name} has run out of ${cur.code} to send right now. Please try again later.`;
  return m || "The bank partner could not finish this.";
}

/** Send the money to the anchor (one Face ID). The memo travels in a muxed address. */
export async function payCashOut(
  s: Saved,
  tx: AnchorTx,
  cur: Currency,
): Promise<string> {
  if (!tx.withdraw_anchor_account || !tx.amount_in)
    throw new Error("The bank partner has not said where to send yet");
  let to = tx.withdraw_anchor_account;
  if (tx.withdraw_memo) {
    if (tx.withdraw_memo_type && tx.withdraw_memo_type !== "id")
      throw new Error(
        "This bank partner needs a text memo, which smart wallets can't send yet",
      );
    to = new MuxedAccount(new Account(to, "0"), tx.withdraw_memo).accountId();
  }
  const k = getKit();
  if (k.contractId !== s.contractId) await connectWallet(s);
  const { SACClient } = await import("passkey-kit");
  const sac = new SACClient({
    rpcUrl: CONFIG.rpcUrl,
    networkPassphrase: CONFIG.passphrase,
  });
  const t = await sac.getSACClient(cur.id).transfer({
    from: s.contractId,
    to,
    amount: BigInt(Math.round(Number(tx.amount_in) * 1e7)),
  });
  await k.sign(t);
  return relay(t.built!.toXDR());
}
