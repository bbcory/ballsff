import { describe, expect, it } from "vitest";
import { packageValue as enginePackageValue } from "../src/lib/trade-engine";
import { assertStudioAccess, studioPermission } from "../src/lib/creator-access";
import { tradePostSchema, gamePostSchema } from "../src/lib/creator-config";
import { recordedShockStat, graphicCandidates } from "../src/components/creator/graphic-model";
import { packageValue } from "../src/lib/lab";
import type { LabPlayer } from "../src/lib/lab";
import type { LabIntel } from "../src/lib/lab-boards";
describe("Studio access and evidence", () => {
  it("creators can enter without administrator access", () => { expect(studioPermission(false, true)).toBe(true); expect(studioPermission(false, false)).toBe(false); expect(studioPermission(true, false)).toBe(true); });
  it("denies missing access and failed role checks", () => { expect(() => assertStudioAccess(false)).toThrow(); expect(() => assertStudioAccess(null)).toThrow(); expect(() => assertStudioAccess(true, new Error("offline"))).toThrow(); expect(() => assertStudioAccess(true)).not.toThrow(); });
  it("a trade cannot put the same athlete on both sides", () => { const c = { kind: "trade_post", preset: "ppr", a: ["a"], b: ["b"], headline: "Trade", caption: "" }; expect(tradePostSchema.safeParse(c).success).toBe(true); expect(tradePostSchema.safeParse({ ...c, b: ["a"] }).success).toBe(false); });
  it("creator trade posts use the shared consolidation-adjusted package value", () => {
    // 100 + 40 × (0.55 + 0.4 × 40/100): the same trade engine as every calculator.
    expect(packageValue([{ vor: 100 }, { vor: 40 }])).toBe(enginePackageValue([100, 40]));
    expect(packageValue([{ vor: 100 }, { vor: 40 }])).toBe(128.4);
  });
  it("game posts keep a sport and exact provider event identity", () => { expect(gamePostSchema.safeParse({ kind: "game_post", sport: "nba", gameId: "401810001", ids: ["123"], headline: "Game", caption: "", stat: "PTS" }).success).toBe(true); expect(gamePostSchema.safeParse({ kind: "game_post", sport: "nba", gameId: "", ids: ["123"], headline: "Game", caption: "", stat: "PTS" }).success).toBe(false); });
  const p = { id: "a", pos: "WR", injury: "", week: 20, vor: 20 } as LabPlayer;
  const intel = { usage: { a: [{ w: 3, ppr: 25, tgt: 12, recYd: 90 }] }, rostered: { a: 49 } } as unknown as LabIntel;
  it("shock stats use selected-week evidence, never the current projection", () => { expect(recordedShockStat(p, intel, 3, "points")).toBe(25); expect(recordedShockStat(p, intel, 3, "targets")).toBe(12); expect(recordedShockStat(p, intel, 2, "points")).toBeNull(); });
  it("missing yardage categories are not treated as zero", () => { expect(recordedShockStat(p, intel, 3, "yards")).toBeNull(); });
  it("waiver tiers exclude unknown and 50-percent rostered players", () => { expect(graphicCandidates([p, { ...p, id: "unknown" }], intel, "waiver_tiers", 3, "ALL").map((p) => p.id)).toEqual(["a"]); expect(graphicCandidates([p], { ...intel, rostered: { a: 50 } }, "waiver_tiers", 3, "ALL")).toEqual([]); });
});