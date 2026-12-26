// Shared helpers for the scripts: a software passkey authenticator and the same
// steps src/lib/wallet.ts takes, run through the app's /api/send and /api/faucet.
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { Address, Keypair, contract, hash, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { PasskeyKit } from "passkey-kit";
import { MemoryStorage } from "passkey-kit/storage";

export const BASE = process.env.SPRAY_URL ?? "http://localhost:3217";
const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
export const C = {
  rpcUrl: env.NEXT_PUBLIC_RPC_URL,
  passphrase: env.NEXT_PUBLIC_NETWORK_PASSPHRASE,
  spray: env.NEXT_PUBLIC_SPRAY_ID,
  usdc: env.NEXT_PUBLIC_USDC_ID,
  wasm: env.NEXT_PUBLIC_WALLET_WASM_HASH,
  sim: env.NEXT_PUBLIC_SIM_SOURCE,
};
export const RP = new URL(BASE).hostname;
export const ORIGIN = new URL(BASE).origin;

// ---------- a tiny software authenticator (P-256, "none" attestation) ----------
const b64u = (b) => Buffer.from(b).toString("base64url");
const sha256 = (b) => crypto.createHash("sha256").update(b).digest();
export function soft() {
  const creds = new Map();
  const authData = (flags, extra = Buffer.alloc(0)) =>
    Buffer.concat([sha256(RP), Buffer.from([flags]), Buffer.from([0, 0, 0, 1]), extra]);
  return {
    creds,
    async startRegistration({ optionsJSON }) {
      const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
      const raw = publicKey.export({ format: "jwk" });
      const x = Buffer.from(raw.x, "base64url");
      const y = Buffer.from(raw.y, "base64url");
      const id = crypto.randomBytes(16);
      creds.set(b64u(id), privateKey);
      const cd = Buffer.from(
        JSON.stringify({ type: "webauthn.create", challenge: optionsJSON.challenge, origin: ORIGIN }),
      );
      const ad = authData(0x45);
      return {
        id: b64u(id),
        rawId: b64u(id),
        type: "public-key",
        clientExtensionResults: {},
        response: {
          clientDataJSON: b64u(cd),
          attestationObject: b64u(Buffer.from([0xa0])),
          authenticatorData: b64u(ad),
          publicKey: b64u(Buffer.concat([Buffer.from([4]), x, y])),
          publicKeyAlgorithm: -7,
          transports: ["internal"],
        },
      };
    },
    async startAuthentication({ optionsJSON }) {
      const id = optionsJSON.allowCredentials?.[0]?.id ?? [...creds.keys()][0];
      const key = creds.get(id);
      if (!key) throw new Error("NotAllowedError: no credential");
      const cd = Buffer.from(
        JSON.stringify({ type: "webauthn.get", challenge: optionsJSON.challenge, origin: ORIGIN }),
      );
      const ad = authData(0x05);
      const sig = crypto.sign("sha256", Buffer.concat([ad, sha256(cd)]), key);
      return {
        id,
        rawId: id,
        type: "public-key",
        clientExtensionResults: {},
        response: { clientDataJSON: b64u(cd), authenticatorData: b64u(ad), signature: b64u(sig) },
      };
    },
  };
}

// ---------- helpers that mirror src/lib/wallet.ts ----------
export async function relay(x) {
  const r = await fetch(`${BASE}/api/send`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ xdr: x }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`relay ${r.status}: ${JSON.stringify(j)}`);
  return j.hash;
}
export const makeKit = (auth) =>
  new PasskeyKit({
    rpcUrl: C.rpcUrl,
    networkPassphrase: C.passphrase,
    walletWasmHash: C.wasm,
    rpId: RP,
    allowedOrigins: [ORIGIN],
    storage: new MemoryStorage(),
    WebAuthn: auth,
  });
export const sprayClient = () =>
  contract.Client.from({ contractId: C.spray, networkPassphrase: C.passphrase, rpcUrl: C.rpcUrl, publicKey: C.sim });

export async function newWallet(label) {
  const auth = soft();
  const kit = makeKit(auth);
  const created = await kit.createWallet("Spray", label);
  const h = await relay(created.signedTx);
  await kit.confirmWalletCreation(created, h);
  const conn = await kit.connectWallet({ keyId: created.keyIdBase64 });
  console.log(`  ${label} wallet ${conn.contractId} (deploy ${h.slice(0, 10)}…)`);
  return { kit, contractId: conn.contractId };
}


export async function faucet(addr) {
  const r = await fetch(`${BASE}/api/faucet`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ address: addr }),
  });
  return r.json();
}

/** sha256(xdr((spray, guest, nonce, note, count))), as Spray::spray_message. */
export const sprayMessage = (guest, nonce, note, count) =>
  hash(
    xdr.ScVal.scvVec([
      new Address(C.spray).toScVal(),
      new Address(guest).toScVal(),
      nativeToScVal(nonce, { type: "u64" }),
      nativeToScVal(note, { type: "i128" }),
      nativeToScVal(count, { type: "u32" }),
    ]).toXDR(),
  );
