/** Photographs every football drill and combine event as it is played.   OUT=<folder> bun scripts/film/drill-shots.ts [ids...]     Needs scripts/gameday/modes-server.sh. */
import { browser, sleep } from "../gameday/drive";
import { start } from "../gameday/modes";
const ALL: [string, string][] = [["rb-hole", "RB"], ["hands", "WR"], ["qb-release", "QB"], ["cuts", "RB"], ["routes", "WR"], ["mirror", "CB"], ["getoff", "EDGE"], ["keys", "LB"], ["qb-read", "QB"], ["sled", "TE"], ["pre:combine:forty", "WR"], ["pre:combine:bench", "TE"], ["pre:combine:vert", "WR"], ["pre:combine:broad", "WR"], ["pre:combine:shuttle", "CB"]];
const want = process.argv.slice(2), b = await browser();
/** Presses as somebody good would, but every third time wrong. */
const PLAY = `(()=>{const B=[...document.querySelectorAll('main button')];const n=(window.__n=window.__n||0);
const bar=document.querySelector('main .h-10');if(bar){const w=bar.children[0].style,x=parseFloat(bar.children[1].style.left),a=parseFloat(w.left),z=a+parseFloat(w.width);const inn=x>a+1&&x<z-1;if(n%3===2?!inn&&Math.abs(x-a)>20:inn){window.__n++;B[0].click();return 'now'}return ''}
const cue=document.querySelector('main .text-5xl');const tap=B.find(b=>/^(Go|Tap)$/.test(b.innerText.trim())&&b.className.includes('h-36'));if(tap){tap.click();return 'tap'}
if(cue&&!/Set/.test(cue.innerText)){const c=cue.innerText.trim(),r=B.find(b=>b.innerText.trim()===c),o=B.find(b=>b.innerText.trim()!==c)||r;window.__n++;(n%3===2?o:r).click();return 'cue '+c}
if(document.querySelector('main p')&&B.length===2){if(!window.__wait){window.__wait=performance.now();return ''}if(performance.now()-window.__wait<1500)return '';window.__wait=0;window.__n++;B[n%2].click();return 'read'}return ''})()`;
const DONE = "[...document.querySelectorAll('main button')].some(b=>/^done$/i.test(b.innerText.trim()))";
try {
  const g = await b.page("drills", 390, 844);
  await start(g, { "bb-career-sport": "nfl" });
  await g.go("/privacy", 1500);
  for (const [id, pos] of ALL) {
    const name = id.split(":").pop()!;
    if (want.length && !want.includes(name)) continue;
    await g.eval(`(async()=>{localStorage.setItem('bb-arcade','1');window.__n=0;window.__wait=0;(await import('/scripts/film/drill-page.tsx')).open(${JSON.stringify(id)},${JSON.stringify(pos)})})()`);
    let up = false, wait = 0;
    for (let i = 0; i < 140 && !up; i++) await sleep(200), (wait = i), (up = await g.eval<boolean>("[...document.querySelectorAll('button')].some(b=>/ready/i.test(b.innerText))"));
    await sleep(500);
    await g.shot(`${name}-0`);
    await g.eval("[...document.querySelectorAll('button')].find(b=>/ready/i.test(b.innerText))?.click()");
    let k = 0, taps = 0;
    for (let i = 0; i < 160 && k < 7; i++) {
      await sleep(40);
      if (i === 9) await g.shot(`${name}-a`);
      const did = await g.eval<string>(PLAY);
      if (did === "tap") {
        if (++taps % 9 === 4) await g.shot(`${name}-${++k}`);
      } else if (did) {
        await sleep(260), await g.shot(`${name}-${++k}`), await sleep(330);
        if (k < 6) await g.shot(`${name}-${++k}`);
      }
      if (await g.eval<boolean>(DONE)) break;
    }
    if (name === "sled" || name === "hands") {
      for (let i = 0; i < 300 && !(await g.eval<boolean>(DONE)); i++) await sleep(30), await g.eval(PLAY);
      await sleep(400), await g.shot(`${name}-9`);
    }
    console.log(name, `${(wait * 0.2).toFixed(1)} s`, up ? "up" : "NOT UP", k, "pictures");
    for (const x of g.problems()) if (!x.startsWith("warning")) console.log("  !! " + x.slice(0, 220));
  }
} catch (e) {
  console.log("STOPPED: " + (e as Error).message);
} finally {
  await b.close();
}
