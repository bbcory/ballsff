// Photographs the receiver's three cameras (scripts/gameday/views.html) at 844x390 and prints what the page counted. Its own server and browser, gone when it ends.
//   bun scripts/gameday/views-shoot.ts <behind|qb|ball> [count|pics|hands|plain]
//   count: 40 balls (5 kinds, 8 each), what is out of the picture. pics: one ball of each kind, photographed. hands: the page's own thumb on the stick, which way he runs. plain: the row of buttons.
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [VIEW = "ball", WHAT = "count"] = process.argv.slice(2);
const out = "../../source/shots/park-online/views",
  dbg = 9870 + Math.floor(Math.random() * 60),
  dir = `${tmpdir()}/bb-park-online-${dbg}`;
if (!existsSync(out)) mkdirSync(out, { recursive: true });
const lab = await createServer({
  configFile: "scripts/gameday/arcade-play.config.ts",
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
await call("Page.enable");
await call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: false });
const url = `http://127.0.0.1:${port}/views.html?cam=${VIEW}`;
if (WHAT === "plain") {
  await call("Page.navigate", { url: `${url}&plain=1` });
  for (let i = 0; i < 200 && !(await js("!!document.querySelector('button[aria-label^=Camera]') && !document.body.innerText.includes('field ready')")); i++) await Bun.sleep(300);
  await Bun.sleep(1500);
  await shot(`${VIEW}-buttons`);
  await stop();
}
await call("Page.navigate", { url: `${url}&${WHAT === "pics" ? "pics=1" : WHAT === "hands" ? "hands=1&kinds=shoulder&times=8" : "times=8&fast=2"}` });
let n = 0;
for (let i = 0; i < 40000; i++) {
  const r = String(await js("window.__pump ? window.__pump() : 'wait'"));
  if (r === "done") break;
  if (r === "wait") await Bun.sleep(40);
  else if (r) {
    const d = (await call("Page.captureScreenshot", { format: "jpeg", quality: 90 })).data as string;
    writeFileSync(`${out}/${VIEW}-${r}.jpg`, Buffer.from(d, "base64"));
    n++;
  }
}
if (n) console.log(`${VIEW}: ${n} pictures`);
type Row = { kind: string; n: number; ball: number; spot: number; ballLate: number; spotLate: number; late: number; man: number; end: string };
const rows = JSON.parse(String((await js("JSON.stringify(window.__rows || [])")) ?? "[]")) as Row[], pc = (a: number, b: number) => `${b ? Math.round((a / b) * 100) : 0}%`.padStart(4);
const sum = (r: Row[], f: (x: Row) => number) => r.reduce((a, x) => a + f(x), 0);
if (WHAT !== "hands") {
  for (const kind of [...new Set(rows.map((r) => r.kind)), "ALL"]) {
    const r = kind === "ALL" ? rows : rows.filter((x) => x.kind === kind), all = sum(r, (x) => x.n), late = sum(r, (x) => x.late), ends: Record<string, number> = {};
    for (const x of r) ends[x.end || "none"] = (ends[x.end || "none"] ?? 0) + 1;
    console.log(`  ${VIEW.padEnd(6)} ${kind.padEnd(6)} ${String(r.length).padStart(2)} balls | out of the picture, share of the flight: ball ${pc(sum(r, (x) => x.ball), all)}, landing spot ${pc(sum(r, (x) => x.spot), all)}, he ${pc(sum(r, (x) => x.man), all)} | in the last 0.45 s: ball ${pc(sum(r, (x) => x.ballLate), late)}, spot ${pc(sum(r, (x) => x.spotLate), late)} | balls with the ball out at any moment of the last 0.45 s: ${r.filter((x) => x.ballLate).length}, the spot: ${r.filter((x) => x.spotLate).length} | ${JSON.stringify(ends)}`);
  }
} else {
  const marks = JSON.parse(String((await js("JSON.stringify(window.__marks || [])")) ?? "[]")) as { ball: number; plan: string; at: string; way: number; v: number }[];
  console.log(`  ${VIEW}: which way his stick points on the field as the rules get it (degrees; 0 = up the field, 90 = to the field's right, 180 = back towards the passer) and how fast (yards a second)`);
  for (const b of [...new Set(marks.map((m) => m.ball))]) console.log(`  ball ${b + 1} ${marks.find((m) => m.ball === b)!.plan.padEnd(7)} ${marks.filter((m) => m.ball === b).map((m) => `${m.at.slice(0, 1)}: ${String(m.way).padStart(4)} (${m.v})`).join("  ")}   ${rows[b]?.end ?? ""}`);
  console.log("  1 before the throw, 2 middle of the turn, 3 turned, 4 after the thumb's move at 0.7 s (hold: none; nudge: a little to the picture's left; quarter: nearly to the picture's left; again: let go, then pushed UP), 5 and 6 after the ball is over");
}
await stop();
