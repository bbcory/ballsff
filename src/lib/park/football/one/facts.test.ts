import { describe, expect, it } from "vitest";
import { factsOf } from "./facts";
import { pointsOf } from "./go";

describe("ONE ON ONE: what is read of a ball", () => {
  it("is nothing while the ball isn't over", () => {
    expect(factsOf({ end: null })).toBeNull();
    expect(factsOf({ end: null, ran: { td: true } })).toBeNull();
  });
  it("waits for the run after a catch, and not after a ball that got away", () => {
    expect(factsOf({ end: { kind: "caught", over: true }, ran: null, ready: false })).toBeNull();
    expect(factsOf({ end: { kind: "knocked" }, ran: null, ready: false })).toEqual({ kind: "knocked", over: false, perfect: false, td: false });
    expect(factsOf({ end: { kind: "caught", over: true }, ran: { td: true }, ready: false })).toEqual({ kind: "caught", over: true, perfect: false, td: true });
    // (No run in this feel: the catch is over when the next ball may come.)
    expect(factsOf({ end: { kind: "caught" }, ran: null, ready: true })).toEqual({ kind: "caught", over: false, perfect: false, td: false });
  });
  it("is a plain catch from rules that say no more yet", () => {
    const f = factsOf({ end: { kind: "caught", bobbled: false } })!;
    expect(f).toEqual({ kind: "caught", over: false, perfect: false, td: false });
    expect(pointsOf(f)).toBe(1);
  });
  it("takes over the corner, the perfect jump and the touchdown where they stand, and only a plain yes", () => {
    const f = factsOf({ end: { kind: "caught", bobbled: false, over: true, perfect: true }, ran: { td: true } })!;
    expect(pointsOf(f)).toBe(10);
    const odd = factsOf({ end: { kind: "caught", bobbled: false, over: 1 as unknown as boolean }, ran: null })!;
    expect(odd.over).toBe(false);
    expect(factsOf({ end: { kind: "picked", bobbled: true, over: true } })!.kind).toBe("picked");
  });
});
