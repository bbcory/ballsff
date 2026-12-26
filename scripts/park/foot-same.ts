// Football Park for two: is it the same game on an iPhone's engine and on Android's? bun runs the iPhone's
// (JavaScriptCore), headless Chrome runs Android's (V8). Downs are played with made-up thumbs on one, written out, and
// played again from the same calls on the other; every man and the ball are compared to the last bit every ten steps.
//   bash ../../pics.sh bun scripts/park/foot-same.ts [games] [downs a game]
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
import { record, replayAll, type SameDown } from "@/lib/park/net/foot-same";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [GAMES = "6", DOWNS = "40"] = process.argv.slice(2);
const TEAMS = ["night", "keys", "cold"];
const t0 = Date.now();
const here: SameDown[] = [];
for (let g = 0; g < Number(GAMES); g++)
  here.push(...record(TEAMS[g % TEAMS.length]!, 11 + g * 37, Number(DOWNS)));
console.log(
  `recorded in bun: ${here.length} downs, ${here.reduce((a, d) => a + d.steps, 0)} steps, ${((Date.now() - t0) / 1000).toFixed(1)} s`,
);
console.log("played again in bun (must be 0 parted):", JSON.stringify(replayAll(here)));

const dbg = 9770 + Math.floor(Math.random() * 60),
  dir = `${tmpdir()}/bb-park-online-same-${dbg}`;
const lab = await createServer({
  configFile: "scripts/park/vite.friends.config.ts",
  server: { port: 5800 + Math.floor(Math.random() * 90), strictPort: false },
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
setTimeout(() => void stop("four minutes are up"), 240000);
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
  (await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result
    ?.value;
await call("Runtime.enable");
await call("Page.enable");
await call("Page.navigate", { url: `http://127.0.0.1:${port}/same.html` });
let ready = false;
for (let i = 0; i < 240 && !ready; i++) {
  ready = (await js("window.sameReady === true")) === true;
  if (!ready) await Bun.sleep(250);
}
if (!ready) await stop("the page never came up");
console.log("the other engine:", await js("navigator.userAgent.match(/Chrome\\/[0-9.]+/)?.[0]"));
// bun's downs, played again in Chrome.
await js(`window.sameIn = ${JSON.stringify(here)}; true`);
console.log(
  "bun's downs played again in Chrome:",
  JSON.stringify(await js("sameReplay(window.sameIn)")),
);
// And the other way round: Chrome's own downs, played again in bun.
const there: SameDown[] = [];
for (let g = 0; g < Number(GAMES); g++)
  there.push(
    ...(JSON.parse(
      await js(
        `JSON.stringify(sameRecord(${JSON.stringify(TEAMS[g % TEAMS.length])}, ${11 + g * 37}, ${Number(DOWNS)}))`,
      ),
    ) as SameDown[]),
  );
console.log(`recorded in Chrome: ${there.length} downs`);
console.log("Chrome's downs played again in bun:", JSON.stringify(replayAll(there)));
// The same thumbs from the same seeds: do the two engines even record the same games?
const sameGames = there.length === here.length && there.every((d, i) => d.end === here[i]!.end);
console.log("the two engines' own recordings end every down alike:", sameGames);
await stop();
