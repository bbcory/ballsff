/** City · the near and far heads of the plain ones. */
import { describe, expect, it } from "vitest";
import { FAR, listed, NEAR, who } from "./head-swap";

describe("head swap", () => {
  it("lists one head each, and the rest of everybody", () => {
    // Two people: each a body corner, a near corner, a far corner.
    const heads = [0, 1, 2, 4, 5, 6], into = new Uint32Array(6);
    const n = listed([0, 1, 2, 3, 4, 5], heads, [true, false], into);
    expect([...into.slice(0, n)]).toEqual([0, 1, 3, 5]);
  });
  it("changes near at NEAR and back only past FAR", () => {
    const near = [false];
    expect(who(near, [NEAR + 1])).toBe(false);
    expect(who(near, [NEAR - 1])).toBe(true);
    expect(who(near, [FAR - 1])).toBe(false);
    expect(near[0]).toBe(true);
    expect(who(near, [FAR + 1])).toBe(true);
    expect(near[0]).toBe(false);
  });
});
