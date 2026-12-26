// Park: every dribble move of the person's, followed through. Did his man go for it, what came next, and what was the whole trip worth?   (EYES=1 READS=1 ...) bun scripts/gameday/follow.ts <games> [first seed]
// His going for it is a roll of the dice, so trips where he did and trips where he didn't differ in nothing else: the difference is what beating him is worth.
import { TRIAL } from "./ahead";
import { PEOPLE, Sees, Waits } from "./waits";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
const [N = "200", from = "1"] = process.argv.slice(2), rim = (e: any) => Math.hypot(25 - e.x, 5.25 - e.y);
type Row = { n: number; pts: number; next: Record<string, [number, number]>; ahead: number; help: number; got: number; helped: number; dist: number };
const T: Record<string, Row> = {}, row = (k: string) => (T[k] ??= { n: 0, pts: 0, next: {}, ahead: 0, help: 0, got: 0, helped: 0, dist: 0 }), feet = ["", "still", "against his feet", "with his feet"]; let trips = 0;
for (let seed = Number(from); seed < Number(from) + Number(N); seed++) {
  const g = new ParkGame({ seed, squad: testSquad(), seats: [seed % 3], foe: "sunday", away: { squad: testSquad().map((p: any) => ({ ...p, id: `${p.id}x` })), seats: [] } } as any), s: any = g.sim, me: any = g.manOf(0), t: any = new ParkThumb(g, makeRng(seed + 1), "good");
  t.inner = new Sees(s, new Waits(s, 0, new WholeThumb(s, 0, makeRng(seed + 1), "sharp", "ordinary"), null), makeRng(977 + seed), ...PEOPLE["waits"]!);
  let seen = 0, open: any[] = [], score = 0;
  for (let i = 0; i < 90000 && !g.over; i++) {
    t.press(); g.step();
    for (; seen < s.events.length; seen++) { const e = s.events[seen], last = open[open.length - 1];
      if (e.k === "move" && e.e === me.i && me.side === 0) { if (last && !last.next) last.next = "another move"; const see = s.ents[me.man]?.__see; open.push({ n: s.n, out: !!see?.out, what: see?.what ?? 1, next: "", first: open.length === 0, d: me.man, from: rim(me) }); }
      if (last && !last.next && e.k === "release" && e.e === me.i) last.next = e.kind === "dunk" ? "dunk" : e.dist < 7 ? "lay-up" : "pull-up", (last.shot = 1);
      if (last && !last.next && e.k === "pass" && e.e === me.i) last.next = "pass"; if (last && !last.next && e.k === "steal" && e.e === me.i) last.next = "lost it";
      if (e.k === "trip" || e.k === "final") { const now = s.score[0], won = now - score; score = now; if (open.length) trips++; for (const m of open) for (const k of [m.out ? "went for it" : "didn't", ...(m.first ? [`first move, ${feet[m.what]}, ${m.out ? "went for it" : "didn't"}`] : [])]) { const r = row(k); r.n++; r.pts += won; const x = (r.next[m.next || "nothing"] ??= [0, 0]); x[0]++; x[1] += won; if (m.at30) (r.ahead += m.at30.ahead, (r.help += m.at30.help), (r.dist += m.at30.dist), r.got++); } open = []; }
    }
    // Half a second after it: is he past his man, has somebody else come, how far has he got?
    for (const m of open) if (s.n - m.n === 30 && s.ball.state === "held" && s.ball.holder === me.i) { const d = s.ents[m.d]; m.at30 = { ahead: rim(d) > rim(me) - 0.5 ? 1 : 0, help: s.ents.some((o: any) => o.side === 1 && o.i !== m.d && !o.down && Math.hypot(o.x - me.x, o.y - me.y) < 7) ? 1 : 0, dist: m.from - rim(me) }; }
  }
}
console.log(`${TRIAL.trim()}${process.env["DRIVE"] ? " drives" : ""}${process.env["BLIND"] ? " random side" : ""}: ${N} games, ${trips} trips with a move of his`);
for (const [k, r] of Object.entries(T).sort((a, b) => a[0].localeCompare(b[0]))) console.log(`  ${k.padEnd(44)} ${String(r.n).padStart(5)}  trip worth ${(r.pts / r.n).toFixed(2)}  | half a second later: past him ${Math.round((100 * r.ahead) / Math.max(1, r.got))}%, a second man near ${Math.round((100 * r.help) / Math.max(1, r.got))}%, ${(r.dist / Math.max(1, r.got)).toFixed(1)} ft nearer | ${Object.entries(r.next).sort((a, b) => b[1][0] - a[1][0]).map(([x, [n, p]]) => `${x} ${Math.round((100 * n) / r.n)}% (${(p / n).toFixed(2)})`).join(", ")}`);
