import { browser, sleep } from "./drive";
const b = await browser();
const DRAFT = process.env.DRAFT ? "1" : "";
const run = async (name: string, w: number, h: number) => {
  const g = (await b.page("look", w, h)) as any; await g.go(`/privacy?pos=QB&g=3&k=3&take=x`, 1500);
  await g.eval(`(async()=>{localStorage.clear();window.__pic=0;const r=Object.assign(document.createElement('div'),{id:'root'});for(const c of [...document.body.children])c.remove();document.body.append(r);await import('/scripts/film/rec.tsx');setInterval(()=>{window.__pic++;window.__tick&&window.__tick()},60)})()`);
  const txt = () => g.eval("document.body.innerText.replace(/\\n+/g,' | ').slice(0,260)");
  const ends = () => g.eval("(window.__log||[]).filter(x=>x.k==='end').length");
  let shot = 0;
  for (let i = 0; i < 260 && shot < 3; i++) { const n = await ends(); if (n > shot) { await sleep(700); shot = n; await g.shot(`${name}-over${n}`); console.log(name, "over", n, await txt()); } else if (i % 60 === 59) { await g.shot(`${name}-at${i}`); console.log(name, i, await txt()); } await sleep(900); }
  for (const x of g.problems()) if (!x.startsWith("warning") && !/404/.test(x)) console.log("  !! " + x.slice(0, 220));
};
void DRAFT;
try { await run("wide", 844, 390); await run("up", 390, 844); } catch (e) { console.log("STOPPED " + (e as Error).message); } finally { await b.close(); }
