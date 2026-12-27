import { describe, expect, it } from "vitest";
import { HOOPS_ST, walksOn } from "./hoops-walk";
import { across, leaves, MEET, saysWay } from "./town";
import { free, walk } from "./walk-map";

const hoops = walksOn(HOOPS_ST);

describe("one town: where Coral Street and Hoops Street meet", () => {
  it("puts nobody into a wall, a lamp or a kid, wherever across the street he comes over", () => {
    for (let x = -24; x <= 26; x += 0.5) {
      expect(hoops.free(across(x), MEET.hoops.into), `Hoops Street, from ${x}`).toBe(true);
      expect(free(across(x), MEET.coral.into), `Coral Street, from ${x}`).toBe(true);
    }
  });
  it("sends nobody straight back who has just come", () => {
    expect(leaves("coral", MEET.coral.into)).toBe(false);
    expect(leaves("hoops", MEET.hoops.into)).toBe(false);
  });
  it("can be walked to: from the middle of each street straight up, he gets over the line", () => {
    let [x, z] = [0, 10];
    for (let i = 0; i < 200 && !leaves("coral", z); i++) [x, z] = walk(x, z, 0, 0.2);
    expect(leaves("coral", z)).toBe(true);
    [x, z] = [across(x), MEET.hoops.into - 10];
    for (let i = 0; i < 200 && !leaves("hoops", z); i++) [x, z] = hoops.walk(x, z, 0, 0.2);
    expect(leaves("hoops", z)).toBe(true);
  });
  it("says where the street goes on only to somebody who walks that way, near its end", () => {
    expect(saysWay("coral", 25, 0, true)).toBe("HOOPS STREET · straight on");
    expect(saysWay("coral", 25, 0, false)).toBe("HOOPS STREET · one moment");
    expect(saysWay("hoops", 25, 0, true)).toBe("CORAL STREET · straight on");
    for (const [z, h] of [[25, Math.PI], [5, 0], [25, Math.PI / 2], [40, 0]] as const) expect(saysWay("coral", z, h, true)).toBe("");
  });
});
