import { describe, expect, it } from "vitest";
import { LONGEST, Opening } from "@/components/rebuild/gameday/pregame/opening";
import { HoopSim, HZ, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { PACKS } from "../../../athlete/packs/index";
import NOT_YET from "../../../athlete/packs/not-yet";
import { basketballShow, MOVES, TIMES, type ShowCam } from "./basketball-show";

const DT = 1 / 60;
const man = (i: number) => ({ id: `c${i}`, n: `A Man${i}`, j: `${i}`, p: "SF", ht: 74 + (i % 5) * 3, wt: 190 + (i % 5) * 15, a: new Proxy({}, { get: () => 78, ownKeys: () => [] }), td: { u: 20, r: 0.3, m: 0.3, t: 0.3, f: 0.2, h: 0.2 } }) as unknown as PPlayer;
const roster = (n: number) => [...Array(10).keys()].map((i) => man(n + i));
/** A game about to start, or one taken up part way with either team on the ball. */
const game = (off?: 0 | 1) =>
  new HoopSim({ seed: 5, off: [], teams: [roster(0), roster(10)], mode: "game", quarter: 4, human: [true, false], ...(off === undefined ? {} : { start: { q: 2, left: 300, score: [31, 28], fouls: [0, 0], pf: [[], []], energy: [[], []], off } }) } as unknown as ConstructorParameters<typeof HoopSim>[0]);
const snap = (s: HoopSim) => JSON.stringify([s.n, s.ball, s.score, s.gclock, s.ents.map((e) => [e.x, e.y, e.vx, e.vy, e.dir, e.z, e.act, e.caught])]);
const all = [game(), game(0), game(1)];

describe("basketball's scene before a game", () => {
  it("is over within six seconds, in three shots, and says it got to the end", () => {
    expect(TIMES.hands + TIMES.huddle + TIMES.tip).toBeLessThanOrEqual(LONGEST);
    const o = new Opening<HoopSim, ShowCam>(true);
    o.begin(DT, true, () => basketballShow(game()));
    let [n, cuts] = [0, 0];
    for (let p = o.next(DT); p; p = o.next(DT)) (n++, p.cut && cuts++);
    expect(n * DT).toBeLessThanOrEqual(LONGEST);
    expect([cuts, o.landed]).toEqual([3, true]);
  });
  it("only uses moves the game has and that pass the bar", () => {
    for (const m of MOVES) {
      expect(m in PACKS["nba-pregame"].like, m).toBe(true);
      expect(((NOT_YET as Record<string, readonly string[]>)["nba-pregame"] ?? []).includes(m), m).toBe(false);
    }
    for (const s of basketballShow(game())) for (const c of s.cues) if (c.move.startsWith("pg_")) expect((MOVES as readonly string[]).includes(c.move), c.move).toBe(true);
  });
  it("never touches the real game", () => {
    for (const sim of all) {
      const was = snap(sim);
      for (const s of basketballShow(sim, 720)) for (let t = 0; t <= s.T; t += DT) (s.step(t), s.cam(t));
      expect(snap(sim)).toBe(was);
    }
  });
  it("nobody jumps inside a shot or stands in another man", () => {
    for (const sim of all)
      for (const s of basketballShow(sim)) {
        let was: [number, number][] | null = null;
        for (let t = 0; t < s.T; t += DT) {
          s.step(t);
          const now = s.view.ents.map((e) => [e.x, e.y] as [number, number]);
          now.forEach(([x, y], i) => {
            expect(Number.isFinite(x + y + s.view.ents[i]!.dir)).toBe(true);
            if (was) expect(Math.hypot(x - was[i]![0], y - was[i]![1]) / DT).toBeLessThan(16);
            for (let j = 0; j < i; j++) expect(Math.hypot(x - now[j]![0], y - now[j]![1])).toBeGreaterThan(2.8);
          });
          was = now;
        }
      }
  });
  it("the team that starts with the ball wins the tip, and ends with it in a hand", () => {
    for (const sim of all) {
      const s = basketballShow(sim)[2]!;
      s.step(s.T);
      expect(s.view.ball.state).toBe("held");
      expect(s.view.ents[s.view.ball.holder]!.team).toBe(sim.offTeam);
    }
  });
  it("has nothing on the boards yet, whenever the game is taken up", () => {
    const v = basketballShow(game(1), 720)[0]!.view;
    expect([v.score, v.q, v.gclock]).toEqual([[0, 0], 1, 720 * HZ]);
  });
});
