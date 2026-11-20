import { describe, expect, it } from "vitest";
import { PROSPECT_ORDER, seededOrder } from "@/lib/prospect-seed";

describe("prospect seed", () => {
  const seed = PROSPECT_ORDER["nfl:2027"]!;
  it("has 50 different ids", () => {
    expect(seed.ids).toHaveLength(50);
    expect(new Set(seed.ids).size).toBe(50);
  });
  it("re-orders a saved board by id and keeps unknown rows after it", () => {
    // A board saved in a scrambled order, plus two rows the seed doesn't know.
    const rows = [...seed.ids].reverse().map((id, i) => ({ espn_id: id as string | null, rank: i + 1, name: `P${id}` }));
    rows.push({ espn_id: "999", rank: 51, name: "Extra A" }, { espn_id: null, rank: 52, name: "Extra B" });
    const out = seededOrder("nfl", 2027, rows)!;
    expect(out.slice(0, 50).map((r) => r.espn_id)).toEqual(seed.ids);
    expect(out.slice(50).map((r) => r.name)).toEqual(["Extra A", "Extra B"]);
  });
  it("refuses when there is no seed or too few rows match", () => {
    expect(seededOrder("nba", 2027, [])).toBeNull();
    expect(seededOrder("nfl", 2027, seed.ids.slice(0, 10).map((id, i) => ({ espn_id: id, rank: i + 1 })))).toBeNull();
    expect(seededOrder("nfl", 2027, Array.from({ length: 60 }, (_, i) => ({ espn_id: i < 20 ? seed.ids[i]! : `x${i}`, rank: i + 1 })))).toBeNull();
  });
});
