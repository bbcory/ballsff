/** How long the football career's first field takes after Kick off, from cold, by how long he reads the card first.   bun scripts/gameday/load-time.ts [WR] [0,3,8] [runs]     Needs modes-server.sh. A test server's
 *  code comes slower than the live one's: compare two versions with it, don't quote it as a phone's time. */
import { browser, sleep } from "./drive";
const [pos = "WR", waits = "0,3,8", runs = "2"] = process.argv.slice(2);
const b = await browser();
try {
  const g = (await b.page("load", 844, 390)) as any;
  for (const wait of waits.split(",").map(Number)) {
    const all: number[] = [], gaps: number[] = [];
    for (let i = 0; i < Number(runs); i++) {
      await g.go(`/privacy?pos=${pos}&take=${pos === "QB" ? "hot.arm" : "main.hands"}&g=${3 + i}&k=0`, 1000);
      await g.eval(`(()=>{localStorage.clear();localStorage.setItem('bb-arcade','1');window.__worst=0;let was=0;const f=(t)=>{if(was&&window.__on)window.__worst=Math.max(window.__worst,t-was);was=t;requestAnimationFrame(f)};requestAnimationFrame(f);const r=Object.assign(document.createElement('div'),{id:'root'});for(const c of [...document.body.children])c.style&&(c.style.display='none');document.body.prepend(r);void import('/scripts/film/rec.tsx')})()`);
      await g.until("[...document.querySelectorAll('button')].some(b=>/^kick off$/i.test(b.innerText.trim()))", 60000, 50);
      await sleep(wait * 1000);
      await g.eval("(window.__on=1,[...document.querySelectorAll('button')].find(b=>/^kick off$/i.test(b.innerText.trim())).click())");
      await g.until("performance.getEntriesByName('bb:career:field').length", 90000, 50);
      all.push(await g.eval<number>("Math.round(performance.getEntriesByName('bb:career:field')[0]?.duration??-1)")), gaps.push(await g.eval<number>("Math.round(window.__worst)"));
      if (!i) await sleep(500), await g.shot(`load-${wait}`);
    }
    console.log(`LOAD ${pos} card read ${wait} s: field after ${all.join(", ")} ms (longest picture ${gaps.join(", ")} ms)`);
  }
  for (const x of g.problems()) if (!x.startsWith("warning") && !/404/.test(x)) console.log("  !! " + x.slice(0, 200));
} catch (e) {
  console.log("STOPPED: " + (e as Error).message);
} finally {
  await b.close();
}
