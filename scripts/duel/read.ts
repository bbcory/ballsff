/** Can he be read? How far off the corner is as his hips turn, whether the downs differ, and whether the catch the screen suggests is the right one.   bun scripts/duel/read.ts [downs]   through light.sh */
import { readFileSync } from "node:fs";
import { makeRng, mixSeed } from "../../src/lib/games/rng";
import { duelStep } from "../../src/lib/career/nfl/engine/auto";
import { cpuQuarterback } from "../../src/lib/career/nfl/engine/down";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { ALL_PLAYS } from "../../src/lib/rebuild/play/design";
import { PlaySim } from "../../src/lib/rebuild/play/sim";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
const n = Number(process.argv[2] ?? 400), save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const PLAYS = ALL_PLAYS.filter((p) => p.kind === "pass" && p.routes.WR1 && (!p.form || p.form === "spread"));
const gaps: number[] = [], when: number[] = [], same = [0, 0], fit: Record<string, number> = {};
for (let i = 0; i < n; i++) {
  const off = L[i % 32]!, def = L[(i * 7 + 5) % 32]!, me = off.WR[0]!.id, rng = makeRng(mixSeed(i, "read"));
  const s = new PlaySim({ off, def, play: PLAYS[(i * 5) % PLAYS.length]!, look: (["man", "zone", "deep", "blitz"] as const)[i % 4]!, los: 25 + (i % 40), rng: makeRng(mixSeed(i, "down")), arcade: { o: 0, d: 0 }, oneOnOne: { me, seen: [] } });
  s.control(me), s.own(me), s.snap();
  let turned = 0, asks = -1, room = 9;
  for (let k = 0; k < 1500 && !s.result; k++) {
    duelStep(s, me, 0.85, rng);
    if (s.phase === "live") cpuQuarterback(s, s.byId.get(me)!, 70);
    s.step();
    const o = s.oo!, f = s.byId.get(o.foe)!, r = s.byId.get(me)!;
    if (o.line?.says === "by" && !o.last && o.since > o.line.at && o.since !== turned) {
      if (!turned) same[o.hips === o.line.way ? 0 : 1]!++;
      turned = o.since, gaps.push(Math.hypot(f.x - r.x, f.y - r.y)), when.push(s.t);
    }
    const a = s.ball.air;
    if (a && a.to === me) { if (asks < 0) asks = s.ooAsks; room = Math.hypot(f.x - a.x1, f.y - a.y1); }
    else if (s.phase !== "live") break;
  }
  if (asks >= 0) { const k = `${["safe", "up", "run", "toes"][asks]} ${room < 1.1 ? "tight" : room < 2.3 ? "close" : "open"}`; fit[k] = (fit[k] ?? 0) + 1; }
}
const q = (x: number[], p: number) => [...x].sort((a, b) => a - b)[Math.floor(x.length * p)]?.toFixed(1);
console.log(`corner's distance as his hips turn: half under ${q(gaps, 0.5)} yd, 9 in 10 under ${q(gaps, 0.9)}, most ${q(gaps, 0.999)}; at ${q(when, 0.1)} to ${q(when, 0.9)} s; first turn with him ${same[0]}, sits on the way back ${same[1]}`);
console.log("suggested, and how close he really was:", JSON.stringify(fit));
