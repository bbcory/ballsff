import { afterEach, describe, expect, it } from "vitest";
import { factsOf } from "../../park/football/one/facts";
import { pointsOf } from "../../park/football/one/go";
import { REAL_QB, realQbOn } from "../../park/football/one/real-qb";
import { setParkField } from "../../park/field";
import { cover, type Who } from "../../../../scripts/air/cover-play";
import type { coverOne } from "./cover-one";
import { type CoverQb, coverQb, READS } from "./cover-qb";

afterEach(() => setParkField(null));
const make = coverQb as unknown as typeof coverOne;
const balls = (who: Who, n = 80, each?: (s: CoverQb) => void) => cover("B", 0.5, who, n, each as never, 0, make) as CoverQb[];
const caught = (s: { end: { kind: string } | null }) => s.end?.kind === "caught" || s.end?.kind === "saved";
const share = <T,>(o: T[], is: (s: T) => boolean) => o.filter(is).length / Math.max(1, o.length);

describe("ONE ON ONE, he covers, against the quarterback who looks first", () => {
  it("is off until it is turned on", () => {
    expect(REAL_QB.on).toBe(false);
    expect(realQbOn()).toBe(false);
  });
  it("skill decides it: the better thumb gives up fewer, and a random one is thrown on as before", () => {
    const [good, average, random] = (["good", "average", "random"] as Who[]).map((w) => balls(w));
    expect(share(good!, caught)).toBeLessThan(share(average!, caught) - 0.15);
    expect(share(average!, caught)).toBeLessThan(share(random!, caught) - 0.15);
    expect(share(random!, caught)).toBeGreaterThan(0.9);
    // (Against the random one the ball is in the air as before: nobody to wait for.)
    expect(share(random!, (s) => s.thrownAway)).toBe(0);
    expect(share(cover("B", 0.5, "random", 80), caught)).toBeCloseTo(share(random!, caught), 1);
  });
  it("covered, he holds it; never for longer than his patience; and every ball comes to an end, thrown once", () => {
    const throws = new Map<unknown, number>();
    const o = balls("good", 80, (s) => throws.set(s, s.events.filter((e) => e === "throw:touch").length));
    const held = o.filter((s) => s.held > 0.05);
    expect(held.length).toBeGreaterThan(8);
    for (const s of o) {
      expect(s.end).toBeTruthy();
      expect(throws.get(s)).toBe(1);
      expect(s.held).toBeLessThanOrEqual(READS.waits + 0.05);
      expect(["threw", "away"], `${s.breaks} held ${s.held} t ${s.t} end ${s.end?.kind}`).toContain(s.reads);
    }
    // (A man who gets away while it is held gets it at once: some held ones are thrown, not all are thrown away.)
    expect(o.some((s) => s.thrownAway)).toBe(true);
    const looser = cover("B", 0.2, "average", 80, undefined, 0, make) as CoverQb[];
    expect(looser.some((s) => s.held > 0.05 && !s.thrownAway)).toBe(true);
  });
  it("a ball thrown out of the field is the corner's: as a hand on it, and nobody catches it", () => {
    const away = balls("good", 80).filter((s) => s.thrownAway);
    expect(away.length).toBeGreaterThan(3);
    for (const s of away) {
      expect(caught(s)).toBe(false);
      expect(s.on).toBe(true);
      expect(pointsOf(factsOf(s)!)).toBe(2);
    }
    expect(pointsOf({ kind: "missed", cover: true, away: true })).toBe(2);
    expect(pointsOf({ kind: "missed", cover: true })).toBe(1);
    // (Only for the corner, and never on top of an interception.)
    expect(factsOf({ mode: "corner", end: { kind: "picked" }, ran: { td: false }, thrownAway: true })).not.toHaveProperty("away");
    expect(factsOf({ mode: "covered", end: { kind: "missed" }, thrownAway: true })).not.toHaveProperty("away");
  });
  it("where he is as it leaves decides it: right on his man it is seldom caught, having lost him nearly always", () => {
    for (const f of ["B", "C"] as const) {
      const far = new Map<object, number>(), o = [0.5, 0.9].flatMap((l) => (["good", "average"] as const).flatMap((w) => cover(f, l, w, 100, (s) => {
        if (s.flying && !far.has(s) && !(s as CoverQb).thrownAway) far.set(s, Math.hypot(s.me.x - s.wr.x, s.me.y - s.wr.y));
      }, 0, coverQb as unknown as typeof coverOne))).filter((s) => far.has(s));
      const caught = (a: typeof o) => a.filter((s) => s.end?.kind === "caught" || s.end?.kind === "saved").length / Math.max(1, a.length);
      const near = caught(o.filter((s) => far.get(s)! < 3.4)), lost = caught(o.filter((s) => far.get(s)! > 5));
      expect(near, f).toBeLessThan(0.45);
      expect(lost, f).toBeGreaterThan(0.8);
    }
  });
  it("only staying near his man, without the button, stops some; in somebody's first three balls most", () => {
    const first = ((o, b, side, l, f) => coverQb(o, b, side, l, f, true)) as typeof coverQb;
    for (const f of ["B", "C"] as const) {
      const near = share(cover(f, 0.2, "follows", 100, undefined, 0, make), caught), kind = share(cover(f, 0.2, "follows", 100, undefined, 0, first as unknown as typeof coverOne), caught);
      expect(near, f).toBeLessThan(0.8);
      expect(near, f).toBeGreaterThan(share(cover(f, 0.2, "good", 100, undefined, 0, make), caught) + 0.1);
      expect(kind, f).toBeLessThan(0.45);
    }
  });
  it("thrown away is thrown away: nobody by the side line picks it out of the air", () => {
    const o = (["B", "C"] as const).flatMap((f) => (["follows", "good"] as const).flatMap((w) => cover(f, 0.9, w, 100, undefined, 0, make) as CoverQb[])).filter((s) => s.thrownAway);
    expect(o.length).toBeGreaterThan(10);
    expect(o.filter((s) => caught(s) || s.end?.kind === "picked")).toEqual([]);
  });
});
