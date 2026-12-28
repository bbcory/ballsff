// Park with friends, photographed: two pretend phones on one page find each other, make a room, play, and the host's phone is
// taken away. Through the queue:  bash heavy.sh bun scripts/park/shoot-friends.ts [ms each way] [share lost] [tall | wide]
// Its own server and its own browser, both gone when it ends (or after four minutes). Pictures go to source/shots/park-online.
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [MS = "75", LOST = "0.05", WHICH = "tall", VERSUS = ""] = process.argv.slice(2);
const out = "../../source/shots/park-online",
  dbg = 9870 + Math.floor(Math.random() * 60),
  dir = `${tmpdir()}/bb-park-online-${dbg}`;
if (!existsSync(out)) mkdirSync(out, { recursive: true });
const lab = await createServer({
  configFile: "scripts/park/vite.friends.config.ts",
  server: { port: 5900 + Math.floor(Math.random() * 90), strictPort: false },
  logLevel: "error",
});
await lab.listen();
const port = (lab.httpServer!.address() as { port: number }).port;
const chrome = Bun.spawn(
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "--headless=new",
    `--remote-debugging-port=${dbg}`,
    `--user-data-dir=${dir}`,
    "--no-first-run",
    "--mute-audio",
    "--hide-scrollbars",
    "about:blank",
  ],
  { stdout: "ignore", stderr: "ignore" },
);
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], {
    stdout: "ignore",
    stderr: "ignore",
  });
  await chrome.exited;
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    /* still letting go */
  }
  await lab.close();
  process.exit(why ? 1 : 0);
};
const boss = process.ppid;
setTimeout(() => void stop("four minutes are up"), 285000);
setInterval(() => {
  try {
    process.kill(boss, 0);
  } catch {
    void stop("whoever started it is gone");
  }
}, 1000);
for (let i = 0; i < 80; i++)
  if (
    await fetch(`http://127.0.0.1:${dbg}/json/version`).then(
      (r) => r.ok,
      () => false,
    )
  )
    break;
  else await Bun.sleep(200);
const page = (await (
  await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })
).json()) as { webSocketDebuggerUrl: string };
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0;
const waits = new Map<number, (v: any) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id) waits.get(m.id)?.(m.result ?? m.error);
  else if (
    m.method === "Runtime.consoleAPICalled" &&
    (m.params.type === "error" || m.params.type === "warning")
  )
    console.log(
      `page ${m.params.type}:`,
      (m.params.args ?? [])
        .map((a: { value?: unknown; description?: string }) =>
          String(a.value ?? a.description ?? ""),
        )
        .join(" ")
        .slice(0, 300),
    );
  else if (m.method === "Log.entryAdded" && m.params.entry?.level === "error")
    console.log(
      "page log:",
      String(m.params.entry.text).slice(0, 200),
      String(m.params.entry.url ?? "").slice(-120),
    );
  else if (m.method === "Runtime.exceptionThrown")
    console.log(
      "page error:",
      String(
        m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text,
      ).slice(0, 400),
    );
};
const call = (method: string, params: object = {}) =>
  new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
const js = async (expression: string) =>
  (await call("Runtime.evaluate", { expression, returnByValue: true }))?.result?.value;
const shot = async (name: string) => {
  writeFileSync(
    `${out}/${name}.png`,
    Buffer.from((await call("Page.captureScreenshot", { format: "png" })).data, "base64"),
  );
  console.log("picture", name);
};
await call("Runtime.enable");
await call("Log.enable");
const HELP = `
  window.F = (k) => document.querySelectorAll('iframe')[k].contentDocument;
  window.tap = (k, text) => { const b = [...F(k).querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text)); if (!b) return false; b.click(); return true; };
  window.type = (k, text) => { const i = F(k).querySelector('#park-code'); if (!i) return false; Object.getOwnPropertyDescriptor(i.ownerDocument.defaultView.HTMLInputElement.prototype, 'value').set.call(i, text); i.dispatchEvent(new Event('input', { bubbles: true })); return true; };
  window.says = (k) => (F(k).body.innerText || '').replace(/\\s+/g, ' ').slice(0, 260);
  window.shootAt = (k) => { const f = document.querySelectorAll('iframe')[k]; const b = [...F(k).querySelectorAll('button')].find((b) => ['SHOOT', 'CHECK', 'TAKE IT BACK'].includes(b.textContent.trim())); if (!b) return null; const [o, r] = [f.getBoundingClientRect(), b.getBoundingClientRect()]; return [Math.round(o.left + r.left + r.width / 2), Math.round(o.top + r.top + r.height / 2)]; };
  true`;
/** Wait for something while whoever has the ball shoots it: the pretend people have no thumbs of their own. */
const shooting = async (what: string, expression: string, secs: number) => {
  for (let i = 0; i < secs * 4; i++) {
    if (await js(expression)) return true;
    if (i % 6 === 3)
      for (const k of [0, 1]) {
        // A real press at the button's place (a made-up one has no pointer for the page to hold on to).
        const at = (await js(`shootAt(${k})`)) as [number, number] | null;
        if (!at) continue;
        const mouse = { x: at[0], y: at[1], button: "left", clickCount: 1 };
        await call("Input.dispatchMouseEvent", { type: "mousePressed", ...mouse });
        await Bun.sleep(420);
        await call("Input.dispatchMouseEvent", { type: "mouseReleased", ...mouse });
      }
    await Bun.sleep(250);
  }
  return until(what, expression, 1);
};
const until = async (what: string, expression: string, secs: number) => {
  for (let i = 0; i < secs * 4; i++) {
    if (await js(expression)) return true;
    await Bun.sleep(250);
  }
  console.log("NEVER:", what);
  console.log(
    "the page says:",
    await js(
      "document.readyState + ' | files ' + performance.getEntriesByType('resource').length + ' | ' + (document.body.innerText || '').slice(0, 200) + ' | frames ' + document.querySelectorAll('iframe').length + ' | ' + [0, 1].map((k) => { try { return window.says ? says(k) : 'no helper'; } catch (e) { return 'frame ' + k + ': ' + e; } }).join(' | ')",
    ),
  );
  return false;
};

/** Football's ONE ON ONE for two: two pretend phones with the computer's thumbs play the eight balls; pictures of a ball in the air, the swap, the second half and the end, and what each phone counted. */
/** TWO ON TWO for two friends (?two=1), the computer's thumbs on both phones: one drive, photographed, and what both phones say of it. */
async function twoMates() {
  await call("Emulation.setDeviceMetricsOverride", { width: 1740, height: 440, deviceScaleFactor: 1, mobile: false });
  await call("Page.navigate", { url: `http://127.0.0.1:${port}/friends.html?phones=2&sideways=1&two=1&auto=1&ms=${MS}&lost=${LOST}` });
  await Bun.sleep(1500);
  await js(`window.W = (k) => document.querySelectorAll('iframe')[k].contentWindow; window.T = (k) => W(k).__mates;
    window.seen = { again: 0, undone: 0, wrong: 0, downs: new Set(), cut: 0, his: 0, behind: 0 };
    window.look = () => { const [a, b] = [T(0) && T(0).ball, T(1) && T(1).ball]; if (a && b && a.part === 'host' && b.part === 'copy' && a.key === b.key && !a.end) seen.behind = Math.max(seen.behind, a.rows.length - b.done);
      for (const k of [0, 1]) { const b = T(k) && T(k).ball; if (!b || seen.downs.has(b)) continue; if (b.left || (b.end && b.ready)) { seen.downs.add(b); seen.again += b.part === 'host' ? b.replays : 0; seen.undone += b.part === 'host' ? b.undone : 0; seen.wrong += b.wrong; seen.cut += b.unseen ? 1 : 0; seen.his += b.part === 'host' && b.wr === b.pal ? 1 : 0; } }
      return JSON.stringify([0, 1].map((k) => T(k) ? { drive: T(k).drive, part: T(k).ball && T(k).ball.part, down: T(k).ball && T(k).ball.key, rows: T(k).ball && T(k).ball.rows.length, done: T(k).ball && T(k).ball.done, me: T(k).ball && T(k).ball.me.id } : null)); };
    true`);
  if (!(await until("both phones on a down", "[0,1].every((k) => window.T && T(k) && T(k).ball && T(k).ball.part !== 'idle' && T(k).ball.phase === 'live')", 120))) return void (await shot("two-never"));
  const t0 = Date.now(), took = new Set<string>();
  const once = async (name: string, when: string) => {
    if (took.has(name) || !(await js(when))) return;
    took.add(name);
    await shot(name);
    console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`, await js("look()"));
  };
  for (let i = 0; i < 900 && !(await js("[0,1].every((k) => !!T(k).drive.over)")); i++) {
    await js("look()");
    await once("two-1-before-the-throw", "[0,1].every((k) => T(k).ball.phase === 'live' && T(k).ball.gone0 && T(k).ball.t > 1)");
    await once("two-2-ball-in-the-air", "[0,1].every((k) => T(k).ball.flying)");
    await once("two-3-after-the-catch", "[0,1].every((k) => T(k).ball.carry && !T(k).ball.carry.over)");
    await once("two-4-second-down", "[0,1].every((k) => T(k).ball.key >= 2 && T(k).ball.phase === 'live' && T(k).ball.t > 1)");
    await Bun.sleep(100);
  }
  await Bun.sleep(1500);
  await shot("two-5-drive-over");
  console.log(`over after ${((Date.now() - t0) / 1000).toFixed(1)} s`, await js("look()"));
  console.log("counted:", await js("JSON.stringify({ playedAgain: seen.again, endsChanged: seen.undone, comparisonsOff: seen.wrong, neverSeenToTheEnd: seen.cut, downsSeen: seen.downs.size, toTheFriendsMan: seen.his, mostStepsBehind: seen.behind, same: JSON.stringify(T(0).drive) === JSON.stringify(T(1).drive) })"));
}
/**
 * TWO ON TWO for two friends through its way in (?foot=1&mates=1: the room, a code, Play), the computer's thumbs on both phones:
 * a drive that is stopped (second down on the way, the friend's phone put away for a while), Again, one that is picked off, Again,
 * one that scores.
 */
async function matesRoom() {
  if (!(await intoRoom("foot=1&mates=1&auto=slow"))) return;
  await shot("mates-1-room");
  console.log("ready:", await js('tap(1, "I\'m ready")'));
  await Bun.sleep(1200);
  console.log("start:", await js("tap(0, 'Play')"));
  await js(`window.W = (k) => document.querySelectorAll('iframe')[k].contentWindow; window.T = (k) => W(k).__mates; window.how = (h) => [0, 1].forEach((k) => (W(k).__how = h));
    window.say = () => JSON.stringify([0, 1].map((k) => T(k) ? { drive: T(k).drive, waiting: T(k).view().waiting, part: T(k).ball && T(k).ball.part, down: T(k).ball && T(k).ball.key, rows: T(k).ball && T(k).ball.rows.length, done: T(k).ball && T(k).ball.done, wrong: T(k).ball && T(k).ball.wrong } : null)); true`);
  const LIVE = "[0,1].every((k) => window.T && T(k) && T(k).ball && T(k).ball.part !== 'idle' && T(k).ball.phase === 'live')";
  if (!(await until("both phones on a down", LIVE, 60))) return void (await shot("mates-never"));
  const drive = async (name: string, each?: (i: number) => Promise<void>) => {
    for (let i = 0; i < 600 && !(await js("[0,1].every((k) => !!T(k).drive.over)")); i++) await each?.(i), await Bun.sleep(100);
    await Bun.sleep(1200);
    await shot(name);
    console.log(name, await js("say()"), "same:", await js("JSON.stringify(T(0).drive) === JSON.stringify(T(1).drive)"));
  };
  let second = false, put = 0;
  await drive("mates-4-stopped", async (i) => {
    if (!second && (await js("[0,1].every((k) => T(k).ball.key >= 2 && T(k).ball.phase === 'live' && T(k).ball.t > 1)"))) (second = true), await shot("mates-2-second-down"), console.log("second down", await js("say()"));
    // The friend's phone is put away in the second down for three seconds: the first one's game stands and says it waits.
    if (second && !put) (put = i), await js("T(1).away = true, true");
    if (put && i === put + 25) {
      const rows = await js("T(0).ball.rows.length");
      await Bun.sleep(400);
      await shot("mates-3-friend-away");
      console.log("friend away:", await js("say()"), "the first phone stands:", (await js("T(0).ball.rows.length")) === rows);
    }
    if (put && i === put + 30) await js("T(1).away = false, true"), console.log("friend back");
  });
  // Again, from the friend's phone. Thumbs that never move: picked off.
  await js("how('still')");
  console.log("again (friend's phone):", await js("tap(1, 'Again')"));
  if (!(await until("the second drive on both", `${LIVE} && [0,1].every((k) => T(k).drive.n === 1 && !T(k).drive.over)`, 30))) return void (await shot("mates-no-again"));
  await drive("mates-5-picked");
  // Again, from the first phone. Good thumbs: a touchdown.
  await js("how('good')");
  console.log("again (first phone):", await js("tap(0, 'Again')"));
  if (!(await until("the third drive on both", `${LIVE} && [0,1].every((k) => T(k).drive.n === 2 && !T(k).drive.over)`, 30))) return void (await shot("mates-no-again-2"));
  await drive("mates-6-touchdown");
  // Again, and the one who made the game leaves for good in the middle of the first down: the friend plays on with the computer.
  await js("how('slow')");
  console.log("again (friend's phone):", await js("tap(1, 'Again')"));
  if (!(await until("the fourth drive on both", `${LIVE} && [0,1].every((k) => T(k).drive.n === 3 && !T(k).drive.over)`, 30))) return void (await shot("mates-no-again-3"));
  await Bun.sleep(1500);
  await js("window.M1 = T(1), true");
  console.log("done (first phone):", await js("tap(0, 'Done')"));
  if (!(await until("the friend plays on alone", "M1.alone && M1.ball && M1.ball.part === 'host' && M1.ball.phase === 'live'", 15))) return void (await shot("mates-not-alone"));
  await Bun.sleep(1500);
  await shot("mates-7-friend-plays-on");
  console.log("alone:", await js("JSON.stringify({ view: M1.view(), part: M1.ball.part, down: M1.ball.key, rows: M1.ball.rows.length })"));
  for (let i = 0; i < 600 && !(await js("!!M1.drive.over")); i++) await Bun.sleep(100);
  await Bun.sleep(1200);
  await shot("mates-8-alone-to-the-end");
  console.log("alone, the end:", await js("JSON.stringify(M1.view())"));
}
/**
 * Basketball's ONE ON ONE at the Cage against a friend (?cage1=1): the room, a whole game to 7 with both phones pressing the
 * big button, the card on both, Play again.
 */
async function cageOne() {
  if (!(await intoRoom("cage1=1&men=1&auto=1"))) return;
  await shot(`cage1-${MS}-1-room`);
  await both("room");
  console.log("ready:", await js('tap(1, "I\'m ready")'));
  await Bun.sleep(1200);
  console.log("start:", await js("tap(0, 'Play')"));
  const ON = "[0,1].every((k) => !!F(k).querySelector('canvas') && !says(k).includes('You won') && !says(k).includes('You lost'))";
  const END = "[0,1].every((k) => says(k).includes('You won') || says(k).includes('You lost'))";
  if (!(await until("the game on both", ON, 40))) return void (await shot(`cage1-${MS}-no-game`));
  const t0 = Date.now();
  await until("the court on both", "[0,1].every((k) => !says(k).includes('Loading'))", 60);
  await Bun.sleep(4000);
  await shot(`cage1-${MS}-2-game`);
  await both("game");
  if (!(await until("the card on both", END, 150))) return void (await shot(`cage1-${MS}-no-end`), await both("no end"));
  await Bun.sleep(800);
  await shot(`cage1-${MS}-3-card`);
  console.log(`to the end in ${Math.round((Date.now() - t0) / 1000)} s`);
  await both("card");
  console.log("both, Done:", await js("[0,1].map((k) => tap(k, 'Done'))"));
  await Bun.sleep(1500);
  await shot(`cage1-${MS}-3b-room-card`);
  await both("room card");
  console.log("friend, Play again:", await js("tap(1, 'Play again')"));
  await Bun.sleep(1200);
  console.log("maker, Play again:", await js("tap(0, 'Play again')"));
  if (!(await until("the second game on both", ON, 30))) return void (await shot(`cage1-${MS}-no-second`));
  await Bun.sleep(3000);
  await shot(`cage1-${MS}-4-second-game`);
}
async function oneTwo() {
  await call("Emulation.setDeviceMetricsOverride", { width: 1740, height: 440, deviceScaleFactor: 1, mobile: false });
  await call("Page.navigate", { url: `http://127.0.0.1:${port}/friends.html?phones=2&sideways=1&one=1&auto=1&ms=${MS}&lost=${LOST}${VERSUS ? `&back=${VERSUS}` : ""}` });
  await Bun.sleep(1500);
  await js(`window.W = (k) => document.querySelectorAll('iframe')[k].contentWindow; window.T = (k) => W(k).__two; window.F = (k) => document.querySelectorAll('iframe')[k].contentDocument;
    window.seen = { again: 0, undone: 0, wrong: 0, balls: new Set(), cut: 0 };
    window.look = () => { for (const k of [0, 1]) { const b = T(k) && T(k).ball; if (!b || seen.balls.has(b)) continue; if (b.left || (b.end && b.ready)) { seen.balls.add(b); seen.again += b.part === 'host' ? b.replays : 0; seen.undone += b.part === 'host' ? b.undone : 0; seen.wrong += b.wrong; seen.cut += b.unseen ? 1 : 0; } } return JSON.stringify([0, 1].map((k) => T(k) ? { ...T(k).view(), goes: undefined, role: T(k).ball && T(k).ball.part, rows: T(k).ball && T(k).ball.rows.length, done: T(k).ball && T(k).ball.done } : null)); };
    true`);
  if (!(await until("both phones on a ball", "[0,1].every((k) => window.T && T(k) && T(k).ball && T(k).ball.part !== 'idle' && T(k).ball.phase === 'live')", 120))) return void (await shot("one-never"));
  const t0 = Date.now();
  const took = new Set<string>();
  const once = async (name: string, when: string) => {
    if (took.has(name) || !(await js(when))) return;
    took.add(name);
    await shot(name);
    console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`, await js("look()"));
  };
  for (let i = 0; i < 1000 && !(await js("[0,1].every((k) => T(k).over)")); i++) {
    await js("look()");
    await once("one-1-ball-in-the-air", "[0,1].every((k) => T(k).ball.flying)");
    await once("one-2-ball-over", "T(0).ball.part === 'host' && !!T(0).ball.end && !!T(1).ball.end");
    await once("one-3-swap", "[0,1].every((k) => T(k).view().swap)");
    await once("one-4-second-half-in-the-air", "T(1).ball.part === 'host' && [0,1].every((k) => T(k).ball.flying)");
    await Bun.sleep(120);
  }
  await Bun.sleep(1500);
  await shot("one-5-over");
  console.log(`over after ${((Date.now() - t0) / 1000).toFixed(1)} s`, await js("look()"));
  console.log("counted:", await js("JSON.stringify({ again: seen.again, endsChanged: seen.undone, comparisonsOff: seen.wrong, neverSeenToTheEnd: seen.cut, balls: seen.balls.size, scores: [0, 1].map((k) => T(k).view().score), goes: T(0).goes.map((g) => g.balls.map((b) => b.kind + (b.td ? '+td' : ''))), same: JSON.stringify(T(0).goes) === JSON.stringify(T(1).goes) })"));
}

/** Everybody as himself: two phones with players of their own, the room and the game; then what Sam's phone says, bent. */
async function men(bent: string) {
  const tag = `men-${bent || "plain"}-`;
  await call("Emulation.setDeviceMetricsOverride", {
    width: 830,
    height: 880,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.navigate", {
    url: `http://127.0.0.1:${port}/friends.html?phones=2&ms=${MS}&lost=${LOST}&men=1${bent ? `&bent=${bent}` : ""}`,
  });
  await Bun.sleep(1500);
  await js(HELP);
  if (
    !(await until(
      "the first screen",
      "[0,1].every((k) => window.F && F(k) && [...F(k).querySelectorAll('button')].some((b) => b.textContent.includes('Make a game')))",
      90,
    ))
  )
    return;
  await js("tap(0, 'Make a game')");
  await js("tap(1, 'Join with a code')");
  await until("the code", "!!F(0).querySelector('[aria-label^=\"Code\"]')", 10);
  await Bun.sleep(400);
  const code = await js("F(0).querySelector('[aria-label^=\"Code\"]').textContent.trim()");
  await js(`type(1, ${JSON.stringify(String(code).toLowerCase())})`);
  await js("tap(1, 'Join')");
  await until("both in the room", "says(0).includes('Sam')", 12);
  await Bun.sleep(3500);
  await shot(`${tag}1-room`);
  console.log("start:", await js("tap(0, 'Play')"));
  await until("the game on both", "[0,1].every((k) => says(k).includes('SCREEN'))", 30);
  await Bun.sleep(3000);
  await shot(`${tag}2-game`);
  console.log(
    bent || "plain",
    "| phone 1:",
    String(await js("says(0)")).slice(0, 90),
    "| phone 2:",
    String(await js("says(1)")).slice(0, 90),
  );
}

/** The Old Gym with friends: the room, a short game, the card, Again on both, the next five, the next card. */
async function gym() {
  await call("Emulation.setDeviceMetricsOverride", {
    width: 830,
    height: 880,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.navigate", {
    url: `http://127.0.0.1:${port}/friends.html?phones=2&ms=${MS}&lost=${LOST}&men=1&gym=1&to=1`,
  });
  await Bun.sleep(1500);
  await js(HELP);
  if (
    !(await until(
      "the first screen",
      "[0,1].every((k) => window.F && F(k) && [...F(k).querySelectorAll('button')].some((b) => b.textContent.includes('Make a game')))",
      90,
    ))
  )
    return;
  await js("tap(0, 'Make a game')");
  await js("tap(1, 'Join with a code')");
  await until("the code", "!!F(0).querySelector('[aria-label^=\"Code\"]')", 10);
  await Bun.sleep(400);
  const code = await js("F(0).querySelector('[aria-label^=\"Code\"]').textContent.trim()");
  await js(`type(1, ${JSON.stringify(String(code).toLowerCase())})`);
  await js("tap(1, 'Join')");
  await until("both in the room", "says(0).includes('Sam')", 12);
  await Bun.sleep(3000);
  await shot("gym-1-room");
  console.log("room | phone 1:", await js("says(0)"));
  console.log("start:", await js("tap(0, 'Play')"));
  const card = "[0,1].every((k) => says(k).includes('You win') || says(k).includes('You lost'))";
  const court =
    "[0,1].every((k) => !says(k).includes('You lost') && !says(k).includes('You win') && says(k).includes('SCREEN'))";
  for (const n of [1, 2, 3]) {
    if (!(await until(`game ${n} on both`, court, 30))) return;
    await Bun.sleep(3000);
    await shot(`gym-${n * 2}-game-${n}`);
    console.log(
      `game ${n} | phone 1:`,
      String(await js("says(0)")).slice(0, 110),
      "| phone 2:",
      String(await js("says(1)")).slice(0, 110),
    );
    if (!(await until(`the card after game ${n}`, card, 75))) return;
    await Bun.sleep(800);
    await shot(`gym-${n * 2 + 1}-card-${n}`);
    console.log(`card ${n} | phone 1:`, await js("says(0)"));
    console.log(`card ${n} | phone 2:`, await js("says(1)"));
    if (n === 3) return;
    const more = (k: number) =>
      `tap(${k}, 'Next five') || tap(${k}, 'Get back in') || tap(${k}, 'Again')`;
    console.log("friend:", await js(more(1)));
    await Bun.sleep(1200);
    console.log("maker:", await js(more(0)));
  }
}

/** Two phones from the door into one room. */
/** ?which=time: how long from a typed code to both in the room, and from Play to the court drawn on both. Seconds, by this PC's clock. */
async function joinTime(query: string) {
  await call("Emulation.setDeviceMetricsOverride", { width: 830, height: 880, deviceScaleFactor: 1, mobile: false });
  await call("Page.navigate", { url: `http://127.0.0.1:${port}/friends.html?phones=2&ms=${MS}&lost=${LOST}&${query}` });
  await Bun.sleep(1500);
  await js(HELP);
  const soon = async (what: string, expression: string, secs: number) => {
    for (const end = Date.now() + secs * 1000; Date.now() < end; await Bun.sleep(50)) if (await js(expression)) return true;
    return until(what, expression, 1);
  };
  if (!(await soon("the first screen", "[0,1].every((k) => window.F && F(k) && [...F(k).querySelectorAll('button')].some((b) => b.textContent.includes('Make a game')))", 90))) return;
  await js("tap(0, 'Make a game')");
  await js("tap(1, 'Join with a code')");
  await soon("the code", "!!F(0).querySelector('[aria-label^=\"Code\"]')", 10);
  const code = await js("F(0).querySelector('[aria-label^=\"Code\"]').textContent.trim()");
  await js(`type(1, ${JSON.stringify(String(code).toLowerCase())})`);
  let t = Date.now();
  await js("tap(1, 'Join')");
  if (!(await soon("both in the room", "says(0).includes('Sam') && says(1).includes('Cory')", 20))) return;
  const inRoom = (Date.now() - t) / 1000;
  await shot(`time-room-${query || "basketball"}`.replace("=", ""));
  await js('tap(1, "I\'m ready")');
  await Bun.sleep(600);
  t = Date.now();
  await js("tap(0, 'Play')");
  if (!(await soon("a picture of the game on both", "[0,1].every((k) => !!F(k).querySelector('canvas') && F(k).querySelector('canvas').width > 300)", 60))) return;
  console.log(`JOIN ${query || "basketball"}: code entered to both in the room ${inRoom.toFixed(1)} s; Play to the game drawn on both ${((Date.now() - t) / 1000).toFixed(1)} s`);
  await Bun.sleep(2500);
  await shot(`time-play-${query || "basketball"}`.replace("=", ""));
}
async function intoRoom(query: string) {
  await call("Emulation.setDeviceMetricsOverride", {
    width: 830,
    height: 880,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.navigate", {
    url: `http://127.0.0.1:${port}/friends.html?phones=2&ms=${MS}&lost=${LOST}&${query}`,
  });
  await Bun.sleep(1500);
  await js(HELP);
  if (
    !(await until(
      "the first screen",
      "[0,1].every((k) => window.F && F(k) && [...F(k).querySelectorAll('button')].some((b) => b.textContent.includes('Make a game')))",
      90,
    ))
  )
    return false;
  await js("tap(0, 'Make a game')");
  await js("tap(1, 'Join with a code')");
  await until("the code", "!!F(0).querySelector('[aria-label^=\"Code\"]')", 10);
  await Bun.sleep(400);
  const code = await js("F(0).querySelector('[aria-label^=\"Code\"]').textContent.trim()");
  await js(`type(1, ${JSON.stringify(String(code).toLowerCase())})`);
  await js("tap(1, 'Join')");
  if (!(await until("both in the room", "says(0).includes('Sam')", 12))) return false;
  await Bun.sleep(3000);
  return true;
}
const CARD = "[0,1].every((k) => says(k).includes('You win') || says(k).includes('You lost'))";
const COURT =
  "[0,1].every((k) => !says(k).includes('You lost') && !says(k).includes('You win') && says(k).includes('SCREEN'))";
const both = async (what: string) =>
  console.log(
    `${what} | phone 1:`,
    await js("says(0)"),
    "\n",
    `${what} | phone 2:`,
    await js("says(1)"),
  );

/** The maker taps the Old Gym himself; a win, "Next five" tapped, a second win: "2 in a row". */
async function gymTap() {
  if (!(await intoRoom("men=1&easy=1&to=1"))) return;
  console.log("the maker taps the gym:", await js("tap(0, 'Old Gym')"));
  await until(
    "the friend's phone says the gym",
    "says(1).includes('Old Gym') || says(1).includes('OLD GYM')",
    8,
  );
  await Bun.sleep(600);
  await shot("gymtap-1-room");
  await both("room");
  console.log("start:", await js("tap(0, 'Play')"));
  for (const n of [1, 2]) {
    if (!(await until(`game ${n} on both`, COURT, 30))) return;
    await Bun.sleep(2500);
    await shot(`gymtap-${n * 2}-game-${n}`);
    // (Nobody presses here: a hurried shot from anywhere loses to the weakest five; the computer's own men win it.)
    if (!(await until(`the card after game ${n}`, CARD, 105))) return;
    await Bun.sleep(800);
    await shot(`gymtap-${n * 2 + 1}-card-${n}`);
    await both(`card ${n}`);
    if (n === 2) return;
    console.log("friend, Next five:", await js("tap(1, 'Next five')"));
    await Bun.sleep(1200);
    console.log("maker, Next five:", await js("tap(0, 'Next five')"));
  }
}

/** People on both sides, three on three: the room, the game, the card, Again on both, the next game. */
async function each() {
  if (!(await intoRoom("men=1&versus=1&easy=1&to=1"))) return;
  await until("one a side", "says(0).includes('Each other') || says(0).includes('each other')", 6);
  await Bun.sleep(800);
  await shot("each-1-room");
  await both("room");
  console.log("start:", await js("tap(0, 'Play')"));
  for (const n of [1, 2]) {
    if (!(await until(`game ${n} on both`, COURT, 30))) return;
    await Bun.sleep(4000);
    await shot(`each-${n * 2}-game-${n}`);
    await both(`game ${n}`);
    if (n === 2) return;
    if (!(await shooting("the card", CARD, 110))) return;
    await Bun.sleep(800);
    await shot("each-3-card");
    await both("card");
    console.log("friend, Again:", await js("tap(1, 'Again')"));
    await Bun.sleep(1200);
    console.log("maker, Again:", await js("tap(0, 'Again')"));
  }
}

const PICK = `[0,1].forEach((k) => { const d = F(k); if (!d) return; (d.querySelector('button[class*="h-[70px]"]') || d.querySelector('button[class*="h-14 border"]'))?.click(); })`;
// Football for two, one of them leaves in the middle: what the other sees, and that his game goes on to its card.
async function footLeave() {
  if (!(await intoRoom("foot=1&men=1&to=6"))) return;
  console.log("ready:", await js('tap(1, "I\'m ready")'));
  await Bun.sleep(1200);
  console.log("start:", await js("tap(0, 'Play')"));
  const FIELD =
    "[0,1].every((k) => !!F(k).querySelector('canvas') && !says(k).includes('Joining'))";
  if (!(await until("the game on both", FIELD, 40))) return;
  for (let i = 0; i < 28; i++) {
    await js(PICK);
    await Bun.sleep(700);
  }
  await shot("leave-1-before");
  await both("before");
  // The friend's phone is gone (its page is closed).
  await js("document.querySelectorAll('iframe')[1].src = 'about:blank'");
  for (const [n, wait] of [
    [2, 1500],
    [3, 3000],
    [4, 8000],
  ] as const) {
    await Bun.sleep(wait);
    await shot(`leave-${n}-after`);
    console.log(`after he left (${n}):`, await js("says(0)"));
  }
  for (let i = 0; i < 260; i++) {
    if ((await js("says(0).includes('You win') || says(0).includes('You lost')")) === true) break;
    await js(
      `(() => { const d = F(0); (d.querySelector('button[class*="h-[70px]"]') || d.querySelector('button[class*="h-14 border"]'))?.click(); })()`,
    );
    await js("tap(0, 'Leave')");
    await Bun.sleep(700);
  }
  await Bun.sleep(1200);
  await shot("leave-5-end");
  console.log("at the end:", await js("says(0)"));
}

// The way in, football: the maker makes a game, the friend opens the invitation's link (no typing), both ready, the
// field. Timed from the maker's first tap. Then the three not yet seen with the field's own drawing of the line: the
// friend holds his phone the other way round, the maker's phone goes (the longest line), and the field's end.
async function wayIn() {
  await call("Emulation.setDeviceMetricsOverride", {
    width: 830,
    height: 880,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.navigate", {
    url: `http://127.0.0.1:${port}/friends.html?phones=2&ms=${MS}&lost=${LOST}&foot=1&men=1&to=6`,
  });
  await Bun.sleep(1500);
  await js(HELP);
  if (
    !(await until(
      "the first screen",
      "[0,1].every((k) => window.F && F(k) && [...F(k).querySelectorAll('button')].some((b) => b.textContent.includes('Make a game')))",
      90,
    ))
  )
    return;
  const t0 = Date.now();
  const since = () => ((Date.now() - t0) / 1000).toFixed(1);
  await js("tap(0, 'Make a game')");
  await until("the code", "!!F(0).querySelector('[aria-label^=\"Code\"]')", 10);
  const code = String(await js("F(0).querySelector('[aria-label^=\"Code\"]').textContent.trim()"));
  console.log(`code after ${since()} s`);
  await shot("way-1-maker-room");
  await both("maker has a code");
  // The friend holds his phone the other way round, and opens the link he was sent.
  await js(
    `(() => { const f = document.querySelectorAll('iframe')[1]; f.contentWindow.localStorage.setItem('bb.turn.v1', JSON.stringify({ way: -1, auto: false, no: false })); f.src = f.src + '&park=${code}&pg=foot'; return true; })()`,
  );
  const t1 = Date.now();
  if (!(await until("both in the room", "says(0).includes('Sam') && says(1).includes('Cory')", 30)))
    return void (await shot("way-no-room"));
  console.log(
    `friend in the room ${((Date.now() - t1) / 1000).toFixed(1)} s after opening the link, no tap`,
  );
  await Bun.sleep(1500);
  await shot("way-2-both");
  await both("both in the room (the friend ready by himself)");
  console.log(
    "the friend's address afterwards:",
    await js("document.querySelectorAll('iframe')[1].contentWindow.location.search"),
  );
  await js("tap(0, 'Play')");
  const FIELD =
    "[0,1].every((k) => !!F(k).querySelector('canvas') && !says(k).includes('Joining'))";
  if (!(await until("the field on both", FIELD, 45))) return void (await shot("way-no-field"));
  console.log(`field on both ${since()} s after the maker's first tap`);
  for (let i = 0; i < 14; i++) {
    await js(PICK);
    await Bun.sleep(700);
  }
  await shot("way-3-field");
  await both("in the game");
  // The maker's phone is gone.
  await js("document.querySelectorAll('iframe')[0].src = 'about:blank'");
  for (const [n, wait] of [
    [4, 3000],
    [5, 2500],
    [6, 6000],
  ] as const) {
    await Bun.sleep(wait);
    await shot(`way-${n}-maker-gone`);
    console.log(`maker gone (${n}):`, await js("says(1)"));
  }
  for (let i = 0; i < 300; i++) {
    if (
      (await js(
        "[...F(1).querySelectorAll('button')].some((b) => b.textContent.trim() === 'Leave') && !says(1).includes('Against')",
      )) === true
    )
      break;
    await js(
      `(() => { const d = F(1); (d.querySelector('button[class*="h-[70px]"]') || d.querySelector('button[class*="h-14 border"]'))?.click(); })()`,
    );
    await Bun.sleep(700);
  }
  await Bun.sleep(500);
  await shot("way-7-field-end");
  console.log("the field's end:", await js("says(1)"));
}

// The hop: the real Play Now screen opened from a basketball invitation's link, through Park into the room; and once
// with the arcade switch off, for the line that says it isn't open.
async function hop() {
  await call("Emulation.setDeviceMetricsOverride", {
    width: 830,
    height: 880,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.navigate", {
    url: `http://127.0.0.1:${port}/friends.html?phones=2&ms=${MS}&lost=${LOST}`,
  });
  await Bun.sleep(1500);
  await js(HELP);
  if (
    !(await until(
      "the first screen",
      "window.F && F(0) && [...F(0).querySelectorAll('button')].some((b) => b.textContent.includes('Make a game'))",
      90,
    ))
  )
    return;
  await js("tap(0, 'Make a game')");
  await until("the code", "!!F(0).querySelector('[aria-label^=\"Code\"]')", 10);
  const code = String(await js("F(0).querySelector('[aria-label^=\"Code\"]').textContent.trim()"));
  const open = (arcade: number) =>
    js(
      `(() => { document.querySelectorAll('iframe')[1].src = '/hop.html?arcade=${arcade}&at=gameday&sport=nba&park=${code}'; return true; })()`,
    );
  await open(1);
  const t = Date.now();
  const inRoom = await until(
    "the friend in the room",
    "says(0).includes('Player') && (F(1).body.innerText || '').includes('" +
      code.split("").join(" ") +
      "')",
    40,
  );
  console.log(
    inRoom
      ? `HOP: in the room ${((Date.now() - t) / 1000).toFixed(1)} s after opening the link, no tap`
      : "HOP: NOT in the room",
  );
  await Bun.sleep(1500);
  await shot("hop-1-room");
  console.log("HOP maker:", await js("says(0)"));
  console.log("HOP friend:", await js("says(1)"));
  console.log(
    "HOP address afterwards:",
    await js("document.querySelectorAll('iframe')[1].contentWindow.location.search"),
  );
  await open(0);
  await until("the line", "F(1) && says(1).includes('open for you')", 30);
  await Bun.sleep(800);
  await shot("hop-2-not-open");
  console.log(
    "HOP off:",
    await js("(F(1).body.innerText || '').replace(/\\s+/g, ' ').slice(0, 600)"),
  );
  console.log(
    "HOP off address:",
    await js("document.querySelectorAll('iframe')[1].contentWindow.location.search"),
  );
}

// A phone's app put away (true) and opened again (false), as the page hears it.
const away = (k: number, on: boolean) =>
  js(
    `(() => { const d = F(${k}); Object.defineProperty(d, 'visibilityState', { configurable: true, get: () => '${on ? "hidden" : "visible"}' }); d.dispatchEvent(new Event('visibilitychange')); return true; })()`,
  );
// Two phones in a game: the friend puts the app away and comes back, then the maker does. `query` picks the game.
async function comeBack(tag: string, query: string, ready: boolean, field: string) {
  if (!(await intoRoom(query))) return;
  if (ready) await js('tap(1, "I\'m ready")');
  await Bun.sleep(1200);
  console.log("start:", await js("tap(0, 'Play')"));
  if (!(await until("the game on both", field, 45))) return void (await shot(`${tag}-no-game`));
  await Bun.sleep(6000);
  const look = async (name: string) => {
    await shot(`${tag}-${name}`);
    await both(name);
  };
  await away(1, true);
  await Bun.sleep(3500);
  await look("1-friend-away");
  await away(1, false);
  await Bun.sleep(3500);
  await look("2-friend-back");
  await Bun.sleep(7000);
  await away(0, true);
  await Bun.sleep(5000);
  await look("3-maker-away");
  await Bun.sleep(6000);
  await away(0, false);
  await Bun.sleep(4000);
  await look("4-maker-back");
  await Bun.sleep(8000);
  await look("5-later");
}
// The friend's phone never got the maker's player from the room: the game itself brings it, and both play the same one.
async function noCard() {
  if (!(await intoRoom("foot=1&men=1&nocard=1&to=6"))) return;
  await js('tap(1, "I\'m ready")');
  await Bun.sleep(1200);
  console.log("start:", await js("tap(0, 'Play')"));
  await Bun.sleep(9000);
  await shot("nocard-1");
  await both("no card");
  await Bun.sleep(6000);
  await shot("nocard-2-later");
  await both("no card, later");
}

// Football for two: the room, the field on both phones, the card, Again.
async function foot() {
  if (!(await intoRoom("foot=1&men=1&to=6"))) return;
  await shot("foot-1-room");
  await both("room");
  console.log("ready:", await js('tap(1, "I\'m ready")'));
  await Bun.sleep(1200);
  console.log("start:", await js("tap(0, 'Play')"));
  const FIELD =
    "[0,1].every((k) => !!F(k).querySelector('canvas') && !says(k).includes('Joining'))";
  for (const n of [1, 2]) {
    if (!(await until(`game ${n} on both`, FIELD, 40))) {
      await shot(`foot-no-game-${n}`);
      return;
    }
    await Bun.sleep(3000);
    await shot(`foot-${n * 2}-game-${n}`);
    await both(`game ${n}`);
    if (n === 2) return;
    // Nobody presses: the computer picks for whoever lets his time run out. Pictures along the way.
    for (let i = 0; i < 300; i++) {
      if ((await js(CARD)) === true) break;
      // Whoever has a choice takes the first one at once, so the downs follow each other quickly.
      await js(PICK);
      // The field's own end: one button, Leave, which goes to the card.
      if (
        (await js(
          "[0,1].some((k) => [...F(k).querySelectorAll('button')].some((b) => b.textContent.trim() === 'Leave'))",
        )) === true
      ) {
        await Bun.sleep(600);
        await shot("foot-2b-end");
        await both("the field's end");
        await js("[0,1].forEach((k) => tap(k, 'Leave'))");
      }
      // Early on the friend puts the app away for a few seconds: the one line over the field, then back.
      if (i === 4) await away(1, true);
      if (i === 9) {
        await shot("foot-2a-line");
        await both("friend away");
        await away(1, false);
      }
      if (i === 20 || i === 70 || i === 150) {
        await shot(`foot-2-game-1-${i}`);
        await both(`after ${i * 0.7} s`);
      }
      await Bun.sleep(700);
    }
    if ((await js(CARD)) !== true) {
      await shot("foot-no-card");
      await both("no card in time");
      return;
    }
    await Bun.sleep(800);
    await shot("foot-3-card");
    await both("card");
    console.log("friend, Again:", await js("tap(1, 'Again')"));
    await Bun.sleep(1500);
    console.log("maker, Again:", await js("tap(0, 'Again')"));
  }
}

async function play(tag: string, sideways: boolean) {
  const [w, h] = sideways ? [890, 830] : [830, 880];
  await call("Emulation.setDeviceMetricsOverride", {
    width: w,
    height: h,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.navigate", {
    url: `http://127.0.0.1:${port}/friends.html?phones=2&ms=${MS}&lost=${LOST}${sideways ? "&sideways=1" : ""}${VERSUS === "versus" ? "&versus=1" : ""}${VERSUS === "card" ? "&to=3" : ""}`,
  });
  await Bun.sleep(1500);
  await js(HELP);
  if (
    !(await until(
      "the first screen",
      "[0,1].every((k) => window.F && F(k) && [...F(k).querySelectorAll('button')].some((b) => b.textContent.includes('Make a game')))",
      90,
    ))
  )
    return;
  await Bun.sleep(600);
  await shot(`${tag}1-door`);
  console.log(
    "make:",
    await js("tap(0, 'Make a game')"),
    "join:",
    await js("tap(1, 'Join with a code')"),
  );
  await until("the code", "!!F(0).querySelector('[aria-label^=\"Code\"]')", 10);
  await Bun.sleep(400);
  const code = await js("F(0).querySelector('[aria-label^=\"Code\"]').textContent.trim()");
  await shot(`${tag}2-code-and-join`);
  console.log(
    "code",
    code,
    "typed:",
    await js(`type(1, ${JSON.stringify(String(code).toLowerCase())})`),
    "join:",
    await js("tap(1, 'Join')"),
  );
  await until(
    "both in the room",
    "says(0).includes('Sam') && (says(1).includes('Waiting for Cory') || says(1).includes(\"I'm ready\"))",
    12,
  );
  await Bun.sleep(400);
  await shot(`${tag}3-room`);
  console.log("phone 1:", await js("says(0)"));
  console.log("phone 2:", await js("says(1)"));
  console.log("start:", await js("tap(0, 'Play')"));
  // What the second phone says in the first seconds after the start (it has to get into the game by itself).
  for (let k = 0; k < 9; k++) {
    await Bun.sleep(1000);
    console.log(`  ${k + 1} s:`, String(await js("says(1)")).slice(0, 110));
  }
  await shot(`${tag}4-game`);
  await Bun.sleep(12000);
  await shot(`${tag}5-game-later`);
  console.log("phone 1:", await js("says(0)"));
  console.log("phone 2:", await js("says(1)"));
  if (VERSUS === "card") {
    // A short game (first to 3) to its end: the card after it on both phones, then "Again" on both and the next game.
    if (
      !(await until(
        "the card after the game",
        "[0,1].every((k) => says(k).includes('You win') || says(k).includes('You lost'))",
        170,
      ))
    )
      return;
    await Bun.sleep(800);
    await shot(`${tag}6-card`);
    console.log("phone 1:", await js("says(0)"));
    console.log("phone 2:", await js("says(1)"));
    console.log("friend, Again:", await js("tap(1, 'Again')"));
    await Bun.sleep(1500);
    console.log("maker, Again:", await js("tap(0, 'Again')"));
    await Bun.sleep(700);
    await shot(`${tag}7-card-after-again`);
    console.log("phone 1:", await js("says(0)"));
    console.log("phone 2:", await js("says(1)"));
    if (
      !(await until(
        "the next game on both",
        "[0,1].every((k) => !says(k).includes('You lost') && !says(k).includes('You win') && says(k).includes('SCREEN'))",
        30,
      ))
    )
      return;
    await Bun.sleep(4000);
    await shot(`${tag}8-next-game`);
    console.log("phone 1:", await js("says(0)"));
    console.log("phone 2:", await js("says(1)"));
    return;
  }
  if (sideways) return;
  // The phone running the game is taken away.
  await js(
    "document.querySelectorAll('iframe')[0].remove(); window.F = (k) => document.querySelectorAll('iframe')[0].contentDocument; true",
  );
  await Bun.sleep(2700);
  await shot(`${tag}6-host-gone-2.7s`);
  console.log("2.7 s after:", await js("says(0)"));
  await Bun.sleep(2000);
  await shot(`${tag}7-host-gone-4.7s`);
  console.log("4.7 s after:", await js("says(0)"));
  await Bun.sleep(6000);
  await shot(`${tag}8-plays-on`);
  console.log("10.7 s after:", await js("says(0)"));
}
console.log(`park-online friends, ${MS} ms each way, ${LOST} lost`);
if (WHICH === "time") for (const q of ["", "foot=1"]) await joinTime(q);
else if (WHICH === "gymtap") await gymTap();
else if (WHICH === "each") await each();
else if (WHICH === "foot") await foot();
else if (WHICH === "footleave") await footLeave();
else if (WHICH === "footback")
  await comeBack(
    "back-foot",
    "foot=1&men=1",
    true,
    "[0,1].every((k) => !!F(k).querySelector('canvas') && !says(k).includes('Joining'))",
  );
else if (WHICH === "one") await oneTwo();
else if (WHICH === "two") await twoMates();
else if (WHICH === "mates") await matesRoom();
else if (WHICH === "cage1") await cageOne();
else if (WHICH === "nocard") await noCard();
else if (WHICH === "way") await wayIn();
else if (WHICH === "hop") await hop();
else if (WHICH === "unseen") {
  // Everything in one turn: football, then the page that says it can't, then basketball.
  await comeBack(
    "back-foot",
    "foot=1&men=1",
    true,
    "[0,1].every((k) => !!F(k).querySelector('canvas') && !says(k).includes('Joining'))",
  );
  await noCard();
  await comeBack("back-hoops", "men=1", false, "[0,1].every((k) => says(k).includes('SCREEN'))");
} else if (WHICH === "gym") await gym();
else if (WHICH === "men") for (const bent of ["", "high", "long", "nolook"]) await men(bent);
else {
  if (WHICH !== "wide") await play("tall-", false);
  if (WHICH !== "tall") await play("wide-", true);
}
await stop();
