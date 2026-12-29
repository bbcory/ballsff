// The City with friends, over the real service on test channels: two browser windows as phones, one makes a code, the other joins, both
// walk, run, ride. Run it through turn.sh.   bun scripts/city/friends-real.ts <built folder> <pictures folder>   (ONLYBUILD=1 / NOBUILD=1)
import { writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { buildTown, serveTown } from "./town-build";

const [out = "", shots = tmpdir()] = process.argv.slice(2);
if (!process.env["NOBUILD"]) await buildTown(out, "./friends.html", fileURLToPath(new URL("../..", import.meta.url)));
if (process.env["ONLYBUILD"]) process.exit(0);
const PORT = 5473;
const { stop } = serveTown(out, PORT);
const CHROME = process.env["CHROME"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

async function phone(who: number, ask: string) {
  const DBG = 9720 + who, PROFILE = `${tmpdir()}/friends-real-${Date.now()}-${who}`;
  const chrome = Bun.spawn([CHROME, "--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--hide-scrollbars", "--mute-audio", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", `--remote-debugging-port=${DBG}`, `--user-data-dir=${PROFILE}`, "about:blank"], { stdout: "ignore", stderr: "ignore" });
  process.on("exit", () => chrome.kill());
  for (let i = 0; i < 300 && !(await fetch(`http://127.0.0.1:${DBG}/json/version`).then((r) => r.ok, () => false)); i++) await Bun.sleep(200);
  const tab = (await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  const waits = new Map<number, (m: any) => void>(), errors: string[] = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id) waits.get(m.id)?.(m.result ?? m.error);
    else if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
    else if (m.method === "Inspector.targetCrashed") errors.push("PAGE CRASHED");
  };
  const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  const js = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
  await call("Runtime.enable"); await call("Page.enable"); await call("Inspector.enable");
  await call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await call("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("bb-arcade","1")` });
  await call("Page.navigate", { url: `http://127.0.0.1:${PORT}/friends.html?hour=day&board=1&real=1&who=${who}&${ask}` });
  for (let i = 0; i < 300 && (await js(`document.title`)) !== "friends"; i++) await Bun.sleep(500);
  const key = (type: string, k: string) => js(`window.dispatchEvent(new KeyboardEvent("${type}", { key: "${k}" })), 1`);
  return {
    js, key, errors,
    async go(k: string, ms: number, walk = false) {
      if (walk) await key("keydown", "Shift");
      await key("keydown", k);
      await Bun.sleep(ms);
      await key("keyup", k);
      if (walk) await key("keyup", "Shift");
    },
    async shot(name: string) {
      const s = await call("Page.captureScreenshot", { format: "jpeg", quality: 80 });
      writeFileSync(`${shots}/${name}.jpg`, Buffer.from(s.data, "base64"));
    },
    async close() {
      chrome.kill(); await chrome.exited;
      try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 10 }); } catch { /* still held */ }
    },
  };
}

const a = await phone(1, "make=1");
const code = await a.js(`ROOM.state().code`);
const b = await phone(2, `code=${code}`);
await Bun.sleep(6000);
const room = `JSON.stringify({ at: ROOM.state().at, people: ROOM.state().members.length })`;
console.log("code", code, "| host", await a.js(room), "| friend", await b.js(room));
const seen = `JSON.stringify((FRIENDS.LOG.at.at(-1) ?? {}).see ?? null)`;
console.log("seen at start: host", await a.js(seen), "friend", await b.js(seen));
await b.go("ArrowLeft", 500, true);
await Promise.all([a.go("ArrowUp", 2500, true), b.go("ArrowUp", 2000, true)]);
await a.shot("real-walk-a"); await b.shot("real-walk-b");
await Bun.sleep(2000);
await a.shot("real-stand-a");
await b.key("keydown", "b"); await b.key("keyup", "b");
await Bun.sleep(1500);
const riding = b.go("ArrowUp", 1800);
const low: unknown[] = [];
for (let i = 0; i < 6; i++) {
  await Bun.sleep(300);
  low.push(await a.js(`JSON.stringify((FRIENDS.LOG.at.at(-1) ?? {}).low ?? null)`));
  if (i === 2) await a.shot("real-skate-a");
}
await riding;
await b.shot("real-skate-b");
await Bun.sleep(1500);
await a.shot("real-rest-a");
console.log("riding, as the host draws them [speed ft/s, hips over the ground ft]:", low.join(" "));
console.log("computer people given up:", await a.js(`(FRIENDS.LOG.at.at(-1) ?? {}).gave`));
await Bun.sleep(2500);
console.log("after moving: host sees", await a.js(seen), "friend is at", await b.js(`JSON.stringify((FRIENDS.LOG.at.at(-1) ?? {}).me)`));
await b.js(`ROOM.close()`);
await Bun.sleep(2500);
console.log("friend left: host sees", await a.js(seen), await a.js(room));
console.log("errors:", a.errors.slice(0, 3), b.errors.slice(0, 3));
await a.close(); await b.close();
stop();
process.exit(0);
