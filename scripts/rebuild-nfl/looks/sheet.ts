// Lays out the headshots the app itself shows, 40 to a sheet, best players first, so somebody can read them by eye:
//   bun scripts/rebuild-nfl/looks/sheet.ts <out folder> <first sheet> <how many> [ids.txt = only these ids]
// Writes s0.jpg… and skin0.json… (each man's skin color, worked out from the middle of his face) to the out folder. Photos
// are looked at, never kept in the repo. Then read.txt gets a hair/beard code for each and make.ts writes the looks file.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
const [out, a = "0", n = "1", only] = process.argv.slice(2);
type P = { id: string; n: string; p: string; t: number; ovr: number; h?: string; e?: string };
// (SPORT=nba lays out basketball players instead. CROP=low shows necks and shoulders, to see who has ink there: only that he has, never what.)
const nba = process.env["SPORT"] === "nba";
const all = (JSON.parse(readFileSync(`public/rebuild-data/${nba ? "nba.v1" : "nfl.v7"}.json`, "utf8")) as { players: P[] }).players;
export const order = (l: P[]) => l.filter((p) => nba || p.h || p.e).sort((x, y) => Number(y.t >= 0) - Number(x.t >= 0) || y.ovr - x.ovr || (x.id < y.id ? -1 : 1));
const want = only ? readFileSync(only, "utf8").trim().split(/\s+/) : null;
const list = want ? want.map((id) => all.find((p) => p.id === id)!) : order(all);
const [C, R] = [8, 5];
mkdirSync(out!, { recursive: true });
const page = `<canvas id=c></canvas><script type=module>
const C=${C},R=${R},W=${process.env["CROP"]==='low'?'230,H=138':'190,H=212'},q=new URLSearchParams(location.search),k=+q.get('k');
const l=await(await fetch('/list?k='+k)).json();const cv=document.getElementById('c');cv.width=C*W;cv.height=R*H;const c=cv.getContext('2d');c.fillStyle='#7896aa';c.fillRect(0,0,cv.width,cv.height);
const skins={};
await Promise.all(l.map(async(p,j)=>{const x=(j%C)*W,y=(j/C|0)*H;try{const im=await createImageBitmap(await(await fetch('/img?id='+p.id)).blob());
 const s=${process.env["CROP"]==='low'}?{x:.06,y:.42,w:.88}:im.width/im.height>1.15?{x:.2,y:0,w:.6}:{x:.12,y:.02,w:.76};const sw=im.width*s.w,sh=sw*(H-18)/W;c.drawImage(im,im.width*s.x,im.height*s.y,sw,sh,x,y,W,H-18);
 const o=new OffscreenCanvas(im.width,im.height).getContext('2d');o.drawImage(im,0,0);const wide=im.width/im.height>1.15;
 const [x0,x1,y0,y1]=wide?[.41,.59,.34,.66]:[.38,.62,.34,.62];const d=o.getImageData(im.width*x0|0,im.height*y0|0,im.width*(x1-x0)|0,im.height*(y1-y0)|0).data;
 let b=[];for(let i=0;i<d.length;i+=4){if(d[i+3]<220)continue;const v=[d[i],d[i+1],d[i+2]],M=Math.max(...v),m=Math.min(...v);if((M-m)/Math.max(M,1)>.14)b.push([v[0]*.299+v[1]*.587+v[2]*.114,...v])}
 b.sort((p,q)=>p[0]-q[0]);b=b.slice(b.length*.54|0,b.length*.86|0);const med=i=>b.map(v=>v[i]).sort((p,q)=>p-q)[b.length>>1]/255;if(b.length>50){
 const [r,g,bl]=[med(1),med(2),med(3)];const M=Math.max(r,g,bl),m=Math.min(r,g,bl);let L=(M+m)/2,D=M-m,S=L>.5?D/(2-M-m):D/(M+m),h=M===r?((g-bl)/D)%6:M===g?(bl-r)/D+2:(r-g)/D+4;h/=6;
 S=Math.min(S*.82,.44);h=.062+(h-.062)*.45;L=L>.6?L*.93:L*.96;L=Math.min(Math.max(L,.13),.74);
 const f=n=>{const K=(n+h*12)%12;return Math.round(255*(L-S*Math.min(L,1-L)*Math.max(-1,Math.min(K-3,9-K,1)))).toString(16).padStart(2,'0')};skins[p.id]=f(0)+f(8)+f(4)}
 }catch(e){c.fillStyle='#fff';c.fillText('no photo',x+60,y+90)}
 c.fillStyle='#000';c.fillRect(x,y+H-18,W,18);c.fillStyle='#ff0';c.font='bold 13px sans-serif';c.fillText((k*C*R+j)+' '+p.n,x+3,y+H-5,W-6)}));
await fetch('/skin?k='+k,{method:'POST',body:JSON.stringify(skins)});cv.toBlob(b=>fetch('/sheet?k='+k,{method:'POST',body:b}),'image/jpeg',.88)</script>`;
const done = new Map<number, () => void>();
const srv = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(q) {
    const u = new URL(q.url);
    const k = Number(u.searchParams.get("k"));
    if (u.pathname === "/") return new Response(page, { headers: { "content-type": "text/html" } });
    if (u.pathname === "/list") return Response.json(list.slice(k * C * R, (k + 1) * C * R).map((p) => ({ id: p.id, n: `${p.n} ${p.p}` })));
    if (u.pathname === "/img") {
      const p = all.find((x) => x.id === u.searchParams.get("id"))!;
      // The same photo as kit.tsx faceSrc, only smaller.
      for (const src of [nba && `https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${p.id}.png&w=420&h=305`, p.e && `https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${p.e}.png&w=420&h=305`, p.h?.replace("f_auto,q_auto", "f_png,w_300")]) {
        if (!src) continue;
        const r = await fetch(src).catch(() => null);
        if (r?.ok) return new Response(await r.arrayBuffer(), { headers: { "content-type": r.headers.get("content-type") ?? "image/png" } });
      }
      return new Response("", { status: 404 });
    }
    if (u.pathname === "/skin") writeFileSync(`${out}/skin${k}.json`, await q.text());
    if (u.pathname === "/sheet") (writeFileSync(`${out}/s${k}.jpg`, Buffer.from(await q.arrayBuffer())), done.get(k)?.());
    return new Response("ok");
  },
});
const exe = process.env["BROWSER_EXE"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const todo = Array.from({ length: Number(n) }, (_, i) => Number(a) + i).filter((k) => k * C * R < list.length);
const one = async (k: number) => {
  const dir = `${tmpdir()}/bb-sheet-${k}-${Date.now()}`;
  const ok = new Promise<boolean>((r) => (done.set(k, () => r(true)), setTimeout(() => r(false), 45000)));
  const pr = Bun.spawn([exe, "--headless=new", "--mute-audio", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", `http://127.0.0.1:${srv.port}/?k=${k}`], { stdout: "ignore", stderr: "ignore" });
  console.log(k, (await ok) ? "ok" : "timed out");
  pr.kill();
  await pr.exited;
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    /* still letting go of it */
  }
};
// Three at a time: it is mostly waiting for photos.
await Promise.all([0, 1, 2].map(async () => { while (todo.length) await one(todo.shift()!); }));
srv.stop(true);
process.exit(0);
