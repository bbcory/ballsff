/** Career, the open builder's rules: what a shot close in, a dunk and a lay-up through somebody are worth at each rating, by timing. bun scripts/gameday/close.ts */
import { fineOf } from "../../src/lib/rebuild/nba/play/career";
import { judge, shotRating } from "../../src/lib/rebuild/nba/play/shot";
import { jams, thumbSays } from "../../src/lib/rebuild/nba/play/rim";
import { HoopSim } from "../../src/lib/rebuild/nba/play/sim";
const at = "ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ");
const man = (t: string, k: number, v: number): any => ({ id: `${t}${k}`, n: `${t} ${k}`, j: String(k), p: ["PG", "SG", "SF", "PF", "C"][k % 5], ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries(at.map((x) => [x, v])), td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } });
const five = (t: string) => Array.from({ length: 10 }, (_, k) => man(t, k, 76));
export function spot(set: Record<string, number>, ht: number, y: number, vy: number, gaps: number[], side: 0 | 1 = 0) {
  const us = five("h"), them = five("a");
  us[1] = { ...us[1], id: "me", cx: { f: { ...fineOf(us[1]) }, feel: true } };
  const s = new HoopSim({ seed: 3, off: [], teams: [us, them], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, stunts: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60 }, start: { q: 2, left: 600, score: [20, 20], fouls: [0, 0], off: side, pf: [[], []], energy: [[], []] } } as any);
  const me = side ? s.ents.find((e) => e.team === 1)! : s.me()!;
  me.pl = { ...me.pl, ht, cx: { ...(me.pl.cx ?? {}), f: { ...fineOf(me.pl), ...set } } } as any;
  if (side) delete (me.pl as any).cx.feel;
  for (const e of s.ents) [e.x, e.y] = e === me ? [25, y] : [e.side ? 3 : 47, 60 + e.i];
  [me.vx, me.vy] = [0, vy];
  gaps.forEach((g, i) => { const d = i ? s.ents.find((e) => e.side !== me.side && e.i !== me.man)! : s.ents[me.man]!; [d.x, d.y] = [25 + i * 1.5, y - g]; });
  s.ball.state = "held"; s.ball.holder = me.i;
  return { s, me };
}
if (import.meta.main) {
  const pct = (v: number) => String(Math.round(Math.max(0.5, Math.min(99.5, v * 100)))).padStart(3);
  for (const ht of [74, 79, 83]) for (const [name, gaps] of [["man on him", [2]], ["open", [9]]] as const) {
    console.log(`close shot, ${ht} in, ${name}: ` + [60, 75, 90].map((v) => { const { s, me } = spot({ cls: v }, ht, 9.8, 0, [...gaps]); const r = s.peek(me); const rt = shotRating(me.pl.a, r.spot, r.kind, me.pl.cx!.f); const o = s.openness(me); const d = (e: number) => { const j = judge(e, rt, r, Math.max(0, -o)); return thumbSays(s, r, j.grade, j.err, false, o, 0) ?? j.delta; }; return `${v}: early ${pct(r.base + d(-9))} good ${pct(r.base + d(2.6))} perfect ${pct(r.base + d(0))}`; }).join(" | "));
  }
  for (const ht of [74, 79, 83]) for (const [name, gaps, home] of [["alone", [12], 0], ["one man home", [4], 1], ["two men home", [4, 4.5], 2]] as const)
    console.log(`going in, ${ht} in, ${name}: ` + [60, 70, 75, 80, 85, 90, 95].map((v) => { const { s, me } = spot({ dnk: v }, ht, 11.5, -13, [...gaps]); let [d, l] = [0, 0]; for (let k = 0; k < 40; k++) { s.trips = k; const r = s.peek(me); r.kind === "dunk" ? (d = r.base) : (l = r.base); } return `${v} dunks ${Math.round(jams(me, home) * 100)}% (${pct(d)} / lay-up ${pct(l)})`; }).join(" | "));
  for (const side of [0, 1] as const) console.log(`lay-up through a body, ${side ? "a computer man" : "the person"}: ` + [60, 75, 90].map((v) => { const { s, me } = spot({ str: v, dnk: 50 }, 79, 10, -8, [2], side); return `${v} ${pct(s.peek(me).base)}`; }).join(" | "));
}
