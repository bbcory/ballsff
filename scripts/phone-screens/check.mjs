// Opens the app's signed-out screens at phone size and fails when one is broken:
// the page doesn't load, throws an error, renders nothing, or is wider than the phone
// (sideways scrolling). Saves a screenshot of each screen. Run by .github/workflows/phone-screens.yml.
import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:8080";
const SCREENS = [
  { name: "welcome", path: "/" },
  { name: "login", path: "/login" },
  { name: "privacy", path: "/privacy" },
  { name: "terms", path: "/terms" },
  { name: "public-league-private", path: "/l/00000000-0000-0000-0000-000000000000" },
];
const WIDTH = 390;

mkdirSync("phone-screens", { recursive: true });
const browser = await chromium.launch();
{
  // Warm the test server up so the first real screen isn't judged while it is still starting.
  const warm = await browser.newPage();
  await warm.goto(BASE + "/login", { waitUntil: "load", timeout: 60_000 }).catch(() => null);
  await warm.waitForTimeout(12_000);
  await warm.close();
}
const context = await browser.newContext({ ...devices["iPhone 13"], viewport: { width: WIDTH, height: 844 } });
const problems = [];

for (const s of SCREENS) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message ?? e)));
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 200)); });
  let status = 0;
  try {
    const res = await page.goto(BASE + s.path, { waitUntil: "domcontentloaded", timeout: 45_000 });
    status = res?.status() ?? 0;
    // Wait for the screen to draw (the first screen opened is slow while the app starts up), then let it settle.
    const drawn = () => page.waitForFunction(() => (document.body?.innerText?.trim().length ?? 0) >= 20, null, { timeout: 25_000 }).then(() => true, () => false);
    // The test server restarts the page once while it warms up, which can leave the first try blank: try again before calling it broken.
    if (!(await drawn())) { await page.reload({ waitUntil: "domcontentloaded", timeout: 45_000 }).catch(() => null); await drawn(); }
    await page.waitForTimeout(2000);
  } catch (e) {
    errors.push(`did not load: ${e.message}`);
  }
  const info = await page.evaluate(() => ({ text: document.body?.innerText?.trim().length ?? 0, wide: document.scrollingElement?.scrollWidth ?? 0 })).catch(() => ({ text: 0, wide: 0 }));
  await page.screenshot({ path: `phone-screens/${s.name}.png`, fullPage: true }).catch(() => null);
  if (status >= 400 || status === 0) problems.push(`${s.name}: the page answered ${status || "nothing"}`);
  if (info.text < 20) {
    problems.push(`${s.name}: the screen is blank`);
    const html = await page.evaluate(() => document.body?.innerHTML?.slice(0, 600) ?? "").catch(() => "");
    console.log(`  ended at ${page.url()}\n  console errors: ${consoleErrors.slice(0, 5).join(" | ") || "none"}\n  page starts: ${html.replace(/\s+/g, " ")}`);
  }
  if (info.wide > WIDTH + 2) problems.push(`${s.name}: ${info.wide}px wide on a ${WIDTH}px phone (it scrolls sideways)`);
  for (const e of errors) problems.push(`${s.name}: error on the page: ${e.slice(0, 300)}`);
  console.log(`${s.name}: status ${status}, ${info.text} characters, ${info.wide}px wide, ${errors.length} errors`);
  await page.close();
}
await browser.close();
if (problems.length) {
  console.error("\nPROBLEMS\n" + problems.map((p) => `- ${p}`).join("\n"));
  process.exit(1);
}
console.log("\nEvery screen loaded, fit the phone and threw no errors.");
