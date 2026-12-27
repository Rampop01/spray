// Drive the real guest UI in Chrome with a virtual passkey authenticator:
// join → get test dollars → choose a bundle → tap to spray.
//   node scripts/ui-guest.mjs <baseUrl> <eventId> <outDir>
import { chromium } from "playwright-core";
const [base, id, out] = process.argv.slice(2);
const b = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, hasTouch: true });
const p = await ctx.newPage();
p.on("console", (m) => m.type() === "error" && console.log("  [console]", m.text().slice(0, 200)));
const cdp = await ctx.newCDPSession(p);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", {
  options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
});
const shot = (n) => p.screenshot({ path: `${out}/ui-${n}.png`, fullPage: true });
const t0 = Date.now();
const log = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s  ${s}`);

await p.goto(`${base}/e/${id}`);
const X = process.env.CURRENCY === "XLM";
await p.getByPlaceholder("e.g. Aunty Bisi").fill(process.env.GUEST ?? "Auntie Ngozi");
await shot("1-join");
await p.getByRole("button", { name: /Join and spray/ }).click();
log("joining (passkey create + deploy)…");
await p.getByText(/How much are you bringing/).waitFor({ timeout: 90_000 });
log("wallet ready");
await p.getByRole("button", { name: X ? /get 500 XLM test lumens/ : /get \$50 test dollars/ }).click();
await p.getByText(X ? /In your wallet: 500/ : /In your wallet: \$50/).waitFor({ timeout: 60_000 });
log("faucet landed");
await p.getByRole("button", { name: X ? "250 XLM" : "$20", exact: true }).click();
await shot("2-bundle");
await p.getByRole("button", { name: X ? /Bring 250 XLM and start spraying/ : /Bring \$20 and start spraying/ }).click();
await p.getByText(/Tap or swipe up to spray/).waitFor({ timeout: 90_000 });
log("session started");
const zone = p.getByText(/Tap or swipe up to spray/).locator("..");
for (let i = 0; i < 3; i++) {
  await zone.click({ position: { x: 180, y: 130 } });
  await p.waitForTimeout(150);
}
await p.waitForTimeout(300);
await shot("3-spraying");
await p.getByText(X ? "You sprayed 150 XLM" : "You sprayed $15").waitFor({ timeout: 60_000 });
log("burst of 3 taps confirmed on-chain");
await shot("4-sprayed");
console.log("bundle text:", await p.getByText(/Bundle left/).innerText());
console.log("you sprayed:", await p.getByText(/You sprayed/).innerText());
await b.close();
