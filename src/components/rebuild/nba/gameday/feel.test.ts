import { describe, expect, it } from "vitest";
import nba_feel from "@/components/rebuild/athlete/packs/nba-feel";
import { Feel, HANGS, slamOf, SLAMS } from "./feel";

const go = (first: readonly [number, number], v: readonly [number, number], then: readonly [number, number], right = true) => {
  const f = new Feel();
  f.step(first, v, right);
  return f.step(then, v, right);
};
describe("the dribble answers the thumb", () => {
  // (He runs at the basket: y goes down. His right is then towards larger x.)
  const up = [0, -1] as const, run = [0, -12] as const;
  it("starts, stops, turns", () => {
    expect(go([0, 0], [0, 0], up)).toBe("m_fgo");
    expect(go(up, run, [0, 0])).toBe("m_fstop");
    expect(go(up, run, [1, 0])).toBe("m_fpound");
    expect(go(up, run, [-1, 0])).toBe("m_fcross");
    expect(go(up, run, [-1, 0], false)).toBe("m_fpound");
    expect(go(up, run, [1, 0], false)).toBe("m_fcross");
    expect(go(up, run, [0, 1])).toBe("m_fpound");
  });
  it("leaves a bend, a shaky thumb and one that creeps back alone, and is not at it all the time", () => {
    expect(go(up, run, [0.4, -0.9])).toBeNull();
    const f = new Feel();
    let n = 0;
    for (let i = 0; i < 120; i++) if (f.step([Math.sin(i) * 0.1, -1], run, true)) n++;
    expect(n).toBe(0);
    for (let i = 0; i < 60; i++) if (f.step(i % 4 < 2 ? [1, 0] : [-1, 0], run, true)) n++;
    expect(n).toBeLessThanOrEqual(5);
  });
  it("sees a thumb that swings round over a few pictures", () => {
    const f = new Feel();
    let m: string | null = null;
    for (let i = 0; i <= 8; i++) m ??= f.step([Math.sin((i * Math.PI) / 16), -Math.cos((i * Math.PI) / 16)], run, true);
    expect(m).toBe("m_fpound");
  });
});

describe("coming down off a dunk", () => {
  it("three landings, one after the other, each in the pack, and a short hang but over a man on the floor", () => {
    expect([0, 1, 2, 3, -1].map(slamOf)).toEqual([...SLAMS, SLAMS[0], SLAMS[2]]);
    for (const id of SLAMS) expect(nba_feel.like).toHaveProperty(id);
    expect(HANGS.rule).toBeLessThan(HANGS.over);
  });
});
