import { describe, expect, it } from "vitest";
import { BANNED_PHRASES, draftSummary, MAX_TAKE_LENGTH, summaryAngles, writeTake } from "../src/components/creator/graphic-summary";
import { readTakeHistory, rememberTakes, writeTakeHistory } from "../src/components/creator/graphic-summary-history";
import { GRAPHIC_TEMPLATES, type SummaryFacts } from "../src/components/creator/graphic-model";

const facts: SummaryFacts = { name: "D'Andre Swift", last: "Swift", team: "CHI", pos: "RB", opp: "SEA", points: 27.9, projected: 17.4, delta: 10.5, basis: "projection", line: "18 car 120 yd · 4 rec 39 yd · 1 TD", tdPoints: 6, snap: 78, recentTouches: 22, seasonTouches: 18, touchTrend: 4, snapJump: 12, rostered: 24, recentPpr: 18.2, ppg: 14.1, projection: 16.5, xfp: 20.1, tdShare: 0.32, rankFrom: 20, rankTo: 12, playoffTotal: 48, slump: 3 };
describe("Graphic summary evidence and generation rules", () => {
  it("offers multiple story angles for every topic", () => {
    for (const { key } of GRAPHIC_TEMPLATES) expect(summaryAngles(key, facts, key === "panic" ? "bench" : 3).length).toBeGreaterThan(1);
  });
  it("finished-game summaries never borrow season or next-week facts", () => {
    const recapKeys = new Set(["touchdowns", "no-touchdown", "beat-baseline", "missed-baseline", "season-best", "season-low", "snaps", "box-score", "points"]);
    for (const t of ["booms", "duds", "top_performers", "superlatives", "shock"] as const) {
      expect(summaryAngles(t, facts, 3).every((a) => recapKeys.has(a.key))).toBe(true);
      for (let i = 0; i < 20; i++) expect(draftSummary(t, facts, 3, i)).not.toMatch(/projects for|next three|rest of the way|rostered/);
    }
  });
  it("a missing touchdown fact cannot create a touchdown interpretation", () => {
    expect(summaryAngles("booms", { ...facts, tdPoints: undefined }, 3).some((a) => a.key.includes("touchdown"))).toBe(false);
  });
  it("quarterbacks cannot get carries-plus-targets workload reasoning", () => {
    for (const t of ["outlook", "buy_low", "smash", "panic", "waiver"] as const) expect(summaryAngles(t, { ...facts, pos: "QB" }, 3).some((a) => a.key.startsWith("workload") || a.key === "role")).toBe(false);
  });
  it("leads with the strongest story, not the box score", () => {
    expect(summaryAngles("booms", facts, 4)[0]?.key).toBe("beat-baseline");
    expect(summaryAngles("booms", { ...facts, seasonRank: { rank: 1, of: 8 } }, 4)[0]?.key).toBe("season-best");
    expect(summaryAngles("booms", { ...facts, seasonRank: undefined, tdPoints: 18, points: 27.9 }, 4)[0]?.key).toBe("touchdowns");
    expect(summaryAngles("waiver", facts, 4)[0]?.key).toBe("snap-change");
  });
  it("never repeats any of 100 consecutive same-player drafts", () => {
    const history: string[] = [];
    for (let i = 0; i < 100; i++) {
      const next = draftSummary("booms", facts, 4, i, 0, history);
      expect(next.length).toBeGreaterThan(0); expect(history).not.toContain(next); history.push(next);
    }
    expect(new Set(history).size).toBe(100);
  });
  it("uses at most two sentences and stays within the length limit", () => {
    for (const { key } of GRAPHIC_TEMPLATES) for (let i = 0; i < 12; i++) {
      const take = draftSummary(key, facts, key === "panic" ? "hold" : 3, i);
      expect(take.length).toBeLessThanOrEqual(MAX_TAKE_LENGTH);
      expect(take.split(/(?<![\d.])[.!?](?:\s|$)/).filter((s) => s.trim()).length).toBeLessThanOrEqual(2);
    }
  });
  it("never uses stock hedges or AI-sounding phrases", () => {
    for (const { key } of GRAPHIC_TEMPLATES) for (let i = 0; i < 20; i++) {
      const take = draftSummary(key, facts, 4, i).toLowerCase();
      for (const b of BANNED_PHRASES) expect(take).not.toContain(b);
      expect(take).not.toMatch(/not a promise|i'd check|looking at the numbers|keeping it simple/);
    }
  });
  it("every number in a recap take comes from the card's facts", () => {
    const allowed = new Set((JSON.stringify(facts).match(/\d+(?:\.\d+)?/g) ?? []).flatMap((x) => [x, Number(x).toFixed(1), String(Math.round(Number(x)))]));
    for (const t of ["booms", "top_performers", "duds"] as const) for (let i = 0; i < 40; i++) {
      for (const num of draftSummary(t, facts, 4, i).match(/\d+(?:\.\d+)?/g) ?? []) expect(allowed.has(num)).toBe(true);
    }
  });
  it("the creator's tone, phrases and banned words shape the take", () => {
    const own = "Book it";
    const takes = Array.from({ length: 60 }, (_, i) => draftSummary("smash", facts, 5, i, 0, [], { profile: { tone: "blunt", phrases: [own], banned: ["softest"] } }));
    expect(takes.some((t) => t.includes("Book it."))).toBe(true);
    expect(takes.some((t) => /Easy call|No debate|Simple\./.test(t))).toBe(true);
    expect(takes.every((t) => !t.includes("softest"))).toBe(true);
    expect(takes.every((t) => !/Believe it|Frame this one/.test(t))).toBe(true);
  });
  it("players in one post can be steered to different stories", () => {
    const first = writeTake("booms", facts, 4, 0, 0);
    const second = writeTake("booms", facts, 4, 0, 1, [], { avoid: [first?.angle ?? ""] });
    expect(second?.angle).not.toBe(first?.angle);
  });
  it("does not recycle wording when sparse evidence options are exhausted", () => {
    const sparse = { name: "A B", last: "B", team: "X", pos: "RB", points: 5 };
    const seen: string[] = [];
    for (let i = 0; i < 300; i++) { const t = draftSummary("top_performers", sparse, 3, i, 0, seen); if (!t) break; expect(seen).not.toContain(t); seen.push(t); }
    expect(seen.length).toBeGreaterThan(10);
    expect(draftSummary("top_performers", sparse, 3, 999, 0, seen)).toBe("");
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
