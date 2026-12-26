// What passers and catchers at the Lot are really up against (Park football, computer against computer, no browser): bun scripts/athlete/football/lot-throws.ts [games]
/* eslint-disable @typescript-eslint/no-explicit-any */
import { lineupOf, ParkDown } from "../../../src/lib/park/football/down";
import { crew, playFoot } from "../../../src/lib/park/football/people";
import { FOOT_RULES } from "../../../src/lib/park/football/rules";
const N = Number(process.argv[2] ?? 30);
interface T { heat: number; across: number; back: number; far: number; way: number; kind: string; beside: boolean; play: string; dur: number; front: boolean; end: string; over: number; edge: number; jump: boolean }
const all: T[] = []; let downs = 0, toss = 0;
const was = (ParkDown.prototype as any).step;
(ParkDown.prototype as any).step = function () {
  was.call(this); const s = this.sim, air = s.ball.air;
  if (air && this.a0 !== air) {
    this.a0 = air; const ev = [...s.events].reverse().find((x: any) => typeof x === "string" && x.startsWith("throw:")) ?? "throw:?";
    const q = s.qb, a = air; let heat = 99, h: any = null;
    for (const f of s.ents) if (f.side !== q.side && f.pose !== "down") { const d = Math.hypot(f.x - q.x, f.y - q.y); if (d < heat) [heat, h] = [d, f]; }
    this.t0 = { heat, across: q.vx, back: -q.vy, far: Math.hypot(a.x1 - a.x0, a.y1 - a.y0), way: Math.atan2(a.x1 - a.x0, a.y1 - a.y0), kind: ev.slice(6), beside: !!h && Math.abs(h.x - q.x) > Math.abs(h.y - q.y), front: !!h && h.y > q.y, play: this.opt?.play?.id ?? "", dur: a.dur, end: "", over: 99, edge: 99, jump: false };
    all.push(this.t0);
  }
  if (this.t0 && !this.t0.end && !s.ball.air) { const t = this.t0; t.end = s.ball.held ? "caught" : s.result?.kind ?? "?"; const c = s.byId.get(s.ball.held); if (c && c.side === s.qb.side) { t.edge = Math.min(c.x, 40 - c.x); t.over = Math.min(...s.ents.filter((f: any) => f.side !== c.side).map((f: any) => Math.hypot(f.x - c.x, f.y - c.y))); } else if (c) t.end = "picked"; }
};
const teams = [lineupOf(crew("A", 5)), lineupOf(crew("B", 5))] as const;
for (let g = 0; g < N; g++) playFoot(g % 3 ? "average" : "good", "average", g, teams, FOOT_RULES, ({ play }) => { downs++; if (play === "pitch") toss++; });
const q = (l: number[], u: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * u))]?.toFixed(1), row = (n: string, l: number[]) => console.log(n.padEnd(34), [0.1, 0.25, 0.5, 0.75, 0.9].map((u) => q(l, u)).join("  "));
const pc = (n: string, f: (t: T) => boolean, of = all) => console.log(n.padEnd(58), `${of.filter(f).length}`.padStart(5), `${((100 * of.filter(f).length) / of.length).toFixed(0)}%`);
console.log(`${downs} downs, ${all.length} throws, ${toss} pitch plays`);
row("rusher away (yards), 10-90%", all.map((t) => t.heat)); row("he goes across (yards a second)", all.map((t) => t.across)); row("backwards", all.map((t) => t.back)); row("ball goes (yards)", all.map((t) => t.far)); row("way of the ball (rad, right +)", all.map((t) => t.way)); row("time in the air (s)", all.map((t) => t.dur));
for (const k of [...new Set(all.map((t) => t.kind))]) pc(`kind ${k}`, (t) => t.kind === k);
pc("running right (over 3)", (t) => t.across > 3); pc("  of them thrown back to the left", (t) => t.across > 3 && t.way < -0.15); pc("running left (under -3)", (t) => t.across < -3); pc("  of them thrown back to the right", (t) => t.across < -3 && t.way > 0.15); pc("moving 1.5 to 3 either way", (t) => Math.abs(t.across) > 1.5 && Math.abs(t.across) <= 3);
pc("rusher in front, under 2.6, not running", (t) => t.heat < 2.6 && t.front && !t.beside && Math.abs(t.across) <= 3); pc("rusher under 1.5", (t) => t.heat < 1.5); pc("rusher 1.5 to 2.6", (t) => t.heat >= 1.5 && t.heat < 2.6); pc("nobody near (over 2.6), short (under 9), standing", (t) => t.heat >= 2.6 && t.far < 9 && Math.abs(t.across) <= 3); pc("  and to a side (over 0.35)", (t) => t.heat >= 2.6 && t.far < 9 && Math.abs(t.across) <= 3 && Math.abs(t.way) > 0.35);
// (Which of the Lot's own throws each would be: park-moves.ts.)
{
  const store = new Map([["bb-arcade", "1"]]);
  Object.assign(globalThis, { window: { location: { search: "?arcade=1" }, localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: () => undefined } }, fetch: async (u: string) => new Response((await import("node:fs")).readFileSync(`public${u}`)) });
  const { want } = await import("../../../src/components/rebuild/athlete/packs"); await want("nfl-park");
  const { parkPass } = await import("../../../src/components/rebuild/gameday/park-moves"); const n: Record<string, number> = {};
  for (const t of all) { const id = parkPass(undefined, t) ?? "as anywhere"; n[id] = (n[id] ?? 0) + 1; }
  console.log("thrown as:", Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, x]) => `${k} ${((100 * x) / all.length).toFixed(0)}%`).join(", "));
}
const c = all.filter((t) => t.end === "caught"); console.log(`caught ${c.length} of ${all.length}`); row("nearest defender at the catch", c.map((t) => t.over)); row("yards to the fence", c.map((t) => t.edge)); pc("a defender within 1.2", (t) => t.over < 1.2, c); pc("within 1.5 of the fence", (t) => t.edge < 1.5, c);
