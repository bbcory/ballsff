import { describe, expect, it } from "vitest";
import { CAREER_POSITIONS, CAREER_SPORTS, HOOPS_ATTR_NAME, HOOPS_ATTRS, HOOPS_GROUPS } from "./contract";
import { loadEngine, loadWorld } from "./registry";

describe("career contract", () => {
  it("basketball's 22 attributes are each named and in exactly one group", () => {
    expect(HOOPS_ATTRS).toHaveLength(22);
    const grouped = HOOPS_GROUPS.flatMap((g) => g.attrs);
    expect([...grouped].sort()).toEqual([...HOOPS_ATTRS].sort());
    for (const k of HOOPS_ATTRS) expect(HOOPS_ATTR_NAME[k]).toBeTruthy();
  });
  it("has eight football positions and five basketball positions", () => {
    expect(CAREER_POSITIONS.nfl).toHaveLength(8);
    expect(CAREER_POSITIONS.nba).toHaveLength(5);
  });
  it("every sport's two halves load, built or not", async () => {
    for (const s of CAREER_SPORTS) {
      const [e, w] = [await loadEngine(s), await loadWorld(s)];
      if (e) expect(e.sport).toBe(s);
      if (w) expect(w.sport).toBe(s);
    }
  });
});
