// How long the graphics driver takes to build a shader the first time, in a browser of its own with nothing kept.
// Give it pairs of files (the vertex part, then the fragment part) as first-open.ts writes them with DUMP=<folder>:
//   bun scripts/park/shader-time.ts a-0.glsl a-1.glsl [b-0.glsl b-1.glsl ...]
//   ANGLE=gl ...   the other way to this PC's card (OpenGL instead of Direct3D); neither is an iPhone's.
// Each pair is built once; the time is the wait until the driver says the program is linked.
import { readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
const files = process.argv.slice(2);
const dbg = 9840 + Math.floor(Math.random() * 50),
  dir = `${tmpdir()}/bb-shader-${dbg}`;
const chrome = Bun.spawn(
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "--headless=new", "--mute-audio",
    `--remote-debugging-port=${dbg}`,
    `--user-data-dir=${dir}`,
    "--no-first-run",
    "--disable-gpu-shader-disk-cache",
    ...(process.env["ANGLE"] ? [`--use-angle=${process.env["ANGLE"]}`] : []),
    "about:blank",
  ],
  { stdout: "ignore", stderr: "ignore" },
);
const stop = async (code = 0) => {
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
  process.exit(code);
};
setTimeout(() => void stop(1), Number(process.env["LIMIT"] ?? 280) * 1000);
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
type Answer = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const waits = new Map<number, (v: Answer) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data)) as Answer;
  if (m["id"]) waits.get(m["id"])?.(m["result"] ?? m["error"]);
};
const call = (method: string, params: object = {}) =>
  new Promise<Answer>(
    (ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))),
  );
const BUILD = `(vs, fs) => {
  const gl = (window.__c ??= document.createElement("canvas")).getContext("webgl2");
  const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  const t = performance.now(); gl.linkProgram(p);
  const ok = gl.getProgramParameter(p, gl.LINK_STATUS); const ms = performance.now() - t;
  const e = gl.getExtension("WEBGL_debug_renderer_info");
  return JSON.stringify({ ms, ok, log: ok ? "" : (gl.getProgramInfoLog(p) + " " + gl.getShaderInfoLog(gl.getAttachedShaders(p)[1])).slice(0, 400), by: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?" });
}`;
for (let i = 0; i + 1 < files.length; i += 2) {
  const [vs, fs] = [readFileSync(files[i]!, "utf8"), readFileSync(files[i + 1]!, "utf8")];
  const r = await call("Runtime.evaluate", {
    expression: `(${BUILD})(${JSON.stringify(vs)}, ${JSON.stringify(fs)})`,
    returnByValue: true,
  });
  const a = JSON.parse(String(r["result"]?.value ?? "{}")) as {
    ms: number;
    ok: boolean;
    log: string;
    by: string;
  };
  if (i === 0) console.log("built by:", a.by);
  console.log(
    `${(a.ms / 1000).toFixed(2).padStart(6)} s  ${String(Math.round(fs.length / 1000)).padStart(4)}k  ${files[i + 1]!.replace(/^.*[\\/]/, "")}${a.ok ? "" : "  FAILED: " + a.log}`,
  );
}
await stop();
