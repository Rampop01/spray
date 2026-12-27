"use client";

import {
  Address,
  Keypair,
  hash,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk";
import type { AssembledTransaction } from "@stellar/stellar-sdk/contract";
import { PasskeyKit } from "passkey-kit";
import { IndexedDBStorage } from "passkey-kit/storage";
import { CONFIG, CURRENCIES, UNIT, type CurrencyCode } from "./config";
import { sprayClient } from "./chain";

/** What this browser remembers about its Spray wallet. No passkey secrets live here. */
export type Saved = {
  contractId: string;
  keyId: string;
  name: string;
  origin: string;
  /** A spraying session: one celebration, one budget, one throwaway key. */
  session?: {
    eventId: number;
    secret: string;
    expires: number;
    budget: number;
  };
};

const KEY = "spray:wallet:" + CONFIG.network;
export const SESSION_HOURS = 12;

let kit: PasskeyKit | null = null;
export function getKit() {
  kit ??= new PasskeyKit({
    rpcUrl: CONFIG.rpcUrl,
    networkPassphrase: CONFIG.passphrase,
    walletWasmHash: CONFIG.walletWasmHash,
    storage: new IndexedDBStorage("spray-" + CONFIG.network),
  });
  return kit;
}

export function loadSaved(): Saved | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

export function save(s: Saved) {
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("spray:wallet"));
}

export function forget() {
  localStorage.removeItem(KEY);
  getKit().disconnect();
  window.dispatchEvent(new Event("spray:wallet"));
}

export function sessionFor(s: Saved | null, eventId: number) {
  const x = s?.session;
  return x && x.eventId === eventId && x.expires * 1000 > Date.now() + 30_000
    ? x
    : null;
}

/** Submit through our relay route, which pays the fee. Returns the tx hash. */
export async function relay(xdrB64: string): Promise<string> {
  const r = await fetch("/api/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ xdr: xdrB64 }),
  });
  const j = await r.json();
  if (!r.ok || !j.hash) throw new Error(j.error || "Submission failed");
  return j.hash;
}

/** Face ID / fingerprint: make a passkey and deploy the wallet it controls. */
export async function createWallet(
  name: string,
  origin: string,
): Promise<Saved> {
  const k = getKit();
  const created = await k.createWallet("Spray", name || "Spray guest");
  const h = await relay(created.signedTx);
  await k.confirmWalletCreation(created, h);
  const conn = await k.connectWallet({ keyId: created.keyIdBase64 });
  const s: Saved = {
    contractId: conn.contractId,
    keyId: conn.keyIdBase64,
    name,
    origin,
  };
  save(s);
  return s;
}

/** Unlock an existing wallet with its passkey. */
export async function connectWallet(prev: Saved | null): Promise<Saved> {
  const k = getKit();
  const conn = await k.connectWallet(prev?.keyId ? { keyId: prev.keyId } : {});
  const same = prev?.contractId === conn.contractId;
  const s: Saved = {
    contractId: conn.contractId,
    keyId: conn.keyIdBase64,
    name: prev?.name ?? "",
    origin: prev?.origin ?? "NG",
    session: same ? prev?.session : undefined,
  };
  save(s);
  return s;
}

type SprayFns = {
  open: (a: {
    host: string;
    token: string;
    title: string;
    kind: string;
    stream_url: string;
  }) => Promise<AssembledTransaction<number>>;
  close: (a: { id: number }) => Promise<AssembledTransaction<null>>;
  set_stream: (a: {
    id: number;
    stream_url: string;
  }) => Promise<AssembledTransaction<null>>;
  start_session: (a: {
    guest: string;
    id: number;
    key: Buffer;
    budget: bigint;
    expires_at: bigint;
    name: string;
    origin: string;
  }) => Promise<AssembledTransaction<null>>;
  end_session: (a: { guest: string }) => Promise<AssembledTransaction<null>>;
  spray_signed: (a: {
    guest: string;
    note: bigint;
    count: number;
    signature: Buffer;
  }) => Promise<AssembledTransaction<bigint>>;
  session: (a: {
    guest: string;
  }) => Promise<
    AssembledTransaction<{ nonce: bigint; event_id: number } | undefined>
  >;
};

async function fns() {
  return (await sprayClient()) as unknown as SprayFns;
}

/** Sign with the passkey and relay. For rare actions: opening, closing, starting a session. */
async function withPasskey<T>(
  s: Saved,
  build: (c: SprayFns) => Promise<AssembledTransaction<T>>,
) {
  const k = getKit();
  if (k.contractId !== s.contractId) await connectWallet(s);
  const tx = await build(await fns());
  const result = tx.result;
  await k.sign(tx);
  const h = await relay(tx.built!.toXDR());
  return { hash: h, result };
}

/**
 * "How much are you bringing tonight?" One passkey prompt approves `budgetUsd`
 * of the celebration's token (USDC or XLM) for the Spray contract and registers a throwaway key that can spray
 * only at this celebration, for SESSION_HOURS.
 */
export async function startSession(
  s: Saved,
  eventId: number,
  budgetUsd: number,
): Promise<Saved> {
  const kp = Keypair.random();
  const expires = Math.floor(Date.now() / 1000) + SESSION_HOURS * 3600;
  await withPasskey(s, (c) =>
    c.start_session({
      guest: s.contractId,
      id: eventId,
      key: kp.rawPublicKey(),
      budget: BigInt(Math.round(budgetUsd * 1e7)),
      expires_at: BigInt(expires),
      name: s.name.slice(0, 32) || "A guest",
      origin: s.origin,
    }),
  );
  const next: Saved = {
    ...(loadSaved() ?? s),
    session: { eventId, secret: kp.secret(), expires, budget: budgetUsd },
  };
  save(next);
  nonces.delete(s.contractId);
  return next;
}

export async function endSession(s: Saved) {
  await withPasskey(s, (c) => c.end_session({ guest: s.contractId }));
  const next = { ...s, session: undefined };
  save(next);
  return next;
}

/** Must match Spray::spray_message: sha256(xdr((contract, guest, nonce, note, count))). */
export function sprayMessage(
  guest: string,
  nonce: bigint,
  note: bigint,
  count: number,
) {
  const payload = xdr.ScVal.scvVec([
    new Address(CONFIG.sprayId).toScVal(),
    new Address(guest).toScVal(),
    nativeToScVal(nonce, { type: "u64" }),
    nativeToScVal(note, { type: "i128" }),
    nativeToScVal(count, { type: "u32" }),
  ]).toXDR();
  return hash(payload);
}

const nonces = new Map<string, bigint>();

async function chainNonce(guest: string): Promise<bigint> {
  const c = await fns();
  const r = (await c.session({ guest })).result;
  return BigInt(r?.nonce ?? 0);
}

/** Spray `count` notes of `noteUsd` dollars. Signed by the session key: no prompt. */
export async function spray(s: Saved, noteUsd: number, count: number) {
  const sess = s.session;
  if (!sess) throw new Error("Start spraying first");
  const kp = Keypair.fromSecret(sess.secret);
  const note = BigInt(noteUsd) * UNIT;
  const nonce = nonces.get(s.contractId) ?? (await chainNonce(s.contractId));
  const signature = kp.sign(sprayMessage(s.contractId, nonce, note, count));
  const c = await fns();
  try {
    const tx = await c.spray_signed({
      guest: s.contractId,
      note,
      count,
      signature,
    });
    const h = await relay(tx.built!.toXDR());
    nonces.set(s.contractId, nonce + 1n);
    return h;
  } catch (e) {
    nonces.delete(s.contractId); // re-read from chain next time
    throw e;
  }
}

export function openCelebration(
  s: Saved,
  title: string,
  kind: string,
  stream: string,
  currency: CurrencyCode = "USDC",
) {
  return withPasskey(s, (c) =>
    c.open({
      host: s.contractId,
      token: CURRENCIES[currency].id,
      title,
      kind,
      stream_url: stream,
    }),
  );
}

export function closeCelebration(s: Saved, id: number) {
  return withPasskey(s, (c) => c.close({ id }));
}

export function setStream(s: Saved, id: number, url: string) {
  return withPasskey(s, (c) => c.set_stream({ id, stream_url: url }));
}

/** Celebrant cash-out: move USDC or XLM from the wallet to any Stellar address. */
export async function withdraw(
  s: Saved,
  to: string,
  amountUsd: number,
  tokenId: string = CONFIG.usdcId,
) {
  const k = getKit();
  if (k.contractId !== s.contractId) await connectWallet(s);
  const { SACClient } = await import("passkey-kit");
  const sac = new SACClient({
    rpcUrl: CONFIG.rpcUrl,
    networkPassphrase: CONFIG.passphrase,
  });
  const token = sac.getSACClient(tokenId);
  const tx = await token.transfer({
    from: s.contractId,
    to,
    amount: BigInt(Math.round(amountUsd * 1e7)),
  });
  await k.sign(tx);
  return relay(tx.built!.toXDR());
}

export async function faucet(addr: string, currency: CurrencyCode = "USDC") {
  const r = await fetch("/api/faucet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ address: addr, currency }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "Faucet failed");
  return j as { hash: string; amount: number; currency: CurrencyCode };
}
