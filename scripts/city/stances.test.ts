import { describe, expect, it } from "vitest";
import { asBuilt, beatAt, blend, farPose, idleArm, stirOf, wayFor, WAYS, type Way, type WayName } from "./stances";

const names = Object.keys(WAYS) as WayName[];
describe("how people stand", () => {
  it("in at least eight ways one can tell apart: by their hands, or by the leg they stand on", () => {
    const apart = (a: Way, b: Way) => Math.max(...[0, 1].map((s) => Math.hypot(...a.arms[s]!.at.map((v, i) => v - b.arms[s]!.at[i]!)))) > 0.06 || a.on !== b.on;
    const kept: Way[] = [];
    for (const n of names) if (kept.every((k) => apart(k, WAYS[n]))) kept.push(WAYS[n]);
    expect(kept.length).toBeGreaterThanOrEqual(8);
  });
  it("no hand further off than an arm is long, none inside the body", () => {
    for (const n of names) {
      const w: Way = WAYS[n];
      w.arms.forEach((a, s) => {
        for (const b of [a, blend(a, w.then?.arms?.[s], 1)]) {
          expect(Math.hypot(b.at[0] - (s ? -0.13 : 0.13), b.at[1] - 0.81, b.at[2]), `${n} ${s}`).toBeLessThan(0.36);
          if (b.at[1] > 0.6 && b.at[1] < 0.8) expect(Math.hypot(b.at[0] / 0.13, b.at[2] / 0.09), `${n} ${s}`).toBeGreaterThan(1);
        }
      });
    }
  });
  it("what they do now and then comes and goes without a jump, and never at the same moment for two", () => {
    for (const kind of ["sip", "scroll", "track", "tap", "nod", "tell", "laugh", "dance", "wave"] as const) {
      let most = 0;
      for (let t = 0; t < 60; t += 1 / 60) {
        const [a, b] = [beatAt(kind, t, 5), beatAt(kind, t + 1 / 60, 5)];
        expect(a).toBeGreaterThanOrEqual(-0.01), expect(a).toBeLessThanOrEqual(1.01);
        most = Math.max(most, Math.abs(b - a));
      }
      expect(most, kind).toBeLessThan(0.14);
    }
    let both = 0;
    for (let t = 0; t < 120; t += 0.1) if (beatAt("sip", t, 5) > 0.5 && beatAt("sip", t, 8) > 0.5) both++;
    expect(both).toBeLessThan(150);
  });
  it("an old pose becomes the same way at every visit, and a small one stands like the full one", () => {
    expect(wayFor("pocket", 3, 4)).toBe(wayFor("pocket", 3, 4));
    expect(new Set(Array.from({ length: 30 }, (_, i) => wayFor("pocket", i * 1.7, i))).size).toBeGreaterThan(3);
    expect(wayFor("walk", 0, 0)).toBeUndefined();
    expect(farPose(WAYS.folded).right.hand[2]).toBeGreaterThan(0.5);
    expect(farPose(WAYS.phone).phone).toBe(true);
  });
  it("old, young and heavy ones hold themselves differently, and still reach what they hold", () => {
    const [man, old, kid, big] = [asBuilt(WAYS.easy, 35, 1), asBuilt(WAYS.easy, 74, 1), asBuilt(WAYS.easy, 8, 1), asBuilt(WAYS.easy, 41, 1.18)];
    expect(old.trunk![0]).toBeGreaterThan(man.trunk![0] + 0.1);
    expect(old.sway!).toBeLessThan(man.sway!), expect(kid.sway!).toBeGreaterThan(man.sway!);
    expect(big.free[0]).toBeGreaterThan(man.free[0]);
    for (const n of names) for (const [age, wide] of [[74, 1], [8, 0.95], [41, 1.18]] as const) asBuilt(WAYS[n], age, wide).arms.forEach((a, s) => expect(Math.hypot(a.at[0] - (s ? -0.13 : 0.13), a.at[1] - 0.81, a.at[2]), `${n} ${age}`).toBeLessThan(0.38));
  });
  it("nobody small is frozen, children least of all, old people hardly stir", () => {
    expect(stirOf("easy", 8)[0]).toBeGreaterThan(stirOf("easy", 35)[0]);
    expect(stirOf("easy", 74)[0]).toBeLessThan(stirOf("easy", 35)[0]);
    for (const n of names) expect(stirOf(n, 74)[0]).toBeGreaterThan(0);
  });
  it("only an arm with nothing to do talks along", () => {
    expect(idleArm(WAYS.folded)).toBeNull();
    expect(idleArm(WAYS.tells)).toBeNull();
    expect(idleArm(WAYS.hip)).toBe(0);
  });
});
