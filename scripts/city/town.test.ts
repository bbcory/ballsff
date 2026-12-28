import { describe, expect, it } from "vitest";
import { HOOPS_ST, walksOn } from "./hoops-walk";
import { FIELD_GROUND } from "./football-map";
import { across, bent, comesOut, heads, leaves, MEET, saysWay, wayTo } from "./town";
import { free, walk } from "./walk-map";

const hoops = walksOn(HOOPS_ST);

describe("one town: where Coral Street and Hoops Street meet", () => {
  it("puts nobody into a wall, a lamp or a kid, wherever across the street he comes over", () => {
    for (let x = -24; x <= 26; x += 0.5) {
      expect(hoops.free(across(x), MEET.hoops.into), `Hoops Street, from ${x}`).toBe(true);
      for (const from of ["hoops", "field"] as const) expect(free(comesOut(from, "coral", x), MEET.coral.into), `Coral Street, from ${from}, ${x}`).toBe(true);
      expect(free(across(x), MEET.field.into, [], FIELD_GROUND), `Field Street, from ${x}`).toBe(true);
    }
  });
  it("sends nobody straight back who has just come", () => {
    expect(leaves("coral", MEET.coral.into)).toBe(false);
    expect(leaves("hoops", MEET.hoops.into)).toBe(false);
    expect(leaves("field", MEET.field.into)).toBe(false);
  });
  it("can be walked to: from the middle of each street straight up, he gets over the line", () => {
    let [x, z] = [0, 10];
    for (let i = 0; i < 200 && !leaves("coral", z); i++) [x, z] = walk(x, z, 0, 0.2);
    expect(leaves("coral", z)).toBe(true);
    [x, z] = [across(x), MEET.hoops.into - 10];
    for (let i = 0; i < 200 && !leaves("hoops", z); i++) [x, z] = hoops.walk(x, z, 0, 0.2);
    expect(leaves("hoops", z)).toBe(true);
    [x, z] = [across(x), MEET.field.into - 10];
    for (let i = 0; i < 200 && !leaves("field", z); i++) [x, z] = walk(x, z, 0, 0.2, [], { side: 0 }, FIELD_GROUND);
    expect(leaves("field", z)).toBe(true);
  });
  it("leads him who turns round back to where he came from", () => {
    for (const from of ["hoops", "field"] as const) for (let x = -24; x <= 26; x += 0.5) expect(wayTo("coral", comesOut(from, "coral", x))).toBe(from);
    expect([wayTo("hoops", -5), wayTo("field", 5)]).toEqual(["coral", "coral"]);
  });
  it("asks for the street he comes to as many seconds ahead on a skateboard as at a run", () => {
    const secs = (v: number, x: number) => {
      for (let z = -100; z < MEET.coral.out; z += 0.25) if (heads(x, z, 0, v)) return (MEET.coral.out - z) / v;
      return 0;
    };
    for (const x of [-9, -3, 3, 9]) {
      expect(secs(17, x)).toBeGreaterThan(2.3);
      expect(secs(30, x)).toBeGreaterThan(secs(17, x) - 0.05);
    }
    expect(heads(3, -20, 0)).toBe(null);
    expect(heads(3, -20, Math.PI, 30)).toBe(null);
  });
  it("carries him on with the thumb held, until it is lifted or clearly turned", () => {
    expect([bent(3, 1, 1), bent(3, 1, 1.4), bent(3, 1, 1 + 2 * Math.PI)]).toEqual([3, 3, 3]);
    expect([bent(3, 1, null), bent(3, 1, 2), bent(3, 1, 1 + Math.PI)]).toEqual([0, 0, 0]);
  });
  it("says where the street goes on only to somebody who walks that way, near its end", () => {
    const [yes, no] = [() => true, () => false];
    expect(saysWay("coral", 4, 25, 0, yes)).toBe("← FOOTBALL   |   HOOPS STREET · straight on");
    expect(saysWay("coral", -4, 25, 0, yes)).toBe("FOOTBALL · straight on   |   HOOPS STREET →");
    expect(saysWay("coral", -4, 25, 0, no)).toBe("FOOTBALL · one moment   |   HOOPS STREET →");
    expect(saysWay("hoops", 0, 25, 0, yes)).toBe("CORAL STREET · straight on");
    expect(saysWay("field", 0, 33, 0, yes)).toBe("CORAL STREET · straight on");
    for (const [z, h] of [[25, Math.PI], [5, 0], [25, Math.PI / 2], [40, 0]] as const) expect(saysWay("coral", 0, z, h, yes)).toBe("");
  });
});
