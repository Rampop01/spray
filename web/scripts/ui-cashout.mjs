// Drive "Cash out to bank" in Chrome with a virtual passkey:
// host wallet + celebration → test funds → SEP-45 sign-in → SEP-24 bank form (popup) → pay → completed.
//   node scripts/ui-cashout.mjs <baseUrl> <outDir> [XLM]
import { chromium } from "playwright-core";
const [base, out, cur] = process.argv.slice(2);
const X = cur === "XLM";
const b = await chromium.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const ctx = await b.newContext({ viewport: { width: 1200, height: 900 } });
const p = await ctx.newPage();
p.on(
  "console",
  (m) =>
    m.type() === "error" && console.log("  [console]", m.text().slice(0, 200)),
);
const cdp = await ctx.newCDPSession(p);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", {
  options: {
    protocol: "ctap2",
    transport: "internal",
    hasResidentKey: true,
    hasUserVerification: true,
    isUserVerified: true,
    automaticPresenceSimulation: true,
  },
});
const t0 = Date.now();
const log = (s) =>
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s  ${s}`);

await p.goto(`${base}/new`);
await p.getByPlaceholder("Tolu & Dayo's Wedding").fill("Kemi's 40th");
await p.getByPlaceholder("e.g. Tolu Adebayo").fill("Kemi");
if (X) await p.getByRole("radio", { name: /Lumens/ }).click();
await p
  .getByRole("button", { name: /Create wallet & open celebration/ })
  .click();
await p.waitForURL(/\/e\/\d+\/host/, { timeout: 120_000 });
log("celebration open: " + p.url());

// Give the host something to cash out (testnet faucet), as if guests had sprayed.
const wallet = await p.evaluate(
  () => JSON.parse(localStorage.getItem("spray:wallet:testnet")).contractId,
);
const f = await fetch(`${base}/api/faucet`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ address: wallet, currency: X ? "XLM" : "USDC" }),
});
log("host funded: " + f.status);

await p.getByRole("heading", { name: "Cash out to bank" }).waitFor();
await p.waitForTimeout(9000); // balance poll
await p.getByRole("button", { name: /Cash out .* to bank/ }).click();
await p
  .getByRole("button", { name: /Add bank details/ })
  .waitFor({ timeout: 60_000 });
log("signed in to the anchor with the passkey (SEP-45)");

const [pop] = await Promise.all([
  ctx.waitForEvent("page"),
  p.getByRole("button", { name: /Add bank details/ }).click(),
]);
await pop.waitForSelector('input[name="name"]', { timeout: 30_000 });
for (const [n, v] of [
  ["amount", X ? "10" : "5"],
  ["name", "Kemi"],
  ["surname", "Adeyemi"],
  ["email", "kemi@example.com"],
  ["bank", "058"],
  ["account", "0123456789"],
]) {
  const el = pop.locator(`input[name="${n}"]`);
  if (await el.count()) await el.fill(v);
}
await pop.screenshot({ path: `${out}/cashout-1-form.png` });
await pop.locator('button[type="submit"]').click();
log("bank form submitted (SEP-24)");
await p
  .getByRole("button", { name: "Confirm and send" })
  .waitFor({ timeout: 60_000 });
await p.screenshot({ path: `${out}/cashout-2-confirm.png`, fullPage: true });
await p.getByRole("button", { name: "Confirm and send" }).click();
log("confirmed with Face ID");
await p.getByText(/paid to your bank/).waitFor({ timeout: 120_000 });
await p.screenshot({ path: `${out}/cashout-3-done.png`, fullPage: true });
log("✅ " + (await p.getByText(/paid to your bank/).innerText()));
await b.close();
