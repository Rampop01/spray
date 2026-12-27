// Throw a party on testnet: several guests, each with their own passkey wallet
// and bundle, spray real notes at a celebration so the big screen comes alive.
// Every spray is a real Stellar testnet transaction through the app's relay.
//   SPRAY_URL=http://localhost:3217 node scripts/party.mjs <eventId> [guests=5] [minutes=3]
import { Keypair } from "@stellar/stellar-sdk";
import { faucet, newWallet, relay, sprayClient, sprayMessage } from "./lib.mjs";

const [eventId, n = "5", minutes = "3"] = process.argv.slice(2).map(Number);
if (!eventId) throw new Error("usage: party.mjs <eventId> [guests] [minutes]");

const CAST = [
  ["Aunty Bisi", "GB"],
  ["Uncle Femi", "US"],
  ["Chioma", "NG"],
  ["Kwame", "GH"],
  ["Tunde", "CA"],
  ["Ngozi", "IE"],
  ["Seyi", "DE"],
  ["Mama Ronke", "NG"],
];
const NOTES = [1, 1, 1, 5, 5, 10, 20];
const UNIT = 10_000_000n;
const end = Date.now() + minutes * 60_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];

async function guest([name, origin], i) {
  await sleep(i * 1500);
  const g = await newWallet(name);
  const f = await faucet(g.contractId);
  if (!f.hash) throw new Error(`${name}: faucet ${JSON.stringify(f)}`);
  const budget = 45;
  const kp = Keypair.random();
  const c = await sprayClient();
  const st = await c.start_session({
    guest: g.contractId,
    id: eventId,
    key: kp.rawPublicKey(),
    budget: BigInt(budget) * UNIT,
    expires_at: BigInt(Math.floor(Date.now() / 1000) + 3 * 3600),
    name,
    origin,
  });
  await g.kit.sign(st);
  await relay(st.built.toXDR());
  console.log(`${name} (${origin}) brought $${budget}`);

  let left = budget;
  let nonce = 0n;
  while (Date.now() < end && left >= 1) {
    let note = pick(NOTES);
    while (note > left) note = note === 20 ? 10 : note === 10 ? 5 : 1;
    const count = Math.max(1, Math.min(Math.floor(left / note), 1 + Math.floor(Math.random() * 5)));
    const amount = note * count;
    try {
      const tx = await (await sprayClient()).spray_signed({
        guest: g.contractId,
        note: BigInt(note) * UNIT,
        count,
        signature: kp.sign(sprayMessage(g.contractId, nonce, BigInt(note) * UNIT, count)),
      });
      const h = await relay(tx.built.toXDR());
      nonce++;
      left -= amount;
      console.log(`  ${name} sprayed ${count}×$${note}  (${h.slice(0, 8)}…)  $${left} left`);
    } catch (e) {
      console.log(`  ${name}: ${String(e.message).slice(0, 100)}`);
    }
    await sleep(2500 + Math.random() * 5000);
  }
}

const START = Number(process.env.START ?? 0);
await Promise.allSettled(CAST.slice(START, START + n).map(guest)).then((rs) =>
  rs.filter((r) => r.status === "rejected").forEach((r) => console.error(r.reason)),
);
console.log("party over");
