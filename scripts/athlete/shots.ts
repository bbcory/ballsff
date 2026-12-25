// Pictures of whole screens, buttons and all, from a browser nobody sees:
//   bun scripts/athlete/shots.ts out-folder 390x844 name1 "career.html?arcade=1&go=home" [name2 "..."] ...
// Needs the lab's server (PORT, default 5221). wait=9 in an address = seconds before the picture (default 9);
// do=... = something to run on the page first, then after=2 more seconds.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
const [out, size, ...list] = process.argv.slice(2);
const [w, h] = size!.split("x").map(Number) as [number, number];
const port = 9300 + Math.floor(Math.random() * 500);
const profile = `${tmpdir()}/bb-shots-${port}`;
const exe = process.env["BROWSER_EXE"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const proc = Bun.spawn([exe, "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"], { stdout: "ignore", stderr: "ignore" });
mkdirSync(out!, { recursive: true });
try {
  let page: { webSocketDebuggerUrl: string } | undefined;
  for (let i = 0; i < 60 && !page; i++) {
    await Bun.sleep(250);
    page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t: { type: string }) => t.type === "page"), () => undefined);
  }
  const ws = new WebSocket(page!.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  const waits = new Map<number, (v: any) => void>();
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id) waits.get(m.id)?.(m.result ?? m.error);
    else if (m.method === "Runtime.exceptionThrown") console.log("  error:", String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
    else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") console.log("  console:", m.params.args.map((a: { value?: string; description?: string }) => a.value ?? a.description).join(" ").slice(0, 300));
  };
  const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  await call("Page.enable");
  await call("Runtime.enable");
  await call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await call("Emulation.setTouchEmulationEnabled", { enabled: true });
  for (let i = 0; i < list.length; i += 2) {
    const url = new URL(list[i + 1]!, `http://127.0.0.1:${process.env["PORT"] ?? 5221}/`);
    await call("Page.navigate", { url: url.href });
    await Bun.sleep(Number(url.searchParams.get("wait") ?? 9) * 1000);
    if (url.searchParams.get("do")) {
      const r = await call("Runtime.evaluate", { expression: url.searchParams.get("do"), awaitPromise: true, returnByValue: true });
      if (r.result?.value !== undefined || r.exceptionDetails) console.log("  ", JSON.stringify(r.result?.value ?? r.exceptionDetails).slice(0, 1600));
      await Bun.sleep(Number(url.searchParams.get("after") ?? 2) * 1000);
    }
    const s = await call("Page.captureScreenshot", { format: "png" });
    writeFileSync(`${out}/${list[i]}.png`, Buffer.from(s.data, "base64"));
    console.log(list[i]);
  }
  await call("Browser.close");
} finally {
  proc.kill();
  await proc.exited;
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    /* still letting go of it */
  }
}
