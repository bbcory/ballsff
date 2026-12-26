// Lent, not saved. The real practice with a clock that can be turned by hand (frames of exactly 1/60 s, as fast as the PC can), fixed luck, and a place to put a film.
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import base from "./arcade-play.config";
const OUT = process.env.CATCH_OUT ?? `${tmpdir()}/catch-films/`;
const code = `(()=>{const now0=performance.now.bind(performance);let ahead=0;const now=()=>now0()+ahead;let t=null,id=0,live=new Map(),L=1;
const pump=(x)=>{const c=live;live=new Map();for(const f of c.values())f(x)};
performance.now=()=>t??now();window.requestAnimationFrame=f=>{live.set(++id,f);return id};window.cancelAnimationFrame=k=>void live.delete(k);
setInterval(()=>{if(t===null)pump(now())},16);
const rnd=()=>{L=(Math.imul(L,1103515245)+12345)>>>0;return(L>>>8)/16777216};const r0=Math.random,g0=crypto.getRandomValues.bind(crypto);
window.__V={hold(){t??=now()},free(){if(t!==null){ahead+=Math.max(0,t-now());t=null}},step(n){t+=1000/(n||60);pump(t)},luck(s){L=s>>>0;Math.random=rnd;crypto.getRandomValues=a=>{for(let i=0;i<a.length;i++)a[i]=Math.floor(rnd()*4294967296);return a}},real(){Math.random=r0;crypto.getRandomValues=g0}}})()`;
export default { ...(base as object), plugins: [...((base as any).plugins ?? []), { name: "clock", transformIndexHtml: () => [{ tag: "script", children: code, injectTo: "head-prepend" }] },
  // (For the film: the Lot's practice throws the page's own four balls when window.__four says so.)
  { name: "four", enforce: "pre", transform: (code: string, id: string) => (/park\/football\/game\.tsx/.test(id) ? code.replace("<AirPracticeScreen off={off}", "<AirPracticeScreen {...((window as any).__four ? { balls: (window as any).__four } : {})} off={off}") : null) },
  // (The contacts' own number, so that a count can begin at nothing: _meters.ts, `again`.)
  { name: "contacts", enforce: "pre", transform: (code: string, id: string) => (/rebuild\/play\/contact\.ts/.test(id) && code.includes("let count = 0;") ? code.replace("let count = 0;", "const CN: { n: number } = ((globalThis as any).__contacts = { n: 0 });").replace("++count", "++CN.n") : null) },
  { name: "keep", configureServer(server: any) { server.middlewares.use("/__keep", (req: any, res: any) => {
    const name = new URL(req.url ?? "", "http://x").searchParams.get("name") ?? "";
    if (req.method !== "POST" || !/^[\w-]+\.(mp4|json|jpg|bin)$/.test(name)) { res.statusCode = 400; res.end(); return; }
    const parts: Buffer[] = []; req.on("data", (b: Buffer) => parts.push(b)); req.on("end", () => { mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name, Buffer.concat(parts)); res.end("ok"); }); }); } }],
  cacheDir: process.env.CATCH_CACHE ?? `${tmpdir()}/bb-catch-meters`, server: { ...((base as any).server ?? {}), port: 5393, strictPort: true, host: "localhost", hmr: false, fs: { strict: false } } };
