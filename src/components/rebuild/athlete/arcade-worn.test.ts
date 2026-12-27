import { describe, expect, it } from "vitest";
import { inkOfLook, sayWorn } from "./arcade";

const plain = {};
const sleeved = { armL: "s-mix-0" };

describe("what the men's paint keeps", () => {
  it("plain five on the floor, ink on the bench: said before the first build, so the substitution needs no new paint", () => {
    const floor = [plain, plain, plain, plain, plain];
    const atFirstBuild = sayWorn([...floor, sleeved]);
    expect(atFirstBuild).toContain("sleeve");
    // The man with the sleeve comes in.
    expect(sayWorn([sleeved])).toEqual(atFirstBuild);
  });
  it("a look with no tattoos has none", () => {
    expect(inkOfLook({ tattoos: "none" } as never, 7)).toEqual({});
  });
});
