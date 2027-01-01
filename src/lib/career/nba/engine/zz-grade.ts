import type { GameAsk } from "../../contract";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { CareerGame, type GameTune } from "./game";
import { Grader, ORDINARY, WORTH, gradeOf, spreadOf, night } from "./grade";
import { askFor } from "./made-up";

const ON: GameTune = { arcade: true, byFt: true, sharp: true, gold: true, shifts: true, trips: true, flow: true, plays: true, stunts: true };
/** 200 games (50 a part), each by the old rule and the new. */
export function part(p: number) {
  const out: string[] = [];
  for (let i = p * 50; i < p * 50 + 50; i++) {
    const level = (["hs", "college", "pro"] as const)[i % 3]!;
    const bench = i % 4 >= 2, sharp = i % 2 === 0, mode = i % 8 < 4 ? "full" : "moments";
    const ask: GameAsk = askFor(mode, 100 + i, { level, ...(bench ? { role: { starter: false, share: 0.35 }, trust: 50 } : {}) });
    for (const rule of [0, 2]) {
      const g = new CareerGame(ask, rule ? { ...ON, marks: 2 } : ON);
      const rng = makeRng(ask.seed + 5), who = sharp ? "sharp" : "ordinary";
      while (g.carry()) {
        const t = new WholeThumb(g.hoop!, g.side, rng, who, who);
        do t.press(); while (!g.tick());
        g.settle();
      }
      const r = g.result(), h = g.byHand;
      out.push(["G", i, level, bench ? "bench" : "star", who, mode, rule, r.grade, g.grader.plays ? g.grader.grade() : 60, h.pts, h.fgm, h.fga, h.fta, r.stats["ast"], r.won ? 1 : 0, Math.round(h.sec / 60), g.grader.did["forced"] ?? 0].join("|"));
    }
  }
  console.log(out.join("\n"));
}

/** Ten nights, by hand-made marks: [name, fan's letter, forced made, forced missed, good made, good missed, threes made among the makes, ft, assists, stops, steals+blocks, boards, turnovers, won, starter]. */
type Night = [string, string, number, number, number, number, number, number, number, number, number, number, number, boolean, boolean];
export const NIGHTS: Night[] = [
  ["filmed: 42 pts, 15-22, 8-9 threes", "A+", 8, 5, 7, 2, 8, 4, 3, 2, 0, 3, 1, true, true],
  ["star 6-25, loses", "D", 2, 13, 4, 6, 2, 1, 2, 2, 0, 3, 3, false, true],
  ["star 24 pts 9-20, wins", "B", 2, 4, 7, 7, 3, 3, 5, 3, 1, 4, 2, true, true],
  ["bench hog 1-8, cold, loses", "F", 0, 6, 1, 1, 0, 0, 0, 1, 0, 1, 2, false, false],
  ["bench 7 pts 3-4, defends, wins", "B", 0, 0, 3, 1, 1, 0, 1, 3, 1, 2, 0, true, false],
  ["pass first: 4 pts, 11 ast, wins", "A-", 0, 0, 2, 2, 0, 0, 11, 2, 1, 3, 1, true, true],
  ["stopper: 2 pts, 5 takeaways, wins", "B+", 0, 0, 1, 1, 0, 0, 2, 8, 5, 8, 1, true, true],
  ["quiet: 0-1, loses", "C", 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, false, false],
  ["big: 18 pts 8-12, 12 boards, wins", "A", 0, 1, 8, 3, 0, 2, 2, 4, 2, 12, 1, true, true],
  ["star 30 pts 12-18, 6 turnovers, loses", "B", 2, 2, 10, 4, 3, 3, 4, 2, 1, 3, 6, false, true],
  ["chucker star: 8-24 all forced, loses", "-", 8, 16, 0, 0, 2, 2, 1, 1, 0, 2, 2, false, true],
  ["chucker bench: 2-10 all forced", "-", 2, 8, 0, 0, 0, 0, 0, 1, 0, 1, 1, false, false],
  ["tough shot maker star: 14-24 all forced, wins", "-", 14, 10, 0, 0, 3, 4, 3, 2, 1, 4, 2, true, true],
];
export function markNight(n: Night, rule: number) {
  const [, , fm, fx, gm, gx, threes, ft, ast, stops, take, reb, tov, won, star] = n;
  const g = new Grader() as Grader & Record<string, any>;
  g.rule = rule;
  g.star = star;
  g.plays = 100;
  const me: any = { i: 0, side: 0, x: 25, y: 22, vx: 0, vy: 0, caught: 200, from: -1, man: 5 };
  const mate: any = { i: 1, side: 0, from: 0, caught: 50 };
  const sim: any = { ents: [me, mate], openness: () => 0, clock: 60 * 20, game: false, n: 0 };
  // (Shots spread as a night goes: makes and misses taken turn and turn about.)
  const shots: [boolean, boolean][] = [...Array(fm).fill([true, true]), ...Array(gm).fill([false, true]), ...Array(fx).fill([true, false]), ...Array(gx).fill([false, false])];
  const order = shots.map((s, k) => [s, (k * 7919) % shots.length || 0, k] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
  let three = threes, pts = ft;
  for (const [forced, made] of order) {
    const is3 = made && three > 0;
    if (is3) three--;
    g.read(sim, me, { k: "release", n: 1, e: 0, kind: "jumper", three: is3, dist: is3 ? 25 : 17, chance: forced ? (is3 ? 0.22 : 0.3) : is3 ? 0.42 : 0.55, grade: "good", touch: "good" });
    if (made) (pts += is3 ? 3 : 2), g.read(sim, me, { k: "make", n: 2, e: 0, pts: is3 ? 3 : 2, kind: "jumper" });
    else g.read(sim, me, { k: "miss", n: 2, e: 0 });
  }
  const add = (w: any, k: number) => { for (let i = 0; i < k; i++) g["add"](w, 3); };
  add(WORTH.assist, ast), add(WORTH.forcedMiss, stops), add(WORTH.steal, take), add(WORTH.dReb, reb), add(WORTH.turnover, tov);
  add(WORTH.contestedMake, 4), add(WORTH.openMake, 2);
  const own = spreadOf(ORDINARY.college, g.total, g.plays, g.notes.length);
  const fga = fm + fx + gm + gx;
  return { pts, fga, play: own, grade: rule === 2 ? night(own, { pts, fga, fta: Math.round(ft * 1.3) }, won) : own };
}
