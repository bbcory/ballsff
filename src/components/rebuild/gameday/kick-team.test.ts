import { describe, expect, it } from "vitest";
import { ARCADE as CORE } from "@/components/rebuild/athlete/football-arcade-data";
import { RING } from "@/lib/rebuild/play/kick-hand";
import PACK from "@/components/rebuild/athlete/packs/nfl-kicks";
import { afterKick, ballBefore, BLOCK_AT, blockedBall, comesFor, FOOT_AT, holderSpot, PICKED_AT, kickerMove, kickerSpot, othersMoves, type BallNow, type KickWay, type TeamKick } from "./kick-team";

const KICKS: [TeamKick, KickWay | undefined][] = [["fg", undefined], ["xp", undefined], ["punt", "far"], ["punt", "high"], ["punt", "pin"], ["kickoff", "deep"], ["kickoff", "squib"], ["onside", undefined]];
const at = (b: BallNow) => ("at" in b ? b.at : null);
describe("the kicking team", () => {
  it("keeps the same time as the ring on the screen", () => {
    expect(RING.time).toBe(FOOT_AT);
  });
  it("has a move of its own for every kick, and every one is in the pack", () => {
    const moves = KICKS.map(([k, w]) => kickerMove(k, w, 40));
    expect(new Set(moves).size).toBe(8);
    expect(new Set([25, 40, 55].map((y) => kickerMove("fg", undefined, y))).size).toBe(3);
    for (const m of [...moves, kickerMove("fg", undefined, 55), ...Object.values(othersMoves("fg"))]) expect(PACK.like).toHaveProperty(m);
    expect(othersMoves("punt")).toEqual({});
  });
  it("stands the kicker behind the ball and to its left (field: a smaller number), a tee kick further back", () => {
    for (const [k] of KICKS) { const [x, y] = kickerSpot(k, [20, 40], 2); expect(x).toBeLessThan(20); expect(y).toBeLessThan(38); }
    expect(kickerSpot("kickoff", [20, 35], 2)[1]).toBeLessThan(kickerSpot("fg", [20, 35], 2)[1] - 2);
  });
  it("the snap goes from the center to the holder to the grass without a jump, and lies still when the foot comes", () => {
    const o = { ball: [20, 30] as const, center: [20, 37] as const, tall: 2 };
    let was = at(ballBefore("fg", 0, o))!;
    expect(was[1]).toBe(37);
    for (let t = 1 / 60; t <= FOOT_AT; t += 1 / 60) { const now = at(ballBefore("fg", t, o))!; expect(Math.hypot(now[0] - was[0], now[1] - was[1], now[2] - was[2])).toBeLessThan(0.5); expect(now[2]).toBeGreaterThan(0.1); was = now; }
    expect(was.slice(0, 2)).toEqual([20, 30]);
    expect(at(ballBefore("fg", 0.7, o))).toEqual(was);
    expect(Math.hypot(holderSpot([20, 30], 2)[0] - 20, holderSpot([20, 30], 2)[1] - 30)).toBeLessThan(1);
  });
  it("has something for afterwards, good or not, from moves the game has", () => {
    for (const good of [true, false]) for (const big of [true, false]) for (let n = 0; n < 40; n++) {
      const all = afterKick(good, big, n);
      expect(all[0]![0]).toBe("K");
      expect(new Set(all.map((x) => x[0])).size).toBe(all.length);
      for (const [, m] of all) expect(m in CORE || m in PACK.like, m).toBe(true);
    }
    expect(new Set(Array.from({ length: 12 }, (_, n) => afterKick(true, true, n)[0]![1])).size).toBeGreaterThan(2);
    // (The slap needs both of them.)
    for (let n = 0; n < 40; n++) { const all = new Map(afterKick(true, true, n)); expect(all.get("K") === "kkPatted").toBe(all.get("H") === "kkPats"); }
  });
  it("a blocked ball goes from the foot to the hand, comes back down and lies still, without a jump anywhere", () => {
    const foot = [20, 30, 0.2] as const, hand = [20.4, 37, 3.7] as const;
    let was: number[] = blockedBall(0, foot, hand);
    expect(was).toEqual([20, 30, 0.2]);
    expect(blockedBall(BLOCK_AT, foot, hand)).toEqual([...hand]);
    for (let t = 1 / 60; t < 5; t += 1 / 60) { const now = blockedBall(t, foot, hand); expect(Math.hypot(...now.map((v, i) => v - was[i]!))).toBeLessThan(0.65); expect(now[2]).toBeGreaterThan(0.16); was = now; }
    expect(Math.hypot(...blockedBall(5, foot, hand).map((v, i) => v - blockedBall(4.9, foot, hand)[i]!))).toBeLessThan(0.02);
    expect(was[1]).toBeLessThan(hand[1]);
  });
  it("a punter has it in his hands, lets it go and it is on his foot in time", () => {
    const o = { ball: [20, 30] as const, tall: 2 };
    expect(ballBefore("punt", 0.5, o)).toEqual({ hands: true });
    const end = ballBefore("punt", FOOT_AT, o);
    expect("drop" in end && end.drop).toBeCloseTo(1, 6);
  });
});
describe("a blocked ball is picked up", () => {
  it("he comes round the outside of the line, never through it, and is there in time, at a pace a lineman can run", () => {
    const from = [26, 0.9] as const, to = [22.4, -6] as const;
    let last = comesFor(-0.4, from, to), top = 0;
    expect([last.x, last.y]).toEqual([26, 0.9]);
    for (let t = -0.35; t <= PICKED_AT; t += 1 / 60) {
      const at = comesFor(t, from, to), step = Math.hypot(at.x - last.x, at.y - last.y) * 60;
      top = Math.max(top, step);
      if (Math.abs(at.y + 0.6) < 0.4) expect(at.x).toBeGreaterThan(26.3);
      last = at;
    }
    expect([last.x, last.y].map((v) => +v.toFixed(2))).toEqual([22.4, -6]);
    expect(top).toBeLessThan(8);
    expect(Math.hypot(last.vx, last.vy)).toBe(0);
  });
});
