import { describe, expect, it } from "vitest";
import { leap, newAir, newMan, stepAir, throwBall } from "@/lib/rebuild/play/air";
import { FIELD_W } from "@/lib/rebuild/play/design";
import nfl_air from "../athlete/packs/nfl-air";
import { AirMan, jumpFor, type Shown } from "./air-men";
import { Arm, type V3 } from "./in-the-air";

const HALF = FIELD_W / 2, T = 2;
/** A man in the picture who only stands where the rules have him. */
function dummy(at: () => { x: number; y: number }) {
  const did: string[] = [];
  const r: Shown & { did: string[] } = {
    up: 0, toBall: null, heading: 0, tall: T, doing: "", did, hand: { x: 0, y: 1.3, z: -20 },
    show: (id) => (did.push(id), true),
    joints: () => {
      const { x, y } = at(), s = (o: number): V3 => [x - HALF + o, 0.82 * T + r.up, -y];
      return { shoulders: [s(-0.2), s(0.2)], chest: [x - HALF, 0.72 * T + r.up, -y] };
    },
  };
  return r;
}
/** A ball thrown at a man standing at 20, so that it is `high` over the grass and `side` to his right; he presses `early` seconds before it is there. */
function down(high: number, side: number, early: number) {
  const m = newMan({ id: "a", side: "o", tall: T, x: 20, y: 20, spd: 80, acc: 80, agi: 80, spring: 97, hands: 97, hold: 80 }), w = newAir([m]), man = new AirMan("a"), r = dummy(() => m);
  throwBall(w, { x: 20, y: 0, z: 2 }, { x: 20 + side, y: 20.2, z: high }, 1);
  m.dir = Math.PI;
  const log: { k: readonly [number, number]; ball: V3 | null }[] = [], said: string[] = [];
  for (let i = 0; i < 150; i++) {
    if (Math.abs(w.t - (1 - early)) < 1 / 121) leap(w, m, "jump");
    stepAir(w);
    // (As it is in the game: the word of the press itself doesn't come through.)
    const ev = w.events.splice(0).filter((e) => !e.startsWith("up:"));
    said.push(...ev);
    r.heading = m.dir;
    man.step(r, m, w, ev);
    log.push({ k: r.toBall?.k ?? [0, 0], ball: man.ball() });
  }
  return { r, log, said };
}
describe("a man who goes up for it, as he is seen", () => {
  it("only names moves that are drawn, and picks by how he was going", () => {
    for (const v of [0, 5]) for (const a of [-3, -1.5, 0, 1.5, 3]) for (const n of [0, 1, 2, 3]) expect(nfl_air.like).toHaveProperty(jumpFor(v, a, n).id);
    expect(jumpFor(0, 2, 1).id).toMatch(/^auUp/);
    expect(jumpFor(6, 0.2, 1).id).toMatch(/^auRun/);
    expect(jumpFor(6, 1.5, 1)).toEqual({ id: "auSide", flip: true });
    expect(jumpFor(6, 3, 1).id).toBe("auBack");
  });
  it("jumps once, has his hands on it when it snaps in, and brings the ball in without a jump", () => {
    const { r, log, said } = down(3.1, 0, 0.35);
    expect(said.some((e) => e.startsWith("hands:a:snap"))).toBe(true);
    // (The dummy is never seen doing it, so he is told again and again: always the same jump.)
    expect(new Set(r.did).size).toBe(1);
    const first = log.findIndex((x) => x.ball);
    expect(first).toBeGreaterThan(0);
    expect(Math.max(...log[first - 1]!.k)).toBeGreaterThan(0.6);
    for (let i = first + 1; log[i]?.ball; i++) expect(Math.hypot(...log[i]!.ball!.map((v, k) => v - log[i - 1]!.ball![k]!))).toBeLessThan(0.3);
    expect(r.toBall).toBeNull();
    expect(r.up).toBe(0);
  });
  it("goes up for one that was never his and lets his hands fall again", () => {
    const { r, log, said } = down(3.1, 0, 0.9);
    expect(said.some((e) => e.startsWith("hands:a:snap"))).toBe(false);
    expect(r.did.length).toBeGreaterThan(0);
    expect(log[149]!.k).toEqual([0, 0]);
  });
});
describe("an arm", () => {
  it("never whips to a ball, and gets there", () => {
    const a = new Arm();
    let was: V3 = [0, 0, 0];
    for (let i = 0; i < 40; i++) {
      const now = a.step(i < 15 ? [0.5, 0.2, 0] : [-0.5, 0.4, -0.2], 1, 1 / 60)!;
      if (i) expect(Math.hypot(now[0] - was[0], now[1] - was[1], now[2] - was[2])).toBeLessThan(0.22);
      was = [...now] as unknown as V3;
    }
    expect(was[0]).toBeCloseTo(-0.5, 1);
  });
});
