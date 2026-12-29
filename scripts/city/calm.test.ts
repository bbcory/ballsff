import { describe, expect, it } from "vitest";
import { AGAIN, Calm } from "./speech";

describe("a calm street", () => {
  it("who has called out to him keeps quiet for a while, but a tap is always answered", () => {
    const c = new Calm();
    expect(c.may("lou", 10, false, 4, false)).toBe(true);
    // (A long line's second half.)
    expect(c.may("lou", 14, false, 4, false)).toBe(true);
    expect(c.may("lou", 30, false, 4, false)).toBe(false);
    expect(c.may("dee", 30, false, 4, false)).toBe(true);
    expect(c.may("lou", 31, true, 4, false)).toBe(true);
    expect(c.may("lou", 31 + AGAIN + 1, false, 4, false)).toBe(true);
  });
  it("nobody calls after him on his board; a tap still counts", () => {
    const c = new Calm();
    expect(c.may("moe", 5, false, 24, true)).toBe(false);
    expect(c.may("moe", 5, true, 24, true)).toBe(true);
    expect(c.may("dee", 5, false, 6, true)).toBe(true);
  });
  it("one mark at a time, by the nearest, and none while he hurries by", () => {
    const c = new Calm(), shown = (n: number, speed: number) => ["a", "b", "c"].filter((id, i) => c.mark(id, [90, 40, 200][i]!, n, speed));
    shown(1, 0);
    expect(shown(2, 0)).toEqual(["b"]);
    expect(shown(3, 9)).toEqual([]);
    expect(shown(4, 2)).toEqual(["b"]);
  });
});
