/**
 * What the computer's runner does with a handoff: does he give ground, turn round, or step out with room left?
 *   bun scripts/gameday/run-study.ts [runs a line]
 * "back" = more than 2 yards given up after he took it. "round" = running at his own goal line for a third of a second or more.
 * "out" = out of bounds; "for nothing" = nobody free within 4 yards of him and open grass ahead when he stepped out.
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { DEF_LOOKS, RUN_PLAYS } from "../../src/lib/rebuild/play/design";
import { botStep, PlaySim } from "../../src/lib/rebuild/play/sim";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";

const N = Number(process.argv[2] ?? 3000);
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const plays = RUN_PLAYS.filter((p) => p.run?.carrier !== "QB");
const pct = (a: number, n: number) => `${((100 * a) / n).toFixed(1)}%`;
/** What the quarterback's thumb is doing: nothing, or still pulling the way it was at the handoff (what the screen used to pass on). */
const THUMBS: [string, ((s: PlaySim) => void) | null][] = [["nobody touches him", null], ["the quarterback's thumb still pulled back", (s) => s.steerDir(0, -1)], ["the quarterback's thumb still held sideways", (s) => s.steerDir(1, 0)]];
for (const arcade of [true, false]) for (const [label, thumb] of THUMBS) {
  const c = { n: 0, yds: 0, back: 0, round: 0, out: 0, idle: 0, loss: 0, ten: 0, twenty: 0, td: 0 };
  const by: Record<string, { n: number; y: number }> = {};
  const all: number[] = [];
  const worst = new Map<string, number>();
  for (let k = 0; k < N; k++) {
    const r = makeRng(k * 31 + 7);
    const play = plays[r.int(plays.length)]!;
    const s = new PlaySim({ off: L[k % 32]!, def: L[(k * 7 + 5) % 32]!, play, look: DEF_LOOKS[r.int(4)]!, los: 20 + r.int(50), rng: makeRng(k), ...(arcade ? { arcade: { o: 0, d: 0 } } : {}) });
    s.snap();
    let [took, low, turned, longest] = [null as number | null, 99, 0, 0];
    for (let i = 0; i < 1500 && !s.result; i++) {
      botStep(s);
      const e = s.carrier();
      if (e && s.ball.held === e.id && e !== s.qb) {
        if (took === null) (took = e.y), thumb?.(s);
        low = Math.min(low, e.y);
        turned = e.vy < -1 ? turned + 1 : 0;
        longest = Math.max(longest, turned);
      }
      s.step();
    }
    const q = s.result!;
    if (took === null || q.kind !== "run") continue;
    const e = s.byId.get(q.target!)!;
    c.n++;
    c.yds += q.yards;
    all.push(q.yards);
    c.loss += +(q.yards <= 0);
    c.ten += +(q.yards >= 10);
    c.twenty += +(q.yards >= 20);
    c.td += +q.td;
    c.back += +(took - low > 2);
    c.round += +(longest >= 20);
    if (q.note === "Out of bounds") {
      c.out++;
      const near = Math.min(...s.ents.filter((x) => x.side === "d" && !x.blk && x.stun <= 0).map((x) => Math.hypot(x.x - e.x, x.y - e.y)));
      if (near > 4) (c.idle++, worst.set(play.name, (worst.get(play.name) ?? 0) + 1));
    }
    const ovr = e.p.ovr >= 85 ? "85+" : e.p.ovr >= 78 ? "78-84" : e.p.ovr >= 70 ? "70-77" : "under 70";
    const b = (by[ovr] ??= { n: 0, y: 0 });
    b.n++, (b.y += q.yards);
  }
  all.sort((a, b) => a - b);
  console.log(`arcade ${arcade ? "on " : "off"} | ${label}: ${c.n} runs, ${(c.yds / c.n).toFixed(2)} a carry, median ${all[all.length >> 1]} | back ${pct(c.back, c.n)}, round ${pct(c.round, c.n)}, out ${pct(c.out, c.n)} (for nothing ${pct(c.idle, c.n)}) | none or a loss ${pct(c.loss, c.n)}, 10+ ${pct(c.ten, c.n)}, 20+ ${pct(c.twenty, c.n)}`);
  if (!thumb) console.log(`   by rating: ${Object.entries(by).sort().map(([k, b]) => `${k}: ${(b.y / b.n).toFixed(2)} (${b.n})`).join(", ")}${worst.size ? ` | out for nothing on: ${[...worst].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([p, n]) => `${p} ${n}`).join(", ")}` : ""}`);
}
