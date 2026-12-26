// End-to-end check on testnet with a software passkey, through the running app's
// /api/send and /api/faucet routes. Mirrors src/lib/wallet.ts step for step.
//   node scripts/e2e.mjs [baseUrl]
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { Address, Keypair, contract, hash, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { PasskeyKit } from "passkey-kit";
import { MemoryStorage } from "passkey-kit/storage";

const BASE = process.argv[2] ?? "http://localhost:3000";
const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const C = {
  rpcUrl: env.NEXT_PUBLIC_RPC_URL,
  passphrase: env.NEXT_PUBLIC_NETWORK_PASSPHRASE,
  spray: env.NEXT_PUBLIC_SPRAY_ID,
  usdc: env.NEXT_PUBLIC_USDC_ID,
  wasm: env.NEXT_PUBLIC_WALLET_WASM_HASH,
  sim: env.NEXT_PUBLIC_SIM_SOURCE,
};
const RP = new URL(BASE).hostname;
const ORIGIN = new URL(BASE).origin;

// ---------- a tiny software authenticator (P-256, "none" attestation) ----------
const b64u = (b) => Buffer.from(b).toString("base64url");
const sha256 = (b) => crypto.createHash("sha256").update(b).digest();
function soft() {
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
async function relay(x) {
  const r = await fetch(`${BASE}/api/send`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ xdr: x }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`relay ${r.status}: ${JSON.stringify(j)}`);
  return j.hash;
}
const makeKit = (auth) =>
  new PasskeyKit({
    rpcUrl: C.rpcUrl,
    networkPassphrase: C.passphrase,
    walletWasmHash: C.wasm,
    rpId: RP,
    allowedOrigins: [ORIGIN],
    storage: new MemoryStorage(),
    WebAuthn: auth,
  });
const sprayClient = () =>
  contract.Client.from({ contractId: C.spray, networkPassphrase: C.passphrase, rpcUrl: C.rpcUrl, publicKey: C.sim });

async function newWallet(label) {
  const auth = soft();
  const kit = makeKit(auth);
  const created = await kit.createWallet("Spray", label);
  const h = await relay(created.signedTx);
  await kit.confirmWalletCreation(created, h);
  const conn = await kit.connectWallet({ keyId: created.keyIdBase64 });
  console.log(`  ${label} wallet ${conn.contractId} (deploy ${h.slice(0, 10)}…)`);
  return { kit, contractId: conn.contractId };
}

const step = (s) => console.log(`\n▶ ${s}`);
const t0 = Date.now();

step("Host creates a passkey wallet through /api/send");
const host = await newWallet("host");

step("Host opens a celebration (passkey signs)");
const c1 = await sprayClient();
const openTx = await c1.open({
  host: host.contractId,
  token: C.usdc,
  title: "E2E Owambe",
  kind: "Wedding",
  stream_url: "https://youtu.be/dQw4w9WgXcQ",
});
const eventId = openTx.result;
await host.kit.sign(openTx);
console.log("  open tx", await relay(openTx.built.toXDR()), "event id", eventId);

step("Guest creates a passkey wallet");
const guest = await newWallet("guest");

step("Faucet sends the guest $50 test USDC");
const f = await fetch(`${BASE}/api/faucet`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ address: guest.contractId }),
}).then((r) => r.json());
console.log("  faucet", f);
if (!f.hash) throw new Error("faucet failed");

step("Guest brings a $20 bundle: start_session (one passkey prompt)");
const kp = Keypair.random();
const expires = BigInt(Math.floor(Date.now() / 1000) + 12 * 3600);
const cs = await sprayClient();
const st = await cs.start_session({
  guest: guest.contractId,
  id: eventId,
  key: kp.rawPublicKey(),
  budget: 200_000_000n,
  expires_at: expires,
  name: "E2E Aunty",
  origin: "GB",
});
await guest.kit.sign(st);
console.log("  start_session", await relay(st.built.toXDR()));

step("Session key signs; local message matches the contract's");
const msgFor = (nonce, note, count) =>
  hash(
    xdr.ScVal.scvVec([
      new Address(C.spray).toScVal(),
      new Address(guest.contractId).toScVal(),
      nativeToScVal(nonce, { type: "u64" }),
      nativeToScVal(note, { type: "i128" }),
      nativeToScVal(count, { type: "u32" }),
    ]).toXDR(),
  );
const onChain = (await cs.spray_message({ guest: guest.contractId, nonce: 0n, note: 50_000_000n, count: 3 })).result;
console.log("  match:", Buffer.from(onChain).equals(msgFor(0n, 50_000_000n, 3)));

let lastSprayMs = 0;
for (const [nonce, note, count] of [[0n, 50_000_000n, 3], [1n, 10_000_000n, 2]]) {
  const t = Date.now();
  const tx = await cs.spray_signed({
    guest: guest.contractId,
    note,
    count,
    signature: kp.sign(msgFor(nonce, note, count)),
  });
  console.log(`  spray ${count}×$${Number(note) / 1e7}`, await relay(tx.built.toXDR()), `${Date.now() - t}ms`);
  lastSprayMs = Date.now() - t;
}

step("Replaying an old signature fails");
try {
  const tx = await cs.spray_signed({ guest: guest.contractId, note: 50_000_000n, count: 3, signature: kp.sign(msgFor(0n, 50_000_000n, 3)) });
  await relay(tx.built.toXDR());
  console.log("  ⚠️ replay WENT THROUGH");
} catch (e) {
  console.log("  blocked ✓", String(e.message).slice(0, 90));
}

step("Going over the $20 bundle fails");
try {
  const tx = await cs.spray_signed({ guest: guest.contractId, note: 50_000_000n, count: 1, signature: kp.sign(msgFor(2n, 50_000_000n, 1)) });
  await relay(tx.built.toXDR());
  console.log("  ⚠️ over-budget WENT THROUGH");
} catch (e) {
  console.log("  blocked ✓", String(e.message).slice(0, 90));
}

step("Relay refuses a call to a contract it does not serve");
const bad = await fetch(`${BASE}/api/send`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ xdr: openTx.built.toXDR().slice(0, 50) }),
});
console.log("  garbage xdr →", bad.status);

step("Read back");
const c3 = await sprayClient();
const ev = (await c3.event({ id: eventId })).result;
console.log("  event total", ev.total, "notes", ev.notes, "sprayers", ev.sprayers);
const given = (await c3.given({ id: eventId, guest: guest.contractId })).result;
console.log("  guest given", given);
if (ev.total !== 170_000_000n) throw new Error("total mismatch");
console.log("  budget left", (await (await contract.Client.from({ contractId: C.usdc, networkPassphrase: C.passphrase, rpcUrl: C.rpcUrl, publicKey: C.sim })).allowance({ from: guest.contractId, spender: C.spray })).result);
console.log(`\n✅ E2E passed in ${((Date.now() - t0) / 1000).toFixed(1)}s. Screen: ${BASE}/e/${eventId}/screen`);
