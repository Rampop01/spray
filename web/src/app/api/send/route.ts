import {
  Address,
  Operation,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import { PasskeyServer } from "passkey-kit/server";
import { CONFIG } from "@/lib/config";

const server = new PasskeyServer({
  networkPassphrase: CONFIG.passphrase,
  rpcUrl: CONFIG.rpcUrl,
  relayer: {
    baseUrl: process.env.RELAYER_BASE_URL!,
    apiKey: process.env.RELAYER_API_KEY!,
  },
});

/**
 * The relay pays fees, so it only carries Spray traffic: wallet deploys from the
 * canonical passkey wallet, Spray contract calls, and USDC or XLM transfers out of
 * smart wallets (the celebrant cashing out).
 */
function allowed(xdrB64: string): string | null {
  let tx;
  try {
    tx = TransactionBuilder.fromXDR(xdrB64, CONFIG.passphrase);
  } catch {
    return "Not a transaction";
  }
  if ("innerTransaction" in tx) return "Fee bumps are not accepted";
  if (
    tx.operations.length !== 1 ||
    tx.operations[0].type !== "invokeHostFunction"
  )
    return "One contract call per transaction";
  const fn = (tx.operations[0] as Operation.InvokeHostFunction).func;
  const kind = fn.switch();
  if (kind === xdr.HostFunctionType.hostFunctionTypeCreateContractV2()) {
    const exe = fn.createContractV2().executable();
    if (exe.switch() !== xdr.ContractExecutableType.contractExecutableWasm())
      return "Unknown deploy";
    const hash = exe.wasmHash().toString("hex");
    return hash === CONFIG.walletWasmHash
      ? null
      : "Only passkey wallets can be deployed";
  }
  if (kind !== xdr.HostFunctionType.hostFunctionTypeInvokeContract())
    return "Unsupported call";
  const ic = fn.invokeContract();
  const target = Address.fromScAddress(ic.contractAddress()).toString();
  const name = ic.functionName().toString();
  if (target === CONFIG.sprayId) return null;
  if (target === CONFIG.usdcId || target === CONFIG.xlmId) {
    if (name !== "transfer") return "Only transfers";
    const from = Address.fromScVal(ic.args()[0]).toString();
    return from.startsWith("C") ? null : "Only smart wallets";
  }
  return "Contract not served by this relay";
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const x = body?.xdr;
  if (typeof x !== "string" || x.length > 20_000)
    return Response.json({ error: "Bad request" }, { status: 400 });
  const why = allowed(x);
  if (why) return Response.json({ error: why }, { status: 403 });
  const res = await server.send(x);
  if (!res.success) {
    console.error("relay", res.error);
    return Response.json(
      { error: res.error.message, code: res.error.code },
      { status: 502 },
    );
  }
  return Response.json({ hash: res.hash });
}
