import { describe, expect, it } from "vitest";
import { LONGEST, Opening } from "@/components/rebuild/gameday/pregame/opening";
import { HoopSim, HZ, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { CT } from "@/lib/rebuild/nba/play/court";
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
  it("in the first two shots nobody of his own five loses his head or his feet at the edge, on any phone", () => {
    for (const aspect of [568 / 320, 667 / 375, 844 / 390, 932 / 430, 1180 / 820]) {
      const across = Math.tan((50 * Math.PI) / 360), high = across / aspect;
      for (const s of basketballShow(game()).slice(0, 2))
        for (let t = 0; t <= s.T; t += 0.1) {
          s.step(t);
          const { at, look } = s.cam(t)!, f = look.map((v, i) => v - at[i]!) as [number, number, number], n = Math.hypot(...f), [a, b, c] = f.map((v) => v / n) as [number, number, number], flat = Math.hypot(a, c);
          for (const e of s.view.ents.filter((e) => e.team === 0))
            for (const y of [0, e.pl.ht / 12 + 0.5]) {
              const d = [e.x - CT.rimX - at[0], y - at[1], e.y - at[2]] as const, deep = d[0] * a + d[1] * b + d[2] * c, side = (d[0] * -c + d[2] * a) / flat, up = (d[1] - deep * b) / flat;
              expect(Math.abs(up) / deep / high, `${s.T} ${t.toFixed(1)} ${aspect.toFixed(2)} ${y}`).toBeLessThan(0.97);
              expect((Math.abs(side) + 1.2) / deep / across, `${s.T} ${t.toFixed(1)} ${aspect.toFixed(2)}`).toBeLessThan(1);
            }
        }
    }
  });
  it("at the jump ball all ten are whole till the ball is tipped and they run", () => {
    for (const aspect of [568 / 320, 667 / 375, 844 / 390, 932 / 430, 1180 / 820]) {
      const across = Math.tan((50 * Math.PI) / 360), high = across / aspect, s = basketballShow(game())[2]!;
      for (let t = 0; t <= 1.3; t += 0.1) {
        s.step(t);
        const { at, look } = s.cam(t)!, f = look.map((v, i) => v - at[i]!) as [number, number, number], n = Math.hypot(...f), [a, b, c] = f.map((v) => v / n) as [number, number, number], flat = Math.hypot(a, c);
        for (const e of s.view.ents)
          for (const y of [e.z, e.z + e.pl.ht / 12 + (e.z > 0.3 ? 2.4 : 0.5)]) {
            const d = [e.x - CT.rimX - at[0], y - at[1], e.y - at[2]] as const, deep = d[0] * a + d[1] * b + d[2] * c;
            expect(Math.abs((d[1] - deep * b) / flat) / deep / high, `${t.toFixed(1)} ${aspect.toFixed(2)} ${y}`).toBeLessThan(0.98);
            expect((Math.abs((d[0] * -c + d[2] * a) / flat) + 1.2) / deep / across, `${t.toFixed(1)} ${aspect.toFixed(2)}`).toBeLessThan(1);
          }
      }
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
            if (was) expect(Math.hypot(x - was[i]![0], y - was[i]![1]) / DT).toBeLessThan(30);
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
  it("lines up a real jump ball", () => {
    for (const sim of all) {
      const v = basketballShow(sim)[2]!;
      v.step(0);
      const mine = (e: { team: number }) => e.team === sim.offTeam;
      const at = v.view.ents.map((e) => ({ e, r: Math.hypot(e.x - 25, e.y - 47), a: Math.atan2(e.x - 25, e.y - 47) }));
      // Two in the circle, one of each, on the sides of the baskets they defend, face to face.
      const two = at.filter((m) => m.r < 6);
      expect(two.map((m) => mine(m.e)).sort()).toEqual([false, true]);
      for (const m of two) expect(Math.sign(m.e.y - 47)).toBe(mine(m.e) ? 1 : -1);
      // Everybody else outside the line, facing the middle, with a man of each team back toward the basket he defends.
      const rest = at.filter((m) => m.r >= 6);
      for (const m of rest) {
        expect(m.r).toBeGreaterThan(9);
        expect(Math.cos(m.e.dir - Math.atan2(47 - m.e.y, 25 - m.e.x))).toBeGreaterThan(0.99);
      }
      expect(rest.some((m) => mine(m.e) && m.e.y > 60)).toBe(true);
      expect(rest.some((m) => !mine(m.e) && m.e.y < 32)).toBe(true);
      // All the way round: no gap of more than a third of it, and next to a man there is mostly one of the others.
      const ring = [...rest].sort((p, q) => p.a - q.a);
      ring.forEach((m, k) => expect(((ring[(k + 1) % ring.length]!.a - m.a + 4 * Math.PI) % (2 * Math.PI))).toBeLessThan((2 * Math.PI) / 3));
      expect(ring.filter((m, k) => mine(m.e) !== mine(ring[(k + 1) % ring.length]!.e)).length).toBeGreaterThanOrEqual(6);
      expect(new Set(v.cues.filter((c) => c.at === 0 && c.move !== "pg_tipwait").map((c) => c.move)).size).toBeGreaterThanOrEqual(4);
    }
  });
  it("leaves every man where the game begins, looking the way it has him", () => {
    for (const sim of all) {
      const v = basketballShow(sim)[2]!;
      v.step(v.T);
      v.view.ents.forEach((e, i) => {
        expect(Math.hypot(e.x - sim.ents[i]!.x, e.y - sim.ents[i]!.y)).toBeLessThan(0.05);
        expect(e.dir).toBe(sim.ents[i]!.dir);
      });
      expect(v.view.ball.holder).toBe(sim.ball.holder);
    }
  });
});
