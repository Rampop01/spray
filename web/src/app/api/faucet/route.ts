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
  if (sent.status === "ERROR") {
    recent.delete(address);
    return Response.json({ error: "Faucet transaction failed" }, { status: 502 });
  }
  const done = await server.pollTransaction(sent.hash, { attempts: 20 });
  if (done.status !== "SUCCESS") {
    recent.delete(address);
    return Response.json({ error: "Faucet transaction did not land" }, { status: 502 });
  }
  return Response.json({ hash: sent.hash, amount: AMOUNT_USD });
}
