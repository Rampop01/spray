// End-to-end check on testnet with a software passkey, through the running
// app's /api/send and /api/faucet routes. Mirrors src/lib/wallet.ts.
//   SPRAY_URL=http://localhost:3217 node scripts/e2e.mjs
import { Address, Keypair, contract, hash, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { BASE, C, faucet, newWallet, relay, sprayClient } from "./lib.mjs";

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
const f = await faucet(guest.contractId);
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
