/**
 * Football's Park page as a person has it: bun scripts/gameday/park-football.ts lot 1 [size=390x844] | off (the arcade switch off).
 * From Gameday's football page: the row, the page, a game with a scripted thumb (started near the goal and nearly won), "Other teams" back to
 * the page with the record fresh, a reload, leaving in the middle, then a normal game against the computer: the stadium has to be back.
 */
import { readFileSync } from "node:fs";
import { browser, sleep, type Page } from "./drive";
import { press, scene, start } from "./modes";
const more = process.argv.slice(4);
const [W, H] = (more.find((m) => m.startsWith("size="))?.slice(5) ?? "390x844").split("x").map(Number) as [number, number];
const bads: string[] = [];
const bad = (s: string) => (bads.push(s), console.log("  !! " + s));
const ok = (s: string) => console.log("  ok " + s);
let n = 0;
async function look(g: Page, what: string) {
  await g.shot(`${String(++n).padStart(2, "0")}-${what}`);
  const t = (await g.text()).replace(/\n+/g, " | ");
  console.log(`[${n}] ${what}: ${t.replace(/^.*?Play Now \| You \| /, "").slice(0, 420)}`);
  if (/undefined|NaN|\[object/.test(t)) bad(`${what}: a code in the words`);
  for (const x of g.problems()) if (!x.startsWith("warning")) bad(`${what}: ${x}`);
  return t;
}
/** His thumb: with the ball it is the engine's own bot; near the line it is a throw or a run like anybody's. The same game object the page made. */
const HOOK = `(async()=>{const at=(f)=>performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes(f))??f;const [L,S]=await Promise.all([import(at('/src/lib/park/football/lot/game.ts')),import(at('/src/lib/rebuild/play/sim.ts'))]);
  window.__games=new Set();const f=L.LotGame.prototype.step,s0=L.LotGame.prototype.start;L.LotGame.prototype.start=function(c){window.__lot=this;__games.add(this);return s0.call(this,c)};
  L.LotGame.prototype.step=function(){const d=this.now;if(d&&d.job==='qb'&&!d.down.sim.result&&['live','run'].includes(d.down.sim.phase)&&!(d.down.sim.phase==='run'&&d.down.sim.ball.held!==this.me.id))S.botStep(d.down.sim);return f.call(this)}})()`;
const SHEET = "[...document.querySelectorAll('h1,h2,h3')].some(e=>/^Park$/.test(e.innerText.trim()))";
const field = (g: Page) => g.eval<string>("(async()=>{const u=performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes('/src/lib/park/field.ts'));return u?(await import(u)).parkField()?.id??'stadium':'never asked'})()");
const card = (g: Page) => g.eval<string>("([...document.querySelectorAll('button')].find(b=>/^1\\. /.test(b.innerText.trim()))?.innerText??'').replace(/\\n+/g,' | ')");

async function walk(g: Page) {
  await g.go("/rebuild?at=gameday&sport=nfl", 2500);
  await look(g, "gameday-football");
  if (!(await press(g, "Park: 5 on 5", SHEET))) return bad("no way into Park from football's page");
  await sleep(800);
  await look(g, "page");
  if (/Beaten|Lost/.test(await card(g))) bad("a record before the first game");
  await g.eval(HOOK);
  if (!(await press(g, "Play", "document.querySelector('canvas')", true))) return bad("the first Play button opens nothing");
  if (!(await g.until("[...document.querySelectorAll('button')].some(b=>/throws$/.test(b.innerText.trim()))", 60000))) return bad("the game never asked for a play: " + (await g.text()).slice(0, 300));
  await sleep(2500);
  console.log("  field:", await field(g));
  if ((await field(g)) !== "lot") bad("the game isn't on the Lot");
  await look(g, "game-call");
  // A short game: one touchdown from the end.
  let set = false, seenPlay = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 100e3) {
    if (await g.eval("window.__lot?.over&&[...document.querySelectorAll('button')].some(b=>/Other teams/.test(b.innerText))")) break;
    if (!set && (await g.eval("!!window.__lot"))) set = true, await g.eval("(()=>{const x=__lot.g;x.score[0]=20;})()");
    if (set) await g.eval("(()=>{const l=__lot;if(l.ours&&!l.now&&!l.over&&!l.choosing){l.g.over=true;l.g.yl=95;l.g.down=1}})()");
    if (await g.eval("[...document.querySelectorAll('button')].some(b=>/throws$/.test(b.innerText.trim()))")) {
      await g.eval("[...document.querySelectorAll('button')].filter(b=>b.className.includes('h-16')&&b.getClientRects().length)[" + (Math.floor((Date.now() - t0) / 3000) % 3) + "]?.click()");
      if (!seenPlay) await sleep(700), seenPlay = true, await look(g, "game-play");
    } else (await g.tap("One more")) || (await g.eval("(()=>{const s=document.querySelector('.jp-snap');if(s)return s.click();const p=window.__lot?.now?.down.sim;if(p&&p.phase==='pre'&&__lot.now.job==='qb')p.snap?.()})()"));
    await sleep(500);
  }
  await sleep(500);
  const end = await look(g, "game-over");
  const won = /You win/.test(end);
  if (!/Other teams/.test(end)) return bad("the short game never ended");
  await g.tap("Other teams");
  if (!(await g.until(SHEET, 8000))) return bad("Other teams doesn't come back to Park's page");
  await sleep(600);
  await look(g, "page-after");
  const after = await card(g);
  const said = won ? /Beaten once/ : /Lost once/;
  said.test(after) ? ok(`the record is fresh: ${after.slice(0, 60)}`) : bad(`the record isn't on the page: ${after}`);
  if ((await field(g)) !== "stadium") bad("Park's field is still set after the game");
  // Leaving in the middle: asked first, and nothing is counted.
  await press(g, "2. ", "document.querySelector('canvas')");
  await g.until("[...document.querySelectorAll('button')].some(b=>/throws$/.test(b.innerText.trim()))", 40000);
  await sleep(800);
  await g.css("[aria-label=Pause]");
  await sleep(700);
  await look(g, "leave-asked");
  (await g.tap("Leave game")) || (await g.tap("Leave", true));
  if (!(await g.until(SHEET, 8000))) bad("leaving doesn't come back to Park's page");
  else ok("left in the middle, back on Park's page");
  if (!said.test(await card(g))) bad("leaving another game changed the record");
  // A reload: only the game is lost.
  await g.go("/rebuild?at=gameday&sport=nfl", 2000);
  await press(g, "Park: 5 on 5", SHEET);
  await sleep(600);
  said.test(await card(g)) ? ok("after a reload the record is still there") : bad("a reload lost the record");
  // The app dropped in the middle of a game.
  await press(g, "1. ", "document.querySelector('canvas')");
  await sleep(4000);
  // (No reload before the stadium: the same page has to let the field go by itself.)
  await g.css("[aria-label=Pause]");
  await sleep(600);
  (await g.tap("Leave game")) || (await g.tap("Leave", true));
  await g.until(SHEET, 8000);
  await g.eval("[...document.querySelectorAll('h1,h2,h3')].find(e=>/^Park$/.test(e.innerText.trim()))?.parentElement?.querySelector('button')?.click()");
  await sleep(900);
  if (await g.eval(SHEET)) bad("Park's page doesn't close");
  await look(g, "gameday-again");
  await g.tap("Kick off", true);
  if (!(await scene(g, "nfl"))) return bad("football's normal game never opened: " + (await g.text()).slice(0, 200));
  await sleep(4000);
  await look(g, "normal-game");
  (await field(g)) === "lot" ? bad("the normal game is on the Lot") : ok("the normal game opens the stadium");
}
/** As his own football player: two careers on the phone, the page says who he is, the game plays him, and his career is left alone. */
const CAREERS = `(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),M=await import('/src/lib/career/math.ts'),S=await import('/src/lib/career/store.ts');const kit=await K.loadKit('nfl');
  for(const [slot,pos,first,last,num,skin] of [[0,'QB','Bo','Longball','18','#ecc9b0'],[1,'CB','Tiny','Rocket-Featherstone','2','#6f442d']]){const t=kit.engine.tables[pos],build=M.settle(t,M.blankBuild(t,undefined,undefined));
    const s=C.newCareer(kit,'nfl',slot,{first,last,num,town:'Gary',origin:kit.world.origins[0].id,build,look:{skin,head:'oval',face:{},hair:{style:'fade',color:'#14100e'},beard:{style:'none',color:'#14100e'},shape:{},tattoos:{}},gear:{}},2026,9,1);await S.writeCareer(s,S.cardOf(kit,s,C.ovrOf(kit,s.player)))}})()`;
const SAVED = "(async()=>{const S=await import('/src/lib/career/store.ts');return JSON.stringify([await S.loadCareer('nfl',0),await S.loadCareer('nfl',1)])})()";
const CALLS = "[...document.querySelectorAll('button')].some(b=>/throws$/.test(b.innerText.trim()))";
async function own(g: Page) {
  const page = async () => (await g.go("/rebuild?at=gameday&sport=nfl", 2000), (await press(g, "Park: 5 on 5", SHEET)) || (bad("no way into Park"), false));
  if (!(await page())) return;
  await sleep(800);
  if (!/Make a football player in Career/.test(await look(g, "him-nobody"))) bad("with no career the card doesn't say how to get one");
  await g.eval(CAREERS);
  const before = await g.eval<string>(SAVED);
  await page();
  await sleep(5000);
  if (!/Bo Longball/i.test(await look(g, "him-first"))) bad("his career player isn't who he is from the start");
  await g.tap("Closet", true);
  await sleep(9000);
  await look(g, "him-closet");
  (await g.css("[aria-label=Back]")) || (await g.css(".rx-page header button"));
  if (!(await g.until(SHEET, 6000))) bad("the closet doesn't come back to Park's page");
  // (The page slides in: a thumb waits for it.)
  await sleep(1200);
  const under = () => g.eval<string>("(()=>{const b=[...document.querySelectorAll('button')].filter(b=>b.innerText.trim()==='Change player').at(-1);if(!b)return 'no button';const r=b.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return b===e||b.contains(e)?'free':'under '+e?.tagName+'.'+String(e?.className).slice(0,80)+' buttons '+[...document.querySelectorAll('button')].filter(b=>b.innerText.trim()==='Change player').length})()");
  console.log("  Change player is", await under(), "| pressed", await g.tap("Change player", true));
  await sleep(500);
  if (!(await g.eval("!!document.querySelector('[aria-label=\"Who you are\"]')"))) bad("Change player opens nothing after the closet: " + (await under()));
  await look(g, "him-change");
  await g.tap("Tiny Rocket");
  await sleep(2500);
  await look(g, "him-second");
  await g.eval(HOOK);
  console.log("  Play pressed", await g.tap("Play", true));
  if (!(await g.until(CALLS, 60000))) return void (await look(g, "him-no-game"), bad("the game never opened"));
  await sleep(2500);
  await look(g, "him-at-the-line");
  await g.eval("[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Cross'||/^cross$/i.test(b.innerText.trim()))?.click()");
  await sleep(1500);
  const him = await g.eval<any>("window.__lot&&{n:__lot.me.n,j:__lot.me.j,ht:__lot.me.ht,look:!!__lot.me.look}");
  console.log("  the game plays", JSON.stringify(him));
  if (!/Tiny/.test(him?.n ?? "") || him.j !== "2") bad("the game doesn't play the man the page says");
  await g.css("[aria-label=Pause]");
  await sleep(600);
  await g.tap("Leave game");
  await g.until(SHEET, 8000);
  await sleep(1500);
  if (!/Tiny/i.test(await g.text())) bad("back from the game he is somebody else");
  before === (await g.eval<string>(SAVED)) ? ok("both careers: not one character different") : bad("a career changed");
  await page();
  await sleep(1500);
  /Tiny/i.test(await look(g, "him-after-reload")) ? ok("after a reload he is still the one he chose") : bad("a reload forgot who he is");
}
/** Seeds one football career: `old` = a save made by an older version (OLD= a file of them), else a new man played on by the rules to his next game. */
const NEW = (slot: number, pos: string, last: string, num: string, skin: string, sport = "nfl") => `(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),M=await import('/src/lib/career/math.ts'),S=await import('/src/lib/career/store.ts');const kit=await K.loadKit('${sport}'),t=kit.engine.tables['${pos}'],build=M.settle(t,M.blankBuild(t,undefined,undefined));
    let s=C.newCareer(kit,'${sport}',${slot},{first:'Sam',last:'${last}',num:'${num}',town:'Gary',origin:kit.world.origins[0].id,build,look:{skin:'${skin}',head:'oval',face:{},hair:{style:'fade',color:'#14100e'},beard:{style:'none',color:'#14100e'},shape:{},tattoos:{}},gear:{}},2026,9,1);
    for(let i=0;i<40;i++){while(s.story.queue[0])s=C.reply(kit,s,s.story.queue[0].id,s.story.queue[0].choices?.[0]?.id);const n=kit.world.now(s.world,s.player).todos[0];if(!n||n.kind==='game')break;s=C.act(kit,s,n.id,{...(n.options?.[0]?{option:n.options.find(o=>!o.locked).id}:{}),...(n.kind==='drill'||n.kind==='combine'?{score:60}:{})}).save}
    await S.writeCareer(s,S.cardOf(kit,s,C.ovrOf(kit,s.player)))})()`;
const OLD = (slot: number, save: any) => `(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),S=await import('/src/lib/career/store.ts');const kit=await K.loadKit('nfl');const s=${JSON.stringify(save)};s.slot=${slot};await S.writeCareer(s,S.cardOf(kit,s,C.ovrOf(kit,s.player)))})()`;
/** Four real careers, one whole down each: an old quarterback, a back who gets the pitch, a corner on defense, an old receiver from before pies. */
async function men(g: Page) {
  const old = JSON.parse(readFileSync(process.env["OLD"]!, "utf8"));
  const pick = (k: string, stage: string) => old[`${k} ${stage}`];
  await g.eval(OLD(0, pick("nfl QB", "pro")));
  await g.eval(NEW(1, "RB", "Backman", "28", "#6f442d"));
  await g.eval(NEW(2, "CB", "Cornerly", "24", "#ce9770"));
  const all = "(async()=>{const S=await import('/src/lib/career/store.ts');return JSON.stringify([await S.loadCareer('nfl',0),await S.loadCareer('nfl',1),await S.loadCareer('nfl',2)])})()";
  let hooked = false;
  for (const [who, name, play, def] of [["qb-old", "Old QB", "Cross", false], ["rb", "Sam Backman", "Pitch", false], ["cb", "Sam Cornerly", "Cross", true], ["wr-old", "Old WR", "Deep", false]] as const) {
    if (who === "wr-old") await g.eval(OLD(0, pick("nfl WR (no pie)", "college")));
    const before = await g.eval<string>(all);
    await g.go("/rebuild?at=gameday&sport=nfl", 2000);
    hooked = false;
    await press(g, "Park: 5 on 5", SHEET);
    await sleep(1800);
    if (!(await g.text()).toUpperCase().includes(name.toUpperCase())) await g.tap("Change player", true), await sleep(500), await g.tap(name), await sleep(1200);
    await look(g, `${who}-page`);
    if (!hooked) await g.eval(HOOK), (hooked = true);
    await g.eval(`(async()=>{const at=(f)=>performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes(f))??f;const L=await import(at('/src/lib/park/football/lot/game.ts'));window.__downs=[];const f=L.LotGame.prototype.finish;L.LotGame.prototype.finish=function(){const d=this.now;const t=d.down.sim.t;const out=f.call(this);__downs.push([d.job,d.play.id,out.text,Math.round(t*10)/10]);if(${def}&&__downs.length===1){this.g.poss=1;this.g.yl=60;this.g.down=1;this.g.over=false}return out}})()`);
    await g.tap("Play", true);
    if (!(await g.until(CALLS, 60000))) { bad(`${who}: the game never opened`); continue; }
    await sleep(2500);
    await look(g, `${who}-line`);
    const want = def ? 2 : 1;
    let mid = false;
    for (let i = 0, t0 = Date.now(); Date.now() - t0 < 40e3 && (await g.eval<number>("__downs.length")) < want; i++) {
      if (await g.eval(CALLS)) await g.eval(`[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===${JSON.stringify(play)})?.click()`);
      await g.eval("(()=>{const s=document.querySelector('.jp-snap');if(s)return s.click();const p=window.__lot?.now?.down.sim;if(p&&p.phase==='pre'&&__lot.now.job==='qb')p.snap?.();if(p&&__lot.now.job==='def'&&p.phase==='run'){const me=p.byId.get(__lot.me.id),b=p.ball;if(me){const d=Math.hypot(b.x-me.x,b.y-me.y)||1;p.moveDef((b.x-me.x)/d,-(b.y-me.y)/d);if(d<2)p.lunge?.()}}})()");
      if (!mid && (await g.eval<number>("__downs.length")) === want - 1 && (await g.eval("['live','run'].includes(window.__lot?.now?.down.sim.phase)&&__lot.now.down.sim.t>1"))) mid = true, await look(g, `${who}-down`);
      await sleep(150);
    }
    await look(g, `${who}-after`);
    console.log(`  ${who}:`, JSON.stringify(await g.eval("({downs:__downs,n:__lot.me.n,j:__lot.me.j,ht:__lot.me.ht,wt:__lot.me.wt,p:__lot.me.p,look:!!__lot.me.look,low:Math.min(...Object.values(__lot.me.a)),high:Math.max(...Object.values(__lot.me.a)),blank:Object.values(__lot.me.a).filter(v=>typeof v!=='number'||isNaN(v)).length})")));
    if ((await g.eval<number>("__downs.length")) < want) bad(`${who}: the down never ended`);
    if ((await g.eval<string>("__lot.me.n")) !== name) bad(`${who}: the game plays somebody else`);
    before === (await g.eval<string>(all)) ? ok(`${who}: the careers are untouched`) : bad(`${who}: a career changed`);
  }
}
/** Swipes or buttons: asked before his first career game, the same in the next one, in the pause menu and in basketball. */
async function thumb(g: Page) {
  const asked = () => g.eval<string>("(()=>{const l=[...document.querySelectorAll('button')].filter(b=>b.getClientRects().length&&/^(swipes?|buttons)\\b/i.test(b.innerText.trim()));return l.map(b=>b.innerText.trim().split('\\n')[0]+((b.getAttribute('aria-pressed')??b.getAttribute('aria-checked'))==='true'||/bg-foreground/.test(b.className)?'*':'')).join(' ')})()");
  const kept = () => g.eval<string>("localStorage.getItem('bb-thumb')");
  await g.eval("localStorage.removeItem('bb-thumb')");
  await g.eval(NEW(0, "QB", "Passer", "9", "#ce9770"));
  await g.eval(NEW(1, "CB", "Cornerly", "24", "#ce9770"));
  const card = async (slot: string) => {
    await g.go(`/rebuild/${slot}`, 2500);
    for (let i = 0; i < 60; i++) {
      if (/Kick off/.test(await g.text()) && !(await g.eval("!!document.querySelector('.rx-page')"))) return true;
      if (await g.eval("!!document.querySelector('.cr-story')")) (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption"));
      else if (await g.eval("!!document.querySelector('[aria-label=\"Your game was cut off\"]')")) await g.tap("OK", true);
      else (await g.tap("Just the moments")) || (await g.css(".cr-next .rx-cta")) || (await g.tap("Got it")) || (await g.tap("Next", true));
      await sleep(500);
    }
    await look(g, "thumb-stuck");
    return bad(`${slot}: never got to the card before kick-off`), false;
  };
  const away = async () => { await g.tap("Leave game"); await sleep(1200); };
  if (await card("cf1")) await look(g, "thumb-corner"), (await asked()) ? bad("a corner is asked: " + (await asked())) : ok("a corner isn't asked");
  if (!(await card("cf0"))) return;
  await look(g, "thumb-first");
  (await asked()) ? ok("his first game asks: " + (await asked())) : bad("his first game doesn't ask");
  await g.tap("Buttons");
  await sleep(400);
  await look(g, "thumb-buttons");
  await g.tap("Kick off", true);
  // (The opening first, as often as it takes: there is nothing to pause under it.)
  const opening = "/Tap to skip|Taking the field|Loading the field/.test(document.body.innerText)";
  await g.until(opening, 15000);
  for (let i = 0; i < 60 && (await g.eval(opening)); i++) await g.eval("[...document.querySelectorAll('button')].find(b=>/Tap to skip/.test(b.innerText))?.click()"), await sleep(1000);
  await sleep(1500);
  await look(g, "thumb-game");
  (await kept()) === "buttons" ? ok("Buttons is kept") : bad("kept: " + (await kept()));
  console.log("  buttons:", await g.eval("[...document.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.getAttribute('aria-label')||b.innerText.trim().slice(0,14)).slice(-14).join(', ')"));
  (await g.css("[aria-label=Pause]")) || (await g.css("[aria-label^='Pause']")) || (await g.css("[aria-label^=Leave]")) || (await g.css("[aria-label^=Settings]"));
  await sleep(900);
  await look(g, "thumb-pause");
  /Buttons\*/.test(await asked()) ? ok("the pause menu shows Buttons picked") : bad("the pause menu says: " + ((await asked()) || "nothing"));
  await away();
  if (await card("cf0")) await look(g, "thumb-second"), (await asked()) ? bad("the next game asks again: " + (await asked())) : ok("the next game doesn't ask");
  await g.go("/rebuild?at=gameday&sport=nba", 2000);
  await g.tap("Controls", true);
  await sleep(900);
  await g.eval("[...document.querySelectorAll('button')].find(b=>/^Swipes$/.test(b.innerText.trim()))?.scrollIntoView({block:'center'})");
  await look(g, "thumb-basketball");
  /Buttons\*/.test(await asked()) ? ok("basketball's controls show Buttons picked") : bad("basketball's controls say: " + ((await asked()) || "nothing"));
  // Somebody who just presses Kick off has answered too.
  await g.eval("localStorage.removeItem('bb-thumb');localStorage.removeItem('bb-jumpin-prefs')");
  if (await card("cf0")) {
    (await asked()) ? 0 : bad("a fresh phone isn't asked");
    await g.tap("Kick off", true);
    await sleep(2500);
    (await kept()) === "swipe" ? ok("just pressing Kick off keeps Swipes") : bad("just pressing Kick off keeps: " + (await kept()));
  }
}
async function off(g: Page) {
  for (const s of ["nfl", "nba"]) {
    await g.eval("localStorage.setItem('bb-arcade','0')");
    await g.go(`/rebuild?at=gameday&sport=${s}&arcade=0`, 2500);
    const t = await look(g, `off-${s}`);
    /Park/.test(t) ? bad(`${s}: Park is on the page with the switch off`) : ok(`${s}: nothing about Park with the switch off`);
  }
}
const b = await browser();
try {
  const g = await b.page("lot", W, H);
  await start(g);
  await (more.includes("off") ? off(g) : more.includes("own") ? own(g) : more.includes("men") ? men(g) : more.includes("thumb") ? thumb(g) : walk(g));
} catch (e) {
  bad("the check itself stopped: " + (e as Error).message);
} finally {
  console.log(`FAULTS ${bads.length}\n` + bads.map((x) => " - " + x).join("\n"));
  await b.close();
}
