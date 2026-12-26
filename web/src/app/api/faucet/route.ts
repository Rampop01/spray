import {
  Address,
  BASE_FEE,
  Keypair,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
} from "@stellar/stellar-sdk";
import { CONFIG } from "@/lib/config";
import { getUsdcBalance } from "@/lib/chain";


const AMOUNT_USD = 50;
const recent = new Map<string, number>();

/** Testnet only: send a new wallet some test USDC so it can spray. */
export async function POST(req: Request) {
  if (CONFIG.network !== "testnet")
    return Response.json({ error: "Faucet is testnet only" }, { status: 404 });
  const { address } = (await req.json().catch(() => ({}))) as { address?: string };
  if (!address || !/^C[A-Z2-7]{55}$/.test(address))
    return Response.json({ error: "Give a smart wallet address" }, { status: 400 });
  const last = recent.get(address) ?? 0;
  if (Date.now() - last < 10 * 60_000)
    return Response.json({ error: "Faucet used recently. Try again in a few minutes." }, { status: 429 });
  if ((await getUsdcBalance(address)) >= 20n * 10_000_000n)
    return Response.json({ error: "You still have test dollars to spray" }, { status: 429 });
  recent.set(address, Date.now());

  try {
    // One treasury account: concurrent requests can collide on its sequence
    // number, so retry with a fresh sequence a few times.
    for (let i = 0; ; i++) {
      try {
        const hash = await send(address);
        return Response.json({ hash, amount: AMOUNT_USD });
      } catch (e) {
        if (i >= 3) throw e;
        await new Promise((r) => setTimeout(r, 400 + Math.random() * 900));
      }
    }
  } catch (e) {
    recent.delete(address);
    console.error("faucet", e);
    return Response.json({ error: "Faucet is busy, try again" }, { status: 502 });
  }
}

async function send(address: string): Promise<string> {
  const kp = Keypair.fromSecret(process.env.TREASURY_SECRET!);
  const server = new rpc.Server(CONFIG.rpcUrl);
  const source = await server.getAccount(kp.publicKey());
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: CONFIG.passphrase })
    .addOperation(
      Operation.invokeContractFunction({
        contract: CONFIG.usdcId,
        function: "transfer",
        args: [
          new Address(kp.publicKey()).toScVal(),
          new Address(address).toScVal(),
          nativeToScVal(BigInt(AMOUNT_USD) * 10_000_000n, { type: "i128" }),
        ],
      }),
    )
    .setTimeout(30)
    .build();
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(kp);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") throw new Error(`send ${sent.status}`);
  const done = await server.pollTransaction(sent.hash, { attempts: 20 });
  if (done.status !== "SUCCESS") throw new Error(`faucet tx ${done.status}`);
  return sent.hash;
}
