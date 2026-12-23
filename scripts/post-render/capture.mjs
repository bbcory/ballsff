// Records one feature of the live app for the App Spotlight TikTok (social/templates/app-spotlight).
// Opens bbsports.app signed out at phone size, plays the feature for real, and saves the screen at each step.
// Every run plays a different round, so no two videos are the same. Nothing is signed in, posted or saved.
//   captureFeature({ feature, sport }, outDir) → { shots: [{ src, tap, say, hold, think }], ... }
// tap = where the finger lands on that shot (0-1 of the picture), before the next one shows.
// Player photos are blocked (no headshots on the brand account, see social/templates/README.md); the app falls
// back to its own jersey-number tiles.
// Local test: node scripts/post-render/capture.mjs <feature> <sport> <out-dir>
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const BASE = process.env.APP_URL || "https://bbsports.app";
const CHROME = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => existsSync(p));
const PHOTOS = /espncdn\.com\/.*(headshots|players)|sleepercdn\.com\/|static\.www\.nfl\.com\/image|cdn\.nba\.com\/headshots|cdn\.wnba\.com\/headshots|img\.mlbstatic\.com|assets\.nhle\.com\/mugs/i;
const SCALE = 2.4;
const WIDTH = 390;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const shuffle = (xs) => xs.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

/** A recorder over one page: `shot` saves a crop between two elements (or fixed heights), `tapOn` marks where the finger goes. */
function recorder(page, dir) {
  const shots = [];
  let clip = null;
  return {
    shots,
    frame(top, bottom) { clip = { x: 0, y: Math.max(0, Math.round(top)), width: WIDTH, height: Math.round(bottom - top) }; },
    async shot(extra = {}) {
      const src = `shot-${shots.length}.png`;
      await page.screenshot({ path: join(dir, src), clip });
      shots.push({ src, w: clip.width, h: clip.height, ...extra });
    },
    async tapOn(locator) {
      const b = await locator.boundingBox();
      if (!b) throw new Error("the button to tap isn't on screen");
      shots.at(-1).tap = { x: +((b.x + b.width / 2 - clip.x) / clip.width).toFixed(3), y: +((b.y + b.height / 2 - clip.y) / clip.height).toFixed(3) };
      await locator.click();
    },
  };
}

const box = async (loc, what) => { const b = await loc.boundingBox(); if (!b) throw new Error(`${what} isn't on screen`); return b; };
async function startGame(page, path, ready) {
  await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 45_000 });
  // The how-to-play sheet only shows on the first visit; later runs go straight to the game.
  const play = page.getByRole("button", { name: "LET'S PLAY" });
  await play.or(ready(page)).first().waitFor({ timeout: 25_000 });
  await wait(700);
  if (await play.isVisible().catch(() => false)) { await play.click(); await play.waitFor({ state: "detached", timeout: 8000 }).catch(() => {}); }
  await wait(900);
}

const FEATURES = {
  /** Two player-seasons, one stat: play until a miss (or four rounds), restarting runs that end too early to be a video. */
  async higher(page, dir, sport) {
    for (let run = 0; run < 8; run++) {
      const rec = recorder(page, dir);
      await startGame(page, `/games/${sport}/higher?mode=unlimited`, (p) => p.getByText("?", { exact: true }));
      const hi = page.getByRole("button", { name: /^\s*higher\s*$/i }), lo = page.getByRole("button", { name: /^\s*lower\s*$/i });
      const hidden = page.getByText("?", { exact: true }).first();
      const b0 = await box(hi, "HIGHER"), q = await box(hidden, "the hidden number");
      // The stat being compared is printed over the card, too far up to be in the picture: it goes in the caption instead.
      const stat = await page.evaluate(([top, bottom]) => [...document.querySelectorAll("p,span,div,h2,h3")].filter((e) => !e.children.length && e.textContent.trim().length > 3)
        .map((e) => ({ t: e.textContent.trim(), b: e.getBoundingClientRect() })).filter((x) => x.b.top > top && x.b.bottom < bottom && Math.abs(x.b.left + x.b.width / 2 - 195) < 30).map((x) => x.t).at(-1) ?? "", [q.y - 330, q.y - 215]);
      rec.frame(q.y - 190, b0.y + b0.height + 10);
      let right = 0, missed = false;
      for (let r = 0; r < 4 && !missed; r++) {
        await rec.shot({ think: true, say: r === 0 ? "Higher or lower?" : pick(["Next one.", "Your call.", "Higher or lower?", "Quick."]) });
        await rec.tapOn(pick([hi, lo]));
        await hidden.waitFor({ state: "detached", timeout: 4000 }).catch(() => {});
        await wait(450);
        if (await hi.isVisible().catch(() => false)) await rec.shot({ reveal: true });
        // Right: a new hidden number and live buttons. Wrong: the buttons leave the screen.
        missed = true;
        for (let k = 0; k < 40; k++) {
          await wait(120);
          if (!(await hi.isVisible().catch(() => false))) break;
          if ((await hidden.isVisible().catch(() => false)) && (await hi.isEnabled().catch(() => false))) { missed = false; break; }
        }
        if (!missed) { right++; await wait(350); }
      }
      if (right >= 2) {
        rec.shots.at(-1).end = true;
        rec.shots.at(-1).say = missed ? pick(["There it goes.", "One miss ends it.", "And that's the run."]) : "Still alive.";
        return { shots: rec.shots, stat, streak: right };
      }
    }
    throw new Error("no run lasted two rounds");
  },

  /** Five players, one at a time, locked into 1-5 before the next shows; then the true order. */
  async rank(page, dir, sport) {
    const rec = recorder(page, dir);
    await startGame(page, `/games/${sport}/rank?mode=unlimited`, (p) => p.getByText(/^PLAYER 1 OF 5$/i));
    const slot = (k) => page.getByRole("button", { name: new RegExp(`^\\s*${k}\\s*Lock here`, "i") }).first();
    const top = await box(page.getByText(/^PLAYER 1 OF 5$/i).first(), "the first player"), bot = await box(slot(5), "slot 5");
    rec.frame(top.y - 62, bot.y + bot.height + 8);
    const order = shuffle([1, 2, 3, 4, 5]);
    for (let i = 0; i < 5; i++) {
      await rec.shot(i === 4 ? { say: "Only one spot left." } : { think: true, say: i === 0 ? "Where does he go?" : pick(["Now him.", "And him?", "No take-backs."]) });
      await rec.tapOn(slot(order[i]));
      await wait(850);
    }
    await page.getByText(/exact/i).first().waitFor({ timeout: 8000 });
    await wait(900);
    const first = await box(page.getByText(/exact/i).first(), "the score");
    const again = await box(page.getByRole("button", { name: /NEW LADDER/i }), "the end of the list");
    rec.frame(first.y - 75, Math.min(again.y - 8, first.y - 75 + 450));
    await rec.shot({ say: "The real order.", end: true });
    return { shots: rec.shots };
  },

  /** A random team and season every round, one player from each, then what they really scored. */
  async spin(page, dir) {
    const rec = recorder(page, dir);
    await page.goto(`${BASE}/games/spin`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    const start = page.getByRole("button", { name: /START A DRAFT/i });
    await start.waitFor({ timeout: 25_000 });
    await wait(1500);
    await start.click();
    for (let r = 1; r <= 7; r++) {
      const round = page.getByText(new RegExp(`ROUND\\s*${r}`, "i")).first();
      await round.waitFor({ timeout: 10_000 });
      await wait(2300);
      const tabs = page.locator("button").filter({ hasText: /^\s*(QB|RB|WR|TE)\s*\d+\s*$/ });
      const all = await tabs.count();
      let names = [];
      const cards = () => page.locator("button").filter({ hasText: /[a-z.]\s*(QB|RB|WR|TE)(\s*·\s*#\d+)?\s*$/ }).filter({ hasNotText: /RE-SPIN|DRAFT|PICK A/ });
      for (let i = 0; i <= all && !(names.length); i++) {
        names = [];
        const n = await cards().count();
        for (let k = 0; k < n; k++) if (await cards().nth(k).isEnabled().catch(() => false)) names.push(k);
        if (!names.length && i < all) { await tabs.nth(i).click().catch(() => {}); await wait(350); }
      }
      if (process.env.DEBUG) console.error(`round ${r}: ${names.length} to pick from`);
      if (!names.length) throw new Error(`nobody to draft in round ${r}`);
      const rb = await box(round, "the round");
      rec.frame(rb.y - 10, rb.y + 430);
      // Mostly the first name listed (the best known), so the team isn't seven strangers.
      const card = cards().nth(Math.random() < 0.75 ? names[0] : pick(names.slice(0, 4)));
      const show = r <= 4;
      if (show) { await rec.shot({ think: r === 1, say: r === 1 ? "Random team. Random year." : pick(["Spin again.", "Next team.", "Who you got?"]) }); await rec.tapOn(card); await wait(300); await rec.shot({ picked: true }); }
      else await card.click();
      await wait(350);
      await page.getByRole("button", { name: /^DRAFT /i }).click();
    }
    const skip = page.getByRole("button", { name: /^\s*SKIP\s*$/i });
    await skip.waitFor({ timeout: 12_000 });
    await wait(600);
    await skip.click();
    await wait(3500);
    rec.frame(100, 560);
    await rec.shot({ say: "What they really scored.", end: true });
    return { shots: rec.shots };
  },

  /** The draft class board, then one prospect's page. */
  async prospects(page, dir) {
    const rec = recorder(page, dir);
    await page.goto(`${BASE}/prospects`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await wait(4000);
    const tab = page.getByRole("button", { name: /^Board$/ }).or(page.getByRole("tab", { name: /^Board$/ })).or(page.getByRole("link", { name: /^Board$/ })).first();
    await tab.click({ timeout: 20_000 });
    await wait(3500);
    const rows = page.getByText(/^board #\d+$/i);
    await rows.first().waitFor({ timeout: 15_000 });
    const first = await box(rows.first(), "the board");
    rec.frame(first.y - 60, Math.min(844, first.y + 390));
    await rec.shot({ think: true, say: "Every prospect, graded." });
    const target = rows.nth(Math.floor(Math.random() * 4));
    const t = await box(target, "a prospect");
    const c = rec.shots.at(-1);
    c.tap = { x: 0.35, y: +((t.y - 20 - (first.y - 60)) / c.h).toFixed(3) };
    await page.mouse.click(WIDTH * 0.35, t.y - 20);
    await page.getByText(/^THE READ$/i).first().waitFor({ timeout: 15_000 });
    await wait(1500);
    const read = async () => box(page.getByText(/^THE READ$/i).first(), "the read");
    let r = await read();
    rec.frame(Math.max(96, r.y - 484), Math.max(96, r.y - 484) + 445);
    await rec.shot({ say: "Tap anyone for his grade." });
    await page.mouse.wheel(0, r.y - 130);
    await wait(900);
    r = await read();
    rec.frame(r.y - 14, r.y + 416);
    await rec.shot({ say: "Who he really is.", end: true });
    return { shots: rec.shots };
  },
};

export async function captureFeature({ feature, sport = "nfl" }, dir) {
  const play = FEATURES[feature];
  if (!play) throw new Error(`Unknown app feature ${feature}`);
  if (!CHROME) throw new Error("Chrome not found");
  mkdirSync(dir, { recursive: true });
  const proxy = process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {};
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    // (A recording takes 20 to 60 seconds; anything slower is stuck.)
    const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"], ...proxy });
    try {
      const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 844 }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, locale: "en-US", timezoneId: "America/New_York", colorScheme: "dark" });
      await ctx.route(PHOTOS, (r) => r.abort());
      const page = await ctx.newPage();
      page.setDefaultTimeout(12_000);
      const out = await play(page, dir, sport);
      if (out.shots.length < 3) throw new Error("too few steps recorded");
      return out;
    } catch (e) {
      last = e;
      console.error(`capture ${feature} try ${attempt + 1}: ${e instanceof Error ? e.message.split("\n")[0] : e}`);
    } finally {
      await browser.close().catch(() => {});
    }
  }
  throw new Error(`Couldn't record ${feature}: ${last instanceof Error ? last.message.split("\n")[0] : last}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , feature, sport, out] = process.argv;
  const r = await captureFeature({ feature, sport }, resolve(out));
  writeFileSync(join(resolve(out), "shots.json"), JSON.stringify(r, null, 1));
  console.log(`${feature}: ${r.shots.length} shots`);
}
