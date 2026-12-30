import { describe, expect, it } from "vitest";
import { held } from "./held";

describe("the button to go on, draft night", () => {
  it("hug ready at once: held only while the hug plays", () => {
    expect(held(true, true, false)).toBe(true);
    expect(held(true, true, true)).toBe(false);
  });
  it("hug slow to load: nothing to tap when the name is read, the button when it gives up", () => {
    expect(held(false, true, false)).toBe(false); // the names before his
    expect(held(true, true, false)).toBe(true);
    expect(held(true, true, true)).toBe(false);
  });
  it("hug can't be made: the button at once", () => {
    expect(held(true, true, true)).toBe(false); // given up before his name
    expect(held(true, false, false)).toBe(false); // no hug on this phone at all
  });
});
