// The end screens (ends.html) photographed upright (402 x 874) and lying down (874 x 402): one server, one browser, about a
// minute. Through the queue, when the PC is free:  bash ../../pics.sh bun scripts/park/ends-shoot.ts <folder for the pictures>
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
/* eslint-disable @typescript-eslint/no-explicit-any */
const out = process.argv[2] ?? "../../source/shots/park-online";
const dbg = 9930 + Math.floor(Math.random() * 60),
  dir = `${tmpdir()}/bb-park-ends-${dbg}`;
mkdirSync(out, { recursive: true });
const lab = await createServer({
  configFile: "scripts/park/vite.friends.config.ts",
  server: { port: 5700 + Math.floor(Math.random() * 90), strictPort: false },
  logLevel: "error",
});
await lab.listen();
const port = (lab.httpServer!.address() as { port: number }).port;
const chrome = Bun.spawn(
  ["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"],
  { stdout: "ignore", stderr: "ignore" },
);
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited;
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    /* still letting go */
  }
  await lab.close();
  process.exit(why ? 1 : 0);
};
setTimeout(() => void stop("three minutes are up"), 180000);
for (let i = 0; i < 80; i++)
  if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break;
  else await Bun.sleep(200);
const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0;
const waits = new Map<number, (v: any) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id) waits.get(m.id)?.(m.result ?? m.error);
  else if (m.method === "Runtime.exceptionThrown")
    console.log("page error:", String(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text).slice(0, 300));
};
const call = (method: string, params: object = {}) =>
  new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
await call("Runtime.enable");
await call("Page.enable");
for (const [shape, width, height] of [["upright", 402, 874], ["lying", 874, 402]] as const) {
  await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: true });
  for (const s of ["left-hoops", "left-foot", "card-cage", "card-foot", "card-left", "card-three", "wait-two"]) {
    await call("Page.navigate", { url: `http://127.0.0.1:${port}/ends.html?s=${s}` });
    // (Until something is drawn; the card with the squad standing takes longer.)
    for (let i = 0; i < 100; i++) {
      await Bun.sleep(200);
      if ((await call("Runtime.evaluate", { expression: "!!document.querySelector('#root button')", returnByValue: true }))?.result?.value) break;
    }
    await Bun.sleep(s === "card-three" ? 4000 : 800);
    const png = (await call("Page.captureScreenshot", { format: "png" })).data;
    writeFileSync(`${out}/ends-${s}-${shape}.png`, Buffer.from(png, "base64"));
    console.log("picture", `ends-${s}-${shape}.png`);
  }
}
await stop();
