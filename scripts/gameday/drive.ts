/**
 * A browser nobody sees, driven from bun with nothing to install (the PC's own Chrome over its debugging port), for
 * checking modes. It can reach this PC and nothing else. `spy` is put into the page's 3D scenes: who is drawn as what,
 * what he is playing, how far the ball is from the hand, how fast a planted foot slides.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
/* eslint-disable @typescript-eslint/no-explicit-any */
export const BASE = process.env["BASE"] ?? "http://127.0.0.1:5261";
export const OUT = process.env["OUT"] ?? `${tmpdir()}/bb-modes-shots`;
export const sleep = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

/** In the page: could a thumb press this? (What is further down is brought up first.) */
const REACH = "const reach=(b)=>{if(b.disabled||!b.getClientRects().length)return false;const at=()=>{const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]};let [x,y]=at();if(x<0||y<0||x>innerWidth||y>innerHeight){b.scrollIntoView({block:'center'});[x,y]=at()}const hit=()=>{const e=document.elementFromPoint(x,y);return !!e&&(b===e||b.contains(e)||e.contains(b))};if(hit())return true;/* Under a bar at the bottom: a person scrolls it up. */b.scrollIntoView({block:'center'});[x,y]=at();return hit()}";

export class Page {
  errors: string[] = [];
  failed: string[] = [];
  constructor(private send: (m: string, p?: object) => Promise<any>, readonly name: string) {}
  on(method: string, p: any) {
    if (method === "Runtime.exceptionThrown") this.errors.push("THROWN " + String(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).slice(0, 500));
    else if (method === "Runtime.consoleAPICalled" && (p.type === "error" || p.type === "warning")) this.errors.push(`${p.type} ` + p.args.map((a: any) => a.value ?? a.description).join(" ").slice(0, 400));
    else if (method === "Network.responseReceived" && p.response.status >= 400) this.failed.push(`${p.response.status} ${p.response.url.slice(0, 160)}`);
  }
  call = (m: string, p: object = {}) => this.send(m, p);
  async size(w: number, h: number) {
    await this.call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true, screenOrientation: w > h ? { type: "landscapePrimary", angle: 90 } : { type: "portraitPrimary", angle: 0 } });
  }
  async eval<T = any>(expression: string): Promise<T> {
    const r = await this.call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r?.exceptionDetails) throw new Error(`${this.name}: ` + String(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 500));
    return r?.result?.value as T;
  }
  async go(path: string, wait = 1500) {
    await this.call("Page.navigate", { url: BASE + path });
    for (let i = 0; i < 240; i++) {
      await sleep(250);
      if (await this.eval<boolean>("document.readyState==='complete' && document.body?.innerText.trim().length>1").catch(() => false)) break;
    }
    await sleep(wait);
  }
  /** Until something in the page is true (a string of JS). */
  async until(js: string, ms = 30000, step = 200) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await this.eval(`!!(${js})`).catch(() => false)) return true;
      await sleep(step);
    }
    return false;
  }
  text = () => this.eval<string>("document.body.innerText");
  /** Presses the last button (or link) a thumb could reach whose words or label hold this. One under something else doesn't count. */
  tap(words: string, exact = false) {
    return this.eval<boolean>(`(()=>{${REACH};const w=${JSON.stringify(words.toLowerCase())};const l=[...document.querySelectorAll('button,a,[role=button]')].filter(b=>[b.innerText,b.getAttribute('aria-label')].some(t=>{t=(t??'').trim().toLowerCase().replace(/\\s+/g,' ');return ${exact ? "t===w" : "t.includes(w)"}})).filter(reach);const b=l.at(-1);if(!b)return false;b.click();return true})()`);
  }
  css(sel: string, n = 0) {
    return this.eval<boolean>(`(()=>{${REACH};const l=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(reach);const b=l.at(${n});if(!b)return false;b.click();return true})()`);
  }
  async shot(label: string) {
    mkdirSync(OUT, { recursive: true });
    const s = await this.call("Page.captureScreenshot", { format: "jpeg", quality: 82 });
    if (s?.data) writeFileSync(`${OUT}/${label}.jpg`, Buffer.from(s.data, "base64"));
    return `${OUT}/${label}.jpg`;
  }
  /** Memory after the garbage is thrown out, in MB. */
  async heap() {
    await this.call("HeapProfiler.collectGarbage");
    const h = await this.call("Runtime.getHeapUsage");
    return Math.round(h.usedSize / 1e5) / 10;
  }
  /** What went wrong since last asked, without the noise a missing backend makes. */
  problems(): string[] {
    const quiet = /supabase|127\.0\.0\.1:9|ERR_CONNECTION_REFUSED|ERR_NAME_NOT_RESOLVED|Failed to fetch|favicon|React DevTools|fonts\.g|\[vite\]|net::ERR|will not be code-split/i;
    const out = [...this.errors.filter((e) => !quiet.test(e)), ...this.failed.filter((e) => !quiet.test(e))];
    this.errors = [];
    this.failed = [];
    return [...new Set(out)];
  }
}

export async function browser() {
  // Its own folder and a port Chrome picks itself: two checks at once must never end up in the same browser.
  const profile = mkdtempSync(`${tmpdir()}/bb-modes-chrome-`);
  const exe = process.env["BROWSER_EXE"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const proc = Bun.spawn(
    [exe, "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", "about:blank"],
    { stdout: "ignore", stderr: "ignore" },
  );
  let url = "";
  for (let i = 0; i < 120 && !url; i++) {
    await sleep(250);
    const f = Bun.file(`${profile}/DevToolsActivePort`);
    if (await f.exists()) {
      const [port, path] = (await f.text()).split("\n");
      if (port && path) url = `ws://127.0.0.1:${port.trim()}${path.trim()}`;
    }
  }
  if (!url) throw new Error("the browser never came up");
  const ws = new WebSocket(url);
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  const waits = new Map<number, (v: any) => void>();
  const pages = new Map<string, Page>();
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id) (waits.get(m.id)?.(m.result ?? m.error), waits.delete(m.id));
    else if (m.sessionId) pages.get(m.sessionId)?.on(m.method, m.params);
  };
  let closing = false;
  ws.onclose = () => {
    if (closing) return;
    console.log("THE BROWSER WENT AWAY: this check did not finish");
    process.exit(3);
  };
  const send = (method: string, params: object, sessionId?: string) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))));
  return {
    async page(name = "page", w = 844, h = 390) {
      const { targetId } = await send("Target.createTarget", { url: "about:blank", newWindow: true });
      const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      const p = new Page((m, q = {}) => send(m, q, sessionId), name);
      pages.set(sessionId, p);
      for (const d of ["Page", "Runtime", "Network", "HeapProfiler"]) await p.call(`${d}.enable`);
      await p.call("Emulation.setTouchEmulationEnabled", { enabled: true });
      await p.call("Emulation.setFocusEmulationEnabled", { enabled: true });
      await p.call("Page.addScriptToEvaluateOnNewDocument", { source: await Bun.file(new URL("./spy.js", import.meta.url)).text() });
      await p.size(w, h);
      return p;
    },
    async close() {
      closing = true;
      await Promise.race([send("Browser.close", {}), sleep(2000)]);
      proc.kill();
      await proc.exited;
      try {
        rmSync(profile, { recursive: true, force: true });
      } catch {
        /* still letting go of it */
      }
    },
  };
}
