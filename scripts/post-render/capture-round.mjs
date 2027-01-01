// Plays a real round of Higher or Lower in the live app, signed out, and writes down what was on screen for the
// Beat My Score video (social/templates/beat-my-score): each pair, each call, and the pair left open at the end.
// Signed out the run lives on the device only: nothing is written to the database.
//   node scripts/post-render/capture-round.mjs <out.json> [sport] [streak wanted]
import { existsSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const [out = "round.json", sport = "nfl", want = "6"] = process.argv.slice(2);
const BASE = process.env.APP_URL || "https://bbsports.app";
const CHROME = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium"].find((p) => existsSync(p));
const PHOTOS = /espncdn\.com\/.*(headshots|players)|sleepercdn\.com\/|static\.www\.nfl\.com\/image|cdn\.nba\.com\/headshots/i;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** The two sides of the face-off, as written on them. */
const sides = (page) => page.evaluate(() => {
  const panel = [...document.querySelectorAll("div.g-panel")].find((d) => d.querySelectorAll(":scope > div").length >= 3);
  if (!panel) return null;
  return [...panel.children].filter((c) => c.querySelector("p")).map((c) => {
    const p = [...c.querySelectorAll(":scope > p")].map((x) => x.textContent.trim());
    const face = c.querySelector(":scope > span")?.textContent.trim() ?? "";
    return { name: p[0], label: p[1], value: p[2], unit: p[3], number: /^#\d+/.test(face) ? face.slice(1) : "" };
  });
});

const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
await page.route(PHOTOS, (r) => r.abort());
const seen = [];
const num = (v) => Number(String(v).replace(/,/g, ""));
const goal = Number(want);
try {
  for (let run = 1; run <= 80; run++) {
    await page.goto(`${BASE}/games/${sport}/higher?mode=unlimited`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    const play = page.getByRole("button", { name: "LET'S PLAY" });
    const hi = page.getByRole("button", { name: /^\s*higher\s*$/i }), lo = page.getByRole("button", { name: /^\s*lower\s*$/i });
    await play.or(hi).first().waitFor({ timeout: 25_000 });
    await wait(500);
    if (await play.isVisible().catch(() => false)) { await play.click(); await play.waitFor({ state: "detached", timeout: 8000 }).catch(() => {}); }
    await hi.waitFor({ timeout: 15_000 });
    await wait(500);
    const stat = await page.evaluate(() => document.querySelector("p.g-accent")?.textContent.trim() ?? "");
    const rounds = [];
    for (;;) {
      const pair = await sides(page);
      if (!pair || pair.length !== 2 || !pair[0].name) throw new Error("the two players couldn't be read");
      const [a, b] = pair;
      if (rounds.length === goal) {
        // The next pair stays open: the video never says which way it goes.
        writeFileSync(out, JSON.stringify({ sport, stat, unit: a.unit, runs: run, rounds, open: { a, b: { ...b, value: undefined } } }, null, 1));
        await page.screenshot({ path: out.replace(/\.json$/, ".jpg"), type: "jpeg", quality: 80 });
        console.log(`a run of ${goal} on try ${run}`);
        await browser.close();
        process.exit(0);
      }
      seen.push(num(a.value));
      const mid = [...seen].sort((x, y) => x - y)[Math.floor(seen.length / 2)];
      const call = num(a.value) <= mid ? "higher" : "lower";
      await (call === "higher" ? hi : lo).click();
      await wait(850);
      const right = await page.evaluate(() => !!document.querySelector("div.g-panel.ring-4") && !document.querySelector("div.g-panel.g-shake"));
      const shown = await sides(page);
      if (!right || !shown) break;
      rounds.push({ a, b: shown[1], call });
      await wait(700);
      await hi.waitFor({ timeout: 8000 });
    }
    console.log(`try ${run}: ${rounds.length} right`);
  }
  throw new Error(`no run of ${goal} in 80 tries`);
} finally {
  await browser.close().catch(() => {});
}
