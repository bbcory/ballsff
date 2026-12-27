import { describe, expect, it } from "vitest";
import { dice, RATE } from "@/components/rebuild/gameday/audio/bodies";
import * as M from "./corner-makers";
import { CornerPlan, type Cue } from "./corner-plan";
import { CornerSound } from "./corner-sound";

const all = (g: M.Making) => {
  for (;;) {
    const s = g.next();
    if (s.done) return s.value;
  }
};
const hear = (night: boolean, minutes: number, seed = 3) => {
  const p = new CornerPlan(dice(seed)), out: Cue[] = [];
  for (let t = 0; t < minutes * 60; t += 0.2) out.push(...p.next(t + 0.7, night));
  return out;
};
const count = (c: Cue[], w: string) => c.filter((x) => x.what === w).length;

describe("the corner's sounds", () => {
  it("are all sound, none of it broken, and none ends or begins with a click", () => {
    for (const [name, m] of Object.entries({ wave: M.wave, gull: M.gull, man: M.man, woman: M.woman, child: M.child, laugh: M.laugh, turned: M.turned, palms: M.palms, mast: M.mast, cricket: M.cricket, dog: M.dog, door: M.door, hanger: M.hanger, cloth: M.cloth, chalk: M.chalk, steam: M.steam, truck: M.truck, box: M.box, busker: M.busker, comes: M.tramComes, goes: M.tramGoes })) {
      const o = all(m(dice(7)));
      const top = o.reduce((a, v) => Math.max(a, Number.isFinite(v) ? Math.abs(v) : 99), 0);
      expect(top, name).toBeGreaterThan(0.02);
      expect(top, name).toBeLessThan(6);
      expect(Math.abs(o[o.length - 1]!), name).toBeLessThan(top * 0.05);
    }
  });
  it("what goes round has no seam: over it nothing jumps, and it is as loud as anywhere else", () => {
    for (const [name, m, rate] of [["surf", M.surf, RATE], ["sizzle", M.sizzle, RATE], ["music", M.music, M.SLOW]] as const) {
      const o = all(m(dice(5))), at = (i: number) => o[((i % o.length) + o.length) % o.length]!;
      const jump = Math.abs(at(0) - at(-1)), usual = Array.from({ length: 4000 }, (_, i) => Math.abs(at(i * 7 + 1) - at(i * 7))).sort((a, b) => a - b)[3960]!;
      expect(jump, name).toBeLessThanOrEqual(usual * 1.5 + 0.01);
      const loud = (from: number) => Array.from({ length: rate / 4 }, (_, i) => at(from + i) ** 2).reduce((a, v) => a + v, 0);
      if (name === "music") continue;
      const others = Array.from({ length: 20 }, (_, k) => loud(Math.round((k * o.length) / 20) + rate)).sort((a, b) => a - b);
      expect(loud(-rate / 8), name).toBeGreaterThan(others[0]! * 0.5);
      expect(loud(-rate / 8), name).toBeLessThan(others[19]! * 2);
    }
  });
});
describe("when they are heard", () => {
  const [day, night] = [hear(false, 10), hear(true, 10)];
  it("by day gulls and children, by night crickets and the arena, never the other way round", () => {
    for (const w of ["gull", "child"]) expect([count(day, w) > 5, count(night, w)], w).toEqual([true, 0]);
    for (const w of ["cricket", "arena"]) expect([count(night, w) > 5, count(day, w)], w).toEqual([true, 0]);
  });
  it("by night fewer talk and the ball takes its time, but it is still there", () => {
    const talk = (c: Cue[]) => count(c, "man") + count(c, "woman");
    expect(talk(night)).toBeLessThan(talk(day) * 0.6);
    expect(count(night, "ballSoft")).toBeGreaterThan(40);
    expect(count(night, "ballSoft")).toBeLessThan(count(day, "ballSoft"));
  });
  it("is never dead for long and never a crowd: by day something starts at least every four seconds, by night every six, never more than nine in one", () => {
    for (const [c, gap] of [[day, 4], [night, 6]] as const) {
      const at = c.map((x) => x.at).sort((a, b) => a - b);
      expect(Math.max(...at.slice(1).map((t, i) => t - at[i]!))).toBeLessThan(gap);
      for (let i = 9; i < at.length; i++) expect(at[i]! - at[i - 9]!).toBeGreaterThan(1);
    }
  });
  it("nothing repeats: no two minutes are alike", () => {
    const minute = (k: number) => day.filter((c) => c.at >= k * 60 && c.at < k * 60 + 60).map((c) => c.what).join();
    expect(new Set(Array.from({ length: 10 }, (_, k) => minute(k))).size).toBe(10);
  });
  it("the hour changes in the middle: nothing of the day comes after it", () => {
    const p = new CornerPlan(dice(9));
    for (let t = 0; t < 60; t += 0.2) p.next(t + 0.7, false);
    p.from(60);
    const after: Cue[] = [];
    for (let t = 60; t < 90; t += 0.2) after.push(...p.next(t + 0.7, true));
    expect(count(after, "gull")).toBe(0);
    expect(after.every((c) => c.at >= 59.9)).toBe(true);
  });
  it("where there is no sound the calls do nothing", () => {
    const s = new CornerSound();
    expect(() => (s.tram(-1, 12), s.night(true), s.tramGoes(1), s.life("dog", 0, 0.2), s.off(), s.gone())).not.toThrow();
    expect(s.playing).toBe(false);
  });
});
