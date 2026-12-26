// Park: the very first open, the way a phone gets it. Serves a finished build of the Park test page (made with
// vite.build.config.ts) and the public folder, shrunk on the way and kept the way the app's host keeps them
// (public/_headers), opens it in a browser of its own with the processor and the line slowed, and goes: the Park
// menu, the closet, a first game on the Cage, a first game in the gym. Once with an empty store, then again in the
// same browser with what the first go left. For each step: seconds, megabytes over the line, what was fetched, what
// was fetched more than once, and a picture every second of what he is looking at meanwhile.
//   bun scripts/park/first-open.ts <build folder> <megabits> <ms delay> <times slower> <folder for the pictures>
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { gzipSync } from "node:zlib";
const [BUILD = "", MBIT = "20", DELAY = "40", RATE = "4", OUT = ""] = process.argv.slice(2);
const PUBLIC = join(import.meta.dir, "../../public");
mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- the host
const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".glb": "model/gltf-binary",
  ".bin": "application/octet-stream",
  ".webmanifest": "application/manifest+json",
};
/** What the host shrinks on the way: text, never pictures or packed files. */
const SHRUNK = new Set([".html", ".js", ".css", ".json", ".svg", ".webmanifest"]);
const FOR_GOOD = /^\/(assets|fonts|rebuild-data\/athlete|cards-art)\//;
const small = new Map<string, Uint8Array>();
const host = Bun.serve({
  port: 5390 + Math.floor(Math.random() * 40),
  hostname: "127.0.0.1",
  fetch(req) {
    const path = decodeURIComponent(new URL(req.url).pathname);
    const rel = normalize(path).replace(/^([/\\])+/, "");
    const file = [join(BUILD, rel), join(PUBLIC, rel)].find(
      (f) => existsSync(f) && statSync(f).isFile(),
    );
    if (!file || rel.includes("..")) return new Response("not found", { status: 404 });
    const st = statSync(file);
    const tag = `"${st.size}-${Math.floor(st.mtimeMs)}"`;
    const head: Record<string, string> = {
      "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
      ETag: tag,
      "Cache-Control": FOR_GOOD.test(path)
        ? "public, max-age=31536000, immutable"
        : "public, max-age=0, must-revalidate",
    };
    if (req.headers.get("if-none-match") === tag)
      return new Response(null, { status: 304, headers: head });
    if (!SHRUNK.has(extname(file))) return new Response(Bun.file(file), { headers: head });
    if (!small.has(file)) small.set(file, gzipSync(readFileSync(file)));
    return new Response(small.get(file)!, { headers: { ...head, "Content-Encoding": "gzip" } });
  },
});
// SITE=http://127.0.0.1:5333: a running test server instead of the finished build (to look, not to time).
const SITE = process.env["SITE"] ?? `http://127.0.0.1:${host.port}`;

// ---------------------------------------------------------------- the browser
const dbg = 9940 + Math.floor(Math.random() * 50),
  dir = `${tmpdir()}/bb-first-${dbg}`;
const chrome = Bun.spawn(
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "--headless=new",
    `--remote-debugging-port=${dbg}`,
    `--user-data-dir=${dir}`,
    "--no-first-run",
    "--mute-audio",
    "--hide-scrollbars",
    // ANGLE=gl: the graphics calls go to the card another way than this PC's usual one (to tell what is the PC's).
    ...(process.env["ANGLE"] ? [`--use-angle=${process.env["ANGLE"]}`] : []),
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
  void host.stop(true);
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    /* still letting go */
  }
  process.exit(why ? 1 : 0);
};
setTimeout(() => void stop("time is up"), Number(process.env["LIMIT"] ?? 560) * 1000);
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
/** Everything asked for over the line since the last `fresh()`. */
let asked = new Map<string, { url: string; bytes: number; kept: boolean; status: number }>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data)) as Answer;
  if (m["id"]) return void waits.get(m["id"])?.(m["result"] ?? m["error"]);
  const p = m["params"];
  if (m["method"] === "Network.requestWillBeSent" && !String(p.request.url).startsWith("data:"))
    asked.set(p.requestId, {
      url: String(p.request.url).replace(SITE, ""),
      bytes: 0,
      kept: false,
      status: 0,
    });
  else if (m["method"] === "Network.responseReceived") {
    const a = asked.get(p.requestId);
    if (a)
      [a.kept, a.status] = [
        !!p.response.fromDiskCache || !!p.response.fromPrefetchCache,
        p.response.status,
      ];
  } else if (m["method"] === "Network.requestServedFromCache") {
    const a = asked.get(p.requestId);
    if (a) a.kept = true;
  } else if (m["method"] === "Network.loadingFinished") {
    const a = asked.get(p.requestId);
    if (a)
      [a.bytes, a.kept] = [
        p.encodedDataLength,
        a.kept || (!p.encodedDataLength && a.status !== 304),
      ];
  } else if (m["method"] === "Runtime.exceptionThrown")
    console.log(
      "page error:",
      String(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text).slice(0, 300),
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
await call("Network.enable");
await call("Emulation.setDeviceMetricsOverride", {
  width: 844,
  height: 390,
  deviceScaleFactor: 2,
  mobile: true,
});
await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await call("Emulation.setCPUThrottlingRate", { rate: Number(RATE) });
await call("Network.emulateNetworkConditions", {
  offline: false,
  latency: Number(DELAY),
  downloadThroughput: (Number(MBIT) * 1e6) / 8,
  uploadThroughput: (Number(MBIT) * 1e6) / 32,
});
// (Before the page's own code: a list of its graphics canvases, their last picture kept readable, and the helpers.)
await call("Page.addScriptToEvaluateOnNewDocument", {
  source:
    readFileSync(join(import.meta.dir, "hold-park-first.js"), "utf8") +
    `
window.__btn = (...names) => [...document.querySelectorAll("button")].find((b) => names.some((k) => (b.getAttribute("aria-label") || b.textContent.trim()).startsWith(k)));
window.__drawn = () => window.__gl.some(({ gl, cv }) => {
  if (!cv.isConnected || gl.isContextLost()) return false;
  const two = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
  const was = two ? [gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)] : [gl.getParameter(gl.FRAMEBUFFER_BINDING)];
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const px = new Uint8Array(4), seen = new Set();
  for (let i = 1; i < 4; i++) for (let j = 1; j < 4; j++) {
    gl.readPixels((gl.drawingBufferWidth * i) >> 2, (gl.drawingBufferHeight * j) >> 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    seen.add((px[0] >> 3) + "," + (px[1] >> 3) + "," + (px[2] >> 3));
  }
  if (two) (gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was[0]), gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, was[1]));
  else gl.bindFramebuffer(gl.FRAMEBUFFER, was[0]);
  return seen.size >= 3;
});
// What each kind of graphics call has cost since it was last asked (the long ones are a shader being built).
window.__glt = {};
window.__WHO = ${JSON.stringify(!!process.env["WHO"])};
for (const P of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype])
  for (const k of ["compileShader", "linkProgram", "getProgramParameter", "getProgramInfoLog", "getShaderInfoLog", "getShaderParameter", "getUniformLocation", "getActiveUniform", "useProgram", "drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced", "texImage2D", "texSubImage2D", "texStorage2D", "bufferData", "readPixels", "clear", "finish", "getError"]) {
    const f = P[k];
    if (!f) continue;
    P[k] = function (...a) {
      const t = performance.now(), r = f.apply(this, a), d = performance.now() - t;
      const e = (window.__glt[k] ??= [0, 0, 0]);
      e[0] += d; e[1]++; e[2] = Math.max(e[2], d);
      // (Which shader a long wait was for: three writes each one's name at its top.)
      if (d > 250 && k === "getProgramInfoLog") {
        const src = (this.getAttachedShaders(a[0]) ?? []).map((sh) => this.getShaderSource(sh) ?? "");
        (window.__slow ??= []).push((d / 1000).toFixed(1) + " s " + ((src.join("").match(/#define SHADER_NAME (\\S+)/) ?? [])[1] ?? "?") + " (" + Math.round(src.join("").length / 1000) + "k letters" + (/USE_SKINNING/.test(src.join("")) ? ", a man" : "") + ")" + (window.__WHO ? " BY " + (new Error().stack ?? "").split("\\n").slice(2, 22).map((l) => l.trim().replace(/^at /, "").replace(/\\(?http.*\\/assets\\//, "(").slice(0, 60)).join(" < ") : ""));
      }
      // (Every shader as it is handed over, for DUMP: which versions there are and when each one comes.)
      // (Built off the frame: how long from handing it over until the driver says it is done.)
      if (k === "linkProgram") (window.__linked ??= new WeakMap()).set(a[0], t);
      if (k === "getProgramParameter" && a[1] === 0x91b1 && r && window.__linked?.has(a[0])) {
        const took = t - window.__linked.get(a[0]);
        window.__linked.delete(a[0]);
        if (took > 250) {
          const n = (this.getAttachedShaders(a[0]) ?? []).map((sh) => this.getShaderSource(sh) ?? "").join("");
          (window.__slow ??= []).push((took / 1000).toFixed(1) + " s off the frame, " + Math.round(n.length / 1000) + "k letters" + (/USE_SKINNING/.test(n) ? ", a man" : ""));
        }
      }
      if (k === "linkProgram") {
        const src = (this.getAttachedShaders(a[0]) ?? []).map((sh) => this.getShaderSource(sh) ?? "");
        (window.__progs ??= []).push({ at: Math.round(performance.now()), src });
      }
      return r;
    };
  }
window.__gltSaid = () => { const s = Object.entries(window.__glt).filter((e) => e[1][0] > 30).sort((a, b) => b[1][0] - a[1][0]).map(([k, v]) => k + " " + (v[0] / 1000).toFixed(1) + " s in " + v[1] + " calls, longest " + (v[2] / 1000).toFixed(1) + " s").join("; "); const slow = (window.__slow ?? []).join(", "); window.__glt = {}; window.__slow = []; return s + (slow ? " SLOW SHADERS: " + slow : ""); };`,
});

// ---------------------------------------------------------------- the walk
const fresh = () => (asked = new Map());
const MB = (n: number) => (n / 1048576).toFixed(2);
/** Which shaders were built since this was last asked: how long the page stood still for them, and (DUMP=<folder>) their text. */
const built = async (tag: string, note = "graphics calls") => {
  if (process.env["DUMP"]) {
    const progs = JSON.parse(String(await ask(`JSON.stringify(window.__progs ?? [])`))) as {
      at: number;
      src: string[];
    }[];
    await ask(`window.__progs = []`);
    progs.forEach((g, i) => {
      const name = (g.src.join("").match(/#define SHADER_NAME (\S+)/) ?? [])[1] ?? "none";
      g.src.forEach((x, j) =>
        writeFileSync(
          join(
            process.env["DUMP"]!,
            `${tag}-${String(i).padStart(2, "0")}-${name}-${g.at}ms-${j}.glsl`,
          ),
          x,
        ),
      );
    });
  }
  const gl = String(await ask(`window.__gltSaid()`));
  if (gl) console.log(`      ${note}: ${gl}`);
};
/** Waits until the page says so, with a picture every second of what is on the screen and what words are on it. */
const wait = async (tag: string, done: string, max = Number(process.env["MAX"] ?? 150)) => {
  const t0 = Date.now();
  const seen: string[] = [];
  let n = 0;
  for (;;) {
    if (await ask(done)) break;
    const s = (Date.now() - t0) / 1000;
    if (s > max) {
      console.log(`  ${tag}: gave up after ${max} s`);
      break;
    }
    if (s >= n) {
      const shot = await call("Page.captureScreenshot", { format: "jpeg", quality: 55 });
      writeFileSync(
        join(OUT, `${tag}-${String(n).padStart(2, "0")}s.jpg`),
        Buffer.from(shot["data"], "base64"),
      );
      const words = String(
        await ask(`document.body.innerText.replace(/\\s+/g, " ").trim().slice(0, 60)`),
      );
      seen.push(`${n}s "${words}"`);
      n++;
    }
    await Bun.sleep(60);
  }
  const took = (Date.now() - t0) / 1000;
  const shot = await call("Page.captureScreenshot", { format: "jpeg", quality: 55 });
  writeFileSync(join(OUT, `${tag}-there.jpg`), Buffer.from(shot["data"], "base64"));
  const got = [...asked.values()];
  const line = got.filter((a) => !a.kept && a.status !== 304);
  console.log(
    `  ${tag}: ${took.toFixed(1)} s, ${line.length} files and ${MB(line.reduce((t, a) => t + a.bytes, 0))} MB over the line, ${got.filter((a) => a.kept).length} from the store, ${got.filter((a) => a.status === 304).length} asked about and unchanged`,
  );
  for (const a of line.sort((x, y) => y.bytes - x.bytes).slice(0, Number(process.env["TOP"] ?? 6)))
    console.log(`      ${MB(a.bytes).padStart(6)} MB  ${a.url.slice(0, 90)}`);
  if (process.env["WORDS"]) console.log(`      on the screen: ${seen.join(" | ")}`);
  await built(tag);
  return got;
};
const tap = (name: string) => ask(`window.__btn(${JSON.stringify(name)})?.click()`);
const leave = async () => {
  await tap("Pause");
  await ask(`new Promise((ok) => setTimeout(ok, 700))`);
  await tap("Leave game");
  await ask(`new Promise((ok) => setTimeout(ok, 700))`);
  await ask(
    `[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Leave")?.click()`,
  );
  for (let i = 0; i < 100 && !(await ask(`!!window.__btn("Closet")`)); i++) await Bun.sleep(100);
};
console.log(
  "drawn by:",
  await ask(
    `(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; })()`,
  ),
);
for (const store of (process.env["STORES"] ?? "empty,full").split(",")) {
  // PAGE="career.html?arcade=1&go=cpu": one screen of another finished build, from its address to its first picture.
  if (process.env["PAGE"]) {
    console.log(
      `== ${store} store, ${MBIT} megabits, ${DELAY} ms, processor ${RATE} times slower: ${process.env["PAGE"]}`,
    );
    fresh();
    await call("Page.navigate", { url: "about:blank" });
    void call("Page.navigate", { url: `${SITE}/${process.env["PAGE"]}` });
    // TAP="Kick off": a screen with a button before its game; the wait is counted from the tap.
    const press = process.env["TAP"];
    if (press) {
      const find = `[...document.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(${JSON.stringify(press)}))`;
      await wait(`${store}-page-before`, `!!${find}`);
      await Bun.sleep(Number(process.env["SIT"] ?? 4) * 1000);
      fresh();
      await ask(`${find}?.click()`);
    }
    // STEPS=catch: catch practice, step by step from the tap: its screen is up, the field's canvas is there, the cover
    // is off the field (three pictures drawn), the first ball is in the air (the top bar goes for it), the field is
    // really in the picture, a ball is in the air with the field there. SIT=<seconds> on the menu before the tap (4).
    const steps: [string, string][] =
      process.env["STEPS"] === "catch"
        ? [
            ["screen up", `document.body.innerText.includes("Getting the field ready") || !!document.querySelector("canvas")`],
            ["canvas there", `!!document.querySelector("canvas")`],
            ["cover off", `!!document.querySelector("canvas") && !document.body.innerText.includes("Getting the field ready")`],
            ["first ball thrown", `!!document.querySelector('div.opacity-0[aria-hidden="true"]')`],
            ["field seen", `!!window.__drawn && window.__drawn()`],
            ["first ball he can see", `!!document.querySelector('div.opacity-0[aria-hidden="true"]') && !!window.__drawn && window.__drawn()`],
          ]
        : [];
    if (steps.length) {
      const t0 = Date.now();
      const at: string[] = [];
      void (async () => {
        // (Each by itself: the field may be seen before the first ball or after it.)
        const left = new Map(steps);
        while (left.size && Date.now() - t0 < 150000) {
          for (const [name, when] of left)
            if (await ask(when)) (left.delete(name), at.push(`${name} ${((Date.now() - t0) / 1000).toFixed(2)} s`));
          await Bun.sleep(25);
        }
        await ask(`window.__stepsDone = true`);
      })();
      await wait(`${store}-page`, `!!window.__stepsDone`);
      await Bun.sleep(300);
      console.log(`      steps from the tap: ${at.join(", ")}`);
      if (process.env["FILES"]) {
        const got = [...asked.values()].filter((a) => !a.kept && a.status !== 304);
        for (const a of got.sort((x, y) => y.bytes - x.bytes).slice(0, 40)) console.log(`      ${MB(a.bytes).padStart(6)} MB  ${a.url.slice(0, 110)}`);
      }
    } else await wait(`${store}-page`, `!!window.__drawn && window.__drawn()`);
    await Bun.sleep(Number(process.env["PLAY"] ?? 2.5) * 1000);
    await built(`${store}-page-play`, "BUILT AFTER THE FIRST PICTURE");
    continue;
  }
  console.log(`== ${store} store, ${MBIT} megabits, ${DELAY} ms, processor ${RATE} times slower`);
  const all: { url: string; bytes: number; kept: boolean; status: number }[] = [];
  fresh();
  void call("Page.navigate", { url: `${SITE}/play.html` });
  all.push(...(await wait(`${store}-1-park`, `!!(window.__btn && window.__btn("Closet"))`)));
  // CHOOSE=8: he looks at the menu that many seconds before his first tap, as a person does.
  if (process.env["CHOOSE"]) {
    await Bun.sleep(Number(process.env["CHOOSE"]) * 1000);
    const got = [...asked.values()].filter((x) => !x.kept && x.status !== 304);
    console.log(
      `  while he chooses (${process.env["CHOOSE"]} s): ${got.length} more files, ${MB(got.reduce((t, x) => t + x.bytes, 0))} MB`,
    );
    all.push(...asked.values());
  }
  fresh();
  await tap("Closet");
  all.push(...(await wait(`${store}-2-closet`, `window.__drawn()`)));
  await ask(`new Promise((ok) => setTimeout(ok, 1500))`);
  all.push(...asked.values());
  // (The closet's way out is "Done" since it has a Front and a Back of the shirt; it was "Back".)
  await tap((await ask(`!!window.__btn("Done")`)) ? "Done" : "Back");
  for (let i = 0; i < 100 && !(await ask(`!!window.__btn("Play")`)); i++) await Bun.sleep(100);
  fresh();
  await tap("Play");
  all.push(...(await wait(`${store}-3-cage`, `window.__drawn()`)));
  // PLAY=40: he plays that many seconds; a shader built now is a game standing still.
  await Bun.sleep(Number(process.env["PLAY"] ?? 2.5) * 1000);
  await built(`${store}-3-cage-play`, "BUILT IN THE GAME");
  all.push(...asked.values());
  await leave();
  fresh();
  await tap("Play five on five");
  all.push(...(await wait(`${store}-4-gym`, `window.__drawn()`)));
  // PLAY=40: he plays that many seconds; a shader built now is a game standing still.
  await Bun.sleep(Number(process.env["PLAY"] ?? 2.5) * 1000);
  await built(`${store}-4-gym-play`, "BUILT IN THE GAME");
  all.push(...asked.values());
  await leave();
  // What was asked for more than once in this go.
  const times = new Map<string, number[]>();
  for (const a of new Set(all))
    times.set(a.url, [...(times.get(a.url) ?? []), a.kept || a.status === 304 ? 0 : a.bytes]);
  const twice = [...times].filter(([, v]) => v.length > 1);
  console.log(
    `  asked for more than once: ${twice.length} addresses; over the line again: ${twice.filter(([, v]) => v.filter((b) => b > 0).length > 1).length}`,
  );
  for (const [u, v] of twice.slice(0, Number(process.env["TWICE"] ?? 14)))
    console.log(
      `      ${v.length} times (${v.map((b) => (b ? MB(b) + " MB" : "store")).join(", ")})  ${u.slice(0, 80)}`,
    );
}
await stop();
