import { describe, expect, it } from "vitest";
import type { Kick } from "@/lib/career/nfl/engine/kicks";
import { AFTER, AIR, backFor, landing, LOOK, said, what, why } from "./kick-watch";

const k = (x: Partial<Kick>): Kick => ({ kind: "punt", ours: true, good: false, togo: 6, yl: 36, far: 47, back: null, touchback: false, forWhat: null, q: 1, left: 300, text: "", ...x });
describe("the kick he watches", () => {
  it("says what it is and how it came out", () => {
    expect([why(k({})), what(k({})), said(k({}))]).toEqual(["4th & 6 on own 36", "We punt", "47 yards, fair catch"]);
    expect([what(k({ ours: false })), said(k({ back: 8 })), said(k({ back: 8 }), false), said(k({ back: 0 })), said(k({ touchback: true }))]).toEqual(["They punt", "47 yards, 8 back", "47 yards", "47 yards, no return", "Into the end zone"]);
    const fg = k({ kind: "fg", yl: 70, togo: 0, left: 3, forWhat: "win" });
    expect([why(fg), what(fg), said({ ...fg, good: true }), said(fg), said({ ...fg, far: 58 })]).toEqual(["3 seconds left", "47-yard field goal to win", "It's good", "Wide", "Short"]);
  });
  it("comes down where it says, and is over in six seconds", () => {
    const posts = 110 - 70, fg = k({ kind: "fg", yl: 70 });
    expect(Math.abs(landing({ ...fg, good: true }).x - 20)).toBeLessThan(3);
    expect(landing({ ...fg, good: true }).y).toBeGreaterThan(posts);
    expect(Math.abs(landing(fg).x - 20)).toBeGreaterThan(4);
    expect(landing({ ...fg, far: 58 }).y).toBeLessThan(posts);
    expect(LOOK + 0.22 + AIR.punt + backFor(k({ back: 60 })) + AFTER).toBeLessThan(6.5);
  });
});
