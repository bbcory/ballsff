import { describe, expect, it } from "vitest";
import { nobodyToBox } from "./rebound-stance";

const man = (x: number, z: number, team = 0) => ({ x, z, team });

describe("rebound stances", () => {
  it("boxes out only with an opponent within reach", () => {
    expect(nobodyToBox([man(0, 8), man(0, 10, 1), man(6, 8), man(8, 8)])).toEqual([false, false, true, true]);
  });
});
