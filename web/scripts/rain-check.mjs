// Open the big screen in real Chrome and count notes raining while a party runs.
import { chromium } from "playwright-core";
const url = process.argv[2];
const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(url);
let max = 0;
for (let i = 0; i < 45; i++) {
  await p.waitForTimeout(1000);
  const n = await p.locator(".raining").count();
  if (n > max) {
    max = n;
    await p.screenshot({ path: process.argv[3] });
  }
}
console.log("max notes raining at once:", max);
await b.close();
