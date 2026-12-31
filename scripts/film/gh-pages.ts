// On GitHub only (gh-run.sh): bun scripts/film/gh-pages.ts <cost|strips|boards>. Pictures come out as "PIC name data" lines.
/* eslint-disable @typescript-eslint/no-explicit-any */
const job = process.argv[2]!;
const [cfg, url] = job === "boards" ? ["scripts/film/tonight.config.ts", "http://127.0.0.1:5873/football/tonight.html"] : ["scripts/film/looks.config.ts", "http://127.0.0.1:5872/fitgame.html"];
const server = Bun.spawn(["bun", "--bun", "node_modules/vite/bin/vite.js", "--config", cfg], { stdout: "ignore", stderr: "inherit" });
const chrome = Bun.spawn(["google-chrome", "--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--mute-audio", "--remote-debugging-port=9225", `--user-data-dir=/tmp/gp-${Date.now()}`, "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = (why = "") => { if (why) console.log("stopped:", why); chrome.kill(); server.kill(); process.exit(why ? 1 : 0); };
setTimeout(() => stop("time is up"), 1_500_000);
const up = async (u: string) => { for (let i = 0; i < 300; i++) { if (await fetch(u).then((r) => r.ok, () => false)) return; await Bun.sleep(400); } stop(`no answer from ${u}`); };
await up("http://127.0.0.1:9225/json/version"); await up(url);
const tab = (await (await fetch("http://127.0.0.1:9225/json/new?about:blank", { method: "PUT" })).json()) as any, ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0; const waits = new Map<number, (v: any) => void>();
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) waits.get(m.id)?.(m.result ?? m.error); else if (m.method === "Runtime.exceptionThrown") console.log("page error:", String(m.params.exceptionDetails.exception?.description).slice(0, 300)); };
const send = (method: string, params: any = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
const js = async (expression: string) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
await send("Page.enable"); await send("Runtime.enable");
const open = async (params: string) => {
  await send("Page.navigate", { url: `${url}?${params}&r=${Date.now()}` });
  for (let i = 0; i < 900 && !(await js(`document.title === "ready"`)); i++) await Bun.sleep(300);
};
const pic = (name: string, data: unknown) => console.log(`PIC ${name} ${String(data).split(",")[1] ?? ""}`);
if (job === "cost") {
  const heap = async () => { await send("HeapProfiler.collectGarbage"); await send("HeapProfiler.collectGarbage"); const h = await send("Runtime.getHeapUsage"); return (h.usedSize + (h.backingStorageSize ?? 0)) / 1048576; };
  const got: Record<string, [number, number][]> = { old: [], new: [] };
  for (let n = 0; n < 6; n++) for (const k of ["old", "new"]) {
    await send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await open(`job=cost${k === "old" ? "&nofit=1" : ""}`);
    const before = await heap();
    await send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const ms = await js("window.cost()");
    await send("Emulation.setCPUThrottlingRate", { rate: 1 });
    const mb = (await heap()) - before;
    if (n) got[k]!.push([ms, mb]); // the first round also fills the server's caches
  }
  for (const [k, v] of Object.entries(got)) {
    const mid = (i: 0 | 1) => v.map((x) => x[i]).sort((a, b) => a - b)[Math.floor(v.length / 2)]!;
    console.log(`${k}: 22 players in ${Math.round(mid(0))} ms (slowed 4x), ${mid(1).toFixed(1)} MB kept; every run ms ${v.map((x) => Math.round(x[0])).join(" ")}, MB ${v.map((x) => x[1].toFixed(1)).join(" ")}`);
  }
} else if (job === "strips") {
  await send("Emulation.setDeviceMetricsOverride", { width: 2400, height: 1760, deviceScaleFactor: 1, mobile: false });
  for (const j of ["run", "bend"]) for (const k of ["old", "new"]) {
    await open(`job=${j}${k === "old" ? "&nofit=1" : ""}`);
    await Bun.sleep(800);
    pic(`${j}-${k}`, await js(`document.getElementById("c").toDataURL("image/jpeg", 0.88)`));
  }
} else {
  await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: false });
  await open("x=1");
  for (const o of ["rivalry", "playoff", "title"]) for (const [n, h, back, ahead] of [["near", 7, 16, 14], ["far", 12, 30, 30]] as const) pic(`tonight-${o}-${n}`, await js(`window.shot("${o}", ${h}, ${back}, ${ahead})`));
}
stop();
