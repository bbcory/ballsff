// Photographs a list of screens signed in as the promo videos' account, so their recordings can be written. See look.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { showcase, signIn } from "./showcase.mjs";

const { id, paths } = JSON.parse(readFileSync(new URL("./look.json", import.meta.url), "utf8"));
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const CHROME = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium"].find((p) => existsSync(p));
// Not published yet (the live app doesn't know the account): try again on the next push.
const me = await showcase().catch((e) => { console.log(`waiting: ${e.message}`); process.exit(0); });
const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "en-US", timezoneId: "America/New_York", colorScheme: "dark" });
await signIn(ctx, me);
const notes = [`id ${id}`, `league ${me.leagueId ? "yes" : "no"}`];
for (const [i, path] of paths.entries()) {
  const page = await ctx.newPage();
  const name = `${String(i).padStart(2, "0")}${path.replace(/[^a-z0-9]+/gi, "_")}`;
  try {
    await page.goto(`https://bbsports.app${path}`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.waitForTimeout(7000);
    await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 70 });
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/${name}-2.jpg`, type: "jpeg", quality: 70 });
    // Buttons and links by name, for writing the taps. (The account's own data only.)
    const names = await page.locator("button:visible, a:visible, [role=tab]:visible").allInnerTexts();
    notes.push(`\n${path} -> ${new URL(page.url()).pathname}\n  ${[...new Set(names.map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean))].slice(0, 60).join(" | ")}`);
  } catch (e) { notes.push(`\n${path} FAILED ${e.message.split("\n")[0]}`); }
  await page.close();
}
await browser.close();
writeFileSync(`${out}/notes.txt`, notes.join("\n"));
console.log(`${paths.length} screens`);
