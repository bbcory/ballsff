/**
 * bun scripts/gameday/first-minutes.ts minutes 1 [nba|nfl] [size=844x390]: a new player's first ten minutes, from the career page through his first game and
 * back, always pressing the main button, with the seconds of every wait, the lines there are to read, and whether the button was on the screen.
 * ... old 1: careers, franchises and an outfit saved by an older version (OLD= a file), opened with arcade on and off, and played on.
 */
import { readFileSync } from "node:fs";
import { browser, sleep, type Page } from "./drive";
import { press, start } from "./modes";
const [what = "minutes", , ...more] = process.argv.slice(2);
const sport = more.includes("nfl") ? "nfl" : "nba";
const [W, H] = (more.find((m) => m.startsWith("size="))?.slice(5) ?? "844x390").split("x").map(Number) as [number, number];
const bads: string[] = [];
const bad = (s: string) => (bads.push(s), console.log("  !! " + s));
let n = 0;
const TOP = "[...document.querySelectorAll('.rx-sheet,[role=dialog],.rx-page,.cr-story')].filter(e=>e.getClientRects().length).at(-1)??[...document.querySelectorAll('.rebuild')].filter(e=>e.getClientRects().length).at(-1)??document.body";
interface Seen { key: string; title: string; words: string; lines: number; long: string[]; cta: string; there: boolean; down: number; wait: boolean }
/** What is on the screen: its words, how many lines there are to read (only what is longer than a label), the main button and whether a thumb can reach it as it stands. */
const LOOK = `(()=>{const top=${TOP};const vis=e=>e.getClientRects().length&&+getComputedStyle(e).opacity>.05;let lines=0;const long=[];
  for(const e of top.querySelectorAll('*')){if(!vis(e)||e.closest('button'))continue;const own=[...e.childNodes].filter(x=>x.nodeType===3).map(x=>x.data).join(' ').trim();if(own.length<26)continue;const r=e.getBoundingClientRect(),lh=parseFloat(getComputedStyle(e).lineHeight)||r.height;const k=Math.max(1,Math.round(r.height/lh));lines+=k;long.push(own.slice(0,90))}
  const l=[...top.querySelectorAll('.rx-cta,.rb-cta,.jp-snap')].filter(b=>!b.disabled&&vis(b));const b=l.at(-1);let there=false,down=0;if(b){const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;const h=x>0&&y>0&&x<innerWidth&&y<innerHeight?document.elementFromPoint(x,y):null;there=!!h&&(b===h||b.contains(h));down=Math.round(r.bottom-innerHeight)}
  const words=top.innerText.replace(/\\n+/g,' | ');return {key:words.replace(/[\\d:.]+/g,'#').slice(0,260),title:(top.querySelector('h1,h2,header b')?.innerText??'').slice(0,40),words,lines,long,cta:b?b.innerText.trim().replace(/\\n+/g,' ').slice(0,30):'',there,down,wait:/^(Loading|Taking|Setting)|Loading the|Taking the|Setting up/m.test(top.innerText)||!words.trim()}})()`;
const see = (g: Page) => g.eval<Seen>(LOOK);
const main = (g: Page) => g.eval<string>(`(()=>{const top=${TOP};const l=[...top.querySelectorAll('.rx-cta,.rb-cta,.jp-snap')].filter(b=>!b.disabled&&b.getClientRects().length);const b=l.at(-1);if(!b)return '';b.scrollIntoView({block:'nearest'});b.click();return b.innerText.trim().slice(0,40)})()`);
const type = (g: Page, label: string, v: string) =>
  g.eval<boolean>(`(()=>{const i=[...document.querySelectorAll('label')].find(l=>l.innerText.trim().toLowerCase().startsWith(${JSON.stringify(label.toLowerCase())}))?.querySelector('input');if(!i)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(v)});i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);

async function minutes(g: Page) {
  const rows: { at: number; what: string; wait: number; lines: number; cta: string; there: boolean; down: number; pic: string; long: string[] }[] = [];
  const asked: string[] = [];
  const t0 = Date.now();
  let last = "", pressed = Date.now(), named = false, game = false, played = false, same = 0;
  /** A new screen: how long it took to come, what is on it. */
  const note = async (s0: Seen, name: string) => {
    const came = (Date.now() - pressed) / 1000;
    // (A page slides in: where its button is counts once it stands.)
    await sleep(420);
    const s = await see(g).then((x) => (x.key.slice(0, 40) === s0.key.slice(0, 40) ? x : s0));
    const pic = `${String(++n).padStart(2, "0")}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 28)}`;
    await g.shot(pic);
    rows.push({ at: Math.round((Date.now() - t0) / 1000), what: name, wait: came, lines: s.lines, cta: s.cta, there: s.there, down: s.down, pic, long: s.long });
    if (/swipes?\b/i.test(s.words) && /buttons\b/i.test(s.words)) asked.push(`${name} (${pic})`);
    if (/undefined|NaN|\[object/.test(s.words)) bad(`${name}: a code in the words`);
  };
  await g.go("/rebuild?at=career", 0);
  // (`one`: one practice and one game are enough.)
  let practised = 0;
  while (Date.now() - t0 < 250e3) {
    if (more.includes("one") && practised > 1) break;
    const s = await see(g);
    if (s.wait || s.key === last) {
      if (++same > 260) { bad(`nothing happens on: ${s.words.slice(0, 160)}`); await g.shot("stuck"); break; }
      if (same < 12 || s.wait) { await sleep(60); continue; }
    }
    if (s.key !== last && !s.wait) {
      const place = await g.eval<string>("document.querySelector('.cr-story')?'Story':/Your grade/i.test(document.body.innerText)?'Grade':document.querySelector('.rx-page')?'Page':document.querySelector('.rx-sheet')?'Sheet':document.querySelector('.cr-next')?'Home':'Game'");
      if (!game || place !== "Game" || n < 42) await note(s, `${place} ${s.title || s.words.slice(0, 24)}`);
      last = s.key;
      if (place === "Home" && game) await g.eval("window.__fast=0");
      if (played && place === "Home") break;
      if (place === "Grade") played = true, await g.eval("window.__fast=0");
    }
    same = 0;
    await sleep(game ? 250 : 120);
    pressed = Date.now();
    const on = await g.eval<string>("document.querySelector('.cr-story')?'story':/Your grade/i.test(document.body.innerText)?'grade':document.querySelector('.rx-page .rx-choice')&&/moments/i.test(document.body.innerText)?'pregame':''");
    if (on === "story") { (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption")); await sleep(150); continue; }
    if (on === "pregame") {
      await g.tap("Just the moments");
      game = true;
      const s0 = Date.now();
      await g.until("!document.querySelector('.rx-page')", 4000, 60);
      await g.until("[...document.querySelectorAll('canvas')].some(c=>c.clientHeight>200)", 40000, 60);
      const court = (Date.now() - s0) / 1000;
      await g.until("!/Loading|Taking the|Setting up/.test(document.body.innerText)", 40000, 60);
      console.log(`  the game: a canvas after ${court.toFixed(1)} s, nothing loading after ${((Date.now() - s0) / 1000).toFixed(1)} s`);
      if (sport === "nba")
        await g.eval(`(async()=>{const at=(f)=>performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes(f))??f;const [B,R,S]=await Promise.all([import(at('/src/lib/rebuild/nba/play/bot.ts')),import(at('/src/lib/games/rng.ts')),import(at('/src/lib/rebuild/nba/play/sim.ts'))]);const rng=R.makeRng(5),of=new WeakMap(),f=S.HoopSim.prototype.step;S.HoopSim.prototype.step=function(){window.__live??=Date.now();if(this.career){let t=of.get(this);if(!t)of.set(this,(t=new B.WholeThumb(this,this.career.team,rng,'ordinary','ordinary')));t.press()}return f.call(this)}})()`);
      // The first forty seconds as they are, then quickly.
      setTimeout(() => void g.eval("window.__spy?.();window.__fast=1").catch(() => undefined), 40e3);
      continue;
    }
    if (!named && (await g.eval("!!document.querySelector('.cr-input')"))) await type(g, "First", "Danny"), await type(g, "Last", "Okafor"), (named = true), await sleep(250);
    // A practice: one press brought him here; how long until it begins by itself, then out again (his thumb here can't shoot).
    if (await g.eval("!!document.querySelector('canvas')&&/\\bSTAFF\\b/.test(document.body.innerText)&&!document.querySelector('.rx-page')")) {
      practised++;
      const s0 = Date.now();
      const begun = await g.until("[...document.querySelectorAll('div')].some(d=>/^1 of \\d+$/.test(d.innerText?.trim()??''))", 15000, 60);
      console.log(begun ? `  practice begins by itself after ${((Date.now() - s0) / 1000).toFixed(1)} s` : "  !! practice never began by itself");
      await sleep(400);
      await g.shot(`practice-${n}`);
      await g.css("[aria-label=Pause]");
      await sleep(600);
      await g.tap("Leave game");
      await sleep(700);
      if (!(await g.tap("Skip practice"))) bad("no way to skip a practice from his home page");
      await sleep(300);
      last = "";
      continue;
    }
    const did =
      (await main(g)) || ((await g.tap("See what it earned you")) && "See what it earned you") || ((await g.tap("Continue", true)) && "Continue") || ((await g.tap("Next", true)) && "Next") || ((await g.tap("Got it", true)) && "Got it") || ((await g.tap("Take the floor")) && "Take the floor") || ((await g.tap("Check in")) && "Check in") || ((await g.tap("See your night")) && "See your night") || ((await g.tap("Keep playing")) && "Keep playing") || ((await g.tap("Create your player")) && "Create your player") || ((await g.tap("Skip it for an average day")) && "Skip") || ((await g.css(".rx-page .rx-choice")) && "the first choice");
    if (!did) await g.eval(`document.querySelector('[aria-label$="Tap to go on."]')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`);
    await sleep(60);
  }
  await g.eval("window.__fast=0");
  if (!played) bad("the first game wasn't over in the time given");
  const live = await g.eval<number>("window.__live??0");
  console.log(`  whole walk ${Math.round((Date.now() - t0) / 1000)} s, first live second of the game at ${live ? Math.round((live - t0) / 1000) : "?"} s`);
  for (const r of rows) console.log(`${String(r.at).padStart(4)} s | ${r.what} | came after ${r.wait.toFixed(1)} s | ${r.lines} lines | ${r.cta ? `${r.cta}${r.there ? "" : ` NOT ON THE SCREEN (${r.down} px down)`}` : "no main button"} | ${r.pic}`);
  console.log("WAITS", rows.filter((r) => r.wait > 1).sort((a, b) => b.wait - a.wait).slice(0, 8).map((r) => `${r.wait.toFixed(1)} s ${r.what}`).join("; "));
  console.log("READING", rows.filter((r) => r.lines > 2).sort((a, b) => b.lines - a.lines).slice(0, 14).map((r) => `${r.lines} ${r.what}: ${r.long.join(" / ").slice(0, 420)}`).join("\n        "));
  console.log("BUTTON DOWN", rows.filter((r) => r.cta && !r.there).map((r) => `${r.what} (${r.cta}, ${r.down} px)`).join("; "));
  console.log("SWIPES OR BUTTONS on:", asked.join("; ") || "nowhere", "| kept:", await g.eval("localStorage.getItem('bb-thumb')"));
  for (const x of g.problems()) if (!x.startsWith("warning")) bad(x);
}

async function old(g: Page) {
  const o = JSON.parse(readFileSync(process.env["OLD"]!, "utf8"));
  for (const arcade of ["1", "0"]) {
    await g.go(`/privacy?arcade=${arcade}`, 300);
    await g.eval(`localStorage.setItem('bb-arcade','${arcade}');localStorage.setItem('bb-career-toured','1');localStorage.setItem('bb-park-outfit',${JSON.stringify(o.outfit)})`);
    const wrote = await g.eval<string>(`(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),S=await import('/src/lib/career/store.ts'),F=await import('/src/lib/rebuild/store.ts');await import('/src/lib/rebuild/nba/wire.ts');const N=await import('/src/lib/rebuild/nba/store.ts');const o=${JSON.stringify(o)};
      for(const [k,s] of [['nba',o.cb],['nfl',o.cf]]){const kit=await K.loadKit(k);s.slot=0;await S.writeCareer(s,S.cardOf(kit,s,C.ovrOf(kit,s.player)))}o.nfl.slot=0;o.nba.slot=0;await F.writeSave(o.nfl,'3-2');await N.writeNbaSave(o.nba);return 'written'})()`);
    console.log(`arcade ${arcade === "1" ? "on" : "off"}: ${wrote}`);
    for (const [name, path, must] of [["career basketball", "/rebuild/cb0", o.cb.player.last], ["career football", "/rebuild/cf0", o.cf.player.last], ["franchise football", "/rebuild/0?tab=hub", ""], ["franchise basketball", "/rebuild/n0?tab=hub", ""]] as const) {
      await g.go(path, 2500);
      for (let i = 0; i < 25 && (await g.eval("!!document.querySelector('.cr-story')")); i++) (await g.css(".cr-answers button")) || (await g.css(".cr-story footer button")) || (await g.css(".cr-caption")), await sleep(200);
      const t = await g.text();
      const pic = `old-${arcade}-${name.replace(" ", "-")}`;
      await g.shot(pic);
      console.log(`  ${name}: ${t.replace(/\n+/g, " | ").slice(0, 230)}`);
      if (t.trim().length < 60 || /something went wrong|couldn.t (load|open)|undefined|NaN/i.test(t)) bad(`${name}, arcade ${arcade}: doesn't open right (${pic})`);
      if (must && !t.toUpperCase().includes(must.toUpperCase())) bad(`${name}, arcade ${arcade}: his name isn't there`);
      for (const x of g.problems()) if (!x.startsWith("warning")) bad(`${name}, arcade ${arcade}: ${x}`);
      // On he goes: one game, the way the app books it, and the page again.
      if (name.startsWith("career")) {
        await g.css(".cr-next .rx-cta");
        await sleep(900);
        const sim = await g.tap("Sim it");
        await sleep(2500);
        const after = await g.text();
        console.log(`    ${sim ? "simmed his next game" : "what comes next"}: ${after.replace(/\n+/g, " | ").slice(0, 150)}`);
        if (after.trim().length < 60) bad(`${name}, arcade ${arcade}: nothing after the next step`);
      } else {
        const on = await g.eval<string>(name.endsWith("football") ? "(async()=>{const S=await import('/src/lib/rebuild/store.ts'),N=await import('/src/lib/rebuild/season.ts');const s=await S.loadSave(0);const w=s.week;N.simWeek(s);N.advanceCalendar(s);await S.writeSave(s,'4-2');return 'week '+w+' to '+(await S.loadSave(0)).week})()" : "(async()=>{const S=await import('/src/lib/rebuild/nba/store.ts'),Z=await import('/src/lib/rebuild/nba/season.ts');const s=await S.loadNbaSave(0);const d=s.day;Z.simDay(s);Z.simToNextGame(s);await S.writeNbaSave(s);return 'day '+d+' to '+(await S.loadNbaSave(0)).day})()");
        await g.go(path, 2000);
        console.log(`    played on: ${on}; the page again: ${(await g.text()).replace(/\n+/g, " | ").slice(0, 90)}`);
      }
      for (const x of g.problems()) if (!x.startsWith("warning")) bad(`${name}, arcade ${arcade}, played on: ${x}`);
    }
    await g.go("/rebuild?at=gameday&sport=nba", 1500);
    if (arcade === "1") {
      await press(g, "Park: 3 on 3", "[...document.querySelectorAll('h2')].some(e=>/^Park$/.test(e.innerText.trim()))");
      await sleep(1200);
      await g.tap("Closet", true);
      await sleep(9000);
      await g.shot("old-1-closet");
      const now = await g.eval<string>("localStorage.getItem('bb-park-outfit')");
      now === o.outfit ? console.log("  outfit: as it was saved") : bad(`outfit changed: ${now}`);
      console.log("  worn:", await g.eval("(async()=>{const M=await import('/src/components/park/clothes/mine.ts');return JSON.stringify(M.myOutfit())})()"));
    } else if (/Park/.test(await g.text())) bad("arcade off: Park is there");
    for (const x of g.problems()) if (!x.startsWith("warning")) bad(`outfit, arcade ${arcade}: ${x}`);
  }
}
/** gear 1: a football career that earned things before gear could open: it is said once, and he can wear it. */
async function gear(g: Page) {
  const o = JSON.parse(readFileSync(process.env["OLD"]!, "utf8"));
  o.cf.facts.push({ k: "title", v: "conf", s: 2025, at: 1 }, { k: "sponsor", v: "Vantor", s: 2025, at: 1 }, { k: "game.rival", v: "won", s: 2025, at: 1 });
  o.cf.story.queue = [];
  await g.go("/rebuild?at=career", 800);
  await g.eval(`(async()=>{const K=await import('/src/lib/career/kit.ts'),C=await import('/src/lib/career/core.ts'),S=await import('/src/lib/career/store.ts');const s=${JSON.stringify(o.cf)};const kit=await K.loadKit('nfl');s.slot=0;await S.writeCareer(s,S.cardOf(kit,s,C.ovrOf(kit,s.player)));localStorage.setItem('bb-career-toured','1')})()`);
  await g.go("/rebuild/cf0", 2000);
  await g.css(".cr-next .rx-cta");
  await sleep(900);
  await g.css(".rx-page .rx-choice");
  await sleep(1500);
  await g.shot("gear-said");
  const t = await g.text();
  /New to wear/.test(t) ? console.log("  ok said:", t.match(/New to wear[^\n]*/)?.[0]) : bad("nothing said about the gear he earned");
  await g.go("/rebuild/cf0?view=player", 2000);
  await g.tap("Look and gear");
  await sleep(1500);
  await g.tap("Head", true);
  await sleep(1500);
  for (const what of ["Chrome", "Old school"]) {
    const was = await g.eval<string>(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim().startsWith('${what}'));if(!b)return 'not there';b.scrollIntoView({block:'center'});if(b.disabled)return 'locked: '+b.innerText;b.click();return 'open'})()`);
    was === "open" ? console.log(`  ok ${what} is open`) : bad(`${what}: ${was}`);
    await sleep(900);
  }
  await g.shot("gear-worn");
  console.log("  still locked:", await g.eval("[...document.querySelectorAll('button:disabled')].filter(b=>b.getClientRects().length).map(b=>b.innerText.replace(/\\n+/g,': ')).join(' | ')"));
}
const b = await browser();
try {
  const g = await b.page("first-minutes", W, H);
  await start(g, { "bb-career-sport": sport });
  await g.eval("Object.keys(localStorage).filter(k=>/tour|hint|moves$|career-|thumb/i.test(k)&&k!=='bb-career-sport').forEach(k=>localStorage.removeItem(k))");
  await (what === "old" ? old(g) : what === "gear" ? gear(g) : minutes(g));
} catch (e) {
  bad("the check itself stopped: " + (e as Error).message);
} finally {
  console.log(`FAULTS ${bads.length}\n` + [...new Set(bads)].map((x) => " - " + x).join("\n"));
  await b.close();
}
