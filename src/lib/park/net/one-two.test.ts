import { afterEach, describe, expect, it } from "vitest";
import { playTwo } from "../../../../scripts/park/one-two";
import { TWO, type Spec, type TwoBall } from "./one-two";

const back = TWO.back;
afterEach(() => void (TWO.back = back));

describe("ONE ON ONE for two on two pretend phones", () => {
  it("plays eight balls to the end, both phones keep the same score, and the corner's phone plays exactly the receiver's ball", () => {
    for (const ms of [30, 100]) {
      const r = playTwo({ seed: 3, ms, lost: 0.03 });
      expect(r.over).toBe(true);
      expect(r.same).toBe(true);
      expect(r.points[0]).toHaveLength(4);
      expect(r.points[1]).toHaveLength(4);
      expect(r.checked).toBeGreaterThan(30);
      expect(r.wrong).toBe(0);
      expect(r.left).toBe(0);
    }
  });
  it("the receiver's phone runs every ball of its own half, and both get the same four throws with the same luck", () => {
    const specs: Spec[][] = [[], []], hosts = new Set<string>();
    playTwo({
      seed: 5, ms: 60, lost: 0.03,
      each: (phones) => {
        for (const p of phones) {
          const s = p.sim;
          if (!s || s.part !== "host") continue;
          hosts.add(`${s.spec.half}:${p.seat}`);
          if (!specs[s.spec.half]!.some((x) => x.k === s.spec.k)) specs[s.spec.half]!.push(s.spec);
        }
      },
    });
    expect([...hosts].sort()).toEqual(["0:0", "1:1"]);
    expect(specs[0]!.map((s) => [s.k, s.kind, s.side, s.seed])).toEqual(specs[1]!.map((s) => [s.k, s.kind, s.side, s.seed]));
    expect(specs[0]).toHaveLength(4);
  });
  it("the corner's press counts on the step his own screen showed, however late it arrives", () => {
    const seen: [number, number][] = [];
    let host: TwoBall | null = null;
    const r = playTwo({
      seed: 2, ms: 100, lost: 0,
      each: (phones) => {
        for (const p of phones) if (p.sim?.part === "host" && p.sim !== host && p.sim.log.length) (host = p.sim), p.sim.log.forEach(([, , at], i) => seen.push([at, p.sim!.cp[i]![1]]));
      },
    });
    expect(seen.length).toBeGreaterThan(4);
    for (const [pressed, counts] of seen) expect(counts).toBe(pressed);
    expect(r.ages.every((a) => a > 6)).toBe(true);
    expect(r.old).toBe(0);
    expect(r.wrong).toBe(0);
    expect(r.same).toBe(true);
  });
  it("without going back a press counts as it arrives, as old as the rules make good, and the phones still agree", () => {
    TWO.back = 0;
    const r = playTwo({ seed: 2, ms: 100, lost: 0.03 });
    expect(r.again).toBeGreaterThan(0);
    expect(r.undone).toBe(0);
    expect(r.over && r.same).toBe(true);
    expect(r.wrong).toBe(0);
  });
  it("after a break the corner's picture is back with the other phone at once, not at the next ball", () => {
    for (const seed of [4, 6]) {
      let rows = 0, seen = 0, frozen = 0, worst = 0;
      const r = playTwo({
        seed, ms: 60, lost: 0.03, cut: [600, 780],
        each: (phones, now) => {
          const copy = phones[1]!.sim;
          if (now < 14_000 || copy?.part !== "copy" || copy.phase !== "live" || copy.end) return void (frozen = 0);
          [frozen, seen] = copy.done === seen && rows === copy.key ? [frozen + 1, seen] : [0, copy.done];
          rows = copy.key;
          worst = Math.max(worst, frozen);
        },
      });
      expect(worst).toBeLessThan(60);
      expect(r.over && r.same).toBe(true);
    }
  });
  it("a line that is gone for three seconds: the game stands, then goes on to the same end on both phones", () => {
    const r = playTwo({ seed: 4, ms: 60, lost: 0.03, cut: [600, 780] });
    expect(r.stood).toBeGreaterThan(40);
    expect(r.over && r.same).toBe(true);
    expect(r.points[0]!.length + r.points[1]!.length).toBe(8);
  });
});

describe("the maker's game counts: a line gone for fifteen seconds", () => {
  it.each([["the friend's", 1], ["the maker's", 0]] as const)("%s: the game stands, nothing is taken back, and it ends the same on both", (_, who) => {
    let most = 0, dropped = 0;
    const r = playTwo({ seed: 4, ms: 60, lost: 0.03, cut: [600, 1500], who, each: (phones) => {
      const n = (phones[0] as unknown as { duel: { goes: { balls: unknown[] }[] } }).duel.goes.reduce((a, g) => a + g.balls.length, 0);
      if (n < most) dropped++;
      most = Math.max(most, n);
    } });
    expect([dropped, r.over, r.same]).toEqual([0, true, true]);
  }, 120_000);
});
