// Watch the big screen in real Chrome and screenshot the first hype moment.
import { chromium } from "playwright-core";
const [url, out, secs = "90"] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(url);
for (let i = 0; i < +secs * 4; i++) {
  await p.waitForTimeout(250);
  if (await p.locator(".hype").count()) {
    await p.waitForTimeout(500);
    await p.screenshot({ path: out });
    console.log("hype:", await p.locator(".hype").innerText());
    break;
  }
}
await b.close();
