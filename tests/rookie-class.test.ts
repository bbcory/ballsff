import { describe, expect, it } from "vitest";
import { newRookies, rookieClassOpen } from "../src/lib/rookie-class";

describe("rookie class", () => {
  it("opens after the NFL draft of its year", () => {
    expect(rookieClassOpen(2027, new Date("2027-04-20T12:00:00Z"))).toBe(false);
    expect(rookieClassOpen(2027, new Date("2027-04-26T12:00:00Z"))).toBe(true);
    expect(rookieClassOpen(2027, new Date("2027-07-01T12:00:00Z"))).toBe(true);
    expect(rookieClassOpen(2027, new Date("2026-12-08T12:00:00Z"))).toBe(false);
    expect(rookieClassOpen(2027, new Date("2028-01-05T12:00:00Z"))).toBe(true);
  });
  it("leaves out last year's class and anyone who has played", () => {
    expect(newRookies(["a", "b", "c", "d"], new Set(["b"]), new Set(["c"]))).toEqual(["a", "d"]);
    expect(newRookies(["a"], new Set(), new Set())).toEqual(["a"]);
  });
});
