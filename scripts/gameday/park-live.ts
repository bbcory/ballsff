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
  if (!(await press(g, "Park: 3 on 3", "[...document.querySelectorAll('h1,h2,h3')].some(e=>/^Park$/.test(e.innerText.trim()))"))) return bad("no way into Park from Gameday"), false;
  return true;
}
async function pick(g: Page) {
  const foe = opt("foe") ?? "1. Sunday Shift";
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

/** As his own career player, three on three and then five on five in the gym: is it him, does it count right, and is his career left alone? */
const CAREERS = `(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),S=await import('/src/lib/career/store.ts');const kit=await K.loadKit('nba');
  for(const [slot,pos,first,last,num,skin,style] of [[0,'C','Bo','Longball','50','#5b3a26','fade'],[1,'PG','Tiny','Rocket-Featherstone','0','#c68d62','twists']]){const t=kit.engine.tables[pos];const s=C.newCareer(kit,'nba',slot,{first,last,num,town:'Gary',origin:kit.world.origins[0].id,build:t.starters[1].build,look:{skin,head:'a',face:{},hair:{style,color:'#14100e'},beard:{style:'goatee',color:'#14100e'},shape:{},tattoos:{}},gear:{}},2026,9+slot,1);await S.writeCareer(s,S.cardOf(kit,s,57))}return true})()`;
const SAVED = `(async()=>{const S=await import('/src/lib/career/store.ts');return JSON.stringify([await S.loadCareer('nba',0),await S.loadCareer('nba',1)])})()`;
async function own(g: Page) {
  await g.eval(CAREERS);
  const careers = await g.eval<string>(SAVED);
  if (!(await open(g))) return;
  await sleep(7000);
  await shot(g, "page-him");
  if (!/Bo Longball/i.test(await g.text())) bad("his career player isn't who he is from the start");
  await g.tap("Change player", true);
  await sleep(500);
  await shot(g, "page-change");
  await g.tap("Tiny Rocket");
  await sleep(2500);
  await shot(g, "page-second");
  await g.eval(HOOK);
  const load = () => g.eval<boolean>("(async()=>{const P=await import(performance.getEntriesByType('resource').map(r=>r.name).find(u=>/athlete\\/packs\\.ts/.test(u))??'/src/components/rebuild/athlete/packs.ts');for(let i=0;i<100&&!P.has('e_stack','nba');i++)await new Promise(r=>setTimeout(r,250));return P.has('e_stack','nba')})()");
  for (const [what, words] of [["three", "1. Sunday Shift"], ["gym", "Play five on five"]] as const) {
    const n0 = await g.eval<number>("window.__park.games");
    if (!(await press(g, words, "document.querySelector('canvas.absolute, .rebuild canvas')&&window.__park.games>" + n0))) return bad(`${what}: never opened`);
    if (!(await scene(g, "nba"))) return bad(`${what}: the court never came`);
    await g.until("window.__pg.sim.n>60", 40000, 50);
    await load();
    await shot(g, `${what}-start`);
    const him = await k<{ n: string; men: number; j: string }>(g, "({n:p.manOf(0)?.pl.n,j:p.manOf(0)?.pl.j,men:p.sim.ents.length})");
    him.n === "Tiny Rocket-Featherstone" && him.men === (what === "gym" ? 10 : 6) ? ok(`${what}: he is ${him.n}, number ${him.j}, ${him.men} on the floor`) : bad(`${what}: ${JSON.stringify(him)}`);
    // Both ends of the floor at a person's speed: whose ball, where the camera is, and how much of the picture is one flat color.
    if (what === "gym")
      for (let i = 0; i < 16; i++) {
        await sleep(900);
        const at = await g.eval("(()=>{const c=window.__court,s=window.__sim,p=c?.camera?.position??c?.cam?.position;return {ball:s.offTeam,n:s.n,cam:p?[p.x,p.y,p.z].map(v=>+v.toFixed(1)):null}})()");
        await shot(g, `gym-live-${String(i).padStart(2, "0")}`);
        console.log("   ", i, JSON.stringify(at));
      }
    await g.eval("window.__fast=1");
    await g.until("window.__pg.over||window.__pg.sim.score[0]+window.__pg.sim.score[1]>9", 60000, 60);
    await g.eval("window.__fast=0");
    await sleep(900);
    await shot(g, `${what}-middle`);
    if (what === "gym" && (await g.eval("localStorage.getItem('bb-park-game')"))) bad("gym: a game that can't be carried on is kept");
    if (what === "gym") for (const x of [/TAKE IT BACK/, /CHECK/]) if (x.test(await g.text())) bad(`gym: it says ${x}`);
    if (!(await toEnd(g, 110e3))) return bad(`${what}: never ended`);
    await sleep(2600);
    await shot(g, `${what}-end`);
    console.log("  the end:", (await g.text()).replace(/\n+/g, " | ").slice(-150));
    await sleep(2500);
    await shot(g, `${what}-end-later`);
    (await g.tap("Other teams")) || (await g.tap("Back to Park"));
    await sleep(1500);
  }
  await shot(g, "page-after");
  console.log("  games:", JSON.stringify(await k(g, "K.wins")), "record:", await g.eval("localStorage.getItem('bb-park-record')"), "last:", await g.eval("localStorage.getItem('bb-park-last')"), "him:", await g.eval("localStorage.getItem('bb-park-you')"));
  (await g.eval<string>(SAVED)) === careers ? ok("both careers: not one character different") : bad("a career was changed by Park");
}

/** Only the ends: a game carried on at 20-20 (win by two), leaving it, and a whole game's end, picture by picture. */
async function ends(g: Page) {
  await g.eval(`localStorage.setItem('bb-park-game',JSON.stringify({foe:'sunday',court:'cage',seed:5,save:{v:1,n:900,score:[20,20],off:0,on:[true]}}))`);
  if (!(await open(g))) return;
  await g.eval(HOOK);
  if (!(await press(g, "Keep playing", "document.querySelector('canvas')"))) return bad("20 to 20 is not offered");
  await scene(g, "nba");
  await g.until("window.__pg&&window.__pg.sim.n>40", 40000, 30);
  await shot(g, "win-by-two");
  if (!/WIN BY TWO/.test(await g.text())) bad("20-20 and no WIN BY TWO");
  await g.eval("document.querySelector('[aria-label=Pause]')?.click()");
  await sleep(300);
  await g.tap("Leave game");
  await sleep(500);
  await shot(g, "leave-asked");
  if (!/Leave\?/.test(await g.text())) bad("Leave game doesn't ask");
  await g.tap("Leave", true);
  await sleep(1200);
  if (/Your game against/.test(await g.text())) bad("a game he left is still offered");
  for (const which of ["whole", "carried"]) {
    if (which === "carried") {
      await g.eval(`localStorage.setItem('bb-park-game',JSON.stringify({foe:'sunday',court:'shore',seed:8,save:{v:1,n:900,score:[19,12],off:0,on:[true]}}))`);
      await open(g);
      await g.eval(HOOK);
      await press(g, "Keep playing", "document.querySelector('canvas')");
      await scene(g, "nba");
      await g.until("window.__pg&&window.__pg.sim.n>5", 40000, 30);
    } else if (!(await pick(g))) return;
    // (The walk off the court is in a pack that comes in the background. A person has it long before his game is over; a race to the end doesn't.)
    const there = await g.eval<boolean>("(async()=>{const P=await import(performance.getEntriesByType('resource').map(r=>r.name).find(u=>/athlete\\/packs\\.ts/.test(u))??'/src/components/rebuild/athlete/packs.ts');for(let i=0;i<160&&!P.has('e_stack','nba');i++)await new Promise(r=>setTimeout(r,250));return P.has('e_stack','nba')})()");
    if (!there) bad("the walk-off never loaded in 40 seconds");
    if (!(await toEnd(g))) return bad("the game never ended in the time given");
    const t = Date.now();
    for (const at of [0.2, 1.3, 2.4, 3.6, 5, 6.5]) {
      await sleep(Math.max(0, at * 1000 - (Date.now() - t)));
      await shot(g, `${which}-end-${at}s`);
    }
    console.log("  the end:", (await g.text()).replace(/\n+/g, " | ").slice(-120));
    await g.tap("Other teams");
    await sleep(1000);
  }
}

const b = await browser();
try {
  const g = await b.page("park", W, H);
  await start(g, { "bb-gameday-sport": "nba" });
  if (more.includes("page")) {
    /** Only the page: never played, then after a game with a cut-off one waiting. */
    for (const [name, keep] of [["first-time", {}], ["later", { "bb-park-last": "hands", "bb-park-record": { sunday: [3, 1], hands: [0, 2] }, "bb-park-game": { foe: "hands", court: "shore", seed: 5, save: { v: 1, n: 900, score: [14, 11], off: 0, on: [true] } } }], ["no-cut-off", { "bb-park-last": "hands", "bb-park-record": { sunday: [3, 1] } }]] as const) {
      await g.eval("Object.keys(localStorage).filter(k=>/^bb-park/.test(k)).forEach(k=>localStorage.removeItem(k))");
      for (const [k, v] of Object.entries(keep)) await g.eval(`localStorage.setItem("KEY","VAL")`.replace(JSON.stringify("KEY"), JSON.stringify(k)).replace(JSON.stringify("VAL"), JSON.stringify(JSON.stringify(v))));
      await open(g);
      await sleep(900);
      await shot(g, "page-" + name);
      await g.eval("(()=>{const e=[...document.querySelectorAll(\"*\")].filter(e=>e.scrollHeight>e.clientHeight+40&&/auto|scroll/.test(getComputedStyle(e).overflowY)).at(-1);e?.scrollTo(0,99999)})()");
      await sleep(400);
      await shot(g, "page-" + name + "-bottom");
    }
  } else if (more.includes("own")) await own(g);
  else if (more.includes("ends")) await ends(g);
  else if (await open(g)) {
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
      // The app is dropped in the middle: the same score and the right ball come back.
      const fresh = await k<boolean>(g, "p.sim.score[0]+p.sim.score[1]===0");
      if (fresh) await g.eval("window.__fast=1"), await g.until("window.__pg.sim.score[0]+window.__pg.sim.score[1]>0", 40000, 50), await g.eval("window.__fast=0");
      await sleep(500);
      const held = await k<number[]>(g, "[...p.sim.score,p.sim.offTeam]");
      await g.eval("window.__thumb=0");
      await open(g);
      const offer = await g.text();
      await shot(g, "dropped");
      console.log("  dropped at", held.join("-"), "| the page offers:", offer.match(/Your game against[^\n]*/)?.[0] ?? "nothing");
      await g.eval(HOOK);
      if (!(await press(g, "Keep playing", "document.querySelector('canvas')"))) bad("a dropped game is not offered again");
      else {
        await scene(g, "nba");
        await g.until("window.__pg&&window.__pg.sim.n>5", 40000, 30);
        const now = await k<number[]>(g, "[...p.sim.score,p.sim.offTeam]");
        now.join() === held.join() ? ok(`carried on at ${now.join("-")}`) : bad(`carried on at ${now.join("-")}, not ${held.join("-")}`);
      }
      await g.eval("window.__noted=0;window.__two=setInterval(()=>{const p=window.__pg;if(!p||p.over)return;const s=Math.min(...p.sim.score)>=20,t=/WIN BY TWO/.test(document.body.innerText);if(s&&t)window.__noted=1;if(!s&&t)window.__noted=-1},300)");
      if (!(await toEnd(g))) bad("the game never ended in the time given");
      await sleep(250);
      if (/You win|You lost/.test(await g.text())) bad("the end card covers the last basket at once");
      await shot(g, "end-at-once");
      await sleep(2500);
      await shot(g, "end");
      await sleep(1800);
      await shot(g, "end-walking-off");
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
          await sleep(1500);
        }
      }
      const drawn = await g.eval<number>("document.querySelectorAll('canvas').length");
      console.log(`  canvases on the page: ${drawn}, win by two said: ${await g.eval("window.__noted")} (1 = when it should, 0 = never came up, -1 = too early)`);
      if ((await g.eval("window.__noted")) === -1) bad("WIN BY TWO before 20-20");
      console.log("  run it back: seconds to the next game", wait.join(", "), "| memory after each game", mem.join(", "), "MB");
      if (mem.length > 3 && mem.at(-1)! - mem[1]! > 12 * (mem.length - 2)) bad(`memory grows with every game: ${mem.join(", ")} MB`);
      // Back to the teams: is anything remembered?
      await g.tap("Other teams");
      await sleep(1500);
      await shot(g, "teams-after");
      const now = await g.eval<string>("JSON.stringify(Object.keys(localStorage).sort())");
      const played = await k<unknown[]>(g, "K.wins");
      console.log("  played:", JSON.stringify(played), "| new in the phone's store:", now === kept ? "nothing" : now);
      const rec = JSON.parse(await g.eval<string>("localStorage.getItem('bb-park-record')??'{}'"));
      const won = played.filter((x: any) => x[0] === 0).length;
      console.log("  record on the phone:", JSON.stringify(rec), "| won", won);
      if ((rec.sunday?.[0] ?? 0) !== won || (rec.sunday?.[1] ?? 0) !== played.length - won) bad("the record doesn't match the games played");
      if (won && !/Beaten/.test(await g.text())) bad("no win mark on the team");
      // Leaving in the middle.
      if (await pick(g)) {
        await sleep(1500);
        await g.eval("(document.querySelector('[aria-label=Pause]'))?.click()");
        await sleep(500);
        const at = await k<number>(g, "p.sim.n");
        await sleep(700);
        await shot(g, "paused");
        if ((await k<number>(g, "p.sim.n")) !== at) bad("it plays on behind the pause menu");
        await g.tap("Leave game");
        await sleep(500);
        await shot(g, "leave-asked");
        if (!/Leave\?/.test(await g.text())) bad("Leave game doesn't ask");
        const stood = await k<number>(g, "p.sim.n");
        await sleep(600);
        if ((await k<number>(g, "p.sim.n")) !== stood) bad("it plays on behind the question");
        await g.tap("Keep playing");
        await sleep(700);
        if ((await k<number>(g, "p.sim.n")) === stood) bad("Keep playing doesn't go on");
        await g.eval("document.querySelector('[aria-label=Pause]')?.click()");
        await sleep(300);
        await g.tap("Leave game");
        await sleep(300);
        await g.tap("Leave", true);
        await sleep(1200);
        if (/Your game against/.test(await g.text())) bad("a game he left is still offered");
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
