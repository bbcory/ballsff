/**
 * Football career as somebody who has never played, with everything switched on: bun scripts/gameday/first-football.ts first 1 [moments] | guys 1.
 * first: from the empty Career page through the builder, his first days and his first game, always pressing what looks like the main button,
 * and every screen's words written out to be read. guys: "Your guys" and the rival at each level, on a career played ahead by the rules.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { browser, sleep, type Page } from "./drive";
import { BALL_BOT, press, report, scene, start } from "./modes";
const [what = "first", , ...more] = process.argv.slice(2);
const [W, H] = (more.find((m) => m.startsWith("size="))?.slice(5) ?? "390x844").split("x").map(Number) as [number, number];
const bads: string[] = [];
const bad = (s: string) => (bads.push(s), console.log("  !! " + s));
let n = 0;
/** What is on top: the last page or sheet, or the whole screen. */
const TOP = "[...document.querySelectorAll('.rx-sheet,[role=dialog],.rx-page,.cr-story')].filter(e=>e.getClientRects().length).at(-1)??document.querySelector('main')??document.body";
const words = (g: Page) => g.eval<string>(`(${TOP}).innerText.replace(/\\n+/g,' | ')`);
async function look(g: Page, name: string) {
  await g.shot(`${String(++n).padStart(2, "0")}-${name}`);
  const t = name.startsWith("game") ? (await g.text()).replace(/\n+/g, " | ").slice(-900) : await words(g);
  console.log(`[${n}] ${name}: ${t.slice(0, 1300)}`);
  if (/undefined|NaN|\[object|\bnull\b/.test(t)) bad(`${name}: a code or a blank in the words`);
  for (const x of await g.eval<string[]>(`(()=>{const out=[];const top=${TOP};for(const e of top.querySelectorAll('*')){const r=e.getBoundingClientRect();if(!r.width||r.bottom<0||r.top>innerHeight)continue;const own=[...e.childNodes].filter(x=>x.nodeType===3).map(x=>x.data).join(' ').trim();if(!own||r.width<3)continue;const c=getComputedStyle(e);if(e.scrollWidth>e.clientWidth+3&&c.overflowX==='hidden'&&e.clientWidth>0)out.push('cut off: '+own.slice(0,60));if(r.right>innerWidth+3&&r.left<innerWidth&&!e.closest('[data-no-swipe-back],[class*=scroll],[role=tablist],[role=radiogroup]'))out.push('runs off the side: '+own.slice(0,60))}return [...new Set(out)].slice(0,6)})()`)) bad(`${name}: ${x}`);
  for (const x of g.problems()) if (!x.startsWith("warning")) bad(`${name}: ${x}`);
  return t;
}
/** The button a newcomer presses: the gold one on top, else the first big one. */
const main = (g: Page) =>
  g.eval<string>(`(()=>{const top=${TOP};const l=[...top.querySelectorAll('.rx-cta,.rb-cta')].filter(b=>!b.disabled&&b.getClientRects().length);const b=l.at(-1);if(!b)return '';b.scrollIntoView({block:'nearest'});b.click();return b.innerText.trim()})()`);
const type = (g: Page, label: string, v: string) =>
  g.eval<boolean>(`(()=>{const i=[...document.querySelectorAll('label')].find(l=>l.innerText.trim().toLowerCase().startsWith(${JSON.stringify(label.toLowerCase())}))?.querySelector('input');if(!i)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(v)});i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);

async function first(g: Page) {
  await g.go("/rebuild?at=career", 3500);
  await look(g, "career-door");
  if (!(await press(g, "Create your player", "document.querySelector('[role=radiogroup][aria-label=Position]')"))) return bad("no way to make a player");
  await sleep(1800);
  let named = false, played = false, last = "", same = 0;
  const t0 = Date.now();
  const end = more.includes("moments") ? 240e3 : 262e3;
  while (Date.now() - t0 < end && n < 75) {
    const st = await g.eval<string>(`(()=>{const q=s=>document.querySelector(s);const t=document.body.innerText;const c=q('.cr-next .rx-cta');const free=(()=>{if(!c)return false;const r=c.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,Math.min(innerHeight-90,Math.max(5,r.y+r.height/2)));return !!h&&(c===h||c.contains(h)||!!h.closest('main,.rx-hub'))})();
      return /Your grade/.test(t)||q('.cr-grade')?'grade':q('.cr-story')?'story':/\\b[1-9] of [1-9]\\b/.test(t.replace(/(Game|Week|Loadout|level) [0-9]+ of [0-9]+/gi,''))&&/Next|Got it/.test(t)&&!q('.rx-page')?'tour':q('.rx-page')&&/Play the game/i.test(t)&&q('.rx-choice')?'pregame':q('.rx-sheet')?'sheet':q('.rx-page')?'page':free?'home':'game'})()`);
    const key = st + (st === "game" ? (await g.text()).slice(-400) : (await words(g)).slice(0, 260));
    same = key === last ? same + 1 : 0;
    if (same === 60) return bad(`a newcomer is stuck on: ${st}`), void (await look(g, "stuck"));
    const fresh = key !== last;
    last = key;
    if (st === "story") {
      if (fresh) await look(g, "story");
      (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption"));
    } else if (st === "tour") {
      if (fresh) await look(g, "tour");
      (await g.tap("Next", true)) || (await g.tap("Got it")) || (await g.tap("Next"));
    } else if (st === "home") {
      await look(g, played ? "home-after" : "home");
      if (played) break;
      await g.css(".cr-next .rx-cta");
    } else if (st === "pregame") {
      await look(g, "before-the-game");
      await press(g, more.includes("moments") ? "Just the moments" : "Play the game", "!document.querySelector('.rx-page')");
      await sleep(3500);
      await look(g, "game-opens");
      await g.eval(BALL_BOT);
      await g.eval("window.__spy?.();window.__fast=1");
    } else if (st === "grade") {
      await g.eval("window.__fast=0");
      played = true;
      await sleep(800);
      await look(g, "after-the-game");
      (await main(g)) || (await g.tap("Continue")) || (await g.tap("Done"));
    } else if (st === "page" || st === "sheet") {
      if (fresh) await look(g, st);
      if (!named && (await g.eval("!!document.querySelector('.cr-input')"))) {
        const p = await main(g);
        if (p) bad(`the name page lets him go on without a name (${p})`);
        await type(g, "First", "Danny"), await type(g, "Last", "Okafor");
        await sleep(500);
        await look(g, "name-typed");
        named = true;
      }
      const did = (await main(g)) || ((await g.tap("Skip it for an average day")) && "skip") || ((await g.css(".rx-page .rx-choice")) && "the first choice");
      if (fresh) console.log("    pressed:", did || "NOTHING TO PRESS");
    } else {
      if (await g.eval("!!window.__want")) await g.eval("window.__want=null");
      (await g.css(".rb-cta")) || (await g.tap("Got it")) || (await g.tap("Keep playing")) || (await g.tap("See your night"));
    }
    await sleep(st === "game" ? 500 : 900);
  }
  await g.eval("window.__fast=0");
  if (!played) bad(`the first game wasn't over in the time given (${Math.round((Date.now() - t0) / 1000)} s): ${(await words(g)).slice(0, 200)}`), await look(g, "time-is-up");
  // Where would he look next? Every tab, as he finds it.
  for (const tab of ["Player", "Phone", "Season", "Legacy"]) if (await g.tap(tab, true)) await sleep(1600), await look(g, `tab-${tab}`);
}

/** A career played ahead by the rules, saved at each level: what "Your guys" and the rival look like there. */
async function guys(g: Page) {
  const made = await g.eval<{ at: string; stage: string; when: string }[]>(`(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),S=await import('/src/lib/career/store.ts');const kit=await K.loadKit('nfl');const t=kit.engine.tables['WR'];
    let s=C.newCareer(kit,'nfl',0,{first:'Danny',last:'Okafor',num:'11',town:'Gary',origin:kit.world.origins[0].id,build:t.starters[1].build,look:{skin:'#8d5524',head:'a',face:{},hair:{style:'fade',color:'#14100e'},beard:{style:'none',color:'#14100e'},shape:{},tattoos:{}},gear:{}},2026,21,1);
    const out=[];const st=()=>kit.world.now(s.world,s.player);const calm=()=>{while(s.story.queue[0])s=C.reply(kit,s,s.story.queue[0].id,s.story.queue[0].choices?.[0]?.id)};const seen=[];
    const step=()=>{calm();const n=st().todos[0];if(!n)return false;s=n.kind==='game'?C.simGame(kit,s,n.id).save:C.act(kit,s,n.id,{...(n.options?.[0]?{option:(n.options.find(o=>o.id==='declare')??n.options.find(o=>!o.locked)).id}:{}),...(n.kind==='drill'||n.kind==='combine'?{score:70}:{})}).save;return n.kind};
    const keep=async(at,slot)=>{calm();const c={...s,slot};await S.writeCareer(c,S.cardOf(kit,c,60));out.push({at,stage:st().stage,when:st().when})};
    let games=0;while(games<3){const k=step();if(!k)break;if(k==='game')games++}await keep('high school, three games in',0);
    games=0;for(let i=0;i<300&&!(st().stage==='college'&&games>=4);i++){const was=st().stage;const k=step();if(!k)break;if(k==='game'&&was==='college')games++}await keep('college, four games in',1);
    games=0;for(let i=0;i<500&&!(st().stage==='pro'&&games>=4);i++){const was=st().stage;const k=step();if(!k)break;if(k==='game'&&was==='pro')games++}await keep('the pros, four games in',2);return out})()`);
  for (const [slot, m] of made.entries()) {
    console.log(`== ${m.at}: ${m.stage}, ${m.when}`);
    await g.go(`/rebuild/cf${slot}?view=season`, 3200);
    for (let i = 0; i < 8 && (await g.eval("!!document.querySelector('.cr-story')")); i++) (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption")), await sleep(300);
    (await g.tap("Got it")) && (await sleep(400));
    await look(g, `${m.stage}-season`);
    if (await g.tap("Team", true)) await sleep(900), await look(g, `${m.stage}-team`);
    if (!/Your guys/i.test(await words(g))) bad(`${m.at}: no "Your guys" on Season, Team`);
    await g.eval("(()=>{const h=[...document.querySelectorAll('h2')].find(h=>/your guys/i.test(h.innerText));h?.scrollIntoView({block:'start'})})()");
    await sleep(400);
    await look(g, `${m.stage}-guys`);
    const rows = await g.eval<number>("(()=>{const h=[...document.querySelectorAll('h2')].find(h=>/your guys/i.test(h.innerText));const l=[...(h?.nextElementSibling?.querySelectorAll('button')??[])];return l.length})()");
    for (let i = 0; i < Math.min(rows, 3); i++) {
      await g.eval(`(()=>{const h=[...document.querySelectorAll('h2')].find(h=>/your guys/i.test(h.innerText));h.nextElementSibling.querySelectorAll('button')[${i}].click()})()`);
      await sleep(900);
      await look(g, `${m.stage}-guy-${i + 1}`);
      await g.css(".rx-page [aria-label=Back], .rx-page header button");
      await sleep(600);
    }
    if (await g.tap("Pick a teammate")) {
      await sleep(800);
      await look(g, `${m.stage}-pick`);
      await g.css(".rx-page .rx-panel button");
      await sleep(1200);
      await look(g, `${m.stage}-picked`);
    }
    await g.go(`/rebuild/cf${slot}?view=legacy`, 2200);
    await look(g, `${m.stage}-legacy`);
  }
}

/** A new career at one position, from the builder through its first games, every different line of words he is shown written out once: days 1 WR part=1.
 *  One game a run (a run may not take five minutes): KEEP= a file the career is put away in and taken up from. */
async function days(g: Page) {
  const pos = more.find((m) => /^(QB|RB|WR|TE|EDGE|LB|CB|S)$/.test(m)) ?? "WR", part = Number(more.find((m) => m.startsWith("part="))?.slice(5) ?? 1), file = process.env["KEEP"]!;
  const said = new Set<string>();
  const hear = async (where: string) => {
    const t = await g.eval<string>(where === "game" ? "[...document.querySelectorAll('.rebuild')].filter(e=>e.getClientRects().length).at(-1)?.innerText??''" : `(${TOP}).innerText`);
    const fresh = t.split("\n").map((l) => l.trim()).filter((l) => l.length > 3 && !/^[\d\W]+$/.test(l) && !said.has(l.replace(/\d+/g, "#")));
    for (const l of fresh) said.add(l.replace(/\d+/g, "#"));
    if (fresh.length) console.log(`  ${where}: ${fresh.join(" | ").slice(0, 1500)}`);
    if (/undefined|NaN|\[object/.test(t)) bad(`${where}: a code in the words`);
  };
  if (part > 1) {
    await g.go("/rebuild?at=career", 1500);
    await g.eval(`(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),S=await import('/src/lib/career/store.ts');const kit=await K.loadKit('nfl');const s=${readFileSync(file, "utf8")};await S.writeCareer(s,S.cardOf(kit,s,C.ovrOf(kit,s.player)))})()`);
    await g.eval("localStorage.setItem('bb-career-toured','1')");
    await g.go("/rebuild/cf0", 2500);
  } else {
    await g.go("/rebuild?at=career", 3500);
    if (!(await press(g, "Create your player", "document.querySelector('[role=radiogroup][aria-label=Position]')"))) return bad("no way to make a player");
    await sleep(1500);
    await g.eval(`[...document.querySelectorAll('[aria-label=Position] button')].find(b=>b.innerText.trim().split('\\n')[0]==='${pos}').click()`);
    await sleep(800);
  }
  // His thumbs in a game: the ones the engine is measured with, one choice a step, through the same flicks a person makes.
  const THUMBS = "(async()=>{const at=(f)=>performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes(f))??f;const [D,A,R]=await Promise.all([import(at('/src/lib/career/nfl/engine/down.ts')),import(at('/src/lib/career/nfl/engine/auto.ts')),import(at('/src/lib/games/rng.ts'))]);if(window.__thumbed)return;window.__thumbed=1;const rng=R.makeRng(9),f=D.CareerDown.prototype.step;D.CareerDown.prototype.step=function(){if(!this.sim.result)try{A.THUMB(this,0.75,rng)}catch(e){window.__oops??=String(e)}return f.call(this)}})()";
  let named = false, played = false, last = "", same = 0, thumbs = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 225e3) {
    const st = await g.eval<string>(`(()=>{const q=s=>document.querySelector(s);const t=document.body.innerText;const c=q('.cr-next .rx-cta');const free=(()=>{if(!c)return false;const r=c.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,Math.min(innerHeight-90,Math.max(5,r.y+r.height/2)));return !!h&&(c===h||c.contains(h)||!!h.closest('main,.rx-hub'))})();
      return /Your grade/i.test(t)||q('.cr-grade')?'grade':q('.cr-story')?'story':/\\b[1-9] of [1-9]\\b/.test(t.replace(/(Game|Week|Loadout|level) [0-9]+ of [0-9]+/gi,''))&&/Next|Got it/.test(t)&&!q('.rx-page')?'tour':q('.rx-page')&&/Play the game/i.test(t)&&q('.rx-choice')?'pregame':q('.rx-sheet')?'sheet':q('.rx-page')?'page':free?'home':'game'})()`);
    const key = st + (st === "game" ? (await g.text()).slice(-400) : (await words(g)).slice(0, 260));
    same = key === last ? same + 1 : 0;
    if (same === 90) return bad(`stuck on ${st}`), void (await look(g, "stuck"));
    const fresh = key !== last;
    last = key;
    if (fresh || st === "game") await hear(st);
    // (His home page after the game: one game a run.)
    if (played && (await g.eval("!!document.querySelector('.cr-next .rx-cta')&&!document.querySelector('.rx-page,.cr-story')"))) break;
    if (st === "story") (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption"));
    else if (st === "tour") (await g.tap("Next", true)) || (await g.tap("Got it")) || (await g.tap("Next"));
    else if (st === "home") {
      if (played) break;
      await g.css(".cr-next .rx-cta");
    } else if (st === "pregame") {
      await g.shot(`before-${part}`);
      await press(g, "Just the moments", "!document.querySelector('.rx-page')");
    } else if (st === "grade") {
      played = true;
      await g.shot(`after-${part}`);
      (await main(g)) || (await g.tap("Done")) || (await g.tap("Continue"));
    } else if (st === "page" || st === "sheet") {
      if (fresh && /drill|practice|rep/i.test(await words(g))) await g.shot(`page-${++n}`);
      if (!named && part === 1 && (await g.eval("!!document.querySelector('.cr-input')"))) await type(g, "First", "Danny"), await type(g, "Last", "Okafor"), await sleep(500), (named = true);
      // A drill is played badly but played; anything else is the main button.
      (await g.eval("(()=>{if(document.querySelector('[aria-label=Hand],.cr-mk,.cr-mk-foot'))return false;const l=[...document.querySelectorAll('.rx-page button')].filter(b=>b.getClientRects().length&&/^(Left|Right|In|Out|Post|Run|Pass|Now|Go|Tap|Catch|Hit)$/i.test(b.innerText.trim()));if(!l.length)return false;l[Math.floor(Math.random()*l.length)].click();return true})()")) || (await main(g)) || (await g.tap("Got it", true)) || (await g.tap("Skip it for an average day")) || (await g.css(".rx-page .rx-choice"));
    } else {
      if (!thumbs) await g.eval(THUMBS.replace("A.THUMB", "A.autoStep")), (thumbs = true), await g.shot(`card-${part}`);
      await g.eval("window.__fast=1");
      if (same % 6 === 3) await g.shot(`game-${part}-${++n % 12}`);
      (await g.eval("(()=>{const b=[...document.querySelectorAll('button')].find(b=>/Tap to skip/.test(b.innerText));if(b)b.click();return !!b})()")) || (await g.css(".jp-snap")) || (await g.css(".rb-cta")) || (await g.tap("Got it")) || (await g.tap("Keep playing"));
    }
    await sleep(st === "game" ? 350 : 600);
  }
  await g.eval("window.__fast=0");
  const oops = await g.eval<string>("window.__oops??''");
  if (oops) console.log("  (the thumbs:", oops + ")");
  if (!played) bad(`game ${part} wasn't over in the time given`), await look(g, "time-is-up");
  if (played && part === 1) for (const tab of ["Player", "Phone", "Season", "Legacy"]) if (await g.tap(tab, true)) await sleep(1200), await hear(tab);
  writeFileSync(file, await g.eval<string>("(async()=>JSON.stringify(await (await import('/src/lib/career/store.ts')).loadCareer('nfl',0)))()"));
}

/** The cards round a career game, on four shapes of screen: is the one gold button always there to press? cards 1 */
async function cards(g: Page) {
  const shapes = [[390, 844], [844, 390], [375, 667], [667, 375]] as const;
  const each = async (name: string, words: string) => {
    for (const [w, h] of shapes) {
      await g.size(w, h);
      await sleep(900);
      const at = await g.eval<{ there: boolean; more: number }>(`(()=>{const l=[...document.querySelectorAll('button')].filter(b=>b.innerText.trim().toLowerCase()===${JSON.stringify(words.toLowerCase())}&&b.getClientRects().length);const b=l.at(-1);if(!b)return {there:false,more:-1};const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;const h=x>0&&y>0&&x<innerWidth&&y<innerHeight?document.elementFromPoint(x,y):null;let p=b.parentElement;while(p&&!(p.scrollHeight>p.clientHeight+3&&/auto|scroll/.test(getComputedStyle(p).overflowY)))p=p.parentElement;const whole=r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;return {there:!!h&&(b===h||b.contains(h))&&whole,more:p?p.scrollHeight-p.clientHeight:0}})()`);
      console.log(`  ${name} ${w}x${h}: ${words} ${at.there ? "is on the screen" : "IS NOT ON THE SCREEN"}, ${at.more} px more to scroll`);
      if (!at.there) bad(`${name}, ${w}x${h}: ${words} isn't on the screen`);
      await g.shot(`${name}-${w}x${h}`);
    }
    await g.size(W, H);
    await sleep(700);
  };
  for (const [sport, pos, slot] of ([["nfl", "QB", "cf0"], ["nba", "PG", "cb0"]] as const).filter(([s]) => !more.length || more.includes(s))) {
    console.log(`== ${sport}`);
    await g.eval(`(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),S=await import('/src/lib/career/store.ts');const kit=await K.loadKit('${sport}');const t=kit.engine.tables['${pos}'];
      let s=C.newCareer(kit,'${sport}',0,{first:'Danny',last:'Okafor',num:'11',town:'Gary',origin:kit.world.origins[0].id,build:t.starters[1].build,look:{skin:'#e8b894',head:'a',face:{},hair:{style:'short',color:'#5a3a22'},beard:{style:'none',color:'#5a3a22'},shape:{},tattoos:{armL:'b',armR:'s1'}},gear:{}},2026,21,1);
      for(let i=0;i<8;i++){while(s.story.queue[0])s=C.reply(kit,s,s.story.queue[0].id,s.story.queue[0].choices?.[0]?.id);const n=kit.world.now(s.world,s.player).todos[0];if(!n||n.kind==='game')break;s=C.act(kit,s,n.id,{...(n.options?.[0]?{option:n.options.find(o=>!o.locked).id}:{}),score:65}).save}
      await S.writeCareer(s,S.cardOf(kit,s,60))})()`);
    await g.eval("localStorage.setItem('bb-career-toured','1')");
    await g.go(`/rebuild/${slot}`, 3500);
    for (let i = 0; i < 12 && (await g.eval("!!document.querySelector('.cr-story')")); i++) (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption")), await sleep(300);
    await g.shot(`${sport}-home`);
    await g.css(".cr-next .rx-cta");
    if (!(await g.until("document.querySelector('.rx-page .rx-choice')", 8000))) return bad(`${sport}: no way to the game: ${(await words(g)).slice(0, 160)}`);
    await press(g, "Just the moments", "!document.querySelector('.rx-page')");
    if (sport === "nfl") {
      if (!(await g.until("[...document.querySelectorAll('button')].some(b=>/^kick off$/i.test(b.innerText.trim()))", 30000))) return bad("nfl: the card before the kick never came");
      await sleep(1500);
      await each("nfl-before", "Kick off");
      // (The scripted thumb presses every gold button: not the last one, that's what is looked at.)
      await g.eval("document.addEventListener('click',e=>{if(e.target.closest?.('button')?.innerText.trim()==='Done'){e.stopImmediatePropagation();e.preventDefault()}},true)");
      await g.eval(BALL_BOT);
    } else {
      if (!(await scene(g, "nba"))) return bad("the court never came");
      await g.eval(`(async()=>{const [B,R,S]=await Promise.all([import('/src/lib/rebuild/nba/play/bot.ts'),import('/src/lib/games/rng.ts'),import('/src/lib/rebuild/nba/play/sim.ts')]);const rng=R.makeRng(5),of=new WeakMap(),f=S.HoopSim.prototype.step;S.HoopSim.prototype.step=function(){if(this.career){let t=of.get(this);if(!t)of.set(this,(t=new B.WholeThumb(this,this.career.team,rng,'ordinary','ordinary')));t.press()}return f.call(this)}})()`);
    }
    await g.eval("window.__spy?.();window.__fast=1");
    const t0 = Date.now();
    let over = false;
    while (Date.now() - t0 < 100e3 && !over) {
      over = await g.eval<boolean>(`/Your grade/i.test(document.body.innerText)&&[...document.querySelectorAll('button')].some(b=>b.innerText.trim()==='${sport === "nfl" ? "Done" : "Continue"}')`);
      if (over) break;
      if (await g.eval("!!window.__want")) await g.eval("window.__want=null");
      (await g.tap("Take the floor")) || (await g.tap("Check in")) || (await g.tap("Keep playing")) || (await g.tap("See your night")) || (sport === "nfl" && (await g.eval("(()=>{const b=[...document.querySelectorAll('.rb-cta')].filter(b=>b.getClientRects().length&&b.innerText.trim()!=='Done').at(-1);b?.click();return !!b})()"))) || (await g.tap("Got it"));
      await g.eval(`document.querySelector('[aria-label$="Tap to go on."]')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`);
      await sleep(450);
    }
    await g.eval("window.__fast=0;clearInterval(window.__bot)");
    if (!over) {
      await g.shot(`${sport}-not-over`);
      bad(`${sport}: no end card in the time given: ${(await g.text()).replace(/\n+/g, " | ").slice(-160)}`);
      continue;
    }
    await sleep(1200);
    await each(`${sport}-end`, sport === "nfl" ? "Done" : "Continue");
  }
}

const b = await browser();
try {
  const g = await b.page("first", W, H);
  await start(g, { "bb-career-sport": "nfl" });
  await g.eval("Object.keys(localStorage).filter(k=>/tour|hint|moves$|career/i.test(k)).forEach(k=>localStorage.removeItem(k))");
  await (what === "days" ? days(g) : what === "guys" ? guys(g) : what === "cards" ? cards(g) : first(g));
  await report(g, `football as a newcomer: ${what}`);
} catch (e) {
  bad("the check itself stopped: " + (e as Error).message);
} finally {
  console.log(`FAULTS ${bads.length}\n` + [...new Set(bads)].map((x) => " - " + x).join("\n"));
  await b.close();
}
