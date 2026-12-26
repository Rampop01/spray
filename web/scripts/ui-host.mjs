// Drive the host UI in Chrome with a virtual passkey: create wallet → open celebration.
//   node scripts/ui-host.mjs <baseUrl> <outDir>
import { chromium } from "playwright-core";
const [base, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 1200, height: 900 } });
const p = await ctx.newPage();
p.on("console", (m) => m.type() === "error" && console.log("  [console]", m.text().slice(0, 200)));
const cdp = await ctx.newCDPSession(p);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", {
  options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
});
const t0 = Date.now();
const log = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s  ${s}`);
await p.goto(`${base}/new`);
await p.getByPlaceholder("e.g. Aunty Bisi").fill("Tolu");
await p.getByRole("button", { name: /Create my wallet/ }).click();
await p.getByPlaceholder("Tolu & Dayo's Wedding").waitFor({ timeout: 90_000 });
log("host wallet ready");
await p.getByPlaceholder("Tolu & Dayo's Wedding").fill("Tolu & Dayo's Wedding");
await p.getByRole("button", { name: "Open celebration" }).click();
await p.waitForURL(/\/e\/\d+\/host/, { timeout: 90_000 });
log("opened: " + p.url());
await p.getByText(/Your wallet/).waitFor({ timeout: 30_000 });
await p.waitForTimeout(2000);
await p.screenshot({ path: `${out}/ui-host.png`, fullPage: true });
log("host dashboard shows wallet controls");
await b.close();
