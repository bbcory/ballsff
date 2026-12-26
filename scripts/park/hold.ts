// Park: how a page holds up on a slow phone. Opens a test page in a browser of its own with the processor slowed, waits
// until the page says it is done, asks it one thing and prints the answer. With PROFILE=1 it also says which functions
// the time went to while the question ran. The page's server is started by hand first (vite.park.config.ts and others).
//   bun scripts/park/hold.ts <times slower> "<address>" "<what to ask, awaited>" [w=844] [h=390]
//   bun scripts/park/hold.ts 4 "http://127.0.0.1:5333/court.html?place=gym&arcade=1&noshot=1" "lab.hold(3)"
//   N=10 bun scripts/park/hold.ts 4 "http://127.0.0.1:5334/football/field.html?arcade=1&place=lot&own=1&len=50&shots=pre" @scripts/park/hold-field.js
// The slowing is of the page's own thread only: what the graphics chip's driver does to build a shader is not slowed.
import { readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
const [RATE = "4", URL_ = "", ASK = "document.title", W = "844", H = "390"] = process.argv.slice(2);
const dbg = 9940 + Math.floor(Math.random() * 50),
  dir = `${tmpdir()}/bb-hold-${dbg}`;
const chrome = Bun.spawn(
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "--headless=new",
    `--remote-debugging-port=${dbg}`,
    `--user-data-dir=${dir}`,
    "--no-first-run",
    "--mute-audio",
    "--hide-scrollbars",
    "--enable-precise-memory-info",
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
  process.exit(why ? 1 : 0);
};
setTimeout(() => void stop("time is up"), Number(process.env["LIMIT"] ?? 280) * 1000);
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
).json()) as {
  webSocketDebuggerUrl: string;
};
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0;
type Answer = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const waits = new Map<number, (v: Answer) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data)) as Answer;
  if (m["id"]) waits.get(m["id"])?.(m["result"] ?? m["error"]);
  else if (m["method"] === "Runtime.exceptionThrown")
    console.log(
      "page error:",
      String(
        m["params"].exceptionDetails?.exception?.description ?? m["params"].exceptionDetails?.text,
      ).slice(0, 300),
    );
};
const call = (method: string, params: object = {}) =>
  new Promise<Answer>(
    (ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))),
  );
const ask = async (expression: string) => {
  const r = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  return r?.["result"]?.value ?? r?.["exceptionDetails"]?.exception?.description ?? r;
};
await call("Runtime.enable");
await call("Page.enable");
await call("Emulation.setDeviceMetricsOverride", {
  width: Number(W),
  height: Number(H),
  deviceScaleFactor: 1,
  mobile: true,
});
// FIRST=<file>: a script the page runs before anything of its own (hold-park.js counts its canvases that way).
if (process.env["FIRST"])
  await call("Page.addScriptToEvaluateOnNewDocument", {
    source: readFileSync(process.env["FIRST"], "utf8"),
  });
await call("Emulation.setCPUThrottlingRate", { rate: Number(RATE) });
const t0 = Date.now();
await call("Page.navigate", { url: URL_ });
const until = process.env["UNTIL"] ?? "document.title === 'done'";
for (let i = 0; i < 1200; i++)
  if (await ask(until)) break;
  else await Bun.sleep(100);
console.log(`page ready after ${Date.now() - t0} ms, ${RATE} times slower`);
console.log(
  "drawn by:",
  await ask(
    `(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; })()`,
  ),
);
if (process.env["PROFILE"]) {
  await call("Profiler.enable");
  await call("Profiler.setSamplingInterval", { interval: 500 });
  await call("Profiler.start");
}
// "@file" asks what is written in that file; N says how many rounds it is to go (the file reads window.__n).
await ask(`window.__n = ${Number(process.env["N"] ?? 5)}`);
const said = await ask(ASK.startsWith("@") ? readFileSync(ASK.slice(1), "utf8") : ASK);
console.log(typeof said === "string" ? said : JSON.stringify(said));
if (process.env["PROFILE"]) {
  const { profile } = (await call("Profiler.stop")) as {
    profile: {
      nodes: {
        id: number;
        children?: number[];
        callFrame: { functionName: string; url: string; lineNumber: number };
      }[];
      samples: number[];
      timeDeltas: number[];
    };
  };
  const name = new Map(
    profile.nodes.map((n) => [
      n.id,
      `${n.callFrame.functionName || "(anonymous)"} ${n.callFrame.url.split("/").pop()?.split("?")[0] ?? ""}:${n.callFrame.lineNumber + 1}`,
    ]),
  );
  const self = new Map<string, number>();
  profile.samples.forEach((s, i) => {
    const k = name.get(s)!;
    self.set(k, (self.get(k) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000);
  });
  for (const [k, ms] of [...self]
    .sort((a, b) => b[1] - a[1])
    .slice(0, Number(process.env["PROFILE"]) || 18))
    console.log(`${ms.toFixed(0).padStart(6)} ms  ${k}`);
  // WITHIN=park/fields: for the functions of those files, the time with everything they called in it.
  const within = process.env["WITHIN"];
  if (within) {
    const own = new Map<number, number>();
    profile.samples.forEach((s, i) =>
      own.set(s, (own.get(s) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000),
    );
    const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    const whole = (i: number): number =>
      (own.get(i) ?? 0) + (byId.get(i)!.children ?? []).reduce((t, c) => t + whole(c), 0);
    const all = new Map<string, number>();
    for (const n of profile.nodes)
      if (n.callFrame.url.includes(within))
        all.set(name.get(n.id)!, (all.get(name.get(n.id)!) ?? 0) + whole(n.id));
    console.log(`with what they called (${within}):`);
    for (const [k, ms] of [...all].sort((a, b) => b[1] - a[1]).slice(0, 22))
      console.log(`${ms.toFixed(0).padStart(6)} ms  ${k}`);
  }
}
await stop();
