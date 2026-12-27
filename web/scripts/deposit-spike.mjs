// Spike: can a passkey smart wallet receive a SEP-24 *deposit* from the SDF test anchor?
//   SPRAY_URL=http://localhost:3217 node scripts/anchor-spike.mjs
import { xdr, rpc } from "@stellar/stellar-sdk";
import { C, newWallet, faucet } from "./lib.mjs";

const ANCHOR = "https://testanchor.stellar.org";
const HOME = "testanchor.stellar.org";

const { kit, contractId } = await newWallet("Anchor host");
console.log("▶ empty wallet", contractId);

// 1. Challenge
const ch = await (await fetch(`${ANCHOR}/sep45/auth?account=${contractId}&home_domain=${HOME}`)).json();
if (!ch.authorization_entries) throw new Error("no challenge: " + JSON.stringify(ch));
// XDR var-array of SorobanAuthorizationEntry: u32 count, then the entries.
function splitEntries(b64) {
  const buf = Buffer.from(b64, "base64");
  const n = buf.readUInt32BE(0);
  const out = [];
  let off = 4;
  for (let k = 0; k < n; k++) {
    let found = false;
    for (let end = off + 8; end <= buf.length; end += 4) {
      try {
        out.push(xdr.SorobanAuthorizationEntry.fromXDR(buf.subarray(off, end)));
        off = end;
        found = true;
        break;
      } catch {}
    }
    if (!found) throw new Error("could not parse entry " + k);
  }
  return out;
}
const joinEntries = (es) => {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(es.length);
  return Buffer.concat([head, ...es.map((e) => e.toXDR())]).toString("base64");
};
const entries = splitEntries(ch.authorization_entries);
console.log("  entries:", entries.length);

// 2. Sign the entry for our wallet with the passkey
const server = new rpc.Server(C.rpcUrl);
const latest = (await server.getLatestLedger()).sequence;
const signed = [];
for (const e of entries) {
  const cred = e.credentials();
  if (cred.switch().name !== "sorobanCredentialsAddress") {
    signed.push(e);
    continue;
  }
  const addr = cred.address().address();
  const isUs =
    addr.switch().name === "scAddressTypeContract" &&
    (await import("@stellar/stellar-sdk")).StrKey.encodeContract(addr.contractId()) === contractId;
  if (!isUs) {
    signed.push(e);
    continue;
  }
  const s = await kit.signAuthEntry(e, undefined, { expiration: latest + 60 });
  signed.push(s);
  console.log("  signed our entry with the passkey");
}
const body = joinEntries(signed);

// 3. Exchange for a JWT
const tokRes = await fetch(`${ANCHOR}/sep45/auth`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ authorization_entries: body }),
});
const tok = await tokRes.json();
console.log("▶ SEP-45 auth:", tokRes.status, tok.token ? "TOKEN OK" : JSON.stringify(tok).slice(0, 400));
if (!tok.token) process.exit(1);

const ASSET = process.env.ASSET ?? "USDC";
const d = await fetch(`${ANCHOR}/sep24/transactions/deposit/interactive`, {
  method: "POST",
  headers: { "content-type": "application/json", authorization: `Bearer ${tok.token}` },
  body: JSON.stringify({ asset_code: ASSET, account: contractId, amount: "5", lang: "en" }),
});
const dj = await d.json();
console.log("▶ SEP-24 deposit:", d.status, JSON.stringify(dj).slice(0, 300));
if (!dj.url) process.exit(1);

const { chromium } = await import("playwright-core");
const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const p = await b.newPage();
await p.goto(dj.url, { waitUntil: "domcontentloaded", timeout: 90_000 });
await p.waitForSelector("input", { timeout: 90_000 });
await p.waitForTimeout(1500);
const names = await p.$$eval("input,select", (els) => els.map((e) => `${e.tagName}:${e.name}:${e.type}`));
console.log("  form fields:", names.join(", "));
const fill = async (n, v) => { const el = p.locator(`input[name="${n}"]`); if (await el.count()) await el.fill(v); };
await fill("amount", "5");
await fill("name", "Ngozi");
await fill("surname", "Okafor");
await fill("email", "ngozi@example.com");
await p.locator('button[type="submit"]').click();
await p.waitForTimeout(4000);
console.log("  page after submit:", (await p.locator("body").innerText()).slice(0, 400).replace(/\n+/g, " | "));
await b.close();

const bal = async () => {
  const { SACClient } = await import("passkey-kit");
  const sac = new SACClient({ rpcUrl: C.rpcUrl, networkPassphrase: C.passphrase });
  const r = await sac.getSACClient(ASSET === "native" ? C.xlm ?? "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC" : C.usdc).balance({ id: contractId });
  return Number(r.result) / 1e7;
};
let last = "";
for (let i = 0; i < 60; i++) {
  const r = await (await fetch(`${ANCHOR}/sep24/transaction?id=${dj.id}`, { headers: { authorization: `Bearer ${tok.token}` } })).json();
  const tx = r.transaction;
  if (tx.status !== last) { console.log(`  [${i * 5}s] anchor status: ${tx.status}`, tx.message ?? ""); last = tx.status; }
  if (["completed", "error", "refunded", "expired"].includes(tx.status) || tx.status.startsWith("error")) {
    console.log("  ", JSON.stringify({ amount_in: tx.amount_in, amount_out: tx.amount_out, fee: tx.fee_details?.total ?? tx.amount_fee, stellar_tx: tx.stellar_transaction_id, to: tx.to, more_info_url: tx.more_info_url }));
    break;
  }
  await new Promise((res) => setTimeout(res, 5000));
}
console.log("▶ wallet balance now:", await bal(), ASSET);
