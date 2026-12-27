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
await p.getByPlaceholder("Tolu & Dayo's Wedding").fill("Tolu & Dayo's Wedding");
await p.getByPlaceholder("e.g. Tolu Adebayo").fill("Tolu");
if (process.env.CURRENCY === "XLM") await p.getByRole("radio", { name: /Lumens/ }).click();
await p.screenshot({ path: `${out}/ui-new.png`, fullPage: true });
await p.getByRole("button", { name: /Create wallet & open celebration/ }).click();
log("one tap: wallet + celebration");
await p.waitForURL(/\/e\/\d+\/host/, { timeout: 90_000 });
log("opened: " + p.url());
await p.getByRole("heading", { name: "Your wallet" }).waitFor({ timeout: 30_000 });
await p.waitForTimeout(2000);
await p.screenshot({ path: `${out}/ui-host.png`, fullPage: true });
log("host dashboard shows wallet controls");
await p.getByRole("link", { name: /My celebrations/ }).click();
await p.waitForURL(/\/dashboard/);
await p.getByRole("link", { name: "Dashboard" }).first().waitFor({ timeout: 60_000 });
await p.getByText("Tolu & Dayo's Wedding").first().waitFor();
await p.screenshot({ path: `${out}/ui-dashboard.png`, fullPage: true });
log("My celebrations lists the new party");
await b.close();
