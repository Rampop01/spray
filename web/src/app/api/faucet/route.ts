import {
  Address,
  BASE_FEE,
  Keypair,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
} from "@stellar/stellar-sdk";
import { CONFIG, CURRENCIES, type Currency } from "@/lib/config";
import { getBalance } from "@/lib/chain";

const recent = new Map<string, number>();

/** Testnet only: send a new wallet some test USDC or XLM so it can spray. */
export async function POST(req: Request) {
  if (CONFIG.network !== "testnet")
    return Response.json({ error: "Faucet is testnet only" }, { status: 404 });
  const { address, currency } = (await req.json().catch(() => ({}))) as {
    address?: string;
    currency?: string;
  };
  const cur: Currency = currency === "XLM" ? CURRENCIES.XLM : CURRENCIES.USDC;
  if (!address || !/^C[A-Z2-7]{55}$/.test(address))
    return Response.json(
      { error: "Give a smart wallet address" },
      { status: 400 },
    );
  const rk = `${cur.code}:${address}`;
  const last = recent.get(rk) ?? 0;
  if (Date.now() - last < 10 * 60_000)
    return Response.json(
      { error: "Faucet used recently. Try again in a few minutes." },
      { status: 429 },
    );
  if (
    (await getBalance(address, cur.id)) >=
    BigInt(cur.faucet / 2) * 10_000_000n
  )
    return Response.json(
      { error: `You still have test ${cur.code} to spray` },
      { status: 429 },
    );
  recent.set(rk, Date.now());

  try {
    // One treasury account: concurrent requests can collide on its sequence
    // number, so retry with a fresh sequence a few times.
    for (let i = 0; ; i++) {
      try {
        const hash = await send(address, cur);
        return Response.json({ hash, amount: cur.faucet, currency: cur.code });
      } catch (e) {
        if (i >= 3) throw e;
        await new Promise((r) => setTimeout(r, 400 + Math.random() * 900));
      }
    }
  } catch (e) {
    recent.delete(rk);
    console.error("faucet", e);
    return Response.json(
      { error: "Faucet is busy, try again" },
      { status: 502 },
    );
  }
}

async function send(address: string, cur: Currency): Promise<string> {
  const kp = Keypair.fromSecret(process.env.TREASURY_SECRET!);
  const server = new rpc.Server(CONFIG.rpcUrl);
  const source = await server.getAccount(kp.publicKey());
  const tx = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: CONFIG.passphrase,
  })
    .addOperation(
      Operation.invokeContractFunction({
        contract: cur.id,
        function: "transfer",
        args: [
          new Address(kp.publicKey()).toScVal(),
          new Address(address).toScVal(),
          nativeToScVal(BigInt(cur.faucet) * 10_000_000n, { type: "i128" }),
        ],
      }),
    )
    .setTimeout(30)
    .build();
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(kp);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER")
    throw new Error(`send ${sent.status}`);
  const done = await server.pollTransaction(sent.hash, { attempts: 20 });
  if (done.status !== "SUCCESS") throw new Error(`faucet tx ${done.status}`);
  return sent.hash;
}
