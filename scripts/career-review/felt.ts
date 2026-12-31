/**
 * What each rating really does, on its own job: the same player plays the same games with it at 60, 75 and 90, and only what that rating is for is
 * counted. Where the game says what chance it gave (a shot), the chance is counted, not the luck. The builder's screens read the result (lib/career/felt.ts).
 * The thumb plays to the rating (a dunker drives and dunks, a post player backs his man down), and around it is a real even player of 23, not
 * the same number in everything: both hid ratings before (Football gameplay found that, Dec 25).
 *   bun scripts/career-review/felt.ts <POS> <games> [k,k]      (through heavy.sh). One JSON line for each rating.
 */
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import type { Build, BuilderTable, CareerPlayer, Pie, Ratings, Slice } from "@/lib/career/contract";
import { blankBuild } from "@/lib/career/math";
import { BADGES } from "@/lib/career/nba/engine/badges";
import { FEEL } from "@/lib/career/nba/engine/attrs";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { toGame } from "@/lib/career/nba/engine/player";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { Thumb } from "@/lib/career/nba/engine/thumb";
import { cueFor } from "@/lib/rebuild/nba/play/arcade";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { openMax, openOverall, openRest, openSet, openStyles, rolesOf, scratch, spendFor } from "@/lib/career/open";
import { openName } from "@/lib/career/open-names";
import { abilitiesOf, pieOf } from "@/lib/career/pie";
import { autoStep } from "@/lib/career/nfl/engine/auto";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { tables } from "@/lib/career/nfl/engine/tables";
import { newSave, rosterOf } from "@/lib/rebuild/season";
const [pos = "SG", games = "12", only = ""] = process.argv.slice(2), G = Number(games), NBA = ["PG", "SG", "SF", "PF", "C"], nba = NBA.includes(pos), SKILL = Number(process.env["THUMB"] ?? 0.7), LEVELS = [60, 75, 90];
const t = { ...TABLES, ...tables() }[pos as "SG"] as unknown as BuilderTable, attrs = t.groups.flatMap((g) => g.attrs), mid = blankBuild(t).body, want = only.split(",").filter(Boolean);
const look: any = { skin: "#7a4f35", hair: { style: "twists", color: "#17120f" }, beard: { style: "goatee", color: "#17120f" }, face: {}, shape: {}, tattoos: {} };
const man = (r: Ratings): CareerPlayer => ({ id: "me-1", first: "A", last: "B", num: "1", town: "", origin: "", sport: nba ? "nba" : "nfl", open: true, pos: pos as any, age: 26, body: mid, ceil: { ...r, ...(nba ? { [FEEL]: 86 } : {}) }, now: { ...r, ...(nba ? { [FEEL]: 86 } : {}) }, part: {}, points: 0, breaks: 0, look, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 });
// (WITH=dnk:88,lay:80 : somebody who already has those, for a rating that only counts together with another.)
const AROUND: Ratings = { ...t.start(spendFor(t, scratch(t, mid), rolesOf(t)[0]!), 23), ...Object.fromEntries((process.env["WITH"] ?? "").split(",").filter(Boolean).map((x) => [x.split(":")[0]!, Number(x.split(":")[1])])) };
/** What the thumb is after with the ball: to the rim, a short stop, a man on his back. Everything else as the scripted thumb does it. */
const AIM: Record<string, "rim" | "short" | "post" | "hands"> = { stl: "hands", blk: "hands", lay: "rim", dnk: "rim", str: "rim", vrt: "rim", swb: "rim", cls: "short", pst: "post" };
class Purpose {
  private th: Thumb;
  private last = 0;
  private saw = "";
  constructor(private h: any, private rng: ReturnType<typeof makeRng>, private aim: "rim" | "short" | "post" | "hands" | undefined) { this.th = new Thumb(h, rng, SKILL); }
  press() {
    const s = this.h, me = s.me(), has = me && s.ball.state === "held" && s.ball.holder === me.i;
    if (this.aim === "hands" && me && me.side === 1 && s.phase === "live") {
      // Like a thumb that watches the two buttons: on gold it answers, once, most of the time.
      const c = cueFor(s, me);
      s.stick(s.career.team, 0, 0);
      if (c.act && (c.act === "steal" ? c.steal : c.big) === 2 && this.saw !== c.id) { this.saw = c.id; if (this.rng.next() < SKILL) c.act === "steal" ? s.steal(s.career.team) : s.contest(s.career.team); }
      return;
    }
    if (!this.aim || this.aim === "hands" || !has || me.shot || s.phase !== "live" || me.side !== 0 || me.act !== "idle") return this.th.press();
    if (s.n - this.last < 4) return;
    this.last = s.n;
    const team = s.career.team, rim = rimDist(me.x, me.y) || 1, [ux, uy] = [(CT.rimX - me.x) / rim, (CT.rimY - me.y) / rim], v = Math.hypot(me.vx, me.vy), d = s.ents[me.man], open = s.openness(me), read = s.peek(me);
    if (s.hurry() < 1.5) { s.shootDown(team); return; }
    if (this.aim === "rim") { if (read.kind === "dunk" || (rim < 8.5 && read.kind === "layup")) { s.shootDown(team); return; } }
    if (this.aim === "short" && rim < 4.8) { s.stick(team, 0, 0); if (v < 3 && (open > 0 || s.hurry() < 6)) s.shootDown(team); return; }
    // (A post move is a slow one close in with a body on him.)
    if (this.aim === "post" && rim < 6.5) { s.stick(team, 0, 0); if (v < 2.5 && (open < 0 || s.hurry() < 6)) s.shootDown(team); return; }
    const blocked = !!d && Math.hypot(d.x - me.x, d.y - me.y) < 4.2 && (d.x - me.x) * ux + (d.y - me.y) * uy > 0, side = d && (d.x - me.x) * uy - (d.y - me.y) * ux > 0 ? 1 : -1, bend = blocked && this.aim !== "post" ? 0.8 * side : 0;
    s.stick(team, ux * Math.cos(bend) - uy * Math.sin(bend), ux * Math.sin(bend) + uy * Math.cos(bend));
  }
}
/** The two skills a pie has the most of. */
const chosenTwo = (pie: Pie) => [...t.pies.skill].sort((a, b) => pie.skill[b.k]! - pie.skill[a.k]!).slice(0, 2) as [Slice, Slice];
/** A tally: [sum, how many]. A rate is sum / many; a count a game has the games as its many. */
class Tally { m = new Map<string, [number, number]>(); /** Counted apart, when set (his takeover is on, or not). */ tag = ""; add(k: string, v: number, n = 1) { if (this.tag) { const y = this.m.get(k + this.tag) ?? [0, 0]; y[0] += v; y[1] += n; this.m.set(k + this.tag, y); } const x = this.m.get(k) ?? [0, 0]; x[0] += v; x[1] += n; this.m.set(k, x); } }
const squad = (tag: string, lvl: number): any[] => Array.from({ length: 10 }, (_, k) => { const big = k % 5, v = lvl - (k >= 5 ? 6 : 0); return { id: `${tag}${k}`, n: `${tag} Player${k}`, j: String(k + 10), p: NBA[big], ht: 74 + big * 2.5, wt: 190 + big * 16, a: { ins: v + big * 2, mid: v, tp: v - big * 3, ft: v, hnd: v - big * 4, pas: v - big * 3, orb: v - 12 + big * 5, drb: v - 8 + big * 4, idf: v - 8 + big * 4, pdf: v - big * 2, stl: v, blk: v - 12 + big * 5, ath: v, iq: v }, td: { us: 50, t3: 35, rim: 45, fd: 40 } }; });
function hoops(p: CareerPlayer, seed: number, T: Tally, k: string) {
  const at = NBA.indexOf(pos), us = squad("u", 76).map((x, k) => (k === at ? toGame(p) : x)), side = (roster: any[], ab: string) => ({ name: ab, ab, c: "#112233", c2: "#ffffff", ovr: 78, roster });
  const g = new CareerGame({ sport: "nba", mode: "full", level: "pro", seed, player: p, us: side(us, "US"), them: side(squad("t", 76), "TH"), home: true, role: { starter: true, share: 0.75 }, trust: 60, chem: 60 } as any, { arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true } as any), rng = makeRng(seed + 5);
  T.add("Takeovers a game", 0);
  const c: Record<string, number> = { "Times he gets past his man": 0, "Times he leaves his man behind": 0, "Dunks": 0, "Times he loses the ball": 0, "Steals": 0, "Blocks": 0, "Offensive rebounds": 0, "Defensive rebounds": 0, "Times his man gets past him": 0, "Assists": 0, "Points": 0 };
  while (g.carry()) {
    const h: any = g.hoop!, th = new Purpose(h, rng, AIM[k]); let seen = 0, passed = -999, to = -1;
    for (let i = 0; i < 60 * 60 * 8; i++) {
      th.press();
      // (MODE=take: he never has it, or taps it as soon as it is full.)
      const tk = (p as { take?: string }).take;
      if (tk === "tap") { T.tag = h.n < h.sigUntil ? " | on" : " | off"; if (i % 6 === 0) T.add("Takeover on, of his time", h.n < h.sigUntil ? 100 : 0); }
      if (tk === "no") h.sigHeat = 0;
      else if (tk && h.sigReady && h.phase === "live") { if (h.takeOver()) T.add("Takeovers a game", 1, 0); }
      const done = g.tick(), me = h.me();
      if (me && h.phase === "live") {
        const v = Math.hypot(me.vx, me.vy), has = h.ball.state === "held" && h.ball.holder === me.i;
        if (i % 6 === 0) T.add("Time on the floor he is tired", (h.energy?.[me.team]?.[me.ri] ?? 1) < 0.62 ? 100 : 0);
        if (v > 8 && (h.energy?.[me.team]?.[me.ri] ?? 1) < 0.62) T.add("Running speed when he is tired", v * 0.6818);
        if (v > 8) T.add(has ? "Speed with the ball" : "Running speed", v * 0.6818);
      }
      for (; seen < h.events.length; seen++) {
        const e = h.events[seen]; if (!me) continue;
        const mine = e.e === me.i, who = e.e !== undefined ? h.ents[e.e] : null, theirs = who && who.team !== me.team;
        if (e.k === "release") {
          const what = e.kind === "dunk" ? "Dunks that go in" : e.kind === "layup" ? (Math.hypot(who.vx, who.vy) < 4 ? (mine && h.openness(who) < 0 && AIM[k] === "post" ? "Post shots that go in" : "Lay-ups from a stop that go in") : "Lay-ups that go in") : e.kind === "ft" ? "Free throws that go in" : e.three ? "Threes that go in" : e.dist < 9 ? "Short shots that go in" : "Mid-range shots that go in";
          if (mine) {
            T.add(what, 100 * e.chance);
            if (e.kind === "jumper" && h.openness(who) < 0) T.add("Covered jump shots that go in", 100 * e.chance);
            if (e.kind === "dunk" || e.kind === "layup") T.add("Shots at the rim that are dunks", e.kind === "dunk" ? 100 : 0);
            // The same shots, by whether somebody was on him.
            if (e.kind !== "ft" && Math.hypot(who.x - CT.rimX, who.y - CT.rimY) < 8 && e.kind !== "dunk") T.add(h.openness(who) > 0 ? "Open shots near the basket" : "Covered shots near the basket", 100 * e.chance);
          }
          else if (!theirs && e.e === to && e.n - passed < 200) T.add("A teammate's shot off his pass", 100 * e.chance);
          if (theirs) { const near = Math.hypot(who.x - me.x, who.y - me.y); if ((e.kind === "layup" || e.kind === "dunk") && near < 8) T.add("Shots at the rim against him", 100 * e.chance); if (e.kind === "jumper" && near < 7) T.add("Jump shots against him", 100 * e.chance); }
        }
        if (e.k === "pass" && mine) { passed = e.n; to = e.to; T.add("Passes picked off", 0); }
        if (e.k === "steal" && mine) { if (e.how === "pass") T.add("Passes picked off", 100, 0); c["Times he loses the ball"]!++; }
        if (e.k === "steal" && e.by === me.i) c["Steals"]!++;
        // (First step, stamina and vision are counted where Basketball gameplay says they show, Dec 26.)
        if ((e.k === "down" && e.by === me.i) || (e.k === "move" && mine && e.beat >= 12)) c["Times he leaves his man behind"]!++;
        if (e.k === "move" && mine) { if (e.beat > 8) c["Times he gets past his man"]!++; T.add("Dribble moves that beat his man", e.beat > 8 ? 100 : 0); }
        if (e.k === "move" && theirs && who.man !== undefined && me.man === who.i) T.add("Dribble moves that beat him", e.beat > 8 ? 100 : 0);
        if (e.k === "make" && mine && e.kind === "dunk") c["Dunks"]!++;
        if (e.k === "block" && e.by === me.i) c["Blocks"]!++;
      }
      if (done) break;
    }
    g.settle();
  }
  T.tag = "";
  const b = g.byHand; c["Offensive rebounds"] = b.orb; c["Defensive rebounds"] = b.drb; c["Assists"] = b.ast; c["Points"] = b.pts; c["Blocks"] = b.blk;
  for (const [k, v] of Object.entries(c)) if (k !== "Times his man gets past him") T.add(k, v);
  const [us2, them2] = g.score ?? [0, 0]; T.add("His team wins by", us2 - them2);
}
const HOOP: Record<string, string[]> = {
  cls: ["Lay-ups from a stop that go in", "Short shots that go in", "Open shots near the basket", "Covered shots near the basket"], lay: ["Lay-ups that go in"], dnk: ["Shots at the rim that are dunks", "Dunks", "Dunks that go in"], pst: ["Covered shots near the basket", "Open shots near the basket", "Post shots that go in", "Lay-ups from a stop that go in", "Short shots that go in"], mid: ["Mid-range shots that go in"], tp: ["Threes that go in"], ft: ["Free throws that go in"],
  hnd: ["Dribble moves that beat his man", "Times he gets past his man", "Times he loses the ball"], swb: ["Speed with the ball", "Times he gets past his man"], pac: ["Passes picked off", "A teammate's shot off his pass", "Assists"], vsn: ["A teammate's shot off his pass", "Assists", "Passes picked off"],
  idf: ["Shots at the rim against him"], pdf: ["Jump shots against him", "Dribble moves that beat him"], stl: ["Steals"], blk: ["Blocks"], orb: ["Offensive rebounds"], drb: ["Defensive rebounds"], spd: ["Running speed", "Speed with the ball"], acc: ["Times he leaves his man behind", "Times he gets past his man"], vrt: ["Covered jump shots that go in", "Covered shots near the basket", "Shots at the rim that are dunks", "Dunks", "Blocks", "Offensive rebounds"], str: ["Lay-ups that go in", "Offensive rebounds", "Points"], sta: ["Time on the floor he is tired", "Running speed when he is tired", "Running speed", "Threes that go in", "Mid-range shots that go in", "Points"],
};
const save = nba ? null : newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3), team = (x: number) => ({ name: "", ab: save!.teams[x]!.ab, c: "", c2: "", ovr: 80, roster: rosterOf(save!, x) });
function football(p: CareerPlayer, seed: number, T: Tally, _k: string) {
  const g: any = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 700 + seed, player: p, us: team(seed % 32), them: team((seed * 7 + 9) % 32), home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60 } as any), rng = makeRng(seed + 1), f: Record<string, number> = {};
  g.arcade = [0, 0];
  for (let b = g.next(), n = 0; b && n < 400; b = g.next(), n++) {
    const s = b.down.sim; let top = 0;
    for (let k = 0; k < 2400 && !s.result; k++) { if (s.phase === "pre") s.snap(); else autoStep(b.down, SKILL, rng); b.down.step(); const v = Math.hypot(b.down.me.vx, b.down.me.vy); if (v > top) top = v; }
    const r = b.down.report(); g.done(r);
    if (top > 5) T.add("Top speed on a play", top * 2.0455);
    for (const [k, v] of Object.entries(r.feats as Record<string, number>)) f[k] = (f[k] ?? 0) + v;
    const x = r.result, me = b.down.me.id;
    if (pos === "QB" && ["pass", "inc", "int"].includes(x.kind)) { const d = x.air ?? 0, say = d >= 18 ? "Deep throws caught" : d >= 9 ? "Middle throws caught" : "Short throws caught"; T.add(say, x.kind === "pass" ? 100 : 0); T.add("Throws caught", x.kind === "pass" ? 100 : 0); if (x.kind === "pass") T.add("Yards a completion", x.yards); }
    if (pos === "QB" && x.kind === "sack") T.add("Sacks taken", 1, 0);
    if (pos !== "QB" && x.target === me && ["pass", "inc", "int"].includes(x.kind)) { T.add("Throws to him he catches", x.kind === "pass" ? 100 : 0); if (x.kind === "pass") T.add("Yards after the catch", x.yards - (x.air ?? 0)); }
    if (x.kind === "run" && x.by !== me && pos === "RB" && x.carrier !== undefined ? x.carrier === me : x.kind === "run" && pos === "RB") T.add("Yards a run", x.yards);
  }
  const r = g.result(), st = r.stats;
  const n = (k: string) => f[k] ?? 0;
  const c: Record<string, number> = { "Open when the ball could come": n("rec.open"), "Cuts he wins": n("rec.cut"), "Catches with a man on him": n("rec.tough"), "Tackles he breaks": n("run.broken") + n("move.ankles"), "Tacklers left behind": n("move.ankles") + n("rec.shook"), "Long runs": n("run.long") + n("run.breakaway"), "Throws made under pressure": n("pass.pressure"), "Throws made on the run": n("pass.move"), "Scrambles that work": n("qb.scramble"), "Reads the defense right": n("qb.read"), "Fumbles": st.fum ?? 0, "Blocks held on passes": n("blk.pass"), "Blocks held on runs": n("blk.run"),
    "Pressures": n("def.pressure") + n("def.sack"), "Sacks": st.sack ?? 0, "Beats his blocker": n("rush.move"), "Tackles": st.tkl ?? 0, "Tackles behind the line": st.tfl ?? 0, "Times his man is covered": n("def.blanket"), "Passes broken up or picked": (st.pd ?? 0) + (st.dint ?? 0), "Interceptions": st.dint ?? 0, "Jumps the route": n("def.jumped"), "Jams at the line": n("def.jam"), "Forced fumbles": st.ff ?? 0, "Sacks taken a game": st.sck ?? 0, "His grade": r.grade, "Rushing yards": st.ryd ?? 0, "Receiving yards": st.recyd ?? 0 };
  for (const [k, v] of Object.entries(c)) T.add(k, v);
}
const G8 = "His grade", BALL: Record<string, string[]> = {
  tup: ["Throws made under pressure", "Throws caught"], ths: ["Short throws caught"], thm: ["Middle throws caught"], thd: ["Deep throws caught"], thp: ["Deep throws caught", "Yards a completion"], tor: ["Throws made on the run"],
  vis: ["Yards a run", "Long runs"], pow: ["Tackles he breaks", "Yards a run"], bsc: ["Fumbles"], cth: ["Throws to him he catches"], rte: ["Cuts he wins", "Open when the ball could come"], rel: ["Open when the ball could come", "Cuts he wins"], cit: ["Catches with a man on him", "Throws to him he catches"], yac: ["Yards after the catch"], pbk: ["Blocks held on passes"], rbk: ["Blocks held on runs"],
  pur: ["Tackles"], prf: ["Beats his blocker", "Pressures"], prp: ["Beats his blocker", "Pressures"], rsh: ["Tackles behind the line", "Tackles"], tak: ["Tackles", "Tackles behind the line"], zon: ["Jumps the route", "Passes broken up or picked"], man: ["Times his man is covered", "Passes broken up or picked"], bsk: ["Interceptions", "Passes broken up or picked"], bli: ["Pressures", "Sacks"], prs: ["Jams at the line", "Times his man is covered"],
  awr: pos === "QB" ? ["Reads the defense right", "Throws caught"] : ["Tackles", "Throws to him he catches", "Passes broken up or picked"], elu: pos === "QB" ? ["Scrambles that work", "Sacks taken a game"] : ["Tacklers left behind", "Tackles he breaks"], spd: ["Top speed on a play"], acc: ["Top speed on a play", "Yards a run", "Cuts he wins"], agi: ["Tacklers left behind", "Cuts he wins", "Top speed on a play"], str: ["Tackles he breaks", "Beats his blocker", "Blocks held on runs", "Tackles"],
};
const own = nba ? HOOP : BALL;
/**
 * Whole players against each other, the same games and the same thumb.   MODE=twins felt.ts SG 20: the same two pies, other choices inside them.
 * MODE=role felt.ts SG 20: somebody of the builder from before at his best, and one from the open builder with the same main skill.
 */
const MODE = process.env["MODE"];
if (MODE) {
  const whole = (b: Build, open: boolean): CareerPlayer => ({ ...man(b.ceil), body: b.body, pie: b.pie, ...(open ? {} : { open: undefined, sig: abilitiesOf(t, b.pie!).main.ability.id }) }) as CareerPlayer;
  const people: [string, CareerPlayer][] = [];
  const aims: string[] = [];
  if (MODE === "stars") {
    // (A season's averages at 70, 80, 88, 92 and 97: the same number in everything his body allows, and every takeover tapped as soon as it is full. WHO=1: his second kind.)
    const s = t.pies.skill[Number(process.env["WHO"] ?? 1)]!, pie = { ...pieOf(t, t.pies.sets.skill.at(-1)!, t.pies.sets.body.at(-1)!), open: true, main: s.main.id, also: s.main.id };
    for (const n of [70, 80, 88, 92, 97]) people.push([`${n} ${s.main.name}`, { ...whole({ pos: pos as never, body: mid, ceil: Object.fromEntries(attrs.map((k) => [k, Math.min(n, openMax(t, mid, k))])), pie } as Build, true), take: "tap" } as never]);
  } else if (MODE === "take" || MODE === "badges") {
    // One ordinary good man (78 in everything he has), so that nothing but the takeover or the badges differs.
    const even = Object.fromEntries(attrs.map((k) => [k, Math.min(78, openMax(t, mid, k))]));
    const base = (pie: object) => ({ ...whole({ pos: pos as never, body: mid, ceil: even, pie: { ...pieOf(t, t.pies.sets.skill.at(-1)!, t.pies.sets.body.at(-1)!), open: true, ...pie } } as Build, true) });
    if (MODE === "take") {
      people.push(["never", { ...base({}), take: "no" } as never]);
      for (const s of t.pies.skill) people.push([`${s.main.name} (${s.name})`, { ...base({ main: s.main.id, also: s.main.id }), take: "tap" } as never]);
    } else
      for (const tier of [0, 1, 3, 5]) {
        const ids = BADGES.filter((d) => d.kind === "skill" && (!d.positions || d.positions.includes(pos as never))).map((d) => d.id);
        people.push([`every badge at ${tier}`, { ...base({}), take: "no", loadouts: [ids, []], badges: Object.fromEntries(ids.map((id) => [id, { tier, xp: 0 }])) } as never]);
      }
  } else   if (MODE === "hand") {
    // Every point spent by hand, down two different lists, and each man played the way he was built.
    const pie = pieOf(t, t.pies.sets.skill.find((x) => Math.max(...x) < 45 && Math.max(...x) > 30)!, t.pies.sets.body.at(-1)!);
    for (const [tag, aim, list] of [["slasher", "dnk", "dnk,vrt,lay,hnd,swb,spd,acc,pdf,tp"], ["bully", "pst", "pst,str,cls,mid,ft,sta,drb,idf,pac"]] as const) {
      let x = scratch(t, mid, pie); for (const k of list.split(",")) x = openSet(t, x, k, 97);
      people.push([`${tag} ${openOverall(t, x.ceil)} ${openName(t, x).name}: ${Object.keys(x.ceil).filter((k) => t.attrName[k]).map((k) => `${k} ${x.ceil[k]}`).join(" ")}`, whole(x, true)]); aims.push(aim);
      const y = openRest(t, openSet(t, openSet(t, scratch(t, mid, pie), list.split(",")[0]!, 97), list.split(",")[1]!, 97));
      people.push([`${tag}, two raised and Spend for me ${openOverall(t, y.ceil)} ${openName(t, y).name}: ${Object.keys(y.ceil).filter((k) => t.attrName[k]).map((k) => `${k} ${y.ceil[k]}`).join(" ")}`, whole(y, true)]); aims.push(aim);
    }
  } else if (MODE === "twins") {
    const pie = pieOf(t, t.pies.sets.skill.find((x) => Math.max(...x) < 45 && Math.max(...x) > 30)!, t.pies.sets.body.at(-1)!), [a, b] = chosenTwo(pie), base = scratch(t, mid, pie);
    for (const [tag, ks] of [["A", [a.attrs[0]!, b.attrs[0]!, t.pies.body[0]!.attrs[0]!]], ["B", [a.attrs.at(-2)!, a.attrs.at(-1)!, b.attrs.at(-1)!, t.pies.body[1]!.attrs[0]!]]] as [string, string[]][]) {
      let x = base; for (const k of ks) x = openSet(t, x, k, 97); x = openRest(t, x);
      const best = Object.keys(x.ceil).filter((k) => t.attrName[k]).sort((m, n) => x.ceil[n]! - x.ceil[m]!);
      people.push([`${tag} ${openOverall(t, x.ceil)} ${openName(t, x).name} (raised ${ks.map((k) => t.attrName[k]).join(", ")}; best ${best.slice(0, 5).map((k) => `${t.attrName[k]} ${x.ceil[k]}`).join(", ")}; least ${best.slice(-4).map((k) => `${t.attrName[k]} ${x.ceil[k]}`).join(", ")})`, whole(x, true)]);
    }
    console.log(pos, JSON.stringify(pie));
  } else for (const st of openStyles(t).slice(0, 3)) {
    const { open: _, ...pie } = st.build.pie!;
    const old = t.fill({ ...st.build, pie, ceil: blankBuild(t, st.build.body, pie as never).ceil } as Build);
    // Both at the same number on the card, or it says nothing.
    const n = Math.round(t.overall(old.ceil)), now = openRest(t, { ...scratch(t, st.build.body, st.build.pie), cap: n });
    people.push([`before ${n} ${openName(t, st.build).name}`, whole(old, false)], [`open   ${openOverall(t, now.ceil)} ${openName(t, now).name}`, whole(now, true)]);
  }
  const seen = people.map(([, p], n) => { const T = Array.from({ length: G }, (_, i) => { const T = new Tally(); (nba ? hoops : football)(p, 1 + i, T, aims[n] ?? ""); return T; }); return T; });
  for (const [n] of people) console.log(n);
  for (const m of new Set(seen.flat().flatMap((T) => [...T.m.keys()]))) {
    const v = seen.map((l) => { const [a, n] = l.reduce(([a, b], T) => { const x = T.m.get(m) ?? [0, 0]; return [a + x[0], b + x[1]] as [number, number]; }, [0, 0] as [number, number]); return n ? a / n : NaN; });
    console.log(`  ${m.padEnd(34)} ${v.map((x) => x.toFixed(1).padStart(7)).join("")}`);
  }
  process.exit(0);
}
for (const k of attrs) {
  if (want.length && !want.includes(k)) continue;
  // For every game its own tally, so the spread between games says how sure the change is.
  const at = LEVELS.map((v) => Array.from({ length: G }, (_, i) => { const T = new Tally(); (nba ? hoops : football)(man({ ...AROUND, ...(k === "lay" || k === "cls" ? { dnk: 50 } : {}), [k]: v }), 1 + i, T, k); return T; }));
  const rows = [...(own[k] ?? []), nba ? "Points" : G8].map((m) => {
    const v = at.map((l) => { const [s, n] = l.reduce(([a, b], T) => { const x = T.m.get(m) ?? [0, 0]; return [a + x[0], b + x[1]] as [number, number]; }, [0, 0] as [number, number]); return n >= G / 5 ? s / n : NaN; });
    // (Fewer than one in five games is not a measurement.) Ratio's error from game to game, low against high.
    const err = [0, 2].map((j) => { const l = at[j]!.map((T) => T.m.get(m) ?? [0, 0]), n = l.reduce((a, x) => a + x[1], 0), q = v[j]!; return n ? Math.sqrt(l.reduce((a, x) => a + (x[0] - q * x[1]) ** 2, 0)) / n : NaN; });
    return { m, v: v.map((x) => Math.round(x * 10) / 10), z: Math.abs(v[2]! - v[0]!) / (Math.hypot(err[0]!, err[1]!) || (v[2] === v[0] ? 1e9 : 0.01)) };
  }).filter((x) => x.v.every((y) => !Number.isNaN(y)));
  const mine = rows.slice(0, -1).sort((a, b) => b.z - a.z);
  console.log(JSON.stringify({ pos, k, name: t.attrName[k], best: mine[0] ?? null, sure: (mine[0]?.z ?? 0) > 2.2, all: rows.map((x) => `${x.m} ${x.v.join("/")} (z ${x.z.toFixed(1)})`) }));
}
