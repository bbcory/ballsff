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
      // Animations are jumped to their end: a row caught half faded in, or a shine halfway across, looks like a broken video.
      await page.screenshot({ path: join(dir, src), clip, animations: "disabled" });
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
    rec.frame(top.y - 98, bot.y + bot.height + 8);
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
  /** 17-0 / 82-0: spin a real team and season, take one player, fill the board, then play the year. */
  async perfect(page, dir, sport) {
    const rec = recorder(page, dir);
    await startGame(page, `/games/${sport}/perfect?mode=unlimited`, (p) => p.getByRole("button", { name: /spin it/i }));
    await page.getByRole("button", { name: /spin it/i }).first().click();
    for (let r = 1; r <= 16; r++) {
      await wait(r <= 4 ? 2600 : 1700);
      const coach = page.getByRole("button", { name: /take the coach/i }).first();
      const rows = page.locator("button").filter({ hasText: /OVR\s*$/i });
      const spin = page.getByText(/^\s*SPIN \d+ OF \d+\s*$/i).first();
      if (!(await rows.count())) {
        if (await coach.isVisible().catch(() => false)) { await coach.click(); continue; }
        break;
      }
      const row = rows.nth(Math.random() < 0.7 ? 0 : Math.min(1, (await rows.count()) - 1));
      const show = r <= 4 && (await spin.isVisible().catch(() => false));
      if (show) {
        await scrollTo(page, spin, 120);
        const b = await box(spin, "the spin");
        rec.frame(b.y - 14, b.y + 420);
        await rec.shot({ think: r === 1, say: r === 1 ? "Take one player." : pick(["Next spin.", "Who you taking?", "One spot each."]) });
        await rec.tapOn(row);
        await wait(350);
        const lock = page.getByRole("button", { name: /^lock in/i }).first();
        const l = await box(lock, "lock in");
        if (l.y + l.height < b.y + 420) await rec.shot({ picked: true });
      } else await row.click();
      await wait(250);
      await page.getByRole("button", { name: /^lock in/i }).first().click();
    }
    const skip = page.getByRole("button", { name: /skip to the end/i });
    await skip.waitFor({ timeout: 15_000 });
    // The season fills in game by game: film it, instead of one still that sits there.
    // (Straight to the top with no wait: a season is over in a few seconds.)
    await page.evaluate(() => window.scrollTo(0, 0));
    rec.frame(100, 400);
    for (let k = 0; k < 16 && (await skip.isVisible().catch(() => false)); k++) {
      await rec.shot({ run: true, ...(k ? {} : { say: "Now play the season." }) });
      await wait(60);
    }
    // (The last one can catch the screen changing over.)
    if (rec.shots.filter((x) => x.run).length > 3) rec.shots.pop();
    if (await skip.isVisible().catch(() => false)) await skip.click().catch(() => {});
    await wait(2600);
    await page.evaluate(() => window.scrollTo(0, 0));
    await wait(500);
    rec.frame(100, 540);
    await rec.shot({ say: "The final record.", end: true });
    return { shots: rec.shots };
  },

  /** Ten spins, one skill from each player, one build. */
  async builder(page, dir, sport) {
    const rec = recorder(page, dir);
    await startGame(page, `/games/${sport}/builder`, (p) => p.getByRole("button", { name: /spin the first player/i }));
    await page.getByRole("button", { name: /spin the first player/i }).click();
    for (let r = 1; r <= 10; r++) {
      // (Ten in basketball, fewer for a football position.)
      const done = page.getByText(/where each skill came from/i).first();
      await page.getByText(new RegExp(`^\\s*SPIN ${r} OF`, "i")).or(done).first().waitFor({ timeout: 12_000 });
      if (await done.isVisible().catch(() => false)) break;
      const take = page.getByText(/^take one skill$/i).first();
      await take.waitFor({ timeout: 12_000 });
      await wait(r <= 5 ? 1900 : 1300);
      const cells = page.locator("button.rounded-xl").filter({ has: page.locator("span.font-display") });
      let best = null, top = -1;
      for (let k = 0; k < (await cells.count()); k++) {
        const v = Number(((await cells.nth(k).innerText()).match(/(\d+)\s*$/) ?? [])[1]);
        if (Number.isFinite(v) && v > top && (await cells.nth(k).isEnabled().catch(() => false))) { top = v; best = cells.nth(k); }
      }
      if (!best) throw new Error(`no skill to take on spin ${r}`);
      if (r <= 5) {
        await scrollTo(page, take, 215);
        const b = await box(take, "the skills");
        rec.frame(b.y - 84, b.y + 336);
        await rec.shot({ think: r <= 2, say: r === 1 ? "Take one skill." : pick(["Next player.", "What are you taking?", "One skill each.", "Now him."]) });
        await rec.tapOn(best);
      } else await best.click();
      await wait(500);
    }
    await page.getByText(/where each skill came from/i).first().waitFor({ timeout: 15_000 });
    await wait(1800);
    await page.evaluate(() => window.scrollTo(0, 0));
    await wait(500);
    rec.frame(100, 540);
    await rec.shot({ say: "The finished build." });
    const from = page.getByText(/where each skill came from/i).first();
    await scrollTo(page, from, 130);
    const f = await box(from, "the parts");
    rec.frame(f.y - 14, f.y + 400);
    await rec.shot({ say: "Every piece is a real player.", end: true });
    return { shots: rec.shots };
  },

  /** A career as a map of teams. Two wrong names, then who it was. */
  async path(page, dir, sport) {
    for (let run = 0; run < 12; run++) {
      const rec = recorder(page, dir);
      await startGame(page, `/games/${sport}/path?mode=unlimited`, (p) => p.getByPlaceholder(/search any player/i));
      await page.getByRole("button", { name: /^stars$/i }).first().click().catch(() => {});
      await wait(1200);
      const map = page.getByText(/career line · \d+ stops/i).first();
      const stops = Number((await map.innerText()).match(/\d+/)?.[0]);
      if (stops < 3 || stops > 6) continue;
      const m = await box(map, "the map");
      const input = page.getByPlaceholder(/search any player/i);
      rec.frame(m.y - 14, Math.min(m.y + 440, (await box(input, "the search")).y + 60));
      await rec.shot({ think: true, say: "Whose career is this?" });
      let shown = 0;
      for (const name of shuffle(STARS[sport]).slice(0, 2)) {
        await input.fill(name);
        await wait(700);
        await rec.shot({ picked: true, say: `${name.split(" ").slice(-1)[0]}?` });
        const hit = page.locator("li button").first();
        if (!(await hit.isVisible().catch(() => false))) continue;
        await hit.click();
        await wait(900);
        if (!(await input.isVisible().catch(() => false))) break;
        shown++;
      }
      if (!shown) continue;
      const stuck = page.getByRole("button", { name: /show who it was/i });
      if (await stuck.isVisible().catch(() => false)) {
        await scrollTo(page, stuck, 330);
        const b = await box(stuck, "the clues");
        rec.frame(b.y - 200, b.y + 190);
        await rec.shot({ think: true, say: "Last chance. Say it now." });
        await stuck.click();
        await page.getByRole("button", { name: /^show it$/i }).click();
        await wait(1600);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await wait(1200);
      const again = page.getByText(/career line/i).first();
      await scrollTo(page, again, 260);
      const a = await box(again, "the answer");
      rec.frame(a.y - 100, a.y + 330);
      await rec.shot({ say: "It was him.", end: true });
      return { shots: rec.shots };
    }
    throw new Error("no career with three to six stops");
  },

  /** Guess names, watch which facts match, then see who it was. */
  async mystery(page, dir, sport) {
    const rec = recorder(page, dir);
    await startGame(page, `/games/${sport}/mystery?mode=unlimited`, (p) => p.getByPlaceholder(/search any player/i));
    await page.getByRole("button", { name: /^current$/i }).first().click().catch(() => {});
    await wait(1000);
    const file = page.getByText(/case file/i).first(), input = page.getByPlaceholder(/search any player/i);
    const f = await box(file, "the case file");
    rec.frame(f.y - 18, f.y + 412);
    await rec.shot({ say: "8 guesses. Who is it?" });
    let n = 0;
    for (const name of shuffle(STARS[sport]).slice(0, 3)) {
      if (!(await input.isVisible().catch(() => false))) break;
      await input.fill(name);
      await wait(700);
      const hit = page.locator("li button").first();
      if (!(await hit.isVisible().catch(() => false))) continue;
      await rec.shot({ picked: true, say: `${name.split(" ").slice(-1)[0]}?` });
      await rec.tapOn(hit);
      await wait(1500);
      n++;
      if (await input.isVisible().catch(() => false)) await rec.shot({ think: n > 1, say: n === 1 ? "Green means it matches." : pick(["Getting closer?", "Got him yet?", "Who fits that?"]) });
    }
    const stuck = page.getByRole("button", { name: /show who it was/i });
    if (await stuck.isVisible().catch(() => false)) { await stuck.click(); await page.getByRole("button", { name: /^show it$/i }).click(); }
    await page.getByText(/^identified$/i).first().waitFor({ timeout: 9000 });
    await wait(1800);
    const id = page.getByText(/^identified$/i).first();
    await scrollTo(page, id, 330);
    const b = await box(id, "the answer");
    rec.frame(b.y - 220, b.y + 180);
    await rec.shot({ say: "There he is.", end: true });
    return { shots: rec.shots };
  },

  /** Six numbers, six players, two checks. */
  async match(page, dir, sport) {
    const rec = recorder(page, dir);
    await startGame(page, `/games/${sport}/match?mode=unlimited`, (p) => p.getByRole("button", { name: /^check \(/i }));
    const check = page.getByRole("button", { name: /^check \(/i });
    const names = page.locator("button.rounded-xl.text-left"), pods = page.locator("button.g-podium");
    const top = await box(pods.first(), "the numbers");
    rec.frame(top.y - 56, top.y + 392);
    const fill = async (loud) => {
      for (let i = 0; i < 6 && (await names.count()); i++) {
        const open = [];
        for (let k = 0; k < 6; k++) if ((await pods.nth(k).innerText()).includes("?")) open.push(k);
        if (!open.length) break;
        const who = names.first(), where = pods.nth(pick(open));
        if (loud && i < 3) { await rec.shot(i === 0 ? { think: true, say: "Which number is his?" } : { think: i === 1, say: pick(["Now him.", "And him?", "Who's next?"]) }); await rec.tapOn(who); }
        else await who.click();
        await wait(250);
        if (loud && i < 3) { await rec.shot({ picked: true }); await rec.tapOn(where); } else await where.click();
        await wait(350);
      }
    };
    await fill(true);
    await rec.shot({ say: "Check it." });
    await check.click();
    await wait(1500);
    if (await check.isVisible().catch(() => false)) {
      let right = 0;
      for (let k = 0; k < 6; k++) if (!(await pods.nth(k).innerText()).includes("?")) right++;
      await rec.shot({ reveal: true, say: right ? "Green is right." : "None of them. Go again." });
      // Right ones stay locked; the rest come off and go somewhere else.
      await fill(false);
      if (!(await names.count()) && await check.isEnabled().catch(() => false)) await check.click();
    }
    const ans = page.getByText(/^the answers$/i).first();
    await ans.waitFor({ timeout: 9000 });
    await wait(1500);
    await scrollTo(page, ans, 200);
    const a = await box(ans, "the answers");
    rec.frame(a.y - 24, a.y + 250);
    await rec.shot({ say: "How many did you have?", end: true });
    return { shots: rec.shots };
  },

  /** Pick a trade, read the verdict. */
  trade: (page, dir) => tradeCheck(page, dir),

  /** The 3D injury map: tap where it hurts, see who. */
  async body(page, dir, sport) {
    const rec = recorder(page, dir);
    await page.goto(`${BASE}/status/body`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.getByText(/most hurt areas/i).first().waitFor({ timeout: 25_000 });
    if (sport !== "nfl") { await page.getByText(sport.toUpperCase(), { exact: true }).first().click(); await wait(2500); }
    await wait(5000);
    const bars = page.getByText(/^(Knee|Ankle|Hamstring|Shoulder|Back|Foot|Quad|Calf|Groin|Hip|Wrist|Hand|Elbow|Finger|Thigh)$/);
    const areas = page.getByText(/most hurt areas/i).first();
    const figure = async () => { await page.evaluate(() => window.scrollTo(0, 0)); await wait(400); const a = await box(areas, "the list of areas"); rec.frame(a.y - 462, a.y - 18); };
    await figure();
    await rec.shot({ say: "Red is where players are hurt." });
    const back = page.getByRole("button", { name: /^back$/i }).last();
    if (await back.isVisible().catch(() => false)) { await back.click(); await wait(2200); await rec.shot({ say: "Turn him around." }); await page.getByRole("button", { name: /^front$/i }).first().click(); await wait(1800); }
    const a = await box(areas, "the list of areas");
    rec.frame(a.y - 210, a.y + 200);
    const area = bars.nth(Math.floor(Math.random() * Math.min(3, await bars.count())));
    const name = (await area.innerText()).trim();
    await rec.shot({ think: true, say: "Pick a spot." });
    await rec.tapOn(area);
    await wait(2200);
    await figure();
    await rec.shot({ reveal: true, say: `${name}.` });
    const who = page.getByText(/players hurt here/i).first();
    await scrollTo(page, who, 150);
    const w = await box(who, "who is hurt");
    rec.frame(w.y - 14, w.y + 400);
    await rec.shot({ say: "Everyone hurt there, right now.", end: true });
    return { shots: rec.shots };
  },

  /** The injury report: status, then when he's expected back. */
  async injuries(page, dir, sport) {
    const rec = recorder(page, dir);
    await page.goto(`${BASE}/status`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    const more = page.getByText(/timeline, recovery/i);
    await more.first().waitFor({ timeout: 25_000 });
    if (sport !== "nfl") { await page.getByText(sport.toUpperCase(), { exact: true }).first().click(); await wait(3500); }
    await wait(1200);
    const counts = await box(page.getByText(/^new 24h$/i).filter({ visible: true }).first(), "the counts");
    rec.frame(counts.y - 60, counts.y + 350);
    await rec.shot({ say: "Every injury, in one place." });
    const one = more.nth(Math.floor(Math.random() * 3));
    await scrollTo(page, one, 420);
    const o = await box(one, "a player");
    rec.frame(o.y - 260, o.y + 160);
    await rec.shot({ say: "Tap a player." });
    await rec.tapOn(one);
    await wait(1500);
    const read = page.getByText(/^the read$/i).first();
    await scrollTo(page, read, 290);
    const r = await box(read, "the read");
    rec.frame(r.y - 130, r.y + 310);
    await rec.shot({ say: "What it is. When he's back.", end: true });
    return { shots: rec.shots };
  },

  /** Every performance graded out of 100. */
  async bbscore(page, dir, sport) {
    const rec = recorder(page, dir);
    await page.goto(`${BASE}/live/bb-leaders`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    const all = page.getByRole("button", { name: /^all time$/i }).or(page.getByRole("tab", { name: /^all time$/i })).first();
    await all.waitFor({ timeout: 25_000 });
    await wait(3500);
    const loaded = async () => { await wait(500); await page.getByText(/^loading/i).first().waitFor({ state: "detached", timeout: 15_000 }).catch(() => {}); await wait(900); };
    const lead = async () => (await page.locator("main").innerText()).match(/\n1\s*\n+([^\n]+)/)?.[1] ?? "";
    await loaded();
    if (sport !== "nfl") {
      const was = await lead();
      await page.getByText(sport.toUpperCase(), { exact: true }).first().click();
      await loaded();
      if (!was || (await lead()) === was) throw new Error(`the list never changed to ${sport}`);
    }
    const pos = await box(page.getByText(/^all positions$/i).first(), "the list");
    rec.frame(pos.y + 20, pos.y + 440);
    await rec.shot({ say: "Every game gets a score." });
    await rec.shot({ think: true, say: "Who had the best one ever?" });
    await all.click();
    await loaded();
    await rec.shot({ reveal: true, say: "The best of all time." });
    await page.getByText(/^player average$/i).first().click();
    await loaded();
    await rec.shot({ say: "And the best averages.", end: true });
    return { shots: rec.shots };
  },

  /** Any two players, any two seasons. */
  async compare(page, dir, sport) {
    const [a, b] = pick(PAIRS[sport]);
    const rec = recorder(page, dir);
    await page.goto(`${BASE}/live/compare`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    const search = page.getByPlaceholder(/search player/i).first();
    await search.waitFor({ timeout: 25_000 });
    await wait(3000);
    if (sport !== "nba") { await page.getByText(sport.toUpperCase(), { exact: true }).first().click(); await wait(1500); }
    const s = await box(search, "the search");
    rec.frame(s.y - 50, s.y + 370);
    const add = async (name, shot) => {
      await search.click();
      await search.pressSequentially(name, { delay: 35 });
      const hit = page.getByRole("button", { name: new RegExp(name.replace(/[.']/g, "."), "i") }).first();
      await hit.waitFor({ timeout: 12_000 });
      await wait(700);
      if (shot) { await rec.shot(shot); await rec.tapOn(hit); } else await hit.click();
      await wait(2500);
      // His best season, not whatever year it is.
      const year = page.getByRole("button", { name: /^season: /i }).last();
      await year.click();
      const best = page.getByRole("dialog").getByRole("button").filter({ hasText: /Best\s*$/ }).first();
      await best.waitFor({ timeout: 5000 });
      await best.click();
      await wait(1500);
    };
    await add(a, { say: "Pick anyone. Any season." });
    await rec.shot({ say: "His best year." });
    await add(b, { say: "Now who's against him?" });
    await rec.shot({ think: true, say: "Who wins it?" });
    const head = page.getByText(/takes it$|^dead even$/i).first();
    await scrollTo(page, head, 130);
    const h = await box(head, "the numbers");
    rec.frame(h.y - 36, h.y + 390);
    await rec.shot({ reveal: true, say: "Side by side." });
    await page.mouse.wheel(0, 330);
    await wait(900);
    await rec.shot({ say: "Every stat. One winner.", end: true });
    return { shots: rec.shots };
  },

  /** The BB mock draft: the picks, why, and each team's grade. */
  async mock(page, dir, sport) {
    const rec = recorder(page, dir);
    await page.goto(`${BASE}/mock-draft-monthly`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    const r1 = page.getByRole("button", { name: /^round 1$/i }).first();
    await r1.waitFor({ timeout: 25_000 });
    if (sport !== "nfl") { await page.getByText(sport.toUpperCase(), { exact: true }).first().click(); await wait(3000); }
    await wait(800);
    await scrollTo(page, r1, 130);
    let b = await box(r1, "round 1");
    rec.frame(b.y + 34, b.y + 454);
    await rec.shot({ think: true, say: "Who does your team take?" });
    const row = page.locator("button").filter({ hasText: /^\s*[2-6][A-Z]/ }).nth(Math.floor(Math.random() * 4));
    await rec.tapOn(row);
    await wait(1200);
    await rec.shot({ reveal: true, say: "Tap a pick for the reason." });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole("button", { name: /^teams$/i }).or(page.getByRole("tab", { name: /^teams$/i })).first().click();
    await wait(2500);
    b = await box(page.getByText(/filled\.|need/i).first(), "the teams");
    rec.frame(b.y - 40, Math.min(844, b.y + 380));
    await rec.shot({ say: "Every team gets a grade.", end: true });
    return { shots: rec.shots };
  },

  /** Stat leaders: passing, rushing, receiving. */
  async leaders(page, dir) {
    const rec = recorder(page, dir);
    await page.goto(`${BASE}/live/analytics/nfl`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    const chip = (t) => page.getByRole("button", { name: new RegExp(`^${t}$`, "i") }).or(page.getByRole("tab", { name: new RegExp(`^${t}$`, "i") })).first();
    await chip("Rushing").waitFor({ timeout: 25_000 });
    await wait(3000);
    const list = page.getByPlaceholder(/search a name or team/i).first();
    for (const [i, t] of shuffle(["Passing", "Rushing", "Receiving"]).entries()) {
      await page.evaluate(() => window.scrollTo(0, 0));
      const lead = page.locator("main").getByText(/^(?:\d{1,2},)?\d{3}$/).first(), was = await lead.innerText().catch(() => "");
      await chip(t).click();
      for (let k = 0; k < 20 && (await lead.innerText().catch(() => was)) === was && i > 0; k++) await wait(300);
      await wait(i ? 900 : 2600);
      await scrollTo(page, list, 235);
      const l = await box(list, "the leaders");
      rec.frame(l.y - 128, l.y + 312);
      await rec.shot({ think: i === 0, say: i === 0 ? "Who leads the league?" : `${t}.`, ...(i === 2 ? { end: true } : { reveal: i > 0 }) });
    }
    return { shots: rec.shots };
  },

  /** A finished game: the score by quarter, the scoring plays. */
  async game(page, dir, sport) {
    const rec = recorder(page, dir);
    // The last day with a finished game.
    let href = null;
    for (let back = 1; back <= 7 && !href; back++) {
      const d = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(Date.now() - back * 86_400_000));
      await page.goto(`${BASE}/live?sport=${sport}&date=${d}`, { waitUntil: "domcontentloaded", timeout: 45_000 });
      await wait(6000);
      const all = await page.locator(`a[href*="/live/"][href*="date=${d}"]`).evaluateAll((x) => x.filter((a) => /final/i.test(a.textContent)).map((a) => a.getAttribute("href")));
      href = all.length ? pick(all) : null;
    }
    if (!href) throw new Error("no finished game this week");
    await page.goto(BASE + href, { waitUntil: "domcontentloaded", timeout: 45_000 });
    const recap = page.getByText(/^final recap$/i).first();
    await recap.waitFor({ timeout: 25_000 });
    await page.getByText(/loading the box score/i).first().waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});
    await wait(2500);
    await scrollTo(page, recap, 175);
    const r = await box(recap, "the recap");
    rec.frame(r.y - 20, r.y + 410);
    await rec.shot({ say: "Missed the game?" });
    const scoring = page.getByRole("button", { name: /^(scoring|key plays)$/i }).or(page.getByRole("tab", { name: /^(scoring|key plays)$/i })).first();
    await scrollTo(page, scoring, 130);
    await scoring.click();
    await wait(1800);
    const s = await box(scoring, "the plays");
    rec.frame(s.y + 34, s.y + 464);
    await rec.shot({ reveal: true, say: "Every score, play by play." });
    await page.mouse.wheel(0, 430);
    await wait(1000);
    await rec.shot({ say: "Scroll back as far as you want.", end: true });
    return { shots: rec.shots };
  },
};

/** Names everybody knows, for the wrong guesses. */
const STARS = {
  nfl: ["Josh Allen", "Patrick Mahomes", "Lamar Jackson", "Derrick Henry", "Justin Jefferson", "Travis Kelce", "Davante Adams", "Tyreek Hill", "Joe Burrow", "Saquon Barkley", "Christian McCaffrey", "Stefon Diggs", "DeAndre Hopkins", "Aaron Rodgers"],
  nba: ["LeBron James", "Stephen Curry", "Kevin Durant", "James Harden", "Chris Paul", "Kyrie Irving", "Jimmy Butler", "Kawhi Leonard", "Damian Lillard", "Russell Westbrook", "Paul George", "Klay Thompson", "Al Horford", "Jrue Holiday"],
  mlb: ["Mookie Betts", "Aaron Judge", "Bryce Harper", "Juan Soto", "Freddie Freeman", "Manny Machado", "Mike Trout", "Max Scherzer", "Justin Verlander", "Francisco Lindor", "Trea Turner", "Gerrit Cole"],
  nhl: ["Sidney Crosby", "Alex Ovechkin", "Connor McDavid", "Auston Matthews", "Nathan MacKinnon", "Brad Marchand", "Patrick Kane", "Steven Stamkos", "Jack Eichel", "Matthew Tkachuk", "Artemi Panarin"],
};
/** Arguments people already have. */
const PAIRS = {
  nba: [["LeBron James", "Kobe Bryant"], ["Stephen Curry", "Ray Allen"], ["Nikola Jokic", "Tim Duncan"], ["Kevin Durant", "Dirk Nowitzki"], ["Luka Doncic", "James Harden"], ["Giannis Antetokounmpo", "Kevin Garnett"], ["Allen Iverson", "Kyrie Irving"], ["Derrick Rose", "Russell Westbrook"]],
  nfl: [["Patrick Mahomes", "Peyton Manning"], ["Derrick Henry", "Adrian Peterson"], ["Justin Jefferson", "Calvin Johnson"], ["Josh Allen", "Cam Newton"], ["Christian McCaffrey", "LaDainian Tomlinson"], ["Lamar Jackson", "Michael Vick"], ["Travis Kelce", "Rob Gronkowski"]],
};

/** The trade calculator: tried until it lands on a deal worth arguing about (neither side under 30% of the value). */
async function tradeCheck(page, dir) {
  const rec = recorder(page, dir);
  await page.goto(`${BASE}/explore?mode=trade`, { waitUntil: "domcontentloaded", timeout: 45_000 });
  const search = page.getByPlaceholder(/^search players$/i), row = page.locator("div.overflow-y-auto button"), verdict = page.locator("section h2").first();
  await search.waitFor({ timeout: 25_000 });
  await row.first().waitFor({ timeout: 25_000 });
  await wait(1200);
  const nameOf = async (k) => (await row.nth(k).innerText()).split(/\s+(?:QB|RB|WR|TE)\b/)[0].trim();
  const names = [];
  for (let k = 0; k < Math.min(26, await row.count()); k++) names.push(await nameOf(k));
  const receive = page.getByText(/^receive$/i).first();
  const add = async (name) => { await search.fill(name); await wait(350); await row.first().click(); await search.fill(""); await wait(700); };
  let deal = null;
  for (let k = 0; k < 14 && !deal; k++) {
    const [a, b] = shuffle(names);
    await add(a); await receive.click(); await add(b);
    const share = Number((await page.getByText(/^you receive \d+% of/i).first().innerText().catch(() => "")).match(/\d+/)?.[0]);
    if (share >= 30 && share <= 70) deal = [a, b];
    for (let c = await page.getByRole("button", { name: /^remove /i }).count(); c > 0; c--) await page.getByRole("button", { name: /^remove /i }).first().click();
    await page.getByText(/^give$/i).first().click();
    await wait(300);
  }
  if (!deal) throw new Error("no close trade found");
  const view = async () => { await scrollTo(page, search, 290); const s = await box(search, "the search"); rec.frame(s.y - 160, s.y + 270); };
  await view();
  await rec.shot({ say: "Somebody sends you this." });
  // (Scrolled to in the list, not searched for: a one-line result leaves the rest of the picture empty.)
  const find = async (name) => { const one = row.filter({ hasText: name }).first(); await one.evaluate((e) => { const p = e.closest(".overflow-y-auto"); p.scrollTop += e.getBoundingClientRect().top - p.getBoundingClientRect().top - 88; }); await wait(400); await view(); return one; };
  const one = await find(deal[0]);
  await rec.shot({ picked: true, say: "You give him up." });
  await rec.tapOn(one);
  await wait(700);
  await receive.click();
  const two = await find(deal[1]);
  await rec.shot({ say: "You get him back." });
  await rec.tapOn(two);
  await wait(1200);
  await view();
  await rec.shot({ think: true, say: "Accept or decline?" });
  await scrollTo(page, verdict, 130);
  const v = await box(verdict, "the verdict");
  rec.frame(v.y - 24, v.y + 185);
  await rec.shot({ say: "The verdict.", end: true });
  return { shots: rec.shots };
}

/** Bring an element to a height on the screen (the app's header covers the first hundred points or so). */
async function scrollTo(page, loc, y) {
  await loc.evaluate((e, top) => {
    let p = e.parentElement;
    while (p && !(p.scrollHeight > p.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
    (p ?? document.scrollingElement).scrollBy(0, e.getBoundingClientRect().top - top);
  }, y);
  await wait(600);
}

export async function captureFeature({ feature, sport = "nfl" }, dir) {
  const play = FEATURES[feature];
  if (!play) throw new Error(`Unknown app feature ${feature}`);
  if (!CHROME) throw new Error("Chrome not found");
  mkdirSync(dir, { recursive: true });
  const proxy = process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {};
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    // (A recording takes 20 to 60 seconds; anything slower is stuck.)
    const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"], ...proxy });
    try {
      const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 844 }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, locale: "en-US", timezoneId: "America/New_York", colorScheme: "dark" });
      await ctx.route(PHOTOS, (r) => r.abort());
      // A blocked photo with no fallback would show the browser's broken-picture mark.
      // A shine that has finished crossing a card must not leave its streak in the picture.
      await ctx.addInitScript(() => addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = ".g-sweep::after{display:none!important}"; document.head.append(st); }));
      await ctx.addInitScript(() => addEventListener("error", (e) => { if (e.target instanceof HTMLImageElement) e.target.style.visibility = "hidden"; }, true));
      const page = await ctx.newPage();
      page.setDefaultTimeout(12_000);
      const out = await play(page, dir, sport);
      if (out.shots.length < 3) throw new Error("too few steps recorded");
      return out;
    } catch (e) {
      last = e;
      if (process.env.DEBUG) for (const p of browser.contexts()[0]?.pages() ?? []) await p.screenshot({ path: join(dir, `fail-${attempt}.png`) }).catch(() => {});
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
