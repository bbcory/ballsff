/**
 * Living in the open builder, in the real app (server with OPEN=1): bun scripts/gameday/open-live.ts open 1 <nba|nfl> who=0..4 [size=390x844] [play] | break.
 * who: makes one of open-people.ts through every screen the way a thumb would, writes down what the builder promises, saves him, and holds
 * his saved career, his home, his player page and (play) his first game against it, with an old career beside him. break: tries to break it.
 */
import { browser, sleep, type Page } from "./drive";
import { BALL_BOT, press, report, scene, start } from "./modes";
import { PEOPLE } from "./open-people";
const more = process.argv.slice(4);
const sport = more.includes("nfl") ? "nfl" : "nba";
const opt = (k: string) => more.find((m) => m.startsWith(k + "="))?.slice(k.length + 1);
const [W, H] = (opt("size") ?? "390x844").split("x").map(Number) as [number, number];
const slot = (n: number) => `${sport === "nba" ? "cb" : "cf"}${n}`;
const bads: string[] = [];
const bad = (s: string) => (bads.push(s), console.log("  !! " + s));

/** What a person would trip over on this screen. */
const TROUBLE = `(()=>{const out=[];const vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&+c.opacity>.05&&r.bottom>0&&r.top<innerHeight};
  if(document.documentElement.scrollWidth>innerWidth+1)out.push('page wider than the screen');
  const top=[...document.querySelectorAll('.rx-page')].filter(vis).at(-1)??document.body;for(const e of top.querySelectorAll('*')){if(!vis(e))continue;const own=[...e.childNodes].filter(x=>x.nodeType===3).map(x=>x.data).join(' ').trim();if(!own)continue;const r=e.getBoundingClientRect(),c=getComputedStyle(e);if(r.width<3||r.height<3)continue;
    if(/undefined|NaN|\\[object|\\bnull\\b/.test(own))out.push('code or blank: '+own.slice(0,60));
    if((e.scrollWidth>e.clientWidth+2&&c.overflowX==='hidden'&&e.clientWidth>0)||(r.right>innerWidth+2&&r.left<innerWidth&&!e.closest('[data-no-swipe-back],[class*=scroll],[role=tablist],[role=radiogroup]')))out.push('cut off: '+own.slice(0,60));
    if(parseFloat(c.fontSize)<10)out.push('tiny '+c.fontSize+': '+own.slice(0,40))}
  for(const b of document.querySelectorAll('.rx-cta')){const r=b.getBoundingClientRect();if(vis(b)&&r.bottom>innerHeight+1)out.push('main button runs off the bottom: '+b.innerText)}
  const cta=[...document.querySelectorAll('.cr-mk-foot .rx-cta,.rx-page .rx-cta')].filter(vis).at(-1);if(document.querySelector('.cr-mk')&&!cta)out.push('no main button on screen');
  const s=document.querySelector('.cr-mk-scroll');if(s&&s.clientHeight<90)out.push('only '+s.clientHeight+' px to scroll in');
  return [...new Set(out)].slice(0,10)})()`;
let n = 0;
const seen = new Set<string>();
async function look(g: Page, what: string) {
  await g.shot(`${String(++n).padStart(2, "0")}-${what}`);
  const t = (await g.eval<string>("([...document.querySelectorAll('.rx-page')].filter(e=>e.getClientRects().length).at(-1)??document.body).innerText")).replace(/\n+/g, " | ");
  console.log(`[${n}] ${what}: ${t.slice(0, 700)}`);
  for (const x of await g.eval<string[]>(TROUBLE)) if (!seen.has(x)) seen.add(x), bad(`${what}: ${x}`);
  for (const x of g.problems()) if (!x.startsWith("warning")) bad(`${what}: ${x}`);
  return t;
}
/** The build on screen as React has it now, from the root down. (An element's own link can be one drawing behind.) */
const HIM = `(()=>{const d=document.querySelector('.rx-page');if(!d)return null;let n=d[Object.keys(d).find(k=>k.startsWith('__reactFiber'))];while(n.return)n=n.return;let hit=null;const go=(x)=>{for(;x;x=x.sibling){const p=x.memoizedProps;if(p&&p.build&&p.build.ceil&&(p.table||p.tables||p.kit))hit=p.build;go(x.child)}};go(n.stateNode.current.child);return hit?{pos:hit.pos,body:hit.body,ceil:hit.ceil,pie:hit.pie}:null})()`;
const title = (g: Page) => g.eval<string>("[...document.querySelectorAll('.rx-page h1,.rx-page header h2,.rx-page header')].map(e=>e.innerText.trim().split('\\n')[0]).filter(Boolean).at(-1)??''");
const next = async (g: Page) => {
  const ok = (await g.css(".cr-mk-foot .rx-cta")) || (await g.css(".rx-page .rx-cta"));
  await sleep(350);
  // Points left: he is asked. This one goes on without them.
  if (/Go on without them/.test(await g.text())) {
    if (!seen.has("asked")) seen.add("asked"), await look(g, "points-left-asked");
    await g.tap("Go on without them");
  }
  return ok;
};
const back = (g: Page) => g.css(".rx-page [aria-label=Back], .rx-page header button");
/** A slider the way a thumb does it: the value, then the event React listens for. The answer is what it stood at afterwards. */
const slide = (g: Page, name: string, v: number) =>
  g.eval<number | null>(`(async()=>{const e=[...document.querySelectorAll('input[type=range]')].find(x=>(x.getAttribute('aria-label')??x.closest('label')?.innerText??'').trim().startsWith(${JSON.stringify(name)}));if(!e)return null;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${v});e.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,60));return +e.value})()`);
const type = (g: Page, label: string, v: string) =>
  g.eval<boolean>(`(()=>{const i=[...document.querySelectorAll('label')].find(l=>l.innerText.trim().toLowerCase().startsWith(${JSON.stringify(label.toLowerCase())}))?.querySelector('input');if(!i)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(v)});i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
/** What is in the store for a spot, and a fingerprint of it. */
const saved = (g: Page, at: number) => g.eval<any>(`(async()=>{const S=await import('/src/lib/career/store.ts');const s=await S.loadCareer('${sport}',${at});if(!s)return null;const t=JSON.stringify(s);let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return {hash:h+':'+t.length,player:s.player}})()`);
/** An old career in the second spot: from before pies. */
const old = (pos: string) => `(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),M=await import('/src/lib/career/math.ts'),S=await import('/src/lib/career/store.ts');
  const kit=await K.loadKit('${sport}');const t=kit.engine.tables['${pos}'];const build=M.settle(t,M.blankBuild(t,undefined,undefined));
  let s=C.newCareer(kit,'${sport}',1,{first:'Old',last:'Timer',num:'12',town:'Gary',origin:kit.world.origins[0].id,build,look:{skin:'#8d5524',head:'oval',face:{},hair:{style:'fade',color:'#14100e'},beard:{style:'none',color:'#14100e'},shape:{},tattoos:{}},gear:{}},2026,9,1);delete s.player.pie;delete s.player.sig;
  for(let i=0;i<14;i++){while(s.story.queue[0])s=C.reply(kit,s,s.story.queue[0].id,s.story.queue[0].choices?.[0]?.id);const n=kit.world.now(s.world,s.player).todos[0];if(!n)break;s=n.kind==='game'?C.simGame(kit,s,n.id).save:C.act(kit,s,n.id,{...(n.options?.[0]?{option:n.options.find(o=>!o.locked).id}:{}),...(n.kind==='drill'||n.kind==='combine'?{score:60}:{})}).save}
  await S.writeCareer(s,S.cardOf(kit,s,C.ovrOf(kit,s.player)));return kit.world.now(s.world,s.player).when})()`;
async function toBuilder(g: Page) {
  await g.go("/rebuild?at=career", 2500);
  const open = "document.querySelector('[role=radiogroup][aria-label=Position]')";
  if ((await press(g, "New career", open)) || (await press(g, "Create your player", open))) return true;
  bad("no way into the builder: " + (await g.text()).slice(0, 200));
  return false;
}
/** The rules' own answer for a person: the ratings to set, once his own wishes are in. */
const target = (p: (typeof PEOPLE)[number]) => `(async()=>{const O=await import('/src/lib/career/open.ts'),K=await import('/src/lib/career/kit.ts');const kit=await K.loadKit('${sport}');const t=kit.engine.tables['${p.pos}'];const S=window.__him;
  let b={pos:'${p.pos}',body:S.body,ceil:S.ceil,open:true,pie:S.pie};const want=${JSON.stringify(p.want)};for(const k in want)b=O.openSet(t,b,k,want[k]);
  if(${!p.leave}){const r=O.rolesOf(t).find(r=>r.body===null&&r.skill.length===${p.role.length}&&r.skill.every(k=>${JSON.stringify(p.role)}.includes(k)));b=O.spendFor(t,b,r)}
  const order=[...Object.keys(want),...Object.keys(b.ceil).filter(k=>!(k in want))];
  return {list:order.map(k=>[k,t.attrName[k],b.ceil[k]]),left:O.pointsLeft(t,b),ovr:O.openOverall(t,b.ceil),names:t.attrName}})()`;

async function make(g: Page, p: (typeof PEOPLE)[number]) {
  const said: any = {};
  if (!(await toBuilder(g))) return null;
  await look(g, "position");
  await g.eval(`[...document.querySelectorAll('[aria-label=Position] button')].find(b=>b.innerText.trim().split('\\n')[0]==='${p.pos}').click()`);
  await g.eval(`[...document.querySelectorAll('[aria-label=Hand] button')].find(b=>/${p.hand}/i.test(b.innerText)).click()`);
  await sleep(1200);
  await look(g, "position-picked");
  for (const step of ["skill", "body"]) {
    await next(g);
    await sleep(900);
    await look(g, step + "-pie");
    if (p.role[0] && step === "skill") {
      // The ready-made cut with the biggest slice of what he is about.
      const cut = await g.eval<string>(`(async()=>{const K=await import('/src/lib/career/kit.ts');const t=(await K.loadKit('${sport}')).engine.tables['${p.pos}'];const i=t.pies.skill.findIndex(s=>s.k==='${p.role[0]}'),j=t.pies.skill.findIndex(s=>s.k==='${p.role[1] ?? p.role[0]}');let at=0,best=-1;t.pies.sets.skill.forEach((c,n)=>{const v=i===j?c[i]:c[i]*1.2+c[j];if(v>best)[at,best]=[n,v]});const b=document.querySelectorAll('.cr-op-cuts button')[at];b.click();return b.getAttribute('aria-label')})()`);
      await sleep(500);
      console.log("  cut:", cut);
      await look(g, "skill-pie-cut");
    }
  }
  await next(g);
  await sleep(1300);
  await look(g, "size");
  const [ht, wt] = [await slide(g, "Height", p.ht), await slide(g, "Weight", p.wt)];
  if (ht !== p.ht || wt !== p.wt) bad(`size: asked ${p.ht}/${p.wt}, got ${ht}/${wt}`);
  await sleep(900);
  await look(g, "size-set");
  await next(g);
  await sleep(1100);
  await look(g, "ratings");
  // What he is so far, off the screen's own numbers, for the rules to answer from.
  await g.eval(`window.__him=${HIM}`);
  const goal = await g.eval<{ list: [string, string, number][]; left: number; ovr: number }>(target(p));
  for (const [k, name, v] of goal.list) {
    const got = await slide(g, name + ":", v);
    if (got !== v) bad(`ratings: ${name} (${k}) asked ${v}, slider stands at ${got}`);
  }
  await sleep(900);
  await g.eval("document.querySelector('.cr-mk-scroll')?.scrollTo({top:0})");
  const spent = await look(g, "ratings-spent");
  const left = Number(spent.match(/(-?\d+)\s*(?:\|\s*)?points? left/)?.[1]);
  if (left !== goal.left) bad(`points left: the screen says ${left}, the rules ${goal.left}`);
  said.ratings = Object.fromEntries(goal.list.map(([k, , v]) => [k, v]));
  await g.eval("document.querySelector('.cr-mk-scroll')?.scrollTo({top:600})");
  await sleep(300);
  await look(g, "ratings-lower");
  await next(g);
  await sleep(1000);
  await look(g, "moves");
  // The last open one in every row: never the one he'd get anyway.
  said.moves = await g.eval(`(async()=>{const out={};for(const r of document.querySelectorAll('.cr-op-moves [role=radiogroup]')){const l=[...r.querySelectorAll('button')].filter(b=>!b.disabled);const b=l[1]??l[0];if(!b)continue;b.click();await new Promise(r=>setTimeout(r,90));out[r.getAttribute('aria-label')]=[b.firstChild.textContent,b.getAttribute('aria-checked'),b.querySelector('small')?.innerText??'',r.parentElement.querySelector('h3 small')?.innerText??'']}return out})()`);
  for (const [k, v] of Object.entries<any>(said.moves)) if (v[1] !== "true") bad(`moves: ${k}, pressed ${v[0]}, not marked`);
  await sleep(700);
  await look(g, "moves-picked");
  await next(g);
  await sleep(1000);
  await look(g, "takeovers");
  if (p.two.length) {
    // First and second, each from the side of his game he is about, through the two tabs at the top.
    said.two = await g.eval(`(async()=>{const K=await import('/src/lib/career/kit.ts'),O=await import('/src/lib/career/open.ts');const t=(await K.loadKit('${sport}')).engine.tables['${p.pos}'];const all=O.takeovers(t,${JSON.stringify(said.ratings)}).filter(x=>x.tier);const wait=()=>new Promise(r=>setTimeout(r,250));const got=[];
      for(const [n,k] of ${JSON.stringify(p.two)}.entries()){document.querySelectorAll('.cr-op-two button')[n].click();await wait();const x=all.filter(x=>x.slice.k===k).at(-1)??all.filter(x=>!got.includes(x.ability.name)).at(-1);const b=[...document.querySelectorAll('[role=radiogroup][aria-label=Takeovers] button')].find(b=>b.querySelector('b')?.innerText===x.ability.name);b.scrollIntoView({block:'center'});b.click();await wait();got.push(x.ability.name)}return got})()`);
    await sleep(700);
    const t = await look(g, "takeovers-picked");
    for (const x of said.two) if (!t.includes(x)) bad(`takeovers: picked ${x}, not on the screen`);
  }
  await next(g);
  await sleep(1300);
  await look(g, "compare");
  await next(g);
  await sleep(1300);
  const done = await look(g, "done");
  said.ovr = Number(await g.eval("document.querySelector('.cr-mk-who p b')?.innerText"));
  [said.day, said.can] = (done.match(/Starts at (\d+), can become (\d+)/) ?? []).slice(1).map(Number);
  if (said.can !== said.ovr) bad(`his page: can become ${said.can}, the big number ${said.ovr}`);
  said.name = await g.eval("document.querySelector('.cr-mk-who h2')?.innerText.replace(/\\s+/g,' ')");
  if (said.ovr !== goal.ovr) bad(`overall: his page says ${said.ovr}, the rules ${goal.ovr}`);
  said.shown = await g.eval("[...document.querySelectorAll('.cr-op-two>span')].map(e=>e.innerText.trim().split('\\n').at(-1))");
  if (said.two && said.shown.join() !== said.two.join()) bad(`takeovers: picked ${said.two}, his page shows ${said.shown}`);
  await next(g);
  await sleep(1500);
  await look(g, "look");
  await next(g);
  await sleep(1300);
  await look(g, "name");
  await type(g, "First", p.first), await type(g, "Last", p.last), await type(g, "Hometown", p.town), await type(g, "Number", p.num);
  await sleep(700);
  said.start = Number((await look(g, "name-typed")).match(/starts around (\d+)/)?.[1]);
  if (said.start !== said.day) bad(`starts at: his page says ${said.day}, the name page ${said.start}`);
  return said;
}
/** Builder against save against screens. */
function against(p: (typeof PEOPLE)[number], said: any, s: any) {
  const q = s?.player;
  if (!q) return bad("nothing was saved");
  const eq = (what: string, a: unknown, b: unknown) => (JSON.stringify(a) === JSON.stringify(b) ? console.log(`  ok ${what}: ${JSON.stringify(b).slice(0, 90)}`) : bad(`${what}: promised ${JSON.stringify(a)}, saved ${JSON.stringify(b)}`));
  eq("name", [p.first, p.last, p.num, p.town], [q.first, q.last, q.num, q.town]);
  eq("position, hand, size", [p.pos, p.hand, p.ht, p.wt], [q.pos, q.body.hand, q.body.ht, q.body.wt]);
  const off = Object.entries<number>(said.ratings).filter(([k, v]) => q.ceil[k] !== v);
  eq("ratings that differ", [], off);
  console.log("  saved moves", JSON.stringify(q.anims), "takeovers", q.pie?.main, q.pie?.also, "sig", q.sig, "open", q.open);
}

async function live(g: Page) {
  const p = PEOPLE.filter((x) => x.sport === sport)[Number(opt("who") ?? 0)]!;
  console.log(`== ${p.first} ${p.last}, ${sport} ${p.pos}, ${W}x${H}`);
  console.log("old career beside him:", await g.eval(old(sport === "nba" ? "PG" : "WR")));
  const before = (await saved(g, 1)).hash;
  const said = await make(g, p);
  if (!said) return;
  console.log("PROMISED", JSON.stringify({ ovr: said.ovr, starts: said.start, called: said.name, two: said.two ?? said.shown, moves: Object.values<any>(said.moves).map((x) => x.filter((_: string, i: number) => i !== 1).filter(Boolean).join(" / ")) }));
  if (!(await g.tap("Start senior year"))) return bad("start did nothing: " + (await g.text()).slice(-200));
  await sleep(3500);
  const s = await saved(g, 0);
  against(p, said, s);
  await look(g, "first-screen");
  const t0 = Date.now();
  let played = false, last = "", same = 0;
  while (more.includes("play") && Date.now() - t0 < 210e3) {
    const st = await g.eval<string>(`(()=>{const q=s=>!!document.querySelector(s);const t=document.body.innerText;const top=s=>{const e=document.querySelector(s);if(!e)return false;const r=e.getBoundingClientRect(),y=Math.min(innerHeight-90,Math.max(5,r.y+r.height/2)),h=document.elementFromPoint(r.x+r.width/2,y);return !!h&&(e===h||e.contains(h)||h.closest('.cr-next,main,.rx-hub')?.contains(e))};return /Your grade/.test(t)||q('.cr-grade')?'grade':q('.cr-story')?'story':q('.rx-page')&&q('.rx-choice')&&/Play the game/i.test(t)?'pregame':/\\b[1-5] of 5\\b/.test(t.replace(/Game [1-5] of 5/gi,''))?'tour':q('.rx-page')?'page':q('.cr-next')&&top('.cr-next .rx-cta')?'home':'game'})()`);
    const key = st + (await g.text()).slice(0, 300);
    same = key === last ? same + 1 : 0;
    last = key;
    if (same > 70) return bad(`nothing changes on ${st}`), void (await look(g, "stuck"));
    if (st === "story") (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption"));
    else if (st === "tour") (await g.tap("Got it")) || (await g.tap("Next")) || (await g.tap("Skip"));
    else if (st === "home") {
      const t = await look(g, "home");
      if (!t.toUpperCase().includes(p.last.toUpperCase())) bad(`home: his name isn't on it`);
      const o = Number(t.match(/(\d+) \| overall/)?.[1]);
      if (!played && o !== said.day) bad(`home says ${o} overall, the builder said he starts at ${said.day}`);
      if (played) break;
      if (!(await g.css(".cr-next .rx-cta"))) (await g.tap("Got it")) || (await g.tap("Next"));
    } else if (st === "pregame") {
      await look(g, "before-the-game");
      await press(g, "moments", "!document.querySelector('.rx-page')");
      await sleep(2500);
      if (sport === "nba" && !(await scene(g, "nba"))) return bad("the court never came");
      // What the game itself was handed: his card, his moves, his takeover; and every move he is seen doing.
      if (sport === "nba")
        await g.eval(`(async()=>{const [B,R,S]=await Promise.all([import('/src/lib/rebuild/nba/play/bot.ts'),import('/src/lib/games/rng.ts'),import('/src/lib/rebuild/nba/play/sim.ts')]);const rng=R.makeRng(5),of=new WeakMap(),f=S.HoopSim.prototype.step;S.HoopSim.prototype.step=function(){if(this.career){let t=of.get(this);if(!t)of.set(this,(t=new B.WholeThumb(this,this.career.team,rng,'ordinary','ordinary')));t.press();const m=this.ents.find(e=>/^me/.test(e.pl.id));if(m){window.__card??={n:m.pl.n,j:m.pl.j,p:m.pl.p,ht:m.pl.ht,wt:m.pl.wt,sig:m.pl.cx?.sig,kind:m.pl.cx?.kind,an:m.pl.cx?.an,badges:m.pl.cx?.b,hand:m.pl.look?.hand}}}return f.call(this)}})()`);
      else await g.eval(BALL_BOT);
      await g.eval("window.__spy?.();window.__fast=1");
      await sleep(1500);
      await look(g, "game");
    } else if (st === "page") (await g.tap("Skip it for an average day")) || (await g.css(".rx-page .rx-choice")) || (await g.css(".rx-page .rx-cta"));
    else if (st === "grade") {
      await g.eval("window.__fast=0");
      played = true;
      const t = await look(g, "after-the-game");
      if (!t.toUpperCase().includes(p.last.toUpperCase())) console.log("  (his name isn't on the screen after the game)");
      (await g.tap("Continue")) || (await g.tap("Done")) || (await g.css(".rx-cta")) || (await g.css(".rb-cta"));
      await sleep(1500);
    } else {
      await g.eval("window.__spy?.()");
      if (sport === "nfl") {
        await g.eval(`(()=>{const e=window.__play?.ents?.find(e=>/^me/.test(e.p?.id??e.id));if(e)window.__card??={n:e.p.n,j:e.p.j??e.p.num,p:e.p.p,ovr:e.p.ovr}})()`);
        if (await g.eval("!!window.__want")) await g.eval("window.__want=null");
      }
      const on = await g.eval<string>("[...document.querySelectorAll('[class*=takeover],[class*=cr-tk],[class*=meter]')].map(e=>(e.getAttribute('aria-label')??e.innerText).trim()).filter(Boolean).join(' / ').slice(0,160)");
      if (on && !seen.has("tk" + on.replace(/\d+/g, ""))) seen.add("tk" + on.replace(/\d+/g, "")), console.log("  takeover on screen:", on);
      (await g.tap("Take the floor")) || (await g.tap("Check in")) || (await g.tap("Keep playing")) || (await g.tap("See your night")) || (sport === "nfl" && (await g.css(".rb-cta"))) || (await g.tap("Got it"));
      await g.eval(`document.querySelector('[aria-label$="Tap to go on."]')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`);
    }
    await sleep(500);
  }
  await g.eval("window.__fast=0");
  if (more.includes("play")) {
    console.log("GAME WAS HANDED", JSON.stringify(await g.eval("window.__card??null")));
    const r = await g.eval<any>("window.__report?.()");
    void r;
    const mv = await g.eval<any>("window.__moves?.()");
    const mine = Object.entries<any>(mv ?? {}).filter(([k]) => k.includes(p.last));
    console.log("SEEN DOING", JSON.stringify(mine.length ? mine : mv).slice(0, 900));
    if (!played) bad("the first game never ended in the time given");
  }
  // His own pages afterwards, and the two of them side by side.
  await g.go(`/rebuild/${slot(0)}?view=player`, 2500);
  for (let i = 0; i < 40 && (await g.eval("!!document.querySelector('.cr-story')")); i++) (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption")), await sleep(250);
  const page = await look(g, "player-page");
  for (const [what, x] of [["name", p.last], ["number", p.num]] as const) if (!page.toUpperCase().includes(x.toUpperCase())) bad(`player page: his ${what} ${x} isn't on it`);
  for (const w of ["Abilities", "Moves", "Skills", "Badges"]) if (await g.tap(w)) await sleep(1500), await look(g, `player-${w}`), await back(g), await sleep(600);
  await g.go("/rebuild?at=career", 2500);
  const two = await look(g, "two-careers");
  if (!two.toUpperCase().includes(p.last.toUpperCase()) || !/TIMER/i.test(two)) bad("careers: not both of them there");
  const after = (await saved(g, 1)).hash;
  after === before ? console.log("  ok old career beside him: not one character different", after) : bad(`the old career changed: ${before} -> ${after}`);
}

/** Back and forth, Undo to the start, a new size after spending, closing it in the middle, fast taps, turning the phone. */
async function smash(g: Page) {
  console.log("old career beside him:", await g.eval(old(sport === "nba" ? "PG" : "WR")));
  const before = (await saved(g, 1)).hash;
  const build = () => g.eval<any>(HIM);
  const names = await g.eval<Record<string, string>>(`(async()=>(await (await import('/src/lib/career/kit.ts')).loadKit('${sport}')).engine.tables['${sport === "nba" ? "SG" : "WR"}'].attrName)()`);
  const pick = (p: string) => g.eval(`[...document.querySelectorAll('[aria-label=Position] button')].find(b=>b.innerText.trim().split('\\n')[0]==='${p}').click()`);
  const undo = () => g.eval<boolean>("(()=>{const b=[...document.querySelectorAll('.rx-page button')].find(b=>b.innerText.trim()==='Undo');if(!b)return false;b.click();return true})()");
  if (!(await toBuilder(g))) return;
  await pick(sport === "nba" ? "SG" : "WR");
  await sleep(500);
  const first = JSON.stringify(await build());
  // 1. All the way to his name, then all the way back, then forward again: he is the same man.
  const steps: string[] = [await title(g)];
  const walk = async (to: number) => {
    for (let i = 0; i < to; i++) {
      await next(g);
      await sleep(700);
      steps.push(await title(g));
    }
  };
  await walk(4);
  const [a, c] = sport === "nba" ? ["tp", "dnk"] : ["cth", "rte"];
  for (const [k, v] of [[a, 90], [c, 85], ["spd", 80]] as const) await slide(g, names[k]! + ":", v);
  await sleep(400);
  const spent = await build();
  await walk(6);
  const there = await title(g);
  await type(g, "First", "Back"), await type(g, "Last", "Forth");
  await look(g, "break-name");
  for (let i = 0; i < 10; i++) await back(g), await sleep(450);
  console.log(`  forward: ${steps.join(" > ")}; back at: ${await title(g)}`);
  if (JSON.stringify(await build()) !== JSON.stringify(spent)) bad("back to the first step changed him");
  await walk(10);
  if ((await title(g)) !== there) bad(`forward again ended at ${await title(g)}, not ${there}`);
  if (!(await g.text()).match(/overall/) || !(await g.eval(`[...document.querySelectorAll('.cr-input')].some(i=>i.value==='Forth')`))) bad("his name was lost on the way back and forth");
  // The same position pressed again must not throw him away; another one does (he is told?).
  for (let i = 0; i < 10; i++) await back(g), await sleep(300);
  await pick(sport === "nba" ? "SG" : "WR");
  await sleep(300);
  if (JSON.stringify(await build()) !== JSON.stringify(spent)) bad("pressing the position he already has threw him away");
  await g.eval("document.querySelector('[aria-label=Hand] button').click()");
  await sleep(300);
  const lefty = await build();
  if (JSON.stringify(lefty.ceil) !== JSON.stringify(spent.ceil)) bad("changing his hand changed his ratings");
  // Another position, late: does he lose everything, and can he get it back?
  await pick(sport === "nba" ? "C" : "QB");
  await sleep(500);
  // He is asked first now: Keep him, then the same again and Start over.
  const askedFor = /Start over as/.test(await g.text());
  if (askedFor) {
    await look(g, "break-start-over-asked");
    await g.tap("Keep him");
    await sleep(500);
    const kept = await build();
    if (JSON.stringify(kept.ceil) !== JSON.stringify(spent.ceil) || kept.pos !== spent.pos) bad("Keep him didn't keep him");
    else console.log("  ok another position after spending: asked first, and Keep him keeps him");
  } else bad("another position after spending: not asked");
  const other = await build();
  const could = askedFor ? false : await undo();
  await sleep(400);
  const got = await build();
  console.log(`  another position after spending: ${other.pos}, ratings kept: ${Object.values<number>(other.ceil).some((x) => x > 45)}, Undo there: ${could}, he is back: ${JSON.stringify(got.ceil) === JSON.stringify(spent.ceil)}`);
  if (JSON.stringify(got.ceil) !== JSON.stringify(spent.ceil)) {
    bad("one tap on another position throws away everything he built, without asking, and Undo can't bring it back");
    await look(g, "break-other-position");
    if (got.pos !== spent.pos) await pick(spent.pos);
    await sleep(300);
    await walk(4);
    for (const [k, v] of [[a, 90], [c, 85], ["spd", 80]] as const) await slide(g, names[k]! + ":", v);
    await sleep(300);
  } else await walk(4);
  // Another pie after spending: what does it cost him, and does one Undo give it back?
  const paid = await build();
  for (let i = 0; i < 3; i++) await back(g), await sleep(400);
  await g.eval("[...document.querySelectorAll('.cr-op-cuts button')].at(-3).click()");
  await sleep(400);
  const cut = await build();
  console.log("  another skill pie after spending:", Object.keys(paid.ceil).filter((k) => cut.ceil[k] !== paid.ceil[k]).map((k) => `${k} ${paid.ceil[k]}>${cut.ceil[k]}`).join(" ") || "nothing comes down");
  await undo();
  await sleep(300);
  if (JSON.stringify(await build()) !== JSON.stringify(paid)) bad("one Undo after another pie doesn't give him back as he was");
  for (let i = 0; i < 12 && (await title(g)) !== "Position"; i++) await back(g), await sleep(350);
  // 2. Undo to the start.
  let u = 0;
  while (u < 90 && (await undo())) u++, await sleep(70);
  const start0 = await build();
  // (Undo only takes back what this screen changed: on Position, straight after coming back, there is nothing.)
  if (u) bad(`Undo on Position took back ${u} things from other screens`);
  console.log(`  Undo ${u} times to the start; hand now ${start0.body.hand}`);
  if (JSON.stringify(start0.ceil) !== JSON.stringify(paid.ceil)) bad("Undo on Position changed what he built");
  // 3. Spend it all, then another size, and back.
  await walk(4);
  {
    const all = Object.values(await g.eval<Record<string, string>>(`(async()=>(await (await import('/src/lib/career/kit.ts')).loadKit('${sport}')).engine.tables['${(await build()).pos}'].attrName)()`));
    for (const x of all) await slide(g, x + ":", 88);
  }
  await sleep(500);
  const full = await build();
  const txt = await look(g, "break-spent");
  if (/-\d+ *\|? *points? left/.test(txt)) bad("points left below nothing");
  await back(g);
  await sleep(700);
  const [lo, hi] = await g.eval<number[]>("(()=>{const e=[...document.querySelectorAll('input[type=range]')][0];return [+e.min,+e.max]})()");
  await slide(g, "Height", lo!);
  await sleep(700);
  await look(g, "break-shortest");
  const short = await build();
  await slide(g, "Height", hi!);
  await sleep(700);
  await look(g, "break-tallest");
  const tall = await build();
  await slide(g, "Height", full.body.ht);
  await sleep(500);
  const again = await build();
  const lost = (x: any) => Object.keys(full.ceil).filter((k) => x.ceil[k] < full.ceil[k]).map((k) => `${k} ${full.ceil[k]}>${x.ceil[k]}`).join(" ");
  console.log(`  shortest costs: ${lost(short) || "nothing"}\n  tallest costs: ${lost(tall) || "nothing"}\n  back at his size: ${lost(again) || "all of it back"}`);
  await undo();
  await sleep(400);
  const undone = await build();
  console.log(`  one Undo after all of that: ${lost(undone) || "all of it back"}, height ${undone.body.ht}`);
  // 4. Very fast taps: the plus twenty times in a blink, the main button five times in a blink.
  await next(g);
  await sleep(700);
  let v = 0;
  while (v < 90 && (await undo())) v++;
  await sleep(500);
  console.log("  after Undo again he stands on:", await title(g), "ratings all at the bottom:", Object.values<number>((await build()).ceil).every((x) => x === 45));
  const mine = (await build()).pos;
  const now = await g.eval<Record<string, string>>(`(async()=>(await (await import('/src/lib/career/kit.ts')).loadKit('${sport}')).engine.tables['${mine}'].attrName)()`);
  const q = now[a] ? a : Object.keys((await build()).ceil)[0]!;
  const points = async () => Number((await g.text()).match(/(\d+)\s*points? left/)?.[1]);
  const p0 = await points();
  await g.eval(`(async()=>{for(let i=0;i<8;i++){[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')??'')===${JSON.stringify(now[q]! + ": one point more")})?.click();await new Promise(r=>setTimeout(r,45))}})()`);
  await sleep(400);
  const p1 = await points();
  console.log(`  8 quick taps on plus: ${now[q]} 45 to ${(await build()).ceil[q]}, points ${p0} to ${p1}`);
  const m0 = (await build()).ceil[q];
  const tapOf = (w: string) => g.eval(`[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')??'')===${JSON.stringify(now[q]!)}+${JSON.stringify(w)})?.click()`);
  await tapOf(" down one"), await sleep(250);
  const m1 = (await build()).ceil[q];
  await tapOf(": one point more"), await sleep(250);
  const m2 = (await build()).ceil[q];
  await tapOf(" down one"), await sleep(250);
  const m3 = (await build()).ceil[q];
  console.log(`  minus ${m0}>${m1}, plus >${m2}, minus >${m3}`);
  if (m3 !== m1) bad(`minus right after plus: ${m1} became ${m3}`);
  if (p0 - p1 > 8 || (await build()).ceil[q] <= 45) bad(`8 quick taps on plus cost ${p0 - p1} points`);
  // Spend for me from a half-spent build, one Undo after it, and another body after it.
  const half = await build();
  await g.tap("Spend for me");
  await sleep(600);
  const filled = await build();
  await look(g, "break-spend-for-me");
  if (await points()) bad(`${await points()} points left after Spend for me`);
  if (Object.keys(half.ceil).some((x) => filled.ceil[x] < half.ceil[x])) bad("Spend for me lowered what he had raised");
  await undo();
  await sleep(400);
  if (JSON.stringify(await build()) !== JSON.stringify(half)) bad("one Undo after Spend for me doesn't give back the build before it");
  else console.log("  ok Spend for me and one Undo: as it was");
  const at = await title(g);
  await g.eval("(()=>{const b=document.querySelector('.cr-mk-foot .rx-cta');return (async()=>{for(let i=0;i<5;i++){document.querySelector('.cr-mk-foot .rx-cta')?.click();await new Promise(r=>setTimeout(r,60))}})()})()");
  await sleep(1200);
  await look(g, "break-fast-next");
  console.log(`  5 taps on Next in a third of a second: from ${at} to ${await title(g)}`);
  while ((await title(g)) !== at && (await build())) if (!(await back(g))) break; else await sleep(400);
  if ((await title(g)) !== at) bad(`Back after fast Next never came to ${at}`);
  // 5. The phone turned in the middle, and back.
  const mid = JSON.stringify(await build());
  for (let i = 0; i < 6; i++) {
    await g.size(H, W);
    await sleep(900);
    await look(g, `break-side-${(await title(g)).replace(/ /g, "-")}`);
    await g.size(W, H);
    await sleep(500);
    const nowIs = await build();
    if (nowIs && JSON.stringify(nowIs) !== mid) bad(`turning the phone on ${await title(g)} changed him`);
    if (i < 5) await next(g), await sleep(800);
  }
  // 6. Closed in the middle: is he still there, is anything half made left behind?
  await g.go("/rebuild?at=career", 2500);
  const list = await look(g, "break-closed");
  if ((await saved(g, 0)) !== null) bad("a half-made player was saved as a career");
  if (await press(g, "New career", "document.querySelector('[role=radiogroup][aria-label=Position]')")) {
    await sleep(700);
    const asked = await look(g, "break-opened-again");
    if (!/Go on with him/.test(await g.text())) bad("closed in the middle: he isn't asked for");
    else {
      await g.tap("Go on", true);
      await sleep(1200);
      const at2 = await title(g);
      for (let i = 0; i < 12 && !(await build()); i++) await back(g), await sleep(400);
      const back0 = await build();
      console.log("  closed on Your look, came back on:", at2, "| the same man:", JSON.stringify(back0) === mid);
      if (JSON.stringify(back0) !== mid) bad("closed in the middle: he came back different");
      // Closed again; this time he starts over, and the old one must not come back a third time.
      await g.go("/rebuild?at=career", 2000);
      await press(g, "New career", "document.querySelector('[role=radiogroup][aria-label=Position]')");
      await sleep(600);
      await g.tap("Start over", true);
      await sleep(500);
      if (Object.values<number>((await build())?.ceil ?? { x: 99 }).some((x) => x > 45)) bad("Start over didn't start over");
    }
    void asked;
  }
  void list;
  // 7. Start pressed five times in a blink makes one career.
  await walk(10);
  await type(g, "First", "Once"), await type(g, "Last", "Only");
  await sleep(500);
  await g.eval("(()=>{const b=[...document.querySelectorAll('.rx-cta')].find(b=>/start/i.test(b.innerText));return (async()=>{for(let i=0;i<5;i++){b.click();await new Promise(r=>setTimeout(r,60))}})()})()");
  await sleep(4000);
  await look(g, "break-started");
  const spots = [await saved(g, 0), await saved(g, 1), await saved(g, 2)];
  console.log("  spots after five fast starts:", spots.map((s) => s?.player.last ?? "empty").join(", "), g.problems().join(" "));
  if (spots[2]) bad("fast start made two careers");
  if (spots[1]?.hash !== before) bad("the old career changed");
  else console.log("  ok old career beside all of it: not one character different");
}
/** Two finished careers with tattoo sleeves, the lightest skin and the darkest: their pages back and forth quickly, then a game with the light one. */
async function ink(g: Page) {
  const seed = (at: number, skin: string, last: string) => g.eval<any>(`(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),M=await import('/src/lib/career/math.ts'),S=await import('/src/lib/career/store.ts'),I=await import('/src/components/rebuild/athlete/arcade-ink.ts');
    const kit=await K.loadKit('${sport}'),pos='${sport === "nba" ? "SG" : "WR"}',t=kit.engine.tables[pos],build=M.settle(t,M.blankBuild(t,undefined,undefined));const [a,b]=[I.SLEEVES[0].v,I.SLEEVES[4].v];
    let s=C.newCareer(kit,'${sport}',${at},{first:'Ink',last:'${last}',num:'12',town:'Gary',origin:kit.world.origins[0].id,build,look:{skin:'${skin}',head:'oval',face:{},hair:{style:'fade',color:'#14100e'},beard:{style:'none',color:'#14100e'},shape:{},tattoos:{armL:a,armR:b}},gear:{}},2026,9,1);let next;
    for(let i=0;i<40;i++){while(s.story.queue[0])s=C.reply(kit,s,s.story.queue[0].id,s.story.queue[0].choices?.[0]?.id);const n=kit.world.now(s.world,s.player).todos[0];next=n?.kind;if(!n||n.kind==='game')break;s=C.act(kit,s,n.id,{...(n.options?.[0]?{option:n.options.find(o=>!o.locked).id}:{}),...(n.kind==='drill'||n.kind==='combine'?{score:60}:{})}).save}
    await S.writeCareer(s,S.cardOf(kit,s,C.ovrOf(kit,s.player)));return {next,a,b}})()`);
  console.log("seeded", JSON.stringify([await seed(0, "#ecc9b0", "Light"), await seed(1, "#3b2219", "Dark")]));
  const quiet = async () => { for (let i = 0; i < 40 && (await g.eval("!!document.querySelector('.cr-story')")); i++) (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption")), await sleep(200); };
  if (!more.includes("skins")) for (const [i, wait] of [[0, 3500], [1, 3500], [0, 250], [1, 250], [0, 120], [1, 120], [0, 60], [1, 60], [0, 3500], [1, 3500]] as const) {
    // In the app, not a fresh page: the router's own move, so the shared player is handed on.
    await g.eval(`(history.pushState({},'','/rebuild/${slot(i)}?view=player'),dispatchEvent(new PopStateEvent('popstate')))`);
    await sleep(wait);
    if (wait > 1000) await quiet(), await look(g, `ink-${i ? "dark" : "light"}-page`), console.log("  canvases:", await g.eval("[...document.querySelectorAll('canvas')].map(c=>c.width+'x'+c.height+(c.getContext('webgl2')?.isContextLost()?' LOST':'')).join(' ')"));
  }
  // skins: three men, a few pictures of each in a game; else the light one only.
  for (const [him, skin] of more.includes("skins") ? ([["darkest", "#3b2219"], ["brown", "#8d5a3c"], ["tan", "#c78d63"]] as const) : ([["game", ""]] as const)) {
  if (skin) await seed(0, skin, him === "darkest" ? "Darkest" : him === "brown" ? "Brown" : "Tan"), await g.eval("localStorage.removeItem('bb-career-playing')");
  await g.go(`/rebuild/${slot(0)}`, 2500);
  const t0 = Date.now();
  let shots = 0;
  while (Date.now() - t0 < (skin ? 70e3 : 130e3) && shots < (skin ? 6 : 9)) {
    await quiet();
    if (await g.eval("!!document.querySelector('.cr-next .rx-cta')")) await g.css(".cr-next .rx-cta"), await sleep(1500);
    if (/moments/i.test(await g.text()) && (await g.eval("!!document.querySelector('.rx-page')"))) await press(g, "moments", "!document.querySelector('.rx-page')"), await sleep(2500);
    (await g.tap("Take the floor")) || (await g.tap("Check in")) || (await g.tap("Kick off")) || (await g.tap("Keep playing")) || (await g.tap("Got it")) || (await g.tap("Next")) || (await g.tap("Skip"));
    if (await g.eval("!document.querySelector('.rx-page')&&[...document.querySelectorAll('canvas')].some(c=>c.clientHeight>250)")) await look(g, `ink-${him}-${++shots}`);
    if (await g.tap("OK", true)) await sleep(500);
    await sleep(skin ? 4000 : 2500);
  }
  if (!shots) bad(`${him}: never got into the game: ` + (await g.text()).slice(0, 300));
  }
}
const b = await browser();
try {
  const g = await b.page("open", W, H);
  await start(g, { "bb-career-sport": sport });
  await (more.includes("break") ? smash(g) : more.includes("ink") ? ink(g) : live(g));
  await report(g, `open builder ${more.join(" ")}`);
} catch (e) {
  bad("the check itself stopped: " + (e as Error).message);
} finally {
  console.log(`FAULTS ${bads.length}\n` + bads.map((x) => " - " + x).join("\n"));
  await b.close();
}
