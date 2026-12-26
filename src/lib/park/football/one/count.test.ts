import { describe, expect, it } from "vitest";
import { countAgain, countBall, newCount } from "./count";
import { goOver, goScore } from "./go";

describe("ONE ON ONE: counting what the screen tells", () => {
  it("counts a ball once however often it is told, and a caught one only when its run is over", () => {
    const c = newCount(), end = { kind: "caught" as const, over: true };
    expect(countBall(c, { end, ran: null, ready: false })).toBeNull();
    expect(countBall(c, { end, ran: { td: true }, ready: false })).toEqual({ kind: "caught", over: true, perfect: false, td: true });
    expect(countBall(c, { end, ran: { td: true }, ready: true })).toBeNull();
    expect(c.go.balls.length).toBe(1);
    expect(goScore(c.go)).toBe(5);
  });
  it("doesn't take the last ball of a go for the first of the next", () => {
    const c = newCount();
    let last = null as { kind: "knocked" } | null;
    for (let i = 0; i < 4; i++) countBall(c, { end: (last = { kind: "knocked" }) });
    expect(goOver(c.go)).toBe(true);
    expect(countBall(c, { end: { kind: "caught" as const } })).toBeNull();
    countAgain(c);
    expect(c.goes).toBe(1);
    // (The screen still tells the old ball until the new one is lined up.)
    expect(countBall(c, { end: last })).toBeNull();
    expect(c.go.balls.length).toBe(0);
    expect(countBall(c, { end: { kind: "caught" as const }, ran: null, ready: true })).not.toBeNull();
    expect(c.go.balls.length).toBe(1);
  });
});
