/**
 * Park through its real page, as a person has it: bun scripts/gameday/park-live.ts park 1 [size=390x844] [again=4] [foe=sunday].
 * From Gameday's basketball page: picks a team, plays with a scripted thumb, holds every check at the top to its rules, turns the phone
 * in the middle of a press, takes a call, pauses and leaves, plays to the end, looks at the end screen, runs it back and watches memory.
 * Run it once upright (390x844, the game draws itself turned) and once sideways (844x390).
 */
import { browser, sleep, type Page } from "./drive";
import { press, report, scene, start } from "./modes";
const more = process.argv.slice(4);
const opt = (k: string) => more.find((m) => m.startsWith(k + "="))?.slice(k.length + 1);
const [W, H] = (opt("size") ?? "390x844").split("x").map(Number) as [number, number];
const AGAIN = Number(opt("again") ?? 4);
const bads: string[] = [];
const bad = (s: string) => (bads.push(s), console.log("  !! " + s));
const ok = (s: string) => console.log("  ok " + s);
let n = 0;
const shot = (g: Page, what: string) => g.shot(`${String(++n).padStart(2, "0")}-${what}`);

/**
 * Hooks the game the page itself makes: a scripted thumb plays the person's man (off with __thumb=0), and every check is written down:
 * how long, who had the ball after it, whether it came after a basket, and whether a score came from a man who still had to clear it.
 */
const HOOK = `(async()=>{const at=(f)=>performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes(f))??f;const [P,T,R]=await Promise.all([import(at('/src/lib/park/game/game.ts')),import(at('/src/lib/park/game/thumbs.ts')),import(at('/src/lib/games/rng.ts'))]);
  const K=window.__park={games:0,checks:[],long:0,noCheck:0,early:0,steps:0,wins:[]};window.__thumb=1;const of=new WeakMap(),f=P.ParkGame.prototype.step;
  P.ParkGame.prototype.step=function(){let m=of.get(this);if(!m){of.set(this,m={t:new T.ParkThumb(this,R.makeRng(7),'average'),ev:0,c:-1,from:-1});K.games++}window.__pg=this;K.steps++;
    if(window.__thumb)m.t.press();const was=[...this.sim.score],clear=this.cleared,out=f.call(this),now=!!this.checking,s=this.sim;
    if(s.score[0]!==was[0]||s.score[1]!==was[1]){if(!clear)K.early++;m.from=s.score[0]!==was[0]?0:1;if(!this.over&&!now&&'checking' in P.ParkGame.prototype)K.noCheck++}
    if(now&&m.c<0)m.c=s.n;if(!now&&m.c>=0){const l=s.n-m.c;K.checks.push([l,s.offTeam,m.from]);K.long=Math.max(K.long,l);m.c=-1}
    if(this.over&&!m.done){m.done=1;K.wins.push([this.winner,...s.score])}return out}})()`;
const k = <T = any>(g: Page, js: string) => g.eval<T>(`(()=>{const p=window.__pg,K=window.__park;return ${js}})()`);

async function open(g: Page) {
  await g.go("/rebuild?at=gameday&sport=nba", 2500);
  if (!(await press(g, "Park: 3 on 3", "[...document.querySelectorAll('h1,h2,h3')].some(e=>/3 on 3/.test(e.innerText))"))) return bad("no way into Park from Gameday"), false;
  return true;
}
async function pick(g: Page) {
  const foe = opt("foe") ?? "Sunday Shift";
  if (!(await press(g, foe, "document.querySelector('canvas')"))) return bad(`${foe} can't be picked`), false;
  if (!(await scene(g, "nba"))) return bad("the court never came"), false;
  return g.until("window.__pg&&window.__pg.sim.n>30", 40000);
}
/** Buttons over one another, off the screen, or too small, right now. */
const crowd = (g: Page) =>
  g.eval<string[]>(`(()=>{const l=[...document.querySelectorAll('button')].filter(b=>b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden').map(b=>[b,b.getBoundingClientRect(),(b.getAttribute('aria-label')||b.innerText).trim().slice(0,20)]);const out=[];
    for(const [b,r,t] of l){if(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)if(b.closest('.rebuild'))out.push(t+' is off the screen');const x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);if(b.closest('.rebuild')&&h&&h!==b&&!b.contains(h)&&h.closest('button'))out.push(t+' is under '+(h.closest('button').innerText||h.closest('button').getAttribute('aria-label')))}return [...new Set(out)]})()`);
async function toEnd(g: Page, ms = 100e3) {
  await g.eval("window.__fast=1");
  const done = await g.until("window.__pg?.over", ms, 400);
  await g.eval("window.__fast=0");
  return done;
}

const b = await browser();
try {
  const g = await b.page("park", W, H);
  await start(g, { "bb-gameday-sport": "nba" });
  if ((await open(g))) {
    await shot(g, "teams");
    const list = await g.text();
    const kept = await g.eval<string>("JSON.stringify(Object.keys(localStorage).sort())");
    await g.eval(HOOK);
    if (await pick(g)) {
      await sleep(1500);
      await shot(g, "start");
      for (const x of await crowd(g)) bad(`playing: ${x}`);
      // A check after a basket: a picture in the middle of one, and the word on the big button.
      if (await g.until("window.__pg?.checking", 45000, 60)) {
        await shot(g, "check");
        const words = await g.eval<string>("[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean).join(' / ')");
        console.log("  buttons while it is checked:", words);
        const from = await k(g, "p.sim.n");
        await g.eval("window.__pg.pass(0)");
        await g.until("!window.__pg.checking", 6000, 40);
        console.log("  a tap in the check: live", (await k<number>(g, "p.sim.n")) - from, "steps later");
      } else console.log("  no check seen (this version may not have it)");
      // The phone turned while the stick is held, and turned back.
      await g.eval("window.__thumb=0");
      const before = await k(g, "[p.sim.n,...p.sim.score]");
      await g.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: W * 0.2, y: H * 0.7, id: 1 }] });
      await g.call("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: W * 0.2 + 30, y: H * 0.7, id: 1 }] });
      await g.size(H, W);
      await sleep(900);
      await shot(g, "turned");
      for (const x of await crowd(g)) bad(`turned: ${x}`);
      await g.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await sleep(300);
      // Nobody is touching it now: is he still running?
      const still = await k<number>(g, "(()=>{const s=p.seats?.[0];return s?Math.hypot(s.x,s.y):0})()");
      still > 0.05 ? bad(`turned while the stick was held: he keeps running with no thumb on it (${still.toFixed(2)})`) : ok("turned while the stick was held: he stops when the thumb is gone");
      await g.size(W, H);
      await sleep(700);
      if ((await k<number>(g, "p.sim.n")) <= before[0]) bad("the game stopped after the phone was turned");
      // A phone call: the page is hidden for five seconds and comes back.
      const hide = (v: string) => g.eval(`(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'${v}'});Object.defineProperty(document,'hidden',{configurable:true,get:()=>${v === "hidden"}});document.dispatchEvent(new Event('visibilitychange'))})()`);
      await hide("hidden");
      await sleep(600);
      const away = await k<number>(g, "p.sim.n");
      await sleep(1500);
      const paused = /Paused/.test(await g.text());
      const ran = (await k<number>(g, "p.sim.n")) - away;
      await hide("visible");
      await sleep(400);
      await shot(g, "after-a-call");
      paused && !ran ? ok("a phone call: it waits on Pause") : bad(`a phone call: no pause${ran ? ` and it ran on ${ran} steps while hidden (a real phone stops drawing then)` : ""}`);
      if (paused) await g.tap("Resume", true);
      await g.eval("window.__thumb=1");
      // To the end, and what the end says.
      if (!(await toEnd(g))) bad("the game never ended in the time given");
      await sleep(250);
      await shot(g, "end-at-once");
      await sleep(2500);
      await shot(g, "end");
      const end = await g.text();
      console.log("  the end:", end.replace(/\n+/g, " | ").slice(-260));
      if (!/you win|you won|they win|you lost|victory|defeat/i.test(end)) bad("the end doesn't say who won");
      for (const x of await crowd(g)) bad(`end: ${x}`);
      const mem: number[] = [await g.heap()];
      const wait: number[] = [];
      for (let i = 0; i < AGAIN; i++) {
        const games = await k<number>(g, "K.games");
        const t = Date.now();
        if (!(await g.tap("Run it back"))) (bad("Run it back can't be pressed"), (i = AGAIN));
        else if (!(await g.until(`window.__park.games>${games}&&window.__pg.sim.n>20`, 40000, 60))) (bad(`Run it back ${i + 1}: nothing came`), (i = AGAIN));
        else {
          wait.push(Math.round((Date.now() - t) / 100) / 10);
          if (!(await toEnd(g, 60e3))) bad(`game ${i + 2} never ended`);
          await sleep(1200);
          mem.push(await g.heap());
        }
      }
      console.log("  run it back: seconds to the next game", wait.join(", "), "| memory after each game", mem.join(", "), "MB");
      if (mem.length > 3 && mem.at(-1)! - mem[1]! > 12 * (mem.length - 2)) bad(`memory grows with every game: ${mem.join(", ")} MB`);
      // Back to the teams: is anything remembered?
      await g.tap("Other teams");
      await sleep(1500);
      await shot(g, "teams-after");
      const now = await g.eval<string>("JSON.stringify(Object.keys(localStorage).sort())");
      const played = await k<unknown[]>(g, "K.wins");
      console.log("  played:", JSON.stringify(played), "| new in the phone's store:", now === kept ? "nothing" : now);
      if (list.replace(/\s+/g, " ").slice(-600) === (await g.text()).replace(/\s+/g, " ").slice(-600)) bad(`${played.length} games played and the list of teams looks the same`);
      // Leaving in the middle.
      if (await pick(g)) {
        await sleep(1500);
        await g.eval("(document.querySelector('[aria-label=Pause]'))?.click()");
        await sleep(500);
        const at = await k<number>(g, "p.sim.n");
        await sleep(700);
        await shot(g, "paused");
        if ((await k<number>(g, "p.sim.n")) !== at) bad("it plays on behind the pause menu");
        if (!/isn't saved|throws|ends it|lose|counts|waits|kept/i.test(await g.text())) bad("Leave game doesn't say what happens to this game");
        await g.tap("Leave game");
        await sleep(1200);
        await shot(g, "left");
        if (await g.eval("!!document.querySelector('[aria-label=Pause]')")) bad("Leave game didn't leave");
      }
      const c = await k<any>(g, "({...K,checks:K.checks.length,ours:K.checks.filter(c=>c[2]===0&&c[1]!==1||c[2]===1&&c[1]!==0).length})");
      console.log("  checks:", JSON.stringify(c));
      if (c.long > 190) bad(`a check took ${(c.long / 60).toFixed(1)} s (three at the most)`);
      if (c.noCheck) bad(`${c.noCheck} baskets were not followed by a check`);
      if (c.early) bad(`${c.early} baskets by a team that still had to take it back`);
    }
  }
  await report(g, `park ${more.join(" ")}`);
} catch (e) {
  bad("the check itself stopped: " + (e as Error).message);
} finally {
  console.log(`FAULTS ${bads.length}\n` + bads.map((x) => " - " + x).join("\n"));
  await b.close();
}
