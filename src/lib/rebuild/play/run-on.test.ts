import { describe, expect, it } from "vitest";
import { one } from "../../../../scripts/air/feel";
import { runOn } from "../../../../scripts/air/run-on";
import { TIMED } from "./air-practice";

describe("the catch is his own, and he runs on with it (B and C)", () => {
  it("runs on under the thumb until he is tackled, out, over the line or away; straight on he is mostly stopped, a cut gets him by", () => {
    for (const f of ["B", "C"] as const) {
      const straight = runOn(f, 0.5, false), cuts = runOn(f, 0.5, true), share = (o: typeof straight, how: string) => o.runs.filter((r) => r.over === how).length / o.runs.length;
      expect(straight.runs.length, f).toBeGreaterThan(60);
      expect(straight.runs.every((r) => r.over !== null), f).toBe(true);
      expect(share(straight, "tackled"), f).toBeGreaterThan(0.35);
      expect(share(cuts, "tackled"), f).toBeLessThan(share(straight, "tackled") - 0.08);
      expect(share(straight, "touchdown"), f).toBeGreaterThan(0.1);
      expect(Math.max(straight.slow, cuts.slow), f).toBeLessThan(6.6);
      // (Nobody is put somewhere else: the most is a dive at full speed.)
      expect(Math.max(straight.jump, cuts.jump), f).toBeLessThan(0.4);
    }
  });
  it("in A nothing runs on, and everything is as it was", () => {
    expect(runOn("A", 0.5, false, 12, [1]).runs.length).toBe(0);
  });
  it("says how well he timed it, caught or not", () => {
    const at = (press: number) => one("alone", "deep", 4, press, 0.35, 0.5, (s) => void (s.feel = "C")).end!;
    const all = Array.from({ length: 14 }, (_, i) => at(0.12 + i * 0.03)), best = all.find((e) => e.timed === "perfect");
    expect(best).toBeTruthy();
    expect(Math.abs(best!.off)).toBeLessThanOrEqual(TIMED.perfect);
    // (The earlier the press, the more it is off to that side.)
    for (let i = 1; i < all.length; i++) if (all[i]!.timed && all[i - 1]!.timed) expect(all[i]!.off).toBeGreaterThan(all[i - 1]!.off - 0.035);
    expect(all.some((e) => e.timed === "early")).toBe(true);
    expect(all.some((e) => e.timed === "late")).toBe(true);
  });
  it("isn't brought to the ball by the game in C, in B by 0.2 yards at most, and nothing bounces off one man alone", () => {
    for (const [f, most] of [["B", 0.2], ["C", 0]] as const) {
      let brought = 0, bobbles = 0;
      for (const kind of ["deep", "fade", "shoulder", "short", "chest"] as const) for (let seed = 1; seed <= 6; seed++) for (const p of [0.4, 0.3, 0.2]) one("alone", kind, seed, p, 0.6, 0.5, (s) => {
        if (s.feel !== f) s.feel = f;
        brought = Math.max(brought, s.me.brought);
        if (s.free.events.some((e) => /:(bobble|off)$/.test(e))) bobbles++;
      });
      expect(brought, f).toBeLessThanOrEqual(most + 1e-9);
      expect(bobbles, f).toBe(0);
    }
  });
  it("runs on when he is alone too, and nobody stops him", () => {
    for (const f of ["B", "C"] as const) {
      const o = runOn(f, 0.5, false, 12, [1, 2], 1);
      expect(o.runs.length, f).toBeGreaterThan(12);
      expect(o.runs.some((r) => r.over === "tackled"), f).toBe(false);
    }
  });
});
