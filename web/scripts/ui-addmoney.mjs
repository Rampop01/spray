// Drive "Add money" as a guest in Chrome with a virtual passkey:
// join → Add money → SEP-45 sign-in → SEP-24 deposit page (popup) → anchor pays the wallet.
//   node scripts/ui-addmoney.mjs <baseUrl> <eventId> <outDir>
import { chromium } from "playwright-core";
const [base, id, out] = process.argv.slice(2);
const b = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
p.on("console", (m) => m.type() === "error" && console.log("  [console]", m.text().slice(0, 200)));
const cdp = await ctx.newCDPSession(p);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", {
  options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
});
const t0 = Date.now();
const log = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s  ${s}`);

await p.goto(`${base}/e/${id}`);
await p.getByPlaceholder("e.g. Aunty Bisi").fill("Cousin Ada");
await p.getByRole("button", { name: /Join and spray/ }).click();
await p.getByText(/How much are you bringing/).waitFor({ timeout: 90_000 });
log("guest wallet ready");

await p.getByRole("button", { name: "add money", exact: true }).click();
await p.getByRole("button", { name: /Add 10 USD with Face ID/ }).click();
await p.getByRole("button", { name: /Pay on the partner/ }).waitFor({ timeout: 60_000 });
log("signed in to the anchor with the passkey (SEP-45)");
await p.screenshot({ path: `${out}/addmoney-1-signed.png`, fullPage: true });

const [pop] = await Promise.all([
  ctx.waitForEvent("page"),
  p.getByRole("button", { name: /Pay on the partner/ }).click(),
]);
await pop.waitForSelector('input[name="name"]', { timeout: 90_000 });
for (const [n, v] of [["amount", "10"], ["name", "Ada"], ["surname", "Obi"], ["email", "ada@example.com"]]) {
  const el = pop.locator(`input[name="${n}"]`);
  if (await el.count()) await el.fill(v);
}
await pop.screenshot({ path: `${out}/addmoney-2-form.png` });
await pop.locator('button[type="submit"]').click();
log("paid on the anchor's page (SEP-24 deposit)");

const done = p.getByText(/added to your wallet/);
const fail = p.locator("p.text-coral");
await Promise.race([done.waitFor({ timeout: 180_000 }), fail.waitFor({ timeout: 180_000 })]);
await p.screenshot({ path: `${out}/addmoney-3-result.png`, fullPage: true });
if (await done.count()) {
  log("✅ " + (await done.innerText()));
  await p.getByText(/In your wallet: (?!\$0\.00|0\.00)/).waitFor({ timeout: 30_000 });
  log("balance: " + (await p.getByText(/In your wallet:/).innerText()));
} else {
  log("❌ anchor said: " + (await fail.innerText()));
  process.exitCode = 1;
}
await b.close();
