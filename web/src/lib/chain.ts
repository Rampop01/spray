import {
  Address,
  contract,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { CONFIG } from "./config";

export const server = new rpc.Server(CONFIG.rpcUrl);

export type SprayEvent = {
  host: string;
  token: string;
  title: string;
  kind: string;
  stream_url: string;
  created_at: bigint;
  open: boolean;
  total: bigint;
  notes: bigint;
  sprayers: number;
};

export type Spray = {
  key: string;
  txHash: string;
  ledger: number;
  at: number;
  guest: string;
  note: bigint;
  count: number;
  amount: bigint;
  name: string;
  origin: string;
  eventTotal: bigint;
};

let clientP: Promise<contract.Client> | null = null;

/** Contract client whose spec is read from the chain. Writes are signed by the wallet. */
export function sprayClient() {
  clientP ??= contract.Client.from({
    contractId: CONFIG.sprayId,
    networkPassphrase: CONFIG.passphrase,
    rpcUrl: CONFIG.rpcUrl,
    publicKey: CONFIG.simSource,
  });
  return clientP;
}

export async function getEvent(id: number): Promise<SprayEvent | null> {
  const c = (await sprayClient()) as unknown as {
    event: (a: { id: number }) => Promise<{ result: SprayEvent }>;
  };
  try {
    const tx = await c.event({ id });
    return tx.result;
  } catch {
    return null;
  }
}

/** A wallet's balance of a Stellar asset contract (USDC by default). */
export async function getBalance(
  addr: string,
  tokenId: string = CONFIG.usdcId,
): Promise<bigint> {
  const key = xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: new Address(tokenId).toScAddress(),
      key: xdr.ScVal.scvVec([
        nativeToScVal("Balance", { type: "symbol" }),
        new Address(addr).toScVal(),
      ]),
      durability: xdr.ContractDataDurability.persistent(),
    }),
  );
  const res = await server.getLedgerEntries(key);
  const entry = res.entries[0];
  if (!entry) return 0n;
  const v = scValToNative(entry.val.contractData().val());
  return BigInt(v.amount ?? 0);
}

export function getUsdcBalance(addr: string): Promise<bigint> {
  return getBalance(addr, CONFIG.usdcId);
}

const SPRAYED = nativeToScVal("sprayed", { type: "symbol" }).toXDR("base64");

/** Read sprays for one celebration from contract events, from `startLedger` on. */
export async function fetchSprays(
  id: number,
  startLedger?: number,
  cursor?: string,
): Promise<{ sprays: Spray[]; cursor?: string; latest: number }> {
  const idTopic = nativeToScVal(id, { type: "u32" }).toXDR("base64");
  const filters = [
    {
      type: "contract" as const,
      contractIds: [CONFIG.sprayId],
      topics: [[SPRAYED, idTopic, "*"]],
    },
  ];
  const res = cursor
    ? await server.getEvents({ filters, cursor, limit: 200 })
    : await server.getEvents({
        filters,
        startLedger: startLedger!,
        limit: 200,
      });
  const sprays: Spray[] = res.events.map((e) => {
    const v = scValToNative(e.value) as Record<string, unknown>;
    return {
      key: e.id,
      txHash: e.txHash,
      ledger: e.ledger,
      at: Date.parse(e.ledgerClosedAt),
      guest: scValToNative(e.topic[2]) as string,
      note: BigInt(v.note as bigint),
      count: Number(v.count),
      amount: BigInt(v.amount as bigint),
      name: String(v.name || "A guest"),
      origin: String(v.origin || ""),
      eventTotal: BigInt(v.event_total as bigint),
    };
  });
  return { sprays, cursor: res.cursor, latest: res.latestLedger };
}

/** Ledger a cursor points at (cursors are TOIDs: ledger << 32 | …). */
function cursorLedger(c?: string) {
  if (!c) return 0;
  return Number(BigInt(c.split("-")[0]) >> 32n);
}

/**
 * Live feed: calls `onSprays` with every batch of sprays for celebration `id`.
 * Starts at the ledger the celebration was opened in (estimated from its
 * timestamp), pages through to the present, then polls for new ones.
 */
export function watchSprays(
  id: number,
  createdAt: bigint,
  onSprays: (s: Spray[]) => void,
  everyMs = 2000,
) {
  let stopped = false;
  let cursor: string | undefined;
  let timer: ReturnType<typeof setTimeout>;
  const tick = async () => {
    try {
      if (!cursor) {
        const h = await server.getHealth();
        const age = Math.max(0, Date.now() / 1000 - Number(createdAt));
        const guess = h.latestLedger - Math.ceil(age / 5) - 720;
        const start = Math.max(h.oldestLedger + 1, guess);
        const r = await fetchSprays(id, start);
        cursor = r.cursor;
        if (r.sprays.length) onSprays(r.sprays);
      }
      // The RPC scans a bounded window per request: page until caught up.
      for (let i = 0; i < 40 && !stopped; i++) {
        const r = await fetchSprays(id, undefined, cursor);
        cursor = r.cursor ?? cursor;
        if (r.sprays.length) onSprays(r.sprays);
        if (r.sprays.length < 200 && cursorLedger(cursor) >= r.latest - 1)
          break;
      }
    } catch (e) {
      console.warn("watchSprays", e);
    }
    if (!stopped) timer = setTimeout(tick, everyMs);
  };
  tick();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

const tokenClients = new Map<string, Promise<contract.Client>>();

/** What is left of a guest's spraying budget (the token allowance to Spray). */
export async function getBudgetLeft(
  guest: string,
  tokenId: string = CONFIG.usdcId,
): Promise<bigint> {
  let cp = tokenClients.get(tokenId);
  if (!cp) {
    cp = contract.Client.from({
      contractId: tokenId,
      networkPassphrase: CONFIG.passphrase,
      rpcUrl: CONFIG.rpcUrl,
      publicKey: CONFIG.simSource,
    });
    tokenClients.set(tokenId, cp);
  }
  const c = (await cp) as unknown as {
    allowance: (a: {
      from: string;
      spender: string;
    }) => Promise<{ result: bigint }>;
  };
  return BigInt(
    (await c.allowance({ from: guest, spender: CONFIG.sprayId })).result,
  );
}

/** Number of celebrations ever opened on the contract. */
export async function getEventCount(): Promise<number> {
  const c = (await sprayClient()) as unknown as {
    count: () => Promise<{ result: number }>;
  };
  return Number((await c.count()).result);
}

/**
 * Celebrations opened by `host`, newest first. Reads events straight from the
 * contract, so it works on any device the host signs in from.
 */
export async function getEventsByHost(
  host: string,
  scan = 300,
): Promise<{ id: number; event: SprayEvent }[]> {
  const n = await getEventCount();
  const ids: number[] = [];
  for (let id = n; id >= 1 && ids.length < scan; id--) ids.push(id);
  const out: { id: number; event: SprayEvent }[] = [];
  for (let i = 0; i < ids.length; i += 10) {
    const batch = await Promise.all(
      ids
        .slice(i, i + 10)
        .map(async (id) => ({ id, event: await getEvent(id) })),
    );
    for (const b of batch)
      if (b.event?.host === host) out.push({ id: b.id, event: b.event });
  }
  return out;
}
