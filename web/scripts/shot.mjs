// Screenshot a page in real Chrome: node scripts/shot.mjs <url> <out.png> [width] [height] [waitMs] [full]
import { chromium } from "playwright-core";
const [url, out, w = "1440", h = "900", wait = "4000", full = "1"] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
await p.goto(url, { waitUntil: "networkidle" }).catch(() => {});
await p.waitForTimeout(+wait);
await p.screenshot({ path: out, fullPage: full === "1" });
await b.close();
