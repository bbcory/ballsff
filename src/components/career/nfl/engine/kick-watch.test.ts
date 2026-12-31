import { describe, expect, it } from "vitest";
import type { Kick } from "@/lib/career/nfl/engine/kicks";
import { AFTER, after, AIR, air, backFor, landing, look, LOOK, paceFor, said, what, why } from "./kick-watch";

const k = (x: Partial<Kick>): Kick => ({ kind: "punt", ours: true, good: false, togo: 6, yl: 36, far: 47, back: null, touchback: false, forWhat: null, q: 1, left: 300, text: "", ...x });
describe("the kick he watches", () => {
  it("says what it is and how it came out", () => {
    expect([why(k({})), what(k({})), said(k({}))]).toEqual(["4th & 6 on own 36", "We punt", "47 yards, fair catch"]);
    expect([what(k({ ours: false })), said(k({ back: 8 })), said(k({ back: 8 }), false), said(k({ back: 0 })), said(k({ touchback: true }))]).toEqual(["They punt", "47 yards, 8 back", "47 yards", "47 yards, no return", "Into the end zone"]);
    const fg = k({ kind: "fg", yl: 70, togo: 0, left: 3, forWhat: "win" });
    expect([why(fg), what(fg), said({ ...fg, good: true }), said(fg), said({ ...fg, far: 58 })]).toEqual(["3 seconds left", "Our 47-yard field goal to win", "It's good", "Wide", "Short"]);
  });
  it("the small ones say what they are, and are quick", () => {
    const xp = k({ kind: "xp", good: true, yl: 85, togo: 0 }), ko = k({ kind: "ko", yl: 35, togo: 0, far: 62, back: 24, to: 27 });
    expect([why(xp), what(xp), said(xp), what(ko), said(ko), said({ ...ko, touchback: true, to: 35 }), said({ ...ko, to: 55 }), said({ ...ko, td: true, to: 100 })]).toEqual(["After the touchdown", "Our extra point", "It's good", "We kick off", "Out to the 27", "Touchback, ball on the 35", "Out to the other 45", "All the way back! Touchdown"]);
    expect([said({ ...ko, onside: "got" }), said({ ...ko, onside: "got", ours: false }), said({ ...ko, onside: "lost" })]).toEqual(["We get the ball", "They get the ball", "They get the ball"]);
    const long = (x: Kick) => look(x) + 0.22 + air(x) + backFor(x) + after(x);
    expect(long(xp)).toBeLessThan(3.2);
    expect(long(ko)).toBeLessThan(7.2);
  });
  it("is brought down where the game says he was, however far he got", () => {
    for (let back = 1; back <= 46; back++) {
      const x = k({ back });
      expect(paceFor(x) * backFor(x)).toBeCloseTo(back, 5);
      expect(paceFor(x)).toBeLessThan(10.5);
      if (back <= 27) expect(backFor(x)).toBeLessThan(2.61);
    }
    // (All the way: nobody waits for the whole of it.)
    expect(backFor(k({ back: 97, td: true }))).toBeLessThan(2.61);
  });
  it("comes down where it says, and is over in under eight seconds", () => {
    const posts = 110 - 70, fg = k({ kind: "fg", yl: 70 });
    expect(Math.abs(landing({ ...fg, good: true }).x - 20)).toBeLessThan(3);
    expect(landing({ ...fg, good: true }).y).toBeGreaterThan(posts);
    expect(Math.abs(landing(fg).x - 20)).toBeGreaterThan(4);
    expect(landing({ ...fg, far: 58 }).y).toBeLessThan(posts);
    expect(LOOK + 0.22 + AIR.punt + backFor(k({ back: 27 })) + AFTER).toBeLessThan(7.5);
  });
});
