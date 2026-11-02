import { describe, expect, it } from "vitest";
import { graphicContext, graphicCandidates, graphicConfigSchema, percentLabel, weekEvidence } from "../src/components/creator/graphic-model";
import type { LabPlayer } from "../src/lib/lab";
import type { LabIntel } from "../src/lib/lab-boards";
const player = (id: string, value = 80) => ({ id, pos: "WR", injury: "", week: 20, value, vor: value, ppg: 15 } as LabPlayer);
const intel = { usage: { a: [{ w: 1, ppr: 10 }, { w: 2, ppr: 20 }, { w: 3, ppr: 30 }], b: [{ w: 3, ppr: 3 }] }, rostered: { a: 49, b: 50 } } as unknown as LabIntel;
describe("Creator graphic evidence", () => {
  it("uses recent versus season production for trade context without fabricating missing usage", () => {
    const result = graphicContext(player("a"), intel, "buy_low", 3);
    expect(result.signal).toBe("33% above season PPG lately");
    expect(result.facts).toEqual([]);
    expect(result.history.map((r) => r.ppr)).toEqual([10, 20, 30]);
  });
  it("recap chart excludes future outcomes", () => {
    expect(graphicContext(player("a"), intel, "booms", 2).history.map((r) => r.w)).toEqual([1, 2]);
  });
  it("handles both feed percentage formats without multiplying a percentage twice", () => {
    expect(percentLabel(75)).toBe("75%"); expect(percentLabel(0.75)).toBe("75%"); expect(percentLabel(null)).toBe("—");
  });
  it("supports a three-player graphic and rejects duplicate identities", () => {
    const config = { kind: "social_graphic", template: "booms", preset: "ppr", ids: ["a", "b", "c"], headline: "Week recap", caption: "", week: 3, format: "story", layout: "stack", position: "ALL", notes: {}, tags: {}, qr: false, safe: true };
    expect(graphicConfigSchema.safeParse(config).success).toBe(true);
    expect(graphicConfigSchema.safeParse({ ...config, ids: ["a", "a", "c"] }).success).toBe(false);
  });
  it("compares weekly outcomes against earlier PPR only, never current projections or future games", () => {
    const e = weekEvidence(player("a"), intel, 3);
    expect(e.baseline).toBe(15); expect(e.delta).toBe(15); expect(e.sample).toBe(2);
    expect(weekEvidence(player("a"), intel, 2).baseline).toBe(10);
  });
  it("does not invent a missing historical baseline", () => {
    expect(weekEvidence(player("b"), intel, 3).delta).toBeNull();
    expect(graphicCandidates([player("b")], intel, "duds", 3, "ALL")).toEqual([]);
  });
  it("waiver candidates require recorded availability below 50 percent", () => {
    expect(graphicCandidates([player("a"), player("b"), player("unknown", 99)], intel, "waiver", 3, "ALL").map((p) => p.id)).toEqual(["a"]);
  });
  it("rank risers require an actual positive rank movement", () => {
    expect(graphicCandidates([{ ...player("a"), rankMove: 3 }, { ...player("b"), rankMove: -2 }, player("unknown")], intel, "risers", 3, "ALL").map((p) => p.id)).toEqual(["a"]);
  });
});