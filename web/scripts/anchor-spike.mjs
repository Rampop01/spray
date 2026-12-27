// Spike: can a passkey smart wallet sign in to the SDF test anchor (SEP-45)
// and start a SEP-24 withdrawal?
//   SPRAY_URL=http://localhost:3217 node scripts/anchor-spike.mjs
import { xdr, rpc } from "@stellar/stellar-sdk";
import { C, newWallet, faucet } from "./lib.mjs";

const ANCHOR = "https://testanchor.stellar.org";
const HOME = "testanchor.stellar.org";

const { kit, contractId } = await newWallet("Anchor host");
await faucet(contractId);
console.log("▶ wallet funded", contractId);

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

// 4. Start a SEP-24 withdrawal of USDC
const w = await fetch(`${ANCHOR}/sep24/transactions/withdraw/interactive`, {
  method: "POST",
  headers: { "content-type": "application/json", authorization: `Bearer ${tok.token}` },
  body: JSON.stringify({ asset_code: "USDC", account: contractId, amount: "5", lang: "en" }),
});
const wj = await w.json();
console.log("▶ SEP-24 withdraw:", w.status, JSON.stringify(wj).slice(0, 400));
console.log(JSON.stringify({ token: tok.token, id: wj.id, url: wj.url, contractId }));

// 5. Fill the anchor's form like a host would, then see how it wants to be paid.
if (process.env.FILL) {
  const { chromium } = await import("playwright-core");
  const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
  const p = await b.newPage();
  await p.goto(wj.url);
  await p.waitForSelector('input[name="name"]', { timeout: 30_000 });
  const fill = async (n, v) => { const el = p.locator(`input[name="${n}"]`); if (await el.count()) await el.fill(v); };
  await fill("amount", "5");
  await fill("name", "Tolu");
  await fill("surname", "Adebayo");
  await fill("email", "tolu@example.com");
  await fill("bank", "123456");
  await fill("account", "0123456789");
  await p.locator('button[type="submit"]').click();
  await p.waitForTimeout(4000);
  console.log("  form after submit:", (await p.locator("body").innerText()).slice(0, 300).replace(/\n+/g, " | "));
  await b.close();
  for (let i = 0; i < 20; i++) {
    const t = await (await fetch(`${ANCHOR}/sep24/transaction?id=${wj.id}`, { headers: { authorization: `Bearer ${tok.token}` } })).json();
    const tx = t.transaction ?? t;
    console.log(`  status: ${tx.status}`);
    if (tx.status === "pending_user_transfer_start" || tx.status?.startsWith("error")) {
      console.log("  ", JSON.stringify(tx, null, 1).slice(0, 1200));
      break;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

// 6. Pay the anchor from the passkey wallet: memo-id rides in a muxed (M…) address.
if (process.env.PAY) {
  const { MuxedAccount, Account } = await import("@stellar/stellar-sdk");
  const { relay } = await import("./lib.mjs");
  const t0 = await (await fetch(`${ANCHOR}/sep24/transaction?id=${wj.id}`, { headers: { authorization: `Bearer ${tok.token}` } })).json();
  const tx0 = t0.transaction;
  const m = new MuxedAccount(new Account(tx0.withdraw_anchor_account, "0"), tx0.withdraw_memo).accountId();
  console.log("▶ paying", tx0.amount_in, "USDC to", m.slice(0, 12) + "…");
  const { SACClient } = await import("passkey-kit");
  const sac = new SACClient({ rpcUrl: C.rpcUrl, networkPassphrase: C.passphrase });
  const usdc = sac.getSACClient(C.usdc);
  const t = await usdc.transfer({ from: contractId, to: m, amount: BigInt(Math.round(Number(tx0.amount_in) * 1e7)) });
  await kit.sign(t);
  const h = await relay(t.built.toXDR());
  console.log("  paid:", h);
  for (let i = 0; i < 40; i++) {
    const r = await (await fetch(`${ANCHOR}/sep24/transaction?id=${wj.id}`, { headers: { authorization: `Bearer ${tok.token}` } })).json();
    console.log(`  anchor status: ${r.transaction.status}`);
    if (["completed", "error", "refunded"].includes(r.transaction.status)) { console.log("  amount_out:", r.transaction.amount_out, r.transaction.amount_out_asset); break; }
    await new Promise((res) => setTimeout(res, 5000));
  }
}
