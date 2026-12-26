// Checks one mode of the real app: bun scripts/gameday/modes.ts <check> [arcade 1|0]. Needs modes-server.sh. Pictures go to $OUT.
import { browser, OUT, sleep, type Page } from "./drive";
const [what = "hoops", arc = "1", ...more] = process.argv.slice(2);
const APP = { seen: true, toured: true, sport: "nfl", teams: { nfl: 6, nba: 13 } };
export async function start(g: Page, extra: Record<string, string> = {}) {
  await g.go(`/privacy?arcade=${arc}`, 200);
  await g.eval(`(()=>{const o=${JSON.stringify({ "bb-rebuild-app": JSON.stringify(APP), "bb-hoop-prefs": JSON.stringify({ guide: true, quarter: 3 }), "bb-jumpin-prefs": JSON.stringify({ guide: true }), "bb-hoop-moves": "1", "bb-career-toured": "1", "bb-arcade": arc, ...extra })};for(const k in o)localStorage.setItem(k,o[k])})()`);
}
/** Plays basketball with the keys a desk has: the ball to the rim or an open shot, let go on time; hands up on defense. */
const HOOP_BOT = `(()=>{const k=(t,key)=>window.dispatchEvent(new KeyboardEvent(t,{key}));let hold=0,held=new Set(),n=0;const stick=(l)=>{for(const x of [...held])if(!l.includes(x)){held.delete(x);k('keyup',x)}for(const x of l)if(!held.has(x)){held.add(x);k('keydown',x)}};
window.__bot=setInterval(()=>{const s=window.__sim;if(!s||s.phase==='final')return;n++;const T=window.__team??0;const off=s.offTeam===T;const me=s.ents[window.__me];if(!me)return;const sh=me.shot;
if(hold){if(!sh||sh.rel>=0||sh.t>=sh.ideal-1){k('keyup',' ');hold=0}return}
if(s.phase==='ft'){if(off&&n%25===0){k('keydown',' ');hold=1}return}
if(off&&s.ball.state==='held'&&s.ball.holder===me.i){const r=s.peek(me);if((r.base>0.46||s.clock<240)&&n%6===0){stick([]);k('keydown',' ');hold=1;return}if(n%90===0)k('keydown','e');else if(n%70===0)k('keydown','q');stick(n%160<95?['w']:n%160<125?['a']:['d'])}
else if(!off){if(n%55===0)k('keydown',' '),k('keyup',' ');if(n%140===0)k('keydown','e');stick(n%60<20?['s']:[])}else stick([])},16)})()`;
/** Plays football: calls the first play offered, snaps, and gives the ball the thumbs of the engine's own bot; chases it on defense. */
export const BALL_BOT = `(async()=>{const M=await import('/src/lib/rebuild/play/sim.ts');let n=0,last=null;const top=(b)=>{const r=b.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!e&&(b===e||b.contains(e))};const vis=(q)=>[...document.querySelectorAll(q)].filter(b=>b.getClientRects().length&&!b.disabled&&top(b));const by=(w)=>vis('button').find(b=>b.innerText.trim().toLowerCase().startsWith(w));
const step=()=>{const s=window.__play;if(s&&!s.result&&s.phase!=='pre'&&s.phase!=='motion'&&s!==last){if(s.userDef===null){if(s.phase==='run'&&s.o.play.kind!=='run'&&!s.scramble&&s.ball.held!==s.qb.id)M.cpuCarry(s);else M.botStep(s)}else{const me=s.byId.get(s.userDef),b=s.ball;if(me){const dx=b.x-me.x,dy=b.y-me.y,d=Math.hypot(dx,dy)||1;s.moveDef(dx/d,-dy/d);if(d<2&&s.phase==='run'&&Math.random()<.05)s.lunge()}}}requestAnimationFrame(step)};requestAnimationFrame(step);
window.__plays=0;const did=(window.__did={});const pics=new Set();let held=0,rep=0;
/* The first of each kind of screen: say so and wait for its picture (six seconds at most). */
const pic=(k)=>{if(!pics.has(k)){pics.add(k);window.__want=k;held=0;return true}return false};
window.__bot=setInterval(()=>{n++;if(window.__want){if(++held>40)window.__want=null;return}
const stop=by('■ stop replay');if(stop){if(pic('replay'))return;if(++rep>14){rep=0;stop.click()}return}
if(window.__play?.result)for(const b of document.querySelectorAll('button')){const t=b.innerText.trim();if(/replay/i.test(t)){const r=b.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);(window.__rep??=[]).length<4&&window.__rep.push([t,Math.round(r.x),Math.round(r.y),e?.tagName+'.'+String(e?.className).slice(0,60)])}}
const again=by('▶ replay');if(again&&(did.replay??0)<window.__plays/6+1&&window.__lastRep!==window.__play){window.__lastRep=window.__play;did.replay=(did.replay??0)+1;return again.click()}
const press=(b)=>b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1}));
const aim=by('set aim');if(aim){if(pic('kick-'+window.__kick))return;if(n%4===0)press(aim);return}const boot=by('kick')&&vis('button').find(b=>b.innerText.trim()==='Kick');if(boot){if(n%6===0)press(boot);return}
const next=vis('.rb-cta')[0];if(next){/* (A second to look at it: Replay comes up a moment after the down ends.) */if(window.__play!==window.__cta){window.__cta=window.__play;window.__ctaN=n}if(n-window.__ctaN<5)return;window.__plays++;return next.click()}const snap=vis('.jp-snap')[0];if(snap)return snap.click();const card=vis('.jp-card');if(card.length)return card[(window.__plays+n)%Math.min(3,card.length)].click();
const fg=by('field goal'),punt=by('punt'),go=by('go for it'),on=by('onside kick');const choose=(b,k)=>{window.__kick=k;did[k]=(did[k]??0)+1;b.click()};if(on)return choose(on,'onside');if(go){if(pic('fourth'))return;const y=+(fg?.innerText.match(/(\\d+) yards/)||[])[1]||99;return y<58?choose(fg,'fg'):window.__plays%7===0||!punt?choose(go,'go'):choose(punt,'punt')}
},150)})()`;
/** A new basketball franchise on the day of his team's next game, written the way the app writes it. */
export const NBA_SAVE = `(async()=>{await import('/src/lib/rebuild/nba/wire.ts');const S=await import('/src/lib/rebuild/nba/store.ts');const N=await import('/src/lib/rebuild/nba/league.ts');const Z=await import('/src/lib/rebuild/nba/season.ts');const p=await S.loadNbaPack();const s=N.newSave(p,{slot:0,team:13,seed:7,start:'today'});for(let i=0;i<400&&!Z.userGameToday(s);i++)Z.simToNextGame(s);await S.writeNbaSave(s);return JSON.stringify({v:s.v,day:s.day,phase:s.phase,game:Z.userGameToday(s)})})()`;
/** A football one; `old` takes away what that version of a save did not have yet (as the tests do), so opening it brings it up to date. */
const NFL_SAVE = (old: number) => `(async()=>{const S=await import('/src/lib/rebuild/store.ts');const N=await import('/src/lib/rebuild/season.ts');const p=await S.loadPack();const s=N.newSave(p,6,0,7);const old=${old};if(old){s.v=old;for(const q of s.players){delete q.dk;delete q.ft;delete q.ig;if(old<=1)delete q.k}if(old<=3)for(const k of ['staff','coaches','job'])delete s[k];if(old<=2)for(const k of ['history','career','retired','scout'])delete s[k];if(old<=1){s.players=s.players.filter(q=>q.st!=='fa');for(const k of ['cap','carry','dead','picks','tx','waivers','claims','deadline'])delete s[k]}}await S.writeSave(s,'0-0');return JSON.stringify({v:s.v,week:s.week})})()`;
export async function report(g: Page, label: string) {
  const r = await g.eval(`window.__report?.()`);
  const p = g.problems();
  console.log(`== ${label}\n${JSON.stringify(r)}\n   problems: ${p.length ? p.join("\n     ") : "none"}\n   heap ${await g.heap()} MB`);
  return r;
}
/** While a football bot plays: takes the pictures it asks for, says how it goes, and stops at `end` (JS), when stuck, or after `ms`. */
async function watch(g: Page, tag: string, end: string, ms: number) {
  const t0 = Date.now();
  let was = "", since = Date.now(), told = 0;
  while (Date.now() - t0 < ms) {
    await sleep(500);
    const s = await g.eval<{ end: boolean; want: string | null; t: string }>(`({end:!!(${end}),want:window.__want??null,t:__plays+' '+JSON.stringify(__did)+' '+document.body.innerText.replace(/\\s+/g,' ').slice(-110)})`);
    if (s.want) (await g.shot(`${tag}-${s.want}`), await g.eval("window.__want=null"));
    if (s.end) return true;
    if (s.t !== was) (was = s.t), (since = Date.now());
    if (Date.now() - told > 25000) (told = Date.now()), console.log(Math.round((Date.now() - t0) / 1000) + "s", s.t);
    if (Date.now() - since > 25000) return console.log("STUCK on:", s.t, g.problems(), await g.shot(`${tag}-stuck`)), false;
  }
  return console.log("NOT FINISHED in the time given"), false;
}
/** Presses a button until something in the page answers (a page can be drawn a moment before it listens). */
export async function press(g: Page, words: string, then = "document.querySelector('canvas')", exact = false) {
  for (let i = 0; i < 12; i++) {
    if (await g.eval(`!!(${then})`)) return true;
    await g.tap(words, exact);
    if (await g.until(then, 2500)) return true;
  }
  return false;
}
/** Waits for the 3D floor or field and hooks it. */
export async function scene(g: Page, sport: "nba" | "nfl") {
  const ok = await g.until(`(window.__spy(),window.${sport === "nba" ? "__court" : "__stage"})`, 60000, 400);
  if (!ok) console.log("NO SCENE", (await g.text()).slice(0, 300), g.problems(), await g.shot("no-scene"));
  return ok;
}
const FULL = more.includes("full");
const jobs: Record<string, (b: Awaited<ReturnType<typeof browser>>) => Promise<void>> = {
  async hoops(b) {
    const g = await b.page("hoops");
    await start(g);
    await g.go("/rebuild?at=gameday&sport=nba");
    await press(g, "Tip off");
    if (!(await scene(g, "nba"))) return;
    await sleep(1500);
    await g.shot(`hoops-${arc}-start`);
    await g.eval(HOOP_BOT);
    await g.eval("window.__fast=1");
    const t0 = Date.now();
    let q = 0;
    const mem: number[] = [];
    while (Date.now() - t0 < (FULL ? 245e3 : 40e3)) {
      await sleep(FULL ? 4000 : 9000);
      const s = await g.eval<{ q: number; c: number; sc: number[]; p: string }>("({q:__sim.q,c:__sim.gclock/60|0,sc:__sim.score,p:__sim.phase})");
      if (s.q !== q || !FULL) (q = s.q), mem.push(await g.heap()), console.log(JSON.stringify(s), "heap", mem.at(-1), Math.round((Date.now() - t0) / 1000) + "s", await g.shot(`hoops-${arc}-q${q}-${s.c}`));
      if (s.p === "final") break;
    }
    await g.eval("window.__fast=0");
    await sleep(2500);
    await g.shot(`hoops-${arc}-end`);
    console.log((await g.text()).replace(/\n+/g, " | ").slice(-400));
    await report(g, `basketball against the computer, arcade ${arc}, heap ${mem}`);
    console.log(JSON.stringify(await g.eval("__moves()")));
  },

  /** The practice court's three ways and football's practice field, both sides of the ball. */
  async practice(b) {
    await Promise.all([
      (async () => {
        const g = await b.page("practice-nba");
        await start(g);
        await g.go("/rebuild?at=gameday&sport=nba", 600);
        await press(g, "Practice", undefined, true);
        if (!(await scene(g, "nba"))) return;
        for (const tab of ["Shoot", "Offense", "Defense"]) {
          await g.eval(`[...document.querySelectorAll('button')].filter(b=>b.innerText.trim()===${JSON.stringify(tab)}).at(tab0)?.click()`.replace("tab0", "0"));
          await sleep(3500);
          if (tab === "Shoot") await g.eval(HOOP_BOT);
          await sleep(4500);
          await g.shot(`practice-nba-${arc}-${tab}`);
        }
        await report(g, `practice court, arcade ${arc}`);
      })(),
      (async () => {
        const g = await b.page("practice-nfl");
        await start(g);
        await g.go("/rebuild?at=gameday&sport=nfl", 600);
        await press(g, "Practice", undefined, true);
        if (!(await scene(g, "nfl"))) return;
        await g.eval(BALL_BOT);
        await sleep(9000);
        await g.shot(`practice-nfl-${arc}-offense`);
        for (let i = 0; i < 40 && !(await g.tap("Play defense", true)); i++) await sleep(250);
        await sleep(9000);
        await g.shot(`practice-nfl-${arc}-defense`);
        await report(g, `practice field, arcade ${arc}`);
      })(),
    ]);
  },
  /** A franchise game played by hand, from a new save: every stretch of it, then booked. `old=1..4` makes it an older save first. */
  async franchise(b) {
    const old = Number(more.find((m) => m.startsWith("old="))?.slice(4) ?? 0);
    const only = more.find((m) => m === "nba" || m === "nfl");
    const tag = `${arc}${old ? "-old" + old : ""}`;
    await Promise.all([
      only !== "nfl" && (async () => {
        const g = await b.page("franchise-nba");
        await start(g);
        const made = await g.eval<string>(NBA_SAVE);
        const me = JSON.parse(made).game?.h === 13 ? 0 : 1;
        console.log("nba save", made);
        await g.go("/rebuild/n0?tab=hub", 1500);
        await g.shot(`fr-nba-${tag}-home`);
        await g.go("/rebuild/n0?tab=hub&call=jump", 1200);
        await g.eval(HOOP_BOT);
        let floors = 0;
        const t0 = Date.now();
        while (Date.now() - t0 < 200e3) {
          if (await g.tap("Take the floor")) {
            floors++;
            if (floors === 1 && !(await scene(g, "nba"))) return;
            // (Away from home he is the second team.)
            await g.eval(`window.__team=${me}`);
            await sleep(2500);
            await g.shot(`fr-nba-${tag}-floor${floors}`);
            await g.eval("window.__fast=1");
          }
          if (floors && (await g.eval("[...document.querySelectorAll('button.bg-primary')].some(b=>b.innerText.trim()==='Box score')"))) break;
          await sleep(1000);
          if (!(FULL || floors < 2)) break;
        }
        await g.eval("window.__fast=0");
        await g.shot(`fr-nba-${tag}-final`);
        await report(g, `franchise basketball by hand, ${floors} stretches, ${tag}`);
        await g.eval("[...document.querySelectorAll('button.bg-primary')].find(b=>b.innerText.trim()==='Box score')?.click()");
        await sleep(1500);
        await g.shot(`fr-nba-${tag}-box`);
        console.log("booked:", await g.eval(`(async()=>{const S=await import('/src/lib/rebuild/nba/store.ts');const s=await S.loadNbaSave(0);return JSON.stringify(s.games.filter(g=>(g.h===s.team||g.a===s.team)&&g.hs!==undefined).at(-1))})()`), g.problems());
        await g.go("/rebuild/n0?tab=hub&watch=live", 2500);
        await g.shot(`fr-nba-${tag}-watch`);
        console.log("watched:", (await g.text()).replace(/\n+/g, " | ").slice(0, 160), g.problems());
      })(),
      only !== "nba" && (async () => {
        const g = await b.page("franchise-nfl");
        await start(g);
        console.log("nfl save", await g.eval(NFL_SAVE(old)));
        await g.go("/rebuild/0?tab=hub", 1500);
        await g.shot(`fr-nfl-${tag}-home`);
        console.log("after opening: version", await g.eval(`(async()=>{const S=await import('/src/lib/rebuild/store.ts');return (await S.loadSave(0)).v})()`));
        await g.go("/rebuild/0?tab=hub&call=jump", 1200);
        if (!(await scene(g, "nfl"))) return;
        await g.eval(BALL_BOT);
        await sleep(1500);
        await g.shot(`fr-nfl-${tag}-start`);
        await g.eval("window.__fast=1");
        const ended = await watch(g, `fr-nfl-${tag}`, "[...document.querySelectorAll('button.bg-primary')].some(b=>b.innerText.trim()==='Box score')", FULL ? 230e3 : 25e3);
        if (ended) console.log("the final screen came up", await g.eval("JSON.stringify([__did,window.__rep??'no replay button seen'])"));
        await g.eval("window.__fast=0");
        await sleep(1000);
        await g.shot(`fr-nfl-${tag}-end`);
        await report(g, `franchise football by hand, ${await g.eval("__plays")} plays, ${tag}`);
        await g.go("/rebuild/0?tab=hub", 1500);
        await g.shot(`fr-nfl-${tag}-after`);
        console.log("booked:", await g.eval(`(async()=>{const S=await import('/src/lib/rebuild/store.ts');const s=await S.loadSave(0);return JSON.stringify(s.schedule.filter(g=>(g.h===s.team||g.a===s.team)&&g.hs!=null).at(-1))})()`), g.problems());
      })(),
    ]);
  },
  /** Two pages, two people, one game: online or ranked, over the pretend backend. online [nba|nfl] [ranked|casual|friend] */
  async online(b) {
    const sport = (more.find((m) => m === "nfl") ?? "nba") as "nba" | "nfl";
    const mode = more.find((m) => m === "ranked" || m === "friend") ?? "casual";
    const [a, s] = [await b.page("cory"), await b.page("sam")];
    await start(a, { "bb-gameday-mode": mode });
    await a.eval("localStorage.removeItem('fake-gameday')");
    // ms=75 lost=0.02: a rough line (mock.ts).
    const num = (k: string) => Number(more.find((m) => m.startsWith(k + "="))?.split("=")[1] ?? 0);
    await a.eval(num("ms") || num("lost") ? `localStorage.setItem('fake-line',JSON.stringify({ms:${num("ms")},lost:${num("lost")},match:${num("match")}}))` : "localStorage.removeItem('fake-line')");
    const two = [a, s] as const;
    await Promise.all(two.map((g) => g.go(`/rebuild?at=gameday&sport=${sport}&as=${g.name}`, 1500)));
    if (mode === "friend") {
      await a.go(`/rebuild?at=gameday&sport=${sport}&friend=true&as=cory`, 1000);
      await a.tap("Get a code");
      await a.until("JSON.parse(localStorage.getItem('fake-gameday')||'{}').matches?.length", 8000);
      const code = await a.eval<string>("JSON.parse(localStorage.getItem('fake-gameday')).matches.at(-1).code");
      await s.go(`/rebuild/online?code=${code}&as=sam`, 1500);
      const team = sport === "nba" ? "Celtics" : "Eagles";
      await press(s, "Join", `document.body.innerText.includes('${team}')`, true);
      console.log("code", code, "asked for a team, picked:", await s.eval(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim().startsWith('${team}'));b?.click();return b?.innerText.replace(/\\s+/g,' ')??null})()`));
    } else for (const g of two)
        for (let i = 0; i < 10 && !(await g.eval("!!document.querySelector('.rx-full')")); i++) {
          await g.eval(`[...document.querySelectorAll('button.rx-cta')].find(b=>/^(find a|play a)/i.test(b.innerText.trim()))?.click()`);
          await sleep(700);
        }
    const world = "JSON.parse(localStorage.getItem('fake-gameday')||'{}').matches?.at(-1)";
    if (!(await a.until(`${world}?.status==='active'`, 25000))) return void console.log("never paired", await a.eval(`JSON.stringify(${world})`), (await a.text()).slice(-200), await a.shot("online-unpaired"), await s.shot("online-unpaired-s"));
    const m = await a.eval<any>(world);
    console.log("paired", m.sport, m.mode, m.host, m.guest);
    // `late`: basketball picked up from a save with 40 seconds left, as a closed app does it, so the end comes in good time.
    if (more.includes("late")) for (const g of two) await g.eval(`localStorage.setItem('bb-hoop-match-${m.id}',JSON.stringify({n:9000,start:{q:4,left:40,score:[50,49],fouls:[2,3],pf:[[],[]],energy:[[],[]],off:0},box:[[],[]]}))`);
    const up = await Promise.all(two.map((g) => scene(g, sport)));
    if (!up.every(Boolean)) return;
    // Football's own down, on the phone that runs it: what it is doing if the screens stand still.
    if (sport === "nfl") for (const g of two) await g.eval(`import('/src/lib/rebuild/play/sim.ts').then(({PlaySim})=>{const f=PlaySim.prototype.step,n=PlaySim.prototype.snap;window.__steps=0;window.__log=[];PlaySim.prototype.step=function(...a){window.__real=this;__steps++;return f.apply(this,a)};PlaySim.prototype.snap=function(...a){const w=this.phase;const r=n.apply(this,a);__log.push([Math.round(performance.now()),'snap',w,this.phase]);if(w==='pre'&&this.phase!=='pre')(window.__snaps??=[]).push(Math.round(performance.now()/100)/10);return r}})`);
    for (const g of two) await g.eval(`window.__team=${m.host === g.name ? 0 : 1}`), await g.eval(sport === "nba" ? HOOP_BOT : BALL_BOT);
    const t0 = Date.now();
    let n = 0;
    while (Date.now() - t0 < (FULL ? num("secs") * 1000 || 240e3 : 40e3)) {
      await sleep(FULL ? 20000 : 9000);
      const st = await a.eval<any>(world);
      await Promise.all(two.map((g) => g.shot(`online-${sport}-${mode}-${arc}-${String(n).padStart(2, "0")}-${g.name}`)));
      n++;
      const at = await Promise.all(two.map((g) => g.eval(sport === "nba" ? "JSON.stringify([__sim.q,__sim.gclock/60|0,__sim.score])" : "document.body.innerText.replace(/\\n+/g,' ').slice(-120)")));
      console.log(Math.round((Date.now() - t0) / 1000) + "s", st.status, at.join("  <>  "));
      if (sport === "nfl") for (const g of two) console.log("     ", g.name, await g.eval("(()=>{const r=window.__real,v=window.__play;return JSON.stringify({steps:__steps,real:r&&{phase:r.phase,t:+r.t.toFixed(2),tick:r.tick,hang:r.hang,hangAt:r.hangAt,held:r.ball.held,qb:r.qb.id,runner:r.runner?.id,res:!!r.result,pose:r.ents.filter(e=>e.pose!=='set').length},view:v&&{phase:v.phase,tick:v.tick,t:v.t},log:__log.slice(-4)})})()"));
      if (st.status !== "active") break;
    }
    await sleep(2500);
    await Promise.all(two.map((g) => g.shot(`online-${sport}-${mode}-${arc}-end-${g.name}`)));
    const e = await a.eval<any>(world);
    console.log("ended", e.status, e.why, e.score, "winner", e.winner, "moves", JSON.stringify(e.moves), "| screens:", (await a.text()).slice(-140).replace(/\n+/g, " "), "||", (await s.text()).slice(-140).replace(/\n+/g, " "));
    if (sport === "nfl") console.log("seconds from snap to snap:", await a.eval("JSON.stringify((window.__snaps??[]).slice(1).map((x,i)=>Math.round(x-__snaps[i])))"), "| downs seen, near and far:", await a.eval("__s.events.snap??0"), await s.eval("__s.events.snap??0"));
    for (const g of two) console.log(g.name, "sent", await g.eval("JSON.stringify(window.__sent??{})"), "lost", await g.eval("JSON.stringify(window.__lost??{})"));
    for (const g of two) await report(g, `online ${sport} ${mode}, ${g.name}, arcade ${arc}`);
  },

  /**
   * Career in the real app, from a career made the way the app makes one: his pages, the look editor, a scene, a drill and a
   * game. career [nba|nfl] [pos=QB] [old] [moments|full]: `old` = a career from before the new faces (fewer parts to his look).
   */
  async career(b) {
    const sport = (more.find((m) => m === "nfl") ?? "nba") as "nba" | "nfl";
    const pos = more.find((m) => m.startsWith("pos="))?.slice(4) ?? (sport === "nba" ? "SG" : "WR");
    const old = more.includes("old");
    const tag = `career-${sport}-${pos}-${arc}${old ? "-old" : ""}`;
    const g = await b.page("career", 390, 844);
    await start(g, { "bb-career-sport": sport });
    console.log("made", await g.eval(`(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),M=await import('/src/lib/career/math.ts'),P=await import('/src/lib/career/pie.ts'),S=await import('/src/lib/career/store.ts');
      const kit=await K.loadKit('${sport}');const t=kit.engine.tables['${pos}'];const pie=${old}?undefined:P.pieOf(t,t.pies.sets.skill[0],t.pies.sets.body.at(-1));const build=M.settle(t,M.blankBuild(t,undefined,pie));
      const look=${old}?{skin:'#8d5524',head:'oval',face:{},hair:{style:'fade',color:'#14100e'},beard:{style:'none',color:'#14100e'},shape:{},tattoos:{}}:{skin:'#8d5a3c',head:'a',face:{},hair:{style:'short',color:'#15110f'},beard:{style:'goatee',color:'#15110f'},shape:{},tattoos:{}};
      const s=C.newCareer(kit,'${sport}',0,{first:'Jay',last:'Rivers',num:'7',town:'Akron',origin:kit.world.origins[0].id,build,look,gear:${old}?{}:{home:{}}},2026,7,1);if(${old})delete s.player.pie;await S.writeCareer(s,S.cardOf(kit,s,C.ovrOf(kit,s.player)));return JSON.stringify({v:s.v,todos:kit.world.now(s.world,s.player).todos.map(t=>t.kind+':'+t.id)})})()`));
    const slot = sport === "nba" ? "cb0" : "cf0";
    await g.go("/rebuild?at=career", 1500);
    await sleep(2500);
    await g.eval("__spy()");
    await g.shot(`${tag}-1front`);
    await g.go(`/rebuild/${slot}`, 1500);
    await g.eval("__spy()");
    await sleep(3000);
    await g.shot(`${tag}-2home`);
    console.log("home:", (await g.text()).replace(/\n+/g, " | ").slice(0, 220), g.problems().filter((x) => !x.startsWith("warning")));
    if (await g.css(".cr-ping")) (await sleep(2500), await g.shot(`${tag}-3scene`));
    for (let i = 0; i < 40 && (await g.eval("!!document.querySelector('.cr-story')")); i++) {
      (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption"));
      await sleep(300);
    }
    await g.go(`/rebuild/${slot}?view=player`, 2500);
    await g.eval("__spy()");
    await sleep(1500);
    await g.shot(`${tag}-4player`);
    if (await g.tap("Look and gear")) (await sleep(3500), await g.eval("__spy()"), await g.shot(`${tag}-5look`));
    const v = await g.eval(`(()=>{const v=window.__view;if(!v)return 'no view seen';const r=v.rig;const l=[];v.scene?.traverse?.(o=>o.isSkinnedMesh&&l.push([o.visible,o.geometry.getAttribute('position').count]));return JSON.stringify({arcade:v.arcade,skinned:l})})()`).catch(String);
    console.log("in the menus:", v, g.problems().filter((x) => !x.startsWith("warning")));
    // The drill and the game, by what the season has for him next.
    await g.size(844, 390);
    for (const kind of ["drill", "game"] as const) {
      const got = await g.eval<string>(`(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),S=await import('/src/lib/career/store.ts');const kit=await K.loadKit('${sport}');let s=await S.loadCareer('${sport}',0);
        for(let i=0;i<60;i++){while(s.story.queue[0])s=C.reply(kit,s,s.story.queue[0].id,s.story.queue[0].choices?.[0]?.id);const t=kit.world.now(s.world,s.player).todos;const i0=t.findIndex(x=>'${kind}'==='drill'?(x.kind==='drill'||x.kind==='combine'):x.kind==='game');if(i0===0||(i0>0&&i0<3))break;const n=t[0];if(!n)return 'nothing left';s=n.kind==='game'?C.simGame(kit,s,n.id).save:C.act(kit,s,n.id,{...(n.options?.[0]?{option:n.options.find(o=>!o.locked).id}:{}),...(n.kind==='drill'||n.kind==='combine'?{score:60}:{})}).save}
        await S.writeCareer(s,S.cardOf(kit,s,70));const t=kit.world.now(s.world,s.player).todos;const f=t.find(x=>'${kind}'==='drill'?(x.kind==='drill'||x.kind==='combine'):x.kind==='game');return f?f.title:'none'})()`);
      await g.go(`/rebuild/${slot}`, 1800);
      const open = "document.querySelector('.rx-page')";
      if (!(await press(g, got, open))) await press(g, kind === "game" ? "Play" : "Start", open);
      await sleep(500);
      if (kind === "drill") await press(g, "Start", "!document.querySelector('.rx-page')", true);
      else await press(g, more.includes("full") ? "Play the game" : "moments", "!document.querySelector('.rx-page')");
      await sleep(2500);
      // Football's game says how it is played first; its button is further down the card. (Its drills have no 3D men.)
      if (sport === "nfl" && kind === "game") for (let i = 0; i < 8 && !(await g.eval("!!document.querySelector('canvas.block')||!!document.querySelector('.jp-snap')")); i++) await g.css(".rb-cta"), await sleep(700);
      const ok = sport === "nba" || kind === "game" ? await scene(g, sport) : true;
      console.log(kind, got, "scene", ok);
      await g.shot(`${tag}-${kind}-a`);
      for (let i = 0; i < 4; i++) (await g.tap("Start", true)) || (await g.tap("Play on")) || (await g.tap("Tip")) || (await g.tap("Let's go")), await sleep(400);
      await g.eval(sport === "nba" ? HOOP_BOT : BALL_BOT);
      await sleep(5000);
      await g.shot(`${tag}-${kind}-b`);
      if (ok) await g.eval("window.__fast=1");
      const t0 = Date.now();
      while (Date.now() - t0 < (kind === "game" && more.includes("full") ? 15 * 60e3 : 22e3)) {
        await sleep(1500);
        const t = await g.text();
        if (/continue|back to|done/i.test(t.slice(-200)) && (await g.eval("!!document.querySelector('.cr-grade')"))) break;
        (await g.css(".rb-cta")) || (await g.tap("Next")) || (await g.tap("Take the floor")) || (await g.tap("Check in")) || (await g.tap("Keep playing")) || (await g.tap("See your night"));
      }
      await g.eval("window.__fast=0");
      await g.shot(`${tag}-${kind}-c`);
      console.log("  ends with:", (await g.text()).replace(/\n+/g, " | ").slice(-200));
      await report(g, `career ${sport} ${pos} ${kind}, arcade ${arc}${old ? ", an old save" : ""}`);
    }
  },

  /**
   * Career basketball's minutes: the card before a game, and every time he sits. bench [hs|college|pro] [pos=SG] [weak]: `weak` = a player
   * with little to his name, so he comes off the bench. Pictures of each scene as it starts, half way, as he gets up and at the table.
   */
  async bench(b) {
    const stage = more.find((m) => m === "hs" || m === "pro") ?? "college";
    const pos = more.find((m) => m.startsWith("pos="))?.slice(4) ?? "SG";
    const tag = `bench-${stage}-${pos}-${arc}${more.includes("weak") ? "-weak" : ""}`;
    const g = await b.page("bench", 390, 844);
    await start(g, { "bb-career-sport": "nba" });
    const title = await g.eval<string>(`(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),M=await import('/src/lib/career/math.ts'),P=await import('/src/lib/career/pie.ts'),S=await import('/src/lib/career/store.ts');
      const kit=await K.loadKit('nba');const t=kit.engine.tables['${pos}'];const pie=P.pieOf(t,t.pies.sets.skill[0],t.pies.sets.body.at(-1));const build=M.settle(t,M.blankBuild(t,undefined,pie));
      const look={skin:'#8d5a3c',head:'a',face:{},hair:{style:'short',color:'#15110f'},beard:{style:'goatee',color:'#15110f'},shape:{},tattoos:{}};
      let s=C.newCareer(kit,'nba',0,{first:'Jay',last:'Rivers',num:'7',town:'Akron',origin:kit.world.origins[0].id,build,look,gear:{home:{}}},2026,7,1);
      const earn={earn:${arc === "1"}};
      if(${more.includes("tall")})s.player.body={...s.player.body,ht:86};
      for(let i=0;i<900;i++){while(s.story.queue[0])s=C.reply(kit,s,s.story.queue[0].id,s.story.queue[0].choices?.[0]?.id);const w=kit.world.now(s.world,s.player);const n=w.todos[0];if(!n)return 'nothing left';
        if(w.stage==='${stage}'&&n.kind==='game')break;
        s=n.kind==='game'?C.simGame(kit,s,n.id,earn).save:C.act(kit,s,n.id,{...(n.options?.[0]?{option:(n.options.find(o=>o.id==='declare')??n.options.find(o=>!o.locked)).id}:{}),...(n.kind==='drill'||n.kind==='combine'?{score:60}:{})}).save;
        if(!${more.includes("weak")})for(let m=0;s.player.points>=1&&m<20;m++){const k=Object.keys(s.player.now)[m%Object.keys(s.player.now).length];s={...s,player:M.place(s.player,k)}}}
      if(${more.includes("old")}){delete s.player.pie;delete s.world.mins;s.player.look={skin:'#8d5524',head:'oval',face:{},hair:{style:'fade',color:'#14100e'},beard:{style:'none',color:'#14100e'},shape:{},tattoos:{}};s.player.gear={}}
      await S.writeCareer(s,S.cardOf(kit,s,70));return kit.world.now(s.world,s.player).todos[0].title})()`);
    await g.go("/rebuild/cb0", 1800);
    await g.eval("__spy()");
    // (The first-time tour lies over it.)
    for (let i = 0; i < 12 && !(await g.eval("!!document.querySelector('.rx-page')")); i++) (await g.tap("Got it")) || (await g.tap("Next", true)) || (await g.css(".cr-next .rx-cta")), await sleep(700);
    console.log("next:", title);
    await sleep(700);
    await g.shot(`${tag}-card`);
    console.log("before the game:", (await g.text()).replace(/\n+/g, " | ").slice(0, 700));
    await g.size(844, 390);
    await press(g, "Play the game", "!document.querySelector('.rx-page')");
    if (!(await scene(g, "nba"))) return;
    await g.eval(HOOP_BOT);
    // Slow again the moment he sits, so the scene is seen as it is.
    await g.eval(`window.__sat=false;setInterval(()=>{const on=!!document.querySelector('[aria-label="On the bench"]');const cut=!!document.querySelector('[aria-label$="Tap to go on."]');if((on||cut)&&!window.__sat){window.__fast=0;__court.quality=0;if(cut)window.__cut=(window.__cut||0)+(window.__isCut?0:1)}window.__sat=on;window.__isCut=cut;const w=!on&&!cut&&/checking in for you at the next whistle/.test(document.body.innerText);if(w&&!window.__wait)window.__fast=0;window.__wait=w},30)`);
    let sits = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 200e3) {
      if (await g.eval("window.__sat")) {
        sits++;
        await sleep(1200);
        const d = await g.eval("(()=>{const f=[];let n=0,l=performance.now();return new Promise(r=>{const t=x=>{f.push(x-l);l=x;++n<40?requestAnimationFrame(t):r(Math.round(f.reduce((a,b)=>a+b)/f.length))};requestAnimationFrame(t)})})()").catch(String);
        await g.shot(`${tag}-${sits}a`);
        // seat: only this, with the words hidden: is there a seat under him, and is he on it?
        if (more.includes("seat")) {
          await g.eval(`(()=>{const C=__court.constructor.prototype,f=C.before;C.before=function(shot,kits,dt,cam,cut){const i=window.__sim.ents.findIndex(e=>/^me/.test(e.pl.id));const p=i<0?null:this.spot(i);if(p){const d=p[2]>47?1:-1;cam={...cam,at:[p[0]-3.5+(window.__k||0)*2.5,2.2,p[2]-d*8],look:[p[0]+0.8,2.2,p[2]]}}return f.call(this,shot,kits,dt,cam,cut)};const st=document.createElement('style');st.textContent='[aria-label="On the bench"]{opacity:0!important}';document.head.append(st)})()`);
          for (let k = 0; k < 4; k++) await g.eval(`window.__k=${k}`), await sleep(250), await g.shot(`${tag}-seat${k}`);
          console.log("seat:", await g.eval("(()=>{const e=__sim.ents.find(e=>/^me/.test(e.pl.id));return e?e.pl.n+' '+e.pl.ht+' in':'not among the ten'})()"));
          break;
        }
        // The second time, from the side and close: is he on the seat, are his feet flat.
        if (sits === 2) {
          await g.eval(`(()=>{const C=__court.constructor.prototype,f=C.before;C.before=function(shot,kits,dt,cam,cut){const i=window.__sim.ents.findIndex(e=>/^me/.test(e.pl.id));const p=i<0?null:this.spot(i);if(p){const d=p[2]>47?1:-1;cam={...cam,at:[p[0]-4,3.2,p[2]-d*11],look:[p[0]+0.3,3,p[2]]}}return f.call(this,shot,kits,dt,cam,cut)}})()`);
          for (let k = 0; k < 22; k++) await g.shot(`${tag}-side${String(k).padStart(2, "0")}`), await sleep(330);
        }
        for (const k of ["b", "c", "d", "e"]) await sleep(2300), await g.shot(`${tag}-${sits}${k}`);
        await g.until("[...document.querySelectorAll('button')].some(b=>/^(Check in|See your night)/.test(b.innerText.trim()))", 9000);
        await sleep(500);
        console.log(`sat ${sits}, ${d} ms a picture:`, (await g.text()).replace(/\n+/g, " | ").slice(0, 620), await g.shot(`${tag}-${sits}z`));
        if (sits >= (FULL ? 9 : 2)) break;
      }
      // His man at the table while play goes on: the picture the player has, and where in it the man is.
      if (await g.eval("window.__wait")) {
        for (let k = 0; k < 6 && (await g.eval("window.__wait")); k++) {
          const at = await g.eval<string>(`(()=>{const c=__court,r=c.guestRig?.rig;if(!r)return 'nobody drawn';const p=r.root.position,v=c.tmp.clone().set(p.x,p.y+3.5,p.z).project(c.cam);const x=Math.round((v.x*.5+.5)*100),y=Math.round((-v.y*.5+.5)*100);return c.guest.pl.n+' at '+[p.x,p.z].map(n=>n.toFixed(1))+', in the picture '+x+'% across, '+y+'% down'+(v.z>1||x<0||x>100||y<0||y>100?' (OUT OF IT)':'')})()`);
          console.log("waiting:", at, await g.shot(`${tag}-wait${sits}-${k}`).then((x) => x.split("/").at(-1)));
          await sleep(900);
        }
        await g.eval("if(!window.__sat&&!window.__isCut)window.__fast=1");
        await g.until("!window.__wait", 20000, 200);
        continue;
      }
      if (await g.eval("window.__isCut")) {
        const n = await g.eval<number>("window.__cut");
        const w = (await g.eval<string>(`document.querySelector('[aria-label$="Tap to go on."]')?.getAttribute('aria-label')`)) ?? "";
        for (let k = 0; k < 9 && (await g.eval("window.__isCut")); k++) await g.shot(`${tag}-cut${n}-${k}`), await sleep(300);
        console.log("cut:", w);
        // (The bench may have begun meanwhile: that is seen at its own speed.)
        await g.eval("if(!window.__sat&&!window.__isCut)window.__fast=1");
        continue;
      }
      const went = (await g.tap("Check in")) || (await g.tap("Take the floor")) || (await g.tap("Keep playing")) || (await g.tap("See your night"));
      if (went) (await sleep(1500), sits < 2 && (await g.shot(`${tag}-in${sits}`)), await g.eval("window.__fast=1"));
      if (await g.eval("/Your grade/.test(document.body.innerText)")) break;
      await sleep(700);
    }
    await g.eval("window.__fast=0");
    await g.shot(`${tag}-end`);
    console.log("ends with:", (await g.text()).replace(/\n+/g, " | ").slice(-420));
    if (await g.tap("Continue")) await sleep(2500), await g.shot(`${tag}-after`), console.log("after:", (await g.text()).replace(/\n+/g, " | ").slice(0, 500));
    await report(g, `career basketball from the bench, ${stage} ${pos}, arcade ${arc}, sat ${sits} times`);
  },

  /**
   * A new player the quick way, as somebody who has never seen it: position, style, name, his first days and his first game to the end,
   * with an old career beside him. quick 1 [nfl|nba] [pos=WR] [full]. Every screen is read for what doesn't fit, codes and blanks.
   */
  async quick(b) {
    const sport = more.includes("nfl") ? "nfl" : "nba";
    const pos = more.find((m) => m.startsWith("pos="))?.slice(4) ?? (sport === "nba" ? "PG" : "WR");
    const g = await b.page("quick", 390, 844);
    await start(g, { "bb-career-sport": sport });
    await g.eval("Object.keys(localStorage).filter(k=>/tour|hint|moves$/i.test(k)).forEach(k=>localStorage.removeItem(k))");
    let n = 0;
    const seen = new Set<string>();
    const look = async (what: string) => {
      const file = `quick-${sport}-${String(++n).padStart(2, "0")}-${what}`;
      await g.shot(file);
      const bad = await g.eval<string[]>(`(()=>{const out=[];const W=innerWidth;const vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&+c.opacity>.05};
        if(document.documentElement.scrollWidth>W+1)out.push('page wider than the screen by '+(document.documentElement.scrollWidth-W));
        for(const e of document.querySelectorAll('body *')){if(!vis(e))continue;const own=[...e.childNodes].filter(x=>x.nodeType===3).map(x=>x.data).join(' ').trim();if(!own)continue;const r=e.getBoundingClientRect();
          if(/undefined|NaN|\\[object|null\\b|\\b(sig|two)\\.[a-z]+/.test(own))out.push('code or blank: '+own.slice(0,60));
          if((e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflowX!=='visible'&&e.clientWidth>0)||r.right>W+2&&r.left<W&&!e.closest('[class*=scroll],[role=tablist],.cr-mk-styles'))out.push('cut off: '+own.slice(0,60));
          if(parseFloat(getComputedStyle(e).fontSize)<11)out.push('tiny ('+getComputedStyle(e).fontSize+'): '+own.slice(0,40))}
        for(const e of document.querySelectorAll('button')){if(!vis(e)||e.disabled)continue;const r=e.getBoundingClientRect();if((r.width<36||r.height<36)&&r.top<innerHeight)out.push('small button '+Math.round(r.width)+'x'+Math.round(r.height)+': '+(e.getAttribute('aria-label')||e.innerText).slice(0,40))}
        return [...new Set(out)].slice(0,12)})()`);
      const fresh = bad.filter((x) => !seen.has(x) && seen.add(x));
      console.log(`[${n}] ${what}: ${(await g.text()).replace(/\n+/g, " | ").slice(0, 420)}`);
      for (const x of [...fresh, ...g.problems().filter((x) => !x.startsWith("warning"))]) console.log("     !! " + x);
    };
    const stop = async (what: string) => (await look("STUCK-" + what), console.log(`STUCK: ${what}`));
    const type = (label: string, v: string) => g.eval<boolean>(`(()=>{const l=[...document.querySelectorAll('label')].find(l=>l.innerText.trim().startsWith(${JSON.stringify(label)}));const i=l?.querySelector('input');if(!i)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(v)});i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
    // An old career first, in the second spot: from before the new faces, the pies and earned minutes.
    console.log("old career:", await g.eval(`(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),M=await import('/src/lib/career/math.ts'),S=await import('/src/lib/career/store.ts');
      const kit=await K.loadKit('${sport}');const t=kit.engine.tables['${pos}'];const build=M.settle(t,M.blankBuild(t,undefined,undefined));
      let s=C.newCareer(kit,'${sport}',1,{first:'Old',last:'Timer',num:'12',town:'Gary',origin:kit.world.origins[0].id,build,look:{skin:'#8d5524',head:'oval',face:{},hair:{style:'fade',color:'#14100e'},beard:{style:'none',color:'#14100e'},shape:{},tattoos:{}},gear:{}},2026,9,1);delete s.player.pie;delete s.player.sig;
      for(let i=0;i<14;i++){while(s.story.queue[0])s=C.reply(kit,s,s.story.queue[0].id,s.story.queue[0].choices?.[0]?.id);const n=kit.world.now(s.world,s.player).todos[0];if(!n)break;s=n.kind==='game'?C.simGame(kit,s,n.id).save:C.act(kit,s,n.id,{...(n.options?.[0]?{option:n.options.find(o=>!o.locked).id}:{}),...(n.kind==='drill'||n.kind==='combine'?{score:60}:{})}).save}
      await S.writeCareer(s,S.cardOf(kit,s,C.ovrOf(kit,s.player)));return kit.world.now(s.world,s.player).when})()`));
    await g.go("/rebuild?at=career", 3000);
    await look("careers");
    if (!(await press(g, "New career", "document.querySelector('.cr-posgrid')")) && !(await press(g, "Make", "document.querySelector('.cr-posgrid')"))) return stop("no way to a new career");
    await look("position");
    // Every position's first page: does any of them not fit?
    const all = await g.eval<string[]>("[...document.querySelectorAll('.cr-posgrid button b')].map(b=>b.innerText)");
    for (const p of [...(more.includes("full") ? [] : all.filter((x) => x !== pos)), pos]) {
      await g.eval(`[...document.querySelectorAll('.cr-posgrid button')].find(b=>b.querySelector('b').innerText===${JSON.stringify(p)}).click()`);
      if (!(await g.until("document.querySelector('[role=radio]')", 8000))) return stop(`${p} never opened`);
      await sleep(p === pos ? 2500 : 900);
      await look(`style-${p}`);
      if (p !== pos) await g.css(".rx-page header button, .rx-page [aria-label=Back]"), await g.until("document.querySelector('.cr-posgrid')", 6000);
    }
    // The second style, so it isn't only the one already picked.
    await g.css("[role=radio]", 1);
    await sleep(900);
    await look("style-second");
    if (!(await g.css(".rx-page .rx-cta"))) return stop("no way on from the style");
    if (!(await g.until("document.querySelector('.cr-input')", 8000))) return stop("the name never came");
    await sleep(1500);
    await look("name-empty");
    console.log("start with no name can be pressed:", await g.eval("[...document.querySelectorAll('.rx-cta')].some(b=>/start/i.test(b.innerText)&&!b.disabled)"));
    await type("First", "Marcus-Anthony");
    await type("Last", "Featherstonehaug");
    await sleep(500);
    await look("name-long");
    if (!(await g.tap("Start senior year"))) return stop("start did nothing");
    await sleep(3500);
    await look("first-screen");
    const t0 = Date.now();
    let played = false;
    let last = "";
    let same = 0;
    const thumb = sport === "nfl" ? BALL_BOT : `(async()=>{const [B,R,S]=await Promise.all([import('/src/lib/rebuild/nba/play/bot.ts'),import('/src/lib/games/rng.ts'),import('/src/lib/rebuild/nba/play/sim.ts')]);const rng=R.makeRng(5),of=new WeakMap(),f=S.HoopSim.prototype.step;S.HoopSim.prototype.step=function(){if(this.career){let t=of.get(this);if(!t)of.set(this,(t=new B.WholeThumb(this,this.career.team,rng,'ordinary','ordinary')));t.press()}return f.call(this)}})()`;
    while (Date.now() - t0 < (more.includes("full") ? 330e3 : 200e3)) {
      const st = await g.eval<string>(`(()=>{const q=s=>!!document.querySelector(s);const t=document.body.innerText;const top=s=>{const e=document.querySelector(s);if(!e)return false;const r=e.getBoundingClientRect(),y=Math.min(innerHeight-90,Math.max(5,r.y+r.height/2)),h=document.elementFromPoint(r.x+r.width/2,y);return !!h&&(e===h||e.contains(h)||h.closest('.cr-next,main,.rx-hub')?.contains(e))};return /Your grade/.test(t)||q('.cr-grade')?'grade':q('.cr-story')?'story':q('.rx-page')&&q('.rx-choice')&&/Play the game/i.test(t)?'pregame':/\\b[1-5] of 5\\b/.test(t.replace(/Game [1-5] of 5/gi,''))?'tour':q('.rx-page')?'page':q('.cr-next')&&top('.cr-next .rx-cta')?'home':'game'})()`);
      const key = st + (await g.text()).slice(0, 300);
      same = key === last ? same + 1 : 0;
      last = key;
      if (same > 60) return stop(`nothing changes on ${st}`);
      if (n > 60) return stop("too many screens");
      if (st === "story") {
        if (!seen.has("story")) (seen.add("story"), await look("story"));
        (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption"));
      } else if (st === "tour") {
        await look("tour");
        (await g.tap("Got it")) || (await g.tap("Next")) || (await g.tap("Skip"));
      } else if (st === "home") {
        await look("home");
        if (played) break;
        if (!(await g.css(".cr-next .rx-cta"))) (await g.tap("Got it")) || (await g.tap("Next"));
      } else if (st === "pregame") {
        await look("before-the-game");
        await press(g, more.includes("full") ? "Play the game" : "moments", "!document.querySelector('.rx-page')");
        await sleep(2500);
        await look("game-opens");
        if (sport === "nba" && !(await scene(g, "nba"))) return stop("the court never came");
        await g.eval(thumb);
        await g.eval("window.__spy?.();window.__fast=1");
      } else if (st === "page") {
        await look("page");
        // (An average day, so the game comes soon; the drill itself is walked elsewhere.)
        (await g.tap("Skip it for an average day")) || (await g.css(".rx-page .rx-choice")) || (await g.css(".rx-page .rx-cta"));
      } else if (st === "grade") {
        await g.eval("window.__fast=0");
        played = true;
        await look("after-the-game");
        (await g.tap("Continue")) || (await g.tap("Done")) || (await g.css(".rx-cta")) || (await g.css(".rb-cta"));
        await sleep(1500);
      } else {
        await g.eval("window.__spy?.()");
        if (sport === "nfl" && (await g.eval("!!window.__want"))) await g.eval("window.__want=null");
        (await g.tap("Take the floor")) || (await g.tap("Check in")) || (await g.tap("Keep playing")) || (await g.tap("See your night")) || (sport === "nfl" && (await g.css(".rb-cta"))) || (await g.tap("Got it"));
        await g.eval(`document.querySelector('[aria-label$="Tap to go on."]')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`);
      }
      await sleep(600);
    }
    await g.eval("window.__fast=0");
    if (!played) return stop("the first game never ended in the time given");
    // The two of them side by side, then the old one.
    await g.go("/rebuild?at=career", 3000);
    await look("two-careers");
    await g.go(`/rebuild/${sport === "nba" ? "cb1" : "cf1"}`, 3500);
    for (let i = 0; i < 30 && (await g.eval("!!document.querySelector('.cr-story')")); i++) (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption")), await sleep(250);
    await look("old-home");
    for (const v of ["player", "season", "legacy"]) await g.go(`/rebuild/${sport === "nba" ? "cb1" : "cf1"}?view=${v}`, 2500), await look(`old-${v}`);
    await g.go(`/rebuild/${sport === "nba" ? "cb1" : "cf1"}?view=player`, 2000);
    for (const w of ["Skills", "Badges", "Look and gear", "Re-tool"]) if (await g.tap(w)) await sleep(1800), await look(`old-${w.replace(/ /g, "-")}`), await g.css(".rx-page header button, .rx-page [aria-label=Back]"), await sleep(700);
    await report(g, `a new ${pos} the quick way, ${sport}, ${n} screens`);
  },

  /**
   * A takeover earned in a real career game, never set by hand: what he does as it comes on, frame by frame, and the snap after it.
   * takeover [nfl|nba] [pos=RB]. Football: the first time a person who looks for three seconds, after that one who taps at once.
   */
  async takeover(b) {
    const sport = more.includes("nba") ? "nba" : "nfl";
    const pos = more.find((m) => m.startsWith("pos="))?.slice(4) ?? (sport === "nba" ? "SG" : "RB");
    const tag = `takeover-${sport}-${pos}`;
    const g = await b.page("takeover", 390, 844);
    await start(g, { "bb-career-sport": sport });
    console.log("made", await g.eval(`(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),M=await import('/src/lib/career/math.ts'),P=await import('/src/lib/career/pie.ts'),S=await import('/src/lib/career/store.ts');
      const kit=await K.loadKit('${sport}');const t=kit.engine.tables['${pos}'];const pie=P.pieOf(t,t.pies.sets.skill[0],t.pies.sets.body.at(-1));const build=M.settle(t,M.blankBuild(t,undefined,pie));
      const look={skin:'#8d5a3c',head:'a',face:{},hair:{style:'short',color:'#15110f'},beard:{style:'goatee',color:'#15110f'},shape:{},tattoos:{}};
      let s=C.newCareer(kit,'${sport}',0,{first:'Jay',last:'Rivers',num:'7',town:'Akron',origin:kit.world.origins[0].id,build,look,gear:{home:{}}},2026,7,1);
      for(let i=0;i<60;i++){while(s.story.queue[0])s=C.reply(kit,s,s.story.queue[0].id,s.story.queue[0].choices?.[0]?.id);const n=kit.world.now(s.world,s.player).todos[0];if(n.kind==='game')break;s=C.act(kit,s,n.id,{...(n.options?.[0]?{option:n.options.find(o=>!o.locked).id}:{}),...(n.kind==='drill'||n.kind==='combine'?{score:60}:{})}).save}
      await S.writeCareer(s,S.cardOf(kit,s,70));return kit.world.now(s.world,s.player).todos[0].title})()`));
    await g.go(`/rebuild/${sport === "nba" ? "cb0" : "cf0"}`, 1800);
    await g.eval("__spy()");
    for (let i = 0; i < 12 && !(await g.eval("!!document.querySelector('.rx-page')")); i++) (await g.tap("Got it")) || (await g.tap("Next", true)) || (await g.css(".cr-next .rx-cta")), await sleep(700);
    await g.size(844, 390);
    await press(g, "Play the game", "!document.querySelector('.rx-page')");
    await sleep(2500);
    if (sport === "nfl") for (let i = 0; i < 8 && !(await g.eval("!!document.querySelector('canvas.block')||!!document.querySelector('.jp-snap')")); i++) await g.css(".rb-cta"), await sleep(700);
    if (!(await scene(g, sport))) return;
    await g.eval(sport === "nba" ? HOOP_BOT : BALL_BOT);
    // Every drawn frame from the moment it comes on: what he is doing, where the play is, what is on the screen.
    await g.eval(sport === "nfl" ? `(()=>{let on=false,t0=0,log=[],was='';window.__took=[];const tick=()=>{const call=!!document.querySelector('.cr-call');
        if(call&&!on){on=true;t0=performance.now();log=[];was='';window.__fast=0;window.__want='takeover';window.__lit=(window.__lit||0)+1}
        if(on){const p=window.__play,st=window.__stage;let me=null;for(const [id,r] of st.rigs)if(/^me/.test(id))me=[id,r];const k=(p?.phase??'?')+' | '+(me?me[1].doing||'-':'not drawn')+' | '+(call?'call card up':document.querySelector('.jp-snap')?'play card':'field');if(k!==was){was=k;log.push(((performance.now()-t0)/1000).toFixed(2)+'s '+k)}
          if(p&&p.phase!=='pre'&&!call&&performance.now()-t0>1000){on=false;window.__took.push(log)}}
        requestAnimationFrame(tick)};requestAnimationFrame(tick)})()`
      : `(()=>{let on=false,t0=0,log=[],was='';window.__took=[];const tick=()=>{const s=window.__sim,lit=s&&s.sigUntil>s.n;
        if(lit&&!on){on=true;t0=performance.now();log=[];was='';window.__fast=0;window.__lit=(window.__lit||0)+1}
        if(on){const me=s.me?.();const r=me&&__court.rigs[me.i];const k=(r?.ath?.playing||'-')+' | '+s.phase+' | '+(__court.underArt?.mesh.visible?'emblem under him':'no emblem')+' | '+(document.querySelector('.cr-call')?'call':'');if(k!==was){was=k;log.push(((performance.now()-t0)/1000).toFixed(2)+'s '+k)}if(performance.now()-t0>3500){on=false;window.__took.push(log);window.__fast=1}}
        requestAnimationFrame(tick)};requestAnimationFrame(tick)})()`);
    // (Basketball: the thumb the balance scripts play with, or he never does enough to earn one.)
    if (sport === "nba") await g.eval(`(async()=>{const [B,R,S]=await Promise.all([import('/src/lib/rebuild/nba/play/bot.ts'),import('/src/lib/games/rng.ts'),import('/src/lib/rebuild/nba/play/sim.ts')]);clearInterval(window.__bot);const rng=R.makeRng(5),of=new WeakMap(),f=S.HoopSim.prototype.step;S.HoopSim.prototype.step=function(){if(this.career){let t=of.get(this);if(!t)of.set(this,(t=new B.WholeThumb(this,this.career.team,rng,'sharp','sharp')));t.press()}return f.call(this)}})()`);
    await g.eval("window.__fast=1");
    const t0 = Date.now();
    let n = 0;
    while (Date.now() - t0 < 185e3 && n < 3) {
      const lit = await g.eval<number>("window.__lit||0");
      if (lit > n) {
        n = lit;
        if (sport === "nba" || n === 1) for (const k of [0, 1, 2, 3, 4, 5]) await g.shot(`${tag}-${n}-${k}`), await sleep(420);
        await g.eval("window.__want=null");
        for (let k = 0; k < 4; k++) await sleep(300), await g.shot(`${tag}-${n}-snap${k}`);
        await g.until(`window.__took.length>=${n}`, 15000, 200);
        console.log(`takeover ${n}, ${Math.round((Date.now() - t0) / 1000)}s in:`, await g.eval(`JSON.stringify(window.__took[${n - 1}]??'no end seen')`));
        await g.eval("window.__fast=1");
      }
      const s = await g.eval<string | null>("window.__want??null");
      if (s && s !== "takeover") await g.eval("window.__want=null");
      if (sport === "nba") (await g.tap("Take the floor")) || (await g.tap("Check in")) || (await g.tap("Keep playing")) || (await g.eval("window.__isCut")) || (await g.eval(`document.querySelector('[aria-label$="Tap to go on."]')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`));
      if (await g.eval("!!document.querySelector('.cr-grade')||/Your grade/.test(document.body.innerText)")) break;
      await sleep(250);
    }
    await g.eval("window.__fast=0");
    if (!n) console.log("NONE EARNED:", (await g.text()).replace(/\n+/g, " | ").slice(-300), await g.shot(`${tag}-none`));
    await report(g, `takeover ${sport} ${pos}, ${n} earned`);
  },

  /** Both computers play each other on the real court screen, so there are plenty of finishes: where the ball leaves the hand. */
  async finishes(b) {
    const g = await b.page("finishes");
    await start(g);
    await g.go("/rebuild?at=gameday&sport=nba", 600);
    await press(g, "Tip off");
    if (!(await scene(g, "nba"))) return;
    await sleep(6500); // (The catalogue comes five seconds in.)
    // Whatever has been seen least is picked next, so one game shows them all.
    await g.eval(`(async()=>{const F=await import('/src/components/rebuild/nba/gameday/finishes.ts');const seen=(window.__each={});for(const l of [F.DUNKS,F.LAYUPS])for(const r of l)r.w=()=>1/(1+9*(seen[r.id]?.n??0));
      __sim.human=[false,false];const C=__court.constructor.prototype,f=C.frame;C.frame=function(s,...a){const r=f.call(this,s,...a);for(const e of s.ents)Object.assign(e.pl.a,{ins:97,ath:97});
        const i=s.ball.holder;const g=this.rigs[i],e=s.ents[i];if(s.ball.state==='held'&&e?.shot&&/^[dl]_/.test(g.ath?.playing??'')){const o=(seen[g.ath.playing]??={n:0,g:[]});if(e.shot.t<=1)o.n++;if(e.shot.t>=5){const V=this.tmp.constructor;o.g.push(Math.min(...[0,1].map(q=>g.ath.palm(q,new V()).distanceTo(this.ball.position)))*12-4.7)}}return r};window.__fast=1})()`);
    await sleep(FULL ? 300000 : 45000);
    await g.eval("window.__fast=0");
    console.log("ball to palm, inches, from the fifth step of the finish to letting go [times seen, middle, worst]:", await g.eval("JSON.stringify(Object.fromEntries(Object.entries(__each).map(([k,o])=>{const a=o.g.sort((x,y)=>x-y);return [k,[o.n,+(a[a.length>>1]??0).toFixed(1),+(a.at(-1)??0).toFixed(1)]]}).sort((a,b)=>b[1][1]-a[1][1])))"));
    await report(g, `finishes, arcade ${arc}`);
  },

  /** Is there a Replay after a big play? Says what the button waits for, at the first three. */
  async replay(b) {
    const g = await b.page("replay");
    await start(g);
    if (more.includes("franchise")) {
      await g.eval(NFL_SAVE(0));
      await g.go("/rebuild/0?tab=hub&call=jump", 1200);
    } else {
      await g.go("/rebuild?at=gameday&sport=nfl", 600);
      await press(g, "Kick off");
    }
    if (!(await scene(g, "nfl"))) return;
    // Nothing is pressed after a down from here on, and the game runs at its real speed from the end of it: from the result to the
    // next call, how long the button is there (looked for every drawn frame), and what else is on the screen when it goes.
    await g.eval(BALL_BOT);
    await g.eval(`(()=>{window.__tapes=[];let on=null,last=null;const vis=(b)=>b.getClientRects().length>0;const look=()=>{const s=window.__play,r=s?.result;if(r&&s!==last){last=s;on={kind:r.kind,yards:r.yards,td:r.td,at:performance.now(),first:null,gone:null,next:null,n:0};window.__want='hold';window.__fast=0}
      if(on){const t=Math.round(performance.now()-on.at);const b=[...document.querySelectorAll('button')].filter(vis).find(b=>/▶ replay/i.test(b.innerText));if(b){on.first??=t;on.n++;const q=b.getBoundingClientRect(),e=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);on.free=e===b||b.contains(e)}else if(on.first!==null&&on.gone===null)on.gone=t;
        const over=window.__play!==last||![...document.querySelectorAll('.rb-cta')].some(b=>vis(b)&&/next|down|kickoff/i.test(b.innerText));if((t>600&&over)||t>7000){on.next=t;on.big=on.td||['int','fum','sack'].includes(on.kind)||Math.abs(on.yards)>=12;delete on.at;__tapes.push(on);on=null;window.__want=null;window.__fast=1}}
      requestAnimationFrame(look)};requestAnimationFrame(look);window.__fast=1})()`);
    // (The bot waits while a picture is wanted, but only six seconds: long enough here.)
    await g.until("__tapes.filter(t=>t.big).length>=5", 95000, 500);
    await g.eval("window.__fast=0");
    await g.shot(`replay-${arc}`);
    const l = await g.eval<any[]>("__tapes");
    console.log(`after ${l.length} downs, arcade ${arc}${more.includes("franchise") ? ", franchise" : ""}. big ones (times in ms from the result):`);
    for (const t of l.filter((x) => x.big)) console.log("  ", JSON.stringify(t));
    console.log("   small ones with a button:", l.filter((x) => !x.big && x.n).length, "of", l.filter((x) => !x.big).length, g.problems().filter((x) => !x.startsWith("warning")));
  },
  async ball(b) {
    const g = await b.page("ball");
    await start(g);
    await g.go("/rebuild?at=gameday&sport=nfl");
    await press(g, "Kick off");
    if (!(await scene(g, "nfl"))) return;
    await sleep(1500);
    await g.shot(`ball-${arc}-start`);
    await g.eval(BALL_BOT);
    await g.eval("window.__fast=1");
    const m0 = await g.heap();
    const ended = await watch(g, `ball-${arc}`, "[...document.querySelectorAll('button')].some(b=>b.innerText.trim()==='Play again')", FULL ? 230e3 : 35e3);
    const mem = [m0, await g.heap()];
    console.log(ended ? "the final screen came up" : "no final screen", await g.eval("JSON.stringify(__did)"));
    await g.eval("window.__fast=0");
    await sleep(2500);
    await g.shot(`ball-${arc}-end`);
    await report(g, `football against the computer, arcade ${arc}, heap ${mem}`);
    console.log(JSON.stringify(await g.eval("__moves()")));
  },
};
if (import.meta.main) {
  const b = await browser();
  try {
    await jobs[what]!(b);
    console.log("pictures in", OUT);
  } finally {
    await b.close();
  }
}
