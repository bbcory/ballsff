// Park with friends, photographed: two pretend phones on one page find each other, make a room, play, and the host's phone is
// taken away. Through the queue:  bash heavy.sh bun scripts/park/shoot-friends.ts [ms each way] [share lost] [tall | wide]
// Its own server and its own browser, both gone when it ends (or after four minutes). Pictures go to source/shots/park-online.
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [MS = "75", LOST = "0.05", WHICH = "tall"] = process.argv.slice(2);
const out = process.env["OUT"]!,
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
setTimeout(() => void stop("four minutes are up"), 240000);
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
const HELP = `
  window.F = (k) => document.querySelectorAll('iframe')[k].contentDocument;
  window.tap = (k, text) => { const b = [...F(k).querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text)); if (!b) return false; b.click(); return true; };
  window.type = (k, text) => { const i = F(k).querySelector('#park-code'); if (!i) return false; Object.getOwnPropertyDescriptor(i.ownerDocument.defaultView.HTMLInputElement.prototype, 'value').set.call(i, text); i.dispatchEvent(new Event('input', { bubbles: true })); return true; };
  window.says = (k) => (F(k).body.innerText || '').replace(/\\s+/g, ' ').slice(0, 260);
  true`;
const until = async (what: string, expression: string, secs: number) => {
  for (let i = 0; i < secs * 4; i++) {
    // (The page may have loaded itself again.)
    if (!(await js("!!window.F"))) await js(HELP);
    if (await js(expression)) return true;
    // (Its packages were still being prepared: ask for the page once more.)
    if (i === 120 || i === 280) await call("Page.reload");
    await Bun.sleep(250);
  }
  console.log("NEVER:", what, await js("document.querySelectorAll('iframe').length+' phones, '+(document.body?.innerText??'').slice(0,200)+' | '+(document.querySelectorAll('iframe')[0]?.contentDocument?.body?.innerText??'').slice(0,300)"));
  return false;
};

async function play(tag: string, sideways: boolean) {
  const [w, h] = sideways ? [890, 830] : [830, 880];
  await call("Emulation.setDeviceMetricsOverride", {
    width: w,
    height: h,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call("Page.navigate", {
    url: `http://127.0.0.1:${port}/friends.html?phones=2&ms=${MS}&lost=${LOST}${sideways ? "&sideways=1" : ""}`,
  });
  await Bun.sleep(1500);
  await js(HELP);
  if (
    !(await until(
      "the first screen",
      "[0,1].every((k) => window.F && F(k) && [...F(k).querySelectorAll('button')].some((b) => b.textContent.includes('Make a game')))",
      150,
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
  // A first-timer on phone 2: opens Pause (does it stop? for whom?), then leaves; what do both phones say; can he come back?
  const btn = (k: number, l: string) => js(`(()=>{const b=F(${k}).querySelector('[aria-label="${l}"]');b?.click();return !!b})()`);
  const score = () => js("[0,1].map((k)=>says(k).replace(/\\s+/g,' ').slice(0,60)).join('  ||  ')");
  console.log("pause on phone 2:", await btn(1, "Pause"));
  await Bun.sleep(600);
  console.log("  just paused:", await score());
  await shot(`${tag}a-phone2-paused`);
  await Bun.sleep(9000);
  console.log("  9 s later:", await score());
  await shot(`${tag}b-phone2-paused-9s`);
  console.log("leave on phone 2:", await js("tap(1, 'Leave game')"));
  await Bun.sleep(1200);
  await shot(`${tag}c-phone2-left`);
  console.log("  phone 1:", await js("says(0)"), "\n  phone 2:", await js("says(1)"));
  await Bun.sleep(4500);
  await shot(`${tag}d-phone2-left-6s`);
  console.log("  6 s: phone 1:", await js("says(0)"), "\n  phone 2:", await js("says(1)"));
  // A wrong code, and the code of a game that has begun.
  console.log("back out on phone 2:", await btn(1, "Back"));
  await Bun.sleep(700);
  for (const c of ["zzzzz", String(code).toLowerCase()]) {
    await js("tap(1, 'Join with a code')");
    await Bun.sleep(400);
    await js(`type(1, ${JSON.stringify(c)})`);
    await js("tap(1, 'Join')");
    await Bun.sleep(6000);
    console.log("  code", c, "->", await js("says(1)"));
    await shot(`${tag}e-code-${c}`);
    await js("tap(1, 'Try again')");
    await Bun.sleep(500);
  }
  return;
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
if (WHICH !== "wide") await play("tall-", false);
if (WHICH !== "tall") await play("wide-", true);
await stop();
