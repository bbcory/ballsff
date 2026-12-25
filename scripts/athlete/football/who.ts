// Do a man's moves fit how good he is? /football/who.html?arcade=1 : for the best and the worst starters at each thing, both leagues, how much of
// what the pickers give them is show (fit.ts, 0.5 and more) and how much is plain. No drawing: it asks the pickers themselves. window.who
import { FOOTBALL, BASKETBALL, footballSkills } from "@/components/rebuild/gameday/fit";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { want, type PackId } from "@/components/rebuild/athlete/packs";
import { ballMove, catchMove, lockMove, rushMove, type Man } from "@/components/rebuild/gameday/football-moves";
import { catch2, cut2, release2 } from "@/components/rebuild/gameday/football-moves2";
import { runnerMove } from "@/components/rebuild/gameday/runner";
import { pickFinish, skillsOf } from "@/components/rebuild/nba/gameday/finishes";
import { dribbleOf } from "@/components/rebuild/nba/gameday/handle";
import { oneOf } from "@/components/rebuild/nba/gameday/acts2";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
await Promise.all([loadAthletes("nfl"), loadAthletes("nba"), ...["jukes", "jukes2", "line", "routes", "catches"].map((p) => want(`nfl-${p}` as PackId)), ...["dribble", "dunks", "layups", "defense"].map((p) => want(`nba-${p}` as PackId))]);
const find = (o: Any, out: Any[] = [], d = 0): Any[] => { if (o && typeof o === "object" && d < 7) { if (o.a && typeof o.a === "object" && !Array.isArray(o.a) && typeof o.p === "string") out.push(o); else for (const v of Object.values(o)) find(v, out, d + 1); } return out; };
const [nfl, nba] = await Promise.all(["nfl.v7", "nba.v1"].map(async (f) => find(await (await fetch(`/rebuild-data/${f}.json`)).json())));
const N = 300, share = (of: (string | null | undefined)[], t: ReadonlyMap<string, readonly [string, number]>, show: boolean) => Math.round((100 * of.filter((m) => { const x = t.get(m ?? "")?.[1] ?? 0; return show ? x >= 0.5 : x <= -0.2; }).length) / of.length);
const avg = (l: number[]) => Math.round(l.reduce((a, b) => a + b, 0) / l.length);
const rows: Record<string, string> = {};
const say = (name: string, men: Any[], by: (p: Any) => number, pick: (p: Any, i: number) => string | null | undefined, t: ReadonlyMap<string, readonly [string, number]>) => {
  const l = [...men].sort((a, b) => by(b) - by(a)), ends = [l.slice(0, 8), l.slice(-8)].map((g) => { const runs = g.map((p) => Array.from({ length: N }, (_, i) => pick(p, i))); return `${avg(g.map(by))} rated: ${avg(runs.map((r) => share(r, t, true)))}% show, ${avg(runs.map((r) => share(r, t, false)))}% plain`; });
  rows[name] = `best ${ends[0]} | worst ${ends[1]}`;
};
const mean = (p: Any) => { const v = Object.values(p.a) as number[]; return v.reduce((a, b) => a + b, 0) / v.length; };
const top = (pos: string, n: number) => nfl!.filter((p) => p.p === pos).sort((a, b) => mean(b) - mean(a)).slice(0, n);
const man = (p: Any): Man => ({ seed: [...String(p.id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 100003, wt: p.wt || 210, agi: Math.max(p.a.agi ?? 65, p.a.elu ?? 60), pow: p.a.pow ?? 65, sk: footballSkills(p.a) } as Man);
say("football jukes (elusiveness)", top("RB", 40), (p) => p.a.elu, (p, i) => runnerMove("juke", ballMove("juke", man(p), i, undefined, undefined, { side: false, goal: false }), man(p), i, undefined, undefined), FOOTBALL);
say("football cuts (routes)", top("WR", 90), (p) => p.a.rte, (p, i) => cut2(man(p), i, undefined, { turn: 1.5, deep: 12, sits: false, again: false }), FOOTBALL);
say("football releases (release)", top("WR", 90), (p) => p.a.rel, (p, i) => release2(man(p), i, undefined, "won"), FOOTBALL);
say("football catches (hands)", top("WR", 90), (p) => p.a.cth, (p, i) => (catch2("toe", man(p), i, undefined, { from: 0.3, line: 1, hands: p.a.cth }) ?? catchMove("toe", man(p), i, undefined, undefined, { from: 0.3, line: 1, hands: p.a.cth })).id, FOOTBALL);
say("football pass rush (speed rush)", top("EDGE", 60), (p) => p.a.prf, (p, i) => rushMove(man(p), i, undefined, undefined), FOOTBALL);
say("football pass blocks (pass block)", top("OT", 60), (p) => p.a.pbk, (p, i) => lockMove(true, false, man(p), i), FOOTBALL);
const hoops = [...nba!].sort((a, b) => mean(b) - mean(a)).slice(0, 300), scene = { kind: "dunk", n: 0, wide: 20, right: true, oop: false, put: false, quick: false, fast: true, move: null } as Any;
say("basketball crossovers (handle)", hoops.filter((p) => p.ht < 81), (p) => p.a.hnd, (p, i) => dribbleOf("cross", true, p.id, i * 7, "", skillsOf(p)), BASKETBALL);
say("basketball dunks (athleticism)", hoops, (p) => p.a.ath, (p, i) => pickFinish(p, { ...scene, n: i * 7 }, true, "", [], true).id, BASKETBALL);
say("basketball layups (finishing)", hoops, (p) => p.a.ins, (p, i) => pickFinish(p, { ...scene, kind: "layup", n: i * 7 }, true, "", [], true).id, BASKETBALL);
say("basketball blocks (blocking)", hoops, (p) => p.a.blk, (p, i) => oneOf("block", p.id, i * 7, "", skillsOf(p)), BASKETBALL);
(window as Any).who = rows; document.title = "done";
