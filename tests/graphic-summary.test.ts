import { describe, expect, it } from "vitest";
import { draftSummary, summaryAngles } from "../src/components/creator/graphic-summary";
import { readTakeHistory, rememberTakes, writeTakeHistory } from "../src/components/creator/graphic-summary-history";
import { GRAPHIC_TEMPLATES, type SummaryFacts } from "../src/components/creator/graphic-model";

const facts: SummaryFacts = { name: "D'Andre Swift", last: "Swift", team: "CHI", pos: "RB", opp: "SEA", points: 27.9, projected: 17.4, delta: 10.5, basis: "projection", line: "18 car 120 yd · 4 rec 39 yd · 1 TD", tdPoints: 6, snap: 78, recentTouches: 22, seasonTouches: 18, touchTrend: 4, snapJump: 12, rostered: 24, recentPpr: 18.2, ppg: 14.1, projection: 16.5, xfp: 20.1, tdShare: 0.32, rankFrom: 20, rankTo: 12, playoffTotal: 48, slump: 3 };
describe("Graphic summary evidence and generation rules", () => {
  it("offers multiple evidence angles for every topic", () => {
    for (const { key } of GRAPHIC_TEMPLATES) expect(summaryAngles(key, facts, 3).length).toBeGreaterThan(1);
  });
  it("finished-game summaries never borrow season or next-week facts", () => {
    expect(summaryAngles("top_performers", facts, 3).map((a) => a.key)).toEqual(["points", "baseline", "box-score", "snaps", "touchdowns"]);
  });
  it("a missing touchdown fact cannot create a touchdown interpretation", () => {
    expect(summaryAngles("booms", { ...facts, tdPoints: undefined }, 3).some((a) => a.key === "touchdowns")).toBe(false);
  });
  it("quarterbacks cannot get carries-plus-targets workload reasoning", () => {
    expect(summaryAngles("outlook", { ...facts, pos: "QB" }, 3).some((a) => a.key.startsWith("workload"))).toBe(false);
  });
  it("never repeats any of 200 consecutive same-player drafts", () => {
    const history: string[] = [];
    for (let i = 0; i < 200; i++) {
      const next = draftSummary("booms", facts, 4, i, 0, history);
      expect(next.length).toBeGreaterThan(0); expect(history).not.toContain(next); history.push(next);
    }
    expect(new Set(history).size).toBe(200);
  });
  it("uses at most two sentences and stays within 260 characters", () => {
    for (const { key } of GRAPHIC_TEMPLATES) for (let i = 0; i < 8; i++) {
      const take = draftSummary(key, facts, 3, i);
      expect(take.length).toBeLessThanOrEqual(260);
      expect(take.split(/(?<!\d)[.!?](?:\s|$)/).filter((s) => s.trim()).length).toBeLessThanOrEqual(2);
    }
  });
  it("does not recycle wording when sparse evidence options are exhausted", () => {
    const sparse = { name: "A B", last: "B", team: "X", pos: "RB", points: 5 };
    const seen: string[] = [];
    for (let i = 0; i < 32; i++) seen.push(draftSummary("top_performers", sparse, 3, i, 0, seen));
    expect(new Set(seen).size).toBe(32);
    expect(draftSummary("top_performers", sparse, 3, 33, 0, seen)).toBe("");
  });
  it("persists prior takes under separate account keys across new sessions", () => {
    const items = new Map<string, string>();
    const storage = { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => { items.set(k, v); } };
    const first = draftSummary("booms", facts, 4);
    expect(writeTakeHistory(storage, "owner", rememberTakes([], [first]))).toBe(true);
    expect(readTakeHistory(storage, "other")).toEqual([]);
    const previous = readTakeHistory(storage, "owner");
    expect(previous).toEqual([first]);
    expect(draftSummary("booms", facts, 4, 0, 0, previous)).not.toBe(first);
  });
  it("handles blocked and corrupt storage without breaking authoring", () => {
    expect(readTakeHistory({ getItem: () => "broken" }, "a")).toEqual([]);
    expect(writeTakeHistory({ setItem: () => { throw new Error("blocked"); } }, "a", [])).toBe(false);
  });
});
