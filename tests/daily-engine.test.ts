import { describe, expect, it } from "vitest";
import { autoLineup, dayAdjusted, lineupLockMode, pickOwnerFor, playValue, rosterCap, teamForPick, weekDays, weekOf, type HoopsPlayer } from "../src/lib/daily-engine";

const player = (o: Partial<HoopsPlayer>): HoopsPlayer => ({ id: "p", name: "P", team: "BOS", positions: ["C"], headshot: null, injury: null, avg: {}, proj: 10, value: 10, gp: 50, age: null, experience: null, rank: 1, ...o });

describe("daily engine week math", () => {
  it("numbers weeks from the season's first Monday and never goes below 1", () => {
    expect(weekOf("2026-10-19", "2026-10-19")).toBe(1);
    expect(weekOf("2026-10-19", "2026-10-26")).toBe(2);
    expect(weekOf("2026-10-19", "2026-10-01")).toBe(1);
    expect(weekOf(null, "2026-11-08")).toBe(1);
    expect(weekDays("2026-10-19", 2)).toEqual(["2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31", "2026-11-01"]);
  });
  it("snakes the draft", () => {
    const order = ["a", "b", "c"];
    expect([0, 1, 2, 3, 4, 5].map((n) => teamForPick(order, n))).toEqual(["a", "b", "c", "c", "b", "a"]);
    expect(rosterCap([{ slot: "C", count: 2 }, { slot: "BN", count: 3 }])).toBe(5);
  });
  it("reads lock settings", () => {
    expect(lineupLockMode("first_kickoff")).toBe("day");
    expect(lineupLockMode("weekly")).toBe("week");
    expect(lineupLockMode("weekly_time")).toBe("week");
    expect(lineupLockMode("nfl_game_start")).toBe("player");
    expect(lineupLockMode(null)).toBe("player");
  });
});

describe("daily engine lineups and values", () => {
  it("auto lineup starts players with a game first and skips anyone out", () => {
    const slots = [{ slot: "C", count: 1 }, { slot: "BN", count: 2 }];
    const roster = [player({ id: "idle", team: "NYR", proj: 30 }), player({ id: "plays", team: "BOS", proj: 5 }), player({ id: "hurt", team: "BOS", proj: 40, injury: "Out" })];
    const lu = autoLineup(slots, roster, new Set(["BOS"]), "nhl");
    expect(lu.find((l) => l.slot === "C")?.playerId).toBe("plays");
  });
  it("baseball starters count only when they're the probable", () => {
    const sp = player({ id: "sp", positions: ["SP"], proj: 15 });
    expect(dayAdjusted("mlb", sp, { probables: ["sp", "other"] })).toBe(15);
    expect(dayAdjusted("mlb", sp, { probables: ["x", "y"] })).toBe(0);
    expect(dayAdjusted("mlb", sp, { probables: [] })).toBe(3);
    expect(dayAdjusted("mlb", player({ injury: "10-Day-IL" }), {})).toBe(0);
    expect(dayAdjusted("nba", player({}), undefined)).toBe(0);
  });
  it("hockey goalies follow the confirmed starter", () => {
    const g = player({ id: "g", positions: ["G"], proj: 8 });
    expect(dayAdjusted("nhl", g, { probables: ["g", "h"] })).toBe(8);
    expect(dayAdjusted("nhl", g, { probables: ["x", "h"] })).toBe(0);
    expect(dayAdjusted("nhl", g, {})).toBe(4.8);
  });
  it("season value scales by how often a player plays", () => {
    expect(playValue("nba", { proj: 30, gp: 1, positions: ["C"] })).toBe(30);
    expect(playValue("mlb", { proj: 15, gp: 30, positions: ["SP"] })).toBeLessThan(15 * 0.2);
    expect(playValue("mlb", { proj: 3, gp: 140, positions: ["OF"] })).toBeGreaterThan(2.5);
  });
});

describe("pickOwnerFor (traded startup picks)", () => {
  it("hands a traded pick to its new owner and leaves the rest alone", () => {
    const order = ["a", "b", "c"];
    // b's round-2 pick (overall index 4) went to c; a's round-1 pick went to b.
    const owners = { "2:b": "c", "1:a": "b" };
    expect([0, 1, 2, 3, 4, 5].map((n) => pickOwnerFor(order, n, owners))).toEqual(["b", "b", "c", "c", "c", "a"]);
    expect(pickOwnerFor(order, 4, null)).toBe("b");
  });
});
