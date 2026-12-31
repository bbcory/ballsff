// (Item 155, basketball: does the same player find it harder by level and by opponent? Played by the scripted thumb. Not for the app.)
import { appendFileSync } from "node:fs";
import { it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { forceArcade } from "@/lib/rebuild/arcade";
import type { CareerPlayer, CareerSave, GameAsk, Level } from "../../contract";
import { begin, run, stageOf, testKit } from "../world/testkit";
import { hsAsk } from "../world/hs";
import { collegeAsk } from "../world/college";
import { proAsk } from "../world/pro";
import { asLeague, overall } from "../world/ratings";
import { rosterOf } from "@/lib/rebuild/nba/save";
import { CareerGame, HARDER } from "./game";
import { Thumb } from "./thumb";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
import { CT } from "@/lib/rebuild/nba/play/court";
import { DENY } from "@/lib/rebuild/nba/play/career";
type A = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const E = process.env, GAMES = Number(E["GAMES"] ?? 12), RATE = (E["RATE"] ?? "60,75,90").split(",").map(Number), WHO = (E["WHO"] ?? "C").split(","), FOES = (E["FOES"] ?? "weak,middle,strong").split(","), LEVELS = (E["LEVELS"] ?? "hs,college,pro").split(",") as Level[], SKILL = Number(E["SKILL"] ?? 0.7);
/** The same build, every rating up or down by the same until he is that good. */
function at(p: CareerPlayer, want: number): CareerPlayer {
  let best = p, off = 99;
  for (let d = -60; d <= 60; d++) { const now = Object.fromEntries(Object.entries(p.now).map(([k, v]) => [k, Math.max(20, Math.min(99, v + d))])) as A, q = { ...p, now, ceil: { ...p.ceil, ...Object.fromEntries(Object.entries(now).map(([k, v]) => [k, Math.max(v as number, (p.ceil as A)[k] ?? 0)])) } } as CareerPlayer, o = Math.abs(overall(q) - want); if (o < off) (off = o), (best = q); }
  return best;
}
const say = (...x: unknown[]) => { console.log(...x); if (E["OUT"]) appendFileSync(E["OUT"]!, x.join(" ") + "\n"); };
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), top5 = (r: A[]) => mean(r.map((p) => asLeague(p).ovr).sort((a, b) => b - a).slice(0, 5));
it("which line throws to him", () => {
  forceArcade(true);
  const k = testKit();
  const seen: Record<string, number[]> = {};
  const real = HoopSim.prototype.throwBall;
  HoopSim.prototype.throwBall = function (this: A, e: A, to: number) {
    const me = this.me?.();
    const before = this.ball.state;
    real.call(this, e, to);
    if (me && before === "held" && this.ball.state === "pass" && this.ball.to === me.i && e.side === me.side) {
      const line = (new Error().stack ?? "").split("\n").slice(2, 4).map((l) => l.replace(/^.*[\\/]/, "").replace(/:\d+\)?$/, "")).join(" < ");
      const x = (seen[line] ??= [0, 0, 0, 0, 0]);
      x[0]!++; x[1]! += this.openness(me); x[2]! += this.career?.tough ?? -1; x[3]! += this.career?.post ? 1 : 0; x[4]! += Math.hypot(me.x - CT.rimX, me.y - CT.rimY);
    }
  };
  HARDER.on = true; DENY.room = 1.1;
  const s0 = begin(k, { pos: "C" as A, build: 1, up: 6 });
  const s = structuredClone(s0) as A, w = s.world, p = at(s.player, 90);
  for (let g = 0; g < 4; g++) {
    const i = g % w.hs.games.length; w.hs.games[i].str = 64;
    let ask = hsAsk(w, p, i, "full") as A; ask = { ...ask, seed: ask.seed + g * 101, role: { starter: true, share: 0.7 }, trust: 60, chem: 60 };
    const game = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true } as A) as A, rng = makeRng(900 + g);
    let guard = 0;
    while (game.carry() && guard++ < 60) {
      const th = new Thumb(game.hoop, rng, 0.7, 2); let over = false, n = 0;
      while (!over && n++ < 200000) { th.press(); over = game.tick(); }
      game.settle();
    }
  }
  HoopSim.prototype.throwBall = real;
  for (const [line, x] of Object.entries(seen).sort((a, b) => b[1][0]! - a[1][0]!)) say(`LINE | ${x[0]} passes | open ${(x[1]! / x[0]!).toFixed(2)} tough ${(x[2]! / x[0]!).toFixed(2)} post ${(x[3]! / x[0]!).toFixed(2)} rim ${(x[4]! / x[0]!).toFixed(0)} | ${line}`);
}, 1_200_000);
