import { describe, expect, it } from "vitest";
import { cardContext, graphicCandidates, graphicConfigSchema, percentLabel, recapDelta, suggestRating, weekEvidence } from "../src/components/creator/graphic-model";
import { draftSummary } from "../src/components/creator/graphic-summary";
import type { LabPlayer } from "../src/lib/lab";
import type { LabIntel } from "../src/lib/lab-boards";
const player = (id: string, value = 80) => ({ id, name: "Test Player", team: "AAA", opp: null, pos: "WR", injury: "", week: 20, floor: 10, ceiling: 30, value, vor: value, ppg: 15, playoff: [], why: [] } as unknown as LabPlayer);
const intel = { games: [], allowed: [], odds: [], weather: [], usage: { a: [{ w: 1, ppr: 10 }, { w: 2, ppr: 20 }, { w: 3, ppr: 30 }], b: [{ w: 3, ppr: 3 }] }, rostered: { a: 49, b: 50 } } as unknown as LabIntel;
describe("Creator graphic evidence", () => {
  it("booms compare the score to the saved pre-game projection: 26.0 vs 17.4 = +8.6", () => {
    const withProj = { ...intel, usage: { ...intel.usage, a: [{ w: 1, ppr: 10 }, { w: 2, ppr: 26 }] }, projByWeek: { a: { "2": 17.4 } } } as unknown as LabIntel;
    const d = recapDelta(player("a"), withProj, 2)!;
    expect(d.basis).toBe("projection"); expect(d.value).toBeCloseTo(8.6, 5);
    expect(cardContext(player("a"), withProj, "booms", 2).headline).toMatchObject({ value: "+8.6", unit: "vs projection" });
  });
  it("falls back to the earlier average and labels it when no projection was saved", () => {
    const ctx = cardContext(player("a"), intel, "booms", 3);
    expect(ctx.headline.unit).toBe("vs his avg");
    expect(ctx.caution).toMatch(/No saved projection/);
  });
  it("waiver cards lead with rostered percent from other platforms", () => {
    const ctx = cardContext(player("a"), intel, "waiver", 3);
    expect(ctx.headline.value).toBe("49%"); expect(ctx.headline.sub).toBe("On other platforms");
  });
  it("old 'rankings' graphics load as My plays of the week", () => {
    const parsed = graphicConfigSchema.parse({ kind: "social_graphic", template: "rankings", preset: "ppr", ids: [], headline: "x", caption: "", week: 3, format: "story", layout: "stack", position: "ALL", notes: {}, tags: {}, qr: false, safe: true });
    expect(parsed.template).toBe("plays"); expect(parsed.ratings).toEqual({});
  });
  it("hold/bench/move suggestion follows the role, not just the score", () => {
    expect(suggestRating("panic", { name: "A B", last: "B", pos: "WR", team: "X", touchTrend: -4 })).toBe("move");
    expect(suggestRating("panic", { name: "A B", last: "B", pos: "WR", team: "X", slump: 3, touchTrend: 0 })).toBe("bench");
    expect(suggestRating("panic", { name: "A B", last: "B", pos: "WR", team: "X", slump: 1, touchTrend: 0.5 })).toBe("hold");
  });
  it("summaries never mention facts that are missing", () => {
    const text = draftSummary("buy_low", { name: "Joe Mixon", last: "Mixon", pos: "RB", team: "HOU" }, 4);
    expect(text).not.toMatch(/undefined|null|NaN/);
    expect(text).toMatch(/Mixon/);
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
  it("top performers rank by that week's recorded points and lead the card with them", () => {
    const ranked = graphicCandidates([player("a"), player("b")], intel, "top_performers", 3, "ALL");
    expect(ranked.map((p) => p.id)).toEqual(["a", "b"]);
    const ctx = cardContext(player("a"), intel, "top_performers", 3);
    expect(ctx.headline).toMatchObject({ value: "30.0", unit: "Points", tone: "good" });
    expect(ctx.facts.points).toBe(30);
    expect(graphicCandidates([player("b")], intel, "top_performers", 2, "ALL")).toEqual([]);
  });
  it("rank risers require an actual positive rank movement", () => {
    expect(graphicCandidates([{ ...player("a"), rankMove: 3, posRank: 10 }, { ...player("deep"), rankMove: 9, posRank: 120 }, { ...player("b"), rankMove: -2 }, player("unknown")], intel, "risers", 3, "ALL").map((p) => p.id)).toEqual(["a"]);
  });
});