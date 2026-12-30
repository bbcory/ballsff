/** A football career's first hour as a newcomer has it, one position: he always presses what looks like the main button; every new screen is photographed and its words written out.
 *  bun scripts/gameday/hour-walk.ts <walk> 1 <WR|RB|LB...> <part 1..> [seconds] [fine]     KEEP = the file the career is put away in between parts. Needs modes-server.sh. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { browser, sleep, type Page } from "./drive";
import { start } from "./modes";
const [, , pos = "WR", part = "1", secs = "320"] = process.argv.slice(2), file = process.env["KEEP"]!;
const TOP = "[...document.querySelectorAll('.rx-sheet,[role=dialog],.rx-page,.cr-story')].filter(e=>e.getClientRects().length).at(-1)??document.querySelector('main')??document.body";
const THUMBS = "(async()=>{const at=(f)=>performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes(f))??f;const [D,A,R]=await Promise.all([import(at('/src/lib/career/nfl/engine/down.ts')),import(at('/src/lib/career/nfl/engine/auto.ts')),import(at('/src/lib/games/rng.ts'))]);if(window.__thumbed)return;window.__thumbed=1;const rng=R.makeRng(9),f=D.CareerDown.prototype.step;D.CareerDown.prototype.step=function(){if(!this.sim.result)try{A.autoStep(this,0.75,rng)}catch(e){window.__oops??=String(e)}return f.call(this)}})()";
/** The field (or a card over it) is what is on top. */
const GAME = "(()=>{const e=document.elementFromPoint(innerWidth/2,innerHeight/2);const r=e?.closest('.rebuild');return !!r&&!e.closest('.rx-page,.rx-sheet,.cr-ride,.cr-story,main')&&!!r.querySelector('canvas')&&/Q[1-4]|OT/.test(r.innerText)})()";
const words = (g: Page) => g.eval<string>(`(document.elementFromPoint(innerWidth/2,innerHeight*.5)?.closest(".cr-story,.cr-ride")??(${GAME}?document.elementFromPoint(innerWidth/2,innerHeight/2).closest(".rebuild"):null)??${TOP}).innerText.replace(/\\n+/g,' | ')`).catch(() => "");
let n = 0;
const said = new Set<string>();
/** The gold button on top (the last one a finger reaches), else the first choice. */
const PRESS = `(()=>{const W=innerWidth,H=innerHeight,name=b=>(b.innerText||b.getAttribute('aria-label')||'?').trim().split('\\n')[0];
const shown=b=>!b.disabled&&b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden';
const at=(b,t=name(b))=>{const r=b.getBoundingClientRect();return t+'@'+Math.round(Math.min(W-3,Math.max(3,r.x+r.width/2)))+','+Math.round(Math.min(H-3,Math.max(3,r.y+r.height/2)))};
const ok=b=>{if(!shown(b))return false;let r=b.getBoundingClientRect();if(r.bottom<20||r.top>H-20){b.scrollIntoView({block:'center'});r=b.getBoundingClientRect()}const e=document.elementFromPoint(Math.min(W-2,Math.max(2,r.x+r.width/2)),Math.min(H-2,Math.max(2,r.y+r.height/2)));return !!e&&(b===e||b.contains(e))};
const go=(l)=>{const b=l.find(ok);if(!b)return '';return at(b)};const all=(q,r=document)=>[...r.querySelectorAll(q)];
/* A scene over everything: an answer if it asks, else a tap on it. */
const mid=[[W/2,H*.5],[W/2,H*.8],[W/2,H*.3]].map(([x,y])=>document.elementFromPoint(x,y)),story=mid.map(e=>e?.closest('.cr-story')).find(Boolean);
if(story){const a=all('.cr-answers button,footer button',story).find(ok);if(a)return 'answer: '+at(a);return 'tap the scene@'+W/2+','+Math.round(H*.6)}
const tip=go(all('button').filter(b=>/^(got it)$/i.test(b.innerText.trim())));if(tip)return tip;
const ride=go(all('.cr-ride .flex-col button').slice(0,1));if(ride)return 'phone: '+ride;
const gold=go(all('.rx-cta,.rb-cta,.jp-snap,.hm-go').filter(b=>!b.closest('nav')).reverse());if(gold)return gold;
const less=${JSON.stringify(process.argv.includes('moments'))}&&go(all('button').filter(b=>/^just the moments/i.test(b.innerText.trim())));if(less)return less;
const pick=go(all('.rx-page .rx-choice,.rx-sheet .rx-choice,.cr-ways button').filter((b,i,l)=>i===(window.__turn??0)%l.length));if(pick)return 'first choice: '+pick;
return go(all('button').filter(b=>!b.closest('nav,[role=tablist],[role=radiogroup]')&&/^(next|ok|continue|done|keep playing|see |kick off|ready|skip it|play|just the moments|go in|go on|put the phone|tap|take the|check in|sign|decide for me|run it|close|not now|later)/i.test(b.innerText.trim())))||(mid[0]?.closest('[aria-label*="Tap"]')?'tap@'+W/2+','+H/2:'')})()`;
const b = await browser();
try {
  const g = await b.page("hour", 390, 844);
  await start(g, { "bb-career-sport": "nfl" });
  await g.eval("Object.keys(localStorage).filter(k=>/tour|hint|moves$|career|coach|arcade-seen/i.test(k)&&k!=='bb-arcade').forEach(k=>localStorage.removeItem(k))");
  if (part !== "1" && existsSync(file)) {
    const [career, store] = JSON.parse(readFileSync(file, "utf8"));
    await g.go("/rebuild?at=career", 1500);
    await g.eval(`(async()=>{const o=${JSON.stringify(store)};for(const k in o)localStorage.setItem(k,o[k]);const K=await import('/src/lib/career/kit.ts'),S=await import('/src/lib/career/store.ts');const kit=await K.loadKit('nfl');const s=${JSON.stringify(career)};await S.writeCareer(s,S.cardOf(kit,s,56))})()`);
    await g.go("/rebuild/cf0", 2500);
  } else await g.go("/rebuild?at=career", 6000);
  const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(0).padStart(3);
  let last = "", same = 0, turn = 0, kicks = 0, named = false, plays = 0, gameAt = 0;
  while (Date.now() - t0 < Number(secs) * 1000) {
    const t = await words(g), key = t.replace(/\d+/g, "#").slice(0, 420), field = await g.eval<boolean>(GAME).catch(() => false);
    if (key !== last) {
      same = 0;
      last = key;
      const fresh = t.split(" | ").map((l) => l.trim()).filter((l) => l.length > 2 && !said.has(l.replace(/\d+/g, "#")));
      for (const l of fresh) said.add(l.replace(/\d+/g, "#"));
      if (fresh.join("").length > 14) {
        const id = `${String(++n).padStart(3, "0")}`;
        await g.shot(id);
        console.log(`[${id}] ${at()}s: ${fresh.join(" | ").slice(0, 900)}`);
      }
    } else same++;
    for (const x of g.problems()) if (!x.startsWith("warning")) console.log("  !! " + x.slice(0, 200));
    if (part === "1" && !named && (await g.eval("!!document.querySelector('.cr-input')").catch(() => false))) {
      (await g.tap("Got it")) || (await g.tap("Skip", true));
      await sleep(700);
      await g.eval(`(()=>{const v=['Danny','Okafor'];[...document.querySelectorAll('.cr-input')].forEach((i,k)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,v[k]??'');i.dispatchEvent(new Event('input',{bubbles:true}))});[...document.querySelectorAll('[aria-label=Position] button')].find(b=>b.innerText.trim().split('\\n')[0]==='${pos}')?.click()})()`);
      await sleep(900);
      await g.shot("named");
      if (process.argv.includes("ready")) (await g.tap("Use a ready-made player")), await sleep(900);
      named = true;
      continue;
    }
    // KICKS=1: every kick photographed as it goes.
    if (process.env.KICKS) {
      if (kicks < 8 && (await g.eval<boolean>("!!document.querySelector('[aria-label$=\"Tap to skip\"]')").catch(() => false))) {
        kicks++;
// (Every second one is skipped with a tap.)
        const skip = kicks % 2 === 0, up = "!!document.querySelector('[aria-label$=\"Tap to skip\"]')";
        for (let k = 0; k < (skip ? 2 : 14) && (await g.eval<boolean>(up)); k++) await g.shot(`kick${kicks}-${k}`), await sleep(300);
        if (skip) {
          await g.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 500 }] }), await sleep(40), await g.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          await sleep(250);
          console.log("      skipped:", !(await g.eval<boolean>(up)));
          await g.shot(`kick${kicks}-gone`);
        }
        console.log(`      ${at()}s kick ${kicks}: ${t.slice(0, 160)}`);
        continue;
      }
    }
    if (field) {
      if (!plays++) await g.eval(THUMBS).catch(() => undefined), (gameAt = Date.now());
      // (The first plays as they are; then the clock runs fast, or an hour takes an hour.)
      if (Date.now() - gameAt > 45e3) await g.eval("window.__fast=1").catch(() => undefined);
    } else if (plays) (plays = 0), await g.eval("window.__fast=0").catch(() => undefined);
    if (field && plays % 5 === 3 && Date.now() - gameAt < 60e3) await g.shot(`${String(++n).padStart(3, "0")}-field`);
    // (A page that wants several of them: another one each time.)
    const want = await g.eval<string>(`(window.__turn=/\\bTAP \\d/i.test(document.body.innerText)?${turn++}:0,${PRESS})`).catch((e) => (console.log("  ERR " + String(e).slice(0, 160)), "")), cutAt = want.lastIndexOf("@"), did = want.slice(0, Math.max(0, cutAt));
    if (did) {
      const [x, y] = want.slice(cutAt + 1).split(",").map(Number) as [number, number];
      await g.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await sleep(50);
      await g.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    if (did && same < 2) console.log(`      ${at()}s pressed: ${did.slice(0, 60)}`);
    if (!did && same === 14) {
      await g.shot(`${String(++n).padStart(3, "0")}-stuck`);
      console.log(`  ?? ${at()}s nothing gold to press for a while: ${t.slice(0, 500)}`);
      await g.eval(`(()=>{const l=[...document.querySelectorAll('button')].filter(b=>b.getClientRects().length&&!b.disabled);window.__all=l.map(b=>(b.innerText||b.getAttribute('aria-label')||'').trim().split('\\n')[0]).join(' / ')})()`);
      console.log("     buttons:", (await g.eval<string>("window.__all")).slice(0, 500));
      const top = await g.eval<string>("[[.5,.5],[.5,.85]].map(([x,y])=>{const e=document.elementFromPoint(innerWidth*x,innerHeight*y);return e?e.tagName+'.'+String(e.className).slice(0,50)+' in '+String(e.closest('[class*=cr-],[class*=rx-],[class*=gmd]')?.className).slice(0,60):'-'}).join(' || ')");
      console.log("     on top:", top);
    }
    if (same > 60) break;
    await sleep(field ? 700 : 900);
  }
  await g.shot("end");
  if (file) writeFileSync(file, await g.eval<string>("(async()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^bb-/.test(k)&&localStorage.getItem(k).length<4000)o[k]=localStorage.getItem(k)}return JSON.stringify([await (await import('/src/lib/career/store.ts')).loadCareer('nfl',0),o])})()"));
  console.log("oops:", await g.eval<string>("window.__oops??''"), "| pictures", n);
} catch (e) {
  console.log("STOPPED: " + (e as Error).message);
} finally {
  await b.close();
}
