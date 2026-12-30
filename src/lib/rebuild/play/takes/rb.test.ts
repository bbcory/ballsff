import { describe, expect, it } from "vitest";
import type { Ctx } from "./rule";
import { RB, RB_IDS, RB_LINES, RB_RULES } from "./rb";
import { GLANCE, LANE_ENDS } from "../sight";
import { takeOf } from ".";

const at = (o: object = {}, me: object = {}) => ({ sim: { t: 1, ents: [], takeMemo: {}, said: [] as string[], takeSaid(w: string) { this.said.push(w); }, jukeT: 0, jukeDir: 0, dirVec: null, ...o }, me: { id: "me", vx: 0, vy: 6, top: 9, ...me } }) as unknown as Ctx & { sim: { said: string[]; t: number } & Record<string, unknown> };
const beat = { stun: 1, keep: 0.8, stumble: 0.15, clean: false };

describe("the runner's takeovers", () => {
  it("are a running back's only, each with a line that says what it costs", () => {
    for (const id of Object.keys(RB_IDS)) expect([takeOf("RB", id), takeOf("QB", id), takeOf("EDGE", id)].map((x) => x === RB_IDS[id])).toEqual([true, false, false]);
    for (const l of Object.values(RB_LINES)) expect(l.split(". ").length).toBe(2);
  });
  it("Ankle Breaker: a juke puts him down, a spin or his shoulder does what it always did", () => {
    const b = RB_RULES.ankles.beaten!;
    expect(b({ ...beat, move: "juke" }, at()).stun).toBe(RB.ankles.just);
    expect(b({ ...beat, move: "juke", clean: true }, at()).stun).toBe(RB.ankles.clean);
    expect(b({ ...beat, move: "spin" }, at())).toEqual({ ...beat, move: "spin" });
  });
  it("Bulldozer: through a man at speed, and the next one right behind him is worse", () => {
    const c = at(), r = RB_RULES.dozer, x = { move: null, fits: 0, how: "square" as const, timed: false };
    expect(r.tackle!(0.5, x, c)).toBe(0.5);
    expect(r.beaten!({ ...beat, move: "power" }, c).keep).toBe(RB.dozer.keep);
    c.sim.t = 1.6;
    expect(r.tackle!(0.5, x, c)).toBeCloseTo(0.5 + RB.dozer.next);
    c.sim.t = 2.5;
    expect(r.tackle!(0.5, x, c)).toBe(0.5);
  });
  it("Highlight Reel: over a man who stands, only in time, and only with a hurdle", () => {
    const f = (move: "hurdle" | "juke", timed: boolean, how: "square" | "side" = "square") => RB_RULES.reel.fits!(0, { move, how, timed }, at());
    expect([f("hurdle", true), f("hurdle", false), f("juke", true), f("hurdle", true, "side")]).toEqual([2, 0, 0, 0]);
  });
  it("Daylight: lit before he has the ball, and farther than anybody's", () => {
    const l = RB_RULES.daylight.lane!;
    expect([l.after!(9), l.early, l.far![0] > LANE_ENDS, l.sees! > GLANCE.secs]).toEqual([0, true, true, true]);
  });
  it("Juke Frenzy: the second in a row is fresh, the first and the third are what they always were", () => {
    const c = at(), mv = (t: number, kind: "juke" | "spin" = "juke") => ((c.sim.t = t), RB_RULES.frenzy.move!({ kind, tired: 1, wait: 0.5, worth: 0.4 }, c).worth);
    expect([mv(1), mv(1.6), mv(2.2), mv(6), mv(6.4, "spin")]).toEqual([0.4, 1, 0.4, 0.4, 0.4]);
  });
  it("Wrecking Ball: held on to with his shoulder down, not otherwise, and never for sure", () => {
    const c = at(), r = RB_RULES.wreck, x = { fits: 1, how: "side" as const, timed: true };
    expect(r.tackle!(0.5, { ...x, move: "power" }, c)).toBe(0.5);
    expect(r.fumble!(0.1, c)).toBeCloseTo(0.1 * RB.wreck);
    r.tackle!(0.5, { ...x, move: "juke" }, c);
    expect(r.fumble!(0.1, c)).toBe(0.1);
    // In a crowd his shoulder is worth more; one man alone is one man.
    const d = (x: number) => ({ side: "d", stun: 0, x, y: 1 }), inA = (n: number) => at({ ents: [d(0), d(1), d(-1)].slice(0, n) }, { x: 0, y: 0 });
    expect([r.tackle!(0.5, { ...x, move: "power" }, inA(1)), r.tackle!(0.5, { ...x, move: "power" }, inA(3))]).toEqual([0.5, 0.5 - RB.pile.odds]);
  });
  it("Body Armor: a broken tackle takes little of his speed", () => {
    const b = RB_RULES.armor.beaten!({ stun: 0.9, keep: 0.5, stumble: 0.4, move: null, clean: false }, at());
    expect([b.keep, b.stun, b.stumble < 0.15]).toEqual([RB.armor.keep, 0.9, true]);
  });
  it("Slot Receiver: short cuts only", () => {
    expect([RB_RULES.slot.cut!(0.2, at({}, { y: 5 })) > 0.5, RB_RULES.slot.cut!(0.2, at({}, { y: 14 }))]).toEqual([true, 0.2]);
  });
  it("Angry Runner: only the man he fitted cleanly, and never for sure", () => {
    const f = RB_RULES.angry.flat!;
    expect([f(0.1, { fit: 2 }, at()), f(0.1, { fit: 1 }, at())]).toEqual([RB.angry, 0.1]);
    expect(RB.angry).toBeLessThan(1);
  });
  it("Cutback King: brakes, then the other way at once; not without the brakes, not the same way, not too late", () => {
    const go = (brakes: boolean, want: number, wait = 0.3) => {
      const c = at({ jukeT: brakes ? 0.2 : 0 }, { vx: 5 }), run = RB_RULES.cutback.run!;
      run({ sp: 4, accel: 20 }, c);
      Object.assign(c.sim, { t: 1 + wait, jukeT: 0, dirVec: [want, 0.4] });
      return [run({ sp: 4, accel: 20 }, c).sp > 8, c.sim.said.length];
    };
    expect(go(true, -0.9)).toEqual([true, 1]);
    expect(go(false, -0.9)).toEqual([false, 0]);
    expect(go(true, 0.9)).toEqual([false, 0]);
    expect(go(true, -0.9, 0.9)).toEqual([false, 0]);
  });
});
