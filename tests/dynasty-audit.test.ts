import { describe, expect, it } from "vitest";
import { clockLabel, draftCaps, forcedPick, pickDeadline, requiredPositions, softCaps } from "../src/lib/draft-rules";
import { availability, clampAdjust, durabilityMultiplier, dynastyModelValue, dynastyNotes, regularSeasons } from "../src/lib/dynasty-rank";
import { lotteryWeights, nextDraftClass, openPickSeasons, rookieOrderBasis } from "../src/lib/dynasty";
import { archiveSlot, archiveTeamNumbers, overLimitTeams } from "../src/lib/dynasty-season";
import { keepsSeat } from "../src/lib/lineup-fill";

const SLOTS = [{ slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 3 }, { slot: "TE", count: 1 }, { slot: "FLEX", count: 2 }, { slot: "BN", count: 17 }];

describe("draft rules", () => {
  it("keeps the fixed caps for normal drafts", () => {
    expect(draftCaps({ rounds: 15, slots: [...SLOTS, { slot: "K", count: 1 }, { slot: "DEF", count: 1 }] })).toEqual({ QB: 4, RB: 8, WR: 8, TE: 3, K: 2, DEF: 2 });
  });
  it("can't draft a kicker or defense in a league that starts neither", () => {
    expect(draftCaps({ rounds: 15, slots: SLOTS })).toEqual({ QB: 4, RB: 8, WR: 8, TE: 3, K: 0, DEF: 0 });
    expect(draftCaps({ rounds: 19, slots: [...SLOTS, { slot: "SUPERFLEX", count: 1 }] })["K"]).toBe(0);
    expect(draftCaps({ rounds: 15, slots: [] })["K"]).toBe(2); // no lineup info: allowed
  });
  it("lets a deep startup draft be finished", () => {
    const caps = draftCaps({ rounds: 28, slots: SLOTS });
    expect(caps["QB"]! + caps["RB"]! + caps["WR"]! + caps["TE"]!).toBeGreaterThan(28);
    expect(caps["WR"]).toBe(14);
    expect(draftCaps({ rounds: 28, slots: [...SLOTS, { slot: "SUPERFLEX", count: 1 }] })["QB"]).toBe(7);
  });
  it("has no caps and no required positions in a rookie draft", () => {
    expect(draftCaps({ rounds: 4, slots: SLOTS, kind: "rookie" })["WR"]).toBe(99);
    expect(requiredPositions([...SLOTS, { slot: "K", count: 1 }], "rookie")).toEqual([]);
  });
  it("only requires a kicker or defense the league starts", () => {
    expect(requiredPositions(SLOTS)).toEqual([]);
    expect(requiredPositions([...SLOTS, { slot: "K", count: 1 }, { slot: "DEF", count: 1 }])).toEqual(["K", "DEF"]);
    expect(forcedPick({ QB: 2 }, 2, ["K", "DEF"])).toBe("K");
    expect(forcedPick({ QB: 2 }, 3, ["K", "DEF"])).toBe(null);
    expect(forcedPick({ QB: 2 }, 1, [])).toBe(null);
  });
  it("soft caps stay under the hard caps", () => {
    const soft = softCaps(draftCaps({ rounds: 28, slots: SLOTS }));
    expect(soft["WR"]).toBe(10);
    expect(soft["K"]).toBe(1);
  });
});

describe("pick clock", () => {
  const at = (iso: string) => Date.parse(iso);
  it("fast clocks just add the seconds", () => {
    expect(pickDeadline(at("2026-11-13T04:59:00Z"), 90)).toBe(at("2026-11-13T05:00:30Z"));
  });
  it("slow clocks stop from 11 PM to 8 AM Eastern", () => {
    // 9 PM ET (EST = UTC-5) with a 4-hour clock: 2 hours tonight, 2 more from 8 AM → 10 AM ET.
    expect(pickDeadline(at("2026-11-14T02:00:00Z"), 14400)).toBe(at("2026-11-14T15:00:00Z"));
    // Starting at 2 AM ET waits for 8 AM, then runs: an hour clock ends at 9 AM ET.
    expect(pickDeadline(at("2026-11-14T07:00:00Z"), 3600)).toBe(at("2026-11-14T14:00:00Z"));
    // Mid-afternoon, nothing to skip.
    expect(pickDeadline(at("2026-11-13T18:00:00Z"), 7200)).toBe(at("2026-11-13T20:00:00Z"));
  });
  it("labels clocks plainly", () => {
    expect(clockLabel(90)).toBe("90s");
    expect(clockLabel(300)).toBe("5 min");
    expect(clockLabel(3600)).toBe("1 hour");
    expect(clockLabel(28800)).toBe("8 hours");
  });
});

describe("durability", () => {
  it("a full record is a small bonus, never more than 3%", () => {
    const m = durabilityMultiplier([{ season: 2026, played: 9, possible: 9 }, { season: 2025, played: 17, possible: 17 }, { season: 2024, played: 17, possible: 17 }]);
    expect(m).toBeGreaterThan(1);
    expect(m <= 1.03).toBe(true);
  });
  it("missed time costs value, weighted to recent seasons, floor 20%", () => {
    const some = durabilityMultiplier([{ season: 2026, played: 9, possible: 9 }, { season: 2025, played: 11, possible: 17 }, { season: 2024, played: 17, possible: 17 }]);
    const lots = durabilityMultiplier([{ season: 2026, played: 4, possible: 9 }, { season: 2025, played: 9, possible: 17 }, { season: 2024, played: 10, possible: 17 }]);
    expect(some).toBeLessThan(1);
    expect(some).toBeGreaterThan(0.93);
    expect(lots).toBeLessThan(some);
    expect(lots >= 0.8).toBe(true);
    const recent = durabilityMultiplier([{ season: 2026, played: 3, possible: 9 }, { season: 2025, played: 17, possible: 17 }]);
    const old = durabilityMultiplier([{ season: 2026, played: 9, possible: 9 }, { season: 2025, played: 11, possible: 17 }]);
    expect(recent).toBeLessThan(old);
  });
  it("no history is neutral, and IR trims a little", () => {
    expect(durabilityMultiplier([])).toBe(1);
    expect(durabilityMultiplier([], "IR")).toBe(0.97);
    expect(availability([{ season: 2026, played: 5, possible: 9 }]).missed).toBe(4);
  });
  it("only counts seasons where he was a regular", () => {
    const wk = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
    // Backup with 3 appearances, then a starter: the backup year is ignored.
    expect(regularSeasons([
      { season: 2025, played: 3, teamGames: 17, debut: 2, weeks: wk(17) },
      { season: 2026, played: 9, teamGames: 9, debut: 1, weeks: wk(9) },
    ])).toEqual([{ season: 2026, played: 9, possible: 9 }]);
    // Established, then hurt for most of a year: that year counts.
    expect(regularSeasons([
      { season: 2024, played: 16, teamGames: 17, debut: 1, weeks: wk(17) },
      { season: 2025, played: 4, teamGames: 17, debut: 1, weeks: wk(17) },
    ])[1]).toEqual({ season: 2025, played: 4, possible: 17 });
    // A rookie who debuted in week 7 is measured from week 7.
    expect(regularSeasons([{ season: 2026, played: 6, teamGames: 12, debut: 7, weeks: wk(12) }])).toEqual([{ season: 2026, played: 6, possible: 6 }]);
    // Established player who missed a whole season.
    expect(regularSeasons([
      { season: 2024, played: 15, teamGames: 17, debut: 1, weeks: wk(17) },
      { season: 2025, played: 0, teamGames: 17, debut: null, weeks: [] },
    ])[1]).toEqual({ season: 2025, played: 0, possible: 17 });
  });
});

describe("dynasty model", () => {
  it("scores points above a waiver-level starter, so a mid QB isn't a star", () => {
    const wr = dynastyModelValue({ rate: 20, replacement: 9, ageMult: 1, durability: 1, position: "WR" });
    const qb = dynastyModelValue({ rate: 20, replacement: 17, ageMult: 1, durability: 1, position: "QB" });
    expect(wr).toBeGreaterThan(qb * 2);
    expect(dynastyModelValue({ rate: 9, replacement: 9, ageMult: 1, durability: 1, position: "K" })).toBeLessThan(0.3);
  });
  it("durability and age move the value", () => {
    const base = dynastyModelValue({ rate: 20, replacement: 9, ageMult: 1, durability: 1, position: "WR" });
    expect(dynastyModelValue({ rate: 20, replacement: 9, ageMult: 1, durability: 0.9, position: "WR" })).toBe(base * 0.9);
  });
  it("clamps admin adjustments and explains a rank", () => {
    expect(clampAdjust(75)).toBe(40);
    expect(clampAdjust(-75)).toBe(-40);
    expect(clampAdjust("x")).toBe(0);
    const notes = dynastyNotes({ position: "WR", age: 25, ageMult: 1, durability: 0.9, missed: 9, games: 43, marketRank: 4, modelRank: 2, adjust: -10 });
    expect(notes).toEqual(["Missed 9 of his last 43 games", "BB adjustment -10%"]);
  });
});

describe("rookie picks and order", () => {
  it("the next class is a year out while the season runs, the league's own year in the offseason", () => {
    expect(nextDraftClass(2026, "in_season")).toBe(2027);
    expect(nextDraftClass(2027, "rollover")).toBe(2027);
    expect(nextDraftClass(2027, "rookie_draft")).toBe(2027);
    expect(nextDraftClass(2027, "preseason")).toBe(2028);
    expect(openPickSeasons(2026, "in_season", 3)).toEqual([2027, 2028, 2029]);
    expect(openPickSeasons(2027, "cut_resign", 3)).toEqual([2027, 2028, 2029]);
  });
  const standings = ["A", "B", "C", "D", "E", "F", "G", "H"]; // best first
  it("worst record first, champion last", () => {
    expect(rookieOrderBasis({ standings, playoffTeamIds: ["A", "B", "C", "D"], championId: "C", runnerUpId: "A" })).toEqual(["H", "G", "F", "E", "D", "B", "A", "C"]);
  });
  it("consolation rule: most playoff-week points among the teams that missed picks first", () => {
    expect(rookieOrderBasis({ standings, playoffTeamIds: ["A", "B", "C", "D"], championId: "A", consolation: { E: 300, F: 280, G: 310, H: 250 } }).slice(0, 4)).toEqual(["G", "E", "F", "H"]);
  });
  it("lottery weights favour the worst team", () => {
    const w = lotteryWeights(["H", "G", "F", "E"], 3);
    expect(w[0]).toEqual({ teamId: "H", weight: 3 });
    expect(w[3]).toEqual({ teamId: "E", weight: 1 });
    expect(lotteryWeights(["H"], 3)).toEqual([{ teamId: "H", weight: 1 }]);
  });
});

describe("season rollover helpers", () => {
  it("numbers teams the same way every time", () => {
    const n = archiveTeamNumbers([{ id: "b", created_at: "2026-01-02" }, { id: "a", created_at: "2026-01-02" }, { id: "c", created_at: "2026-01-01" }]);
    expect([n.get("c"), n.get("a"), n.get("b")]).toEqual([1, 2, 3]);
    expect(archiveSlot("BN")).toBe("BE");
    expect(archiveSlot("FLEX")).toBe("FLEX");
  });
  it("finds teams over the limit, taxi squad not counted", () => {
    const roster = [..."abcde"].map((p) => ({ team_id: "t1", player_id: p })).concat([{ team_id: "t2", player_id: "z" }]);
    expect(overLimitTeams([{ id: "t1", name: "One" }, { id: "t2", name: "Two" }], roster, new Set(["e"]), 3)).toEqual([{ id: "t1", name: "One", count: 4 }]);
    expect(overLimitTeams([{ id: "t1", name: "One" }], roster, new Set(["d", "e"]), 3)).toEqual([]);
  });
  it("a departed player keeps his seat only if he started and played", () => {
    expect(keepsSeat("WR", true)).toBe(true);
    expect(keepsSeat("WR", false)).toBe(false);
    expect(keepsSeat("BN", true)).toBe(false);
    expect(keepsSeat("IR", true)).toBe(false);
  });
});
