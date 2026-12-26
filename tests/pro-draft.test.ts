import { describe, expect, it } from "vitest";
import { beforePick,
  buildPool, draftWindowSports, inDraftWindow, landingRead, parseDraftFeed, projectPicks, pulseOf, rookieBoard, rookieScore, rookieSlotLabel,
  type Incumbent, type PoolPlayer,
} from "../src/lib/pro-draft";

const positions = [{ id: "8", abbreviation: "QB" }, { id: "9", abbreviation: "RB" }, { id: "1", abbreviation: "WR" }, { id: "46", abbreviation: "OT" }, { id: "30", abbreviation: "DE" }];
const teams = Array.from({ length: 6 }, (_, i) => ({
  id: String(i + 1), abbreviation: `T${i + 1}`, displayName: `City Team${i + 1}`, shortDisplayName: `Team${i + 1}`, logo: `https://x/${i}.png`,
  record: { summary: "3-14", standing: "4th" }, needs: i === 1 ? [{ positionId: "9", met: false }, { positionId: "8", met: true }] : [],
}));
const athlete = (id: number, pos: string, name: string) => ({ id: String(id), alternativeId: String(4000000 + id), displayName: name, position: { id: pos }, team: { shortDisplayName: "State" }, headshot: { href: "https://x/h.png" }, attributes: [{ name: "overall", displayValue: String(id) }, { name: "rank", displayValue: "1" }] });
const cand = (id: number, pos: string) => ({ id: String(id), displayName: `Prospect ${id}`, position: { id: pos }, team: { shortDisplayName: "State" } });

function feed(made: number, state = "in") {
  return {
    year: 2027, shortDisplayName: "2027 NFL Draft", rounds: 7, positions, teams,
    status: { state, round: 1, name: "X", description: "X" },
    picks: Array.from({ length: 12 }, (_, i) => ({
      overall: i + 1, round: i < 6 ? 1 : 2, pick: (i % 6) + 1, teamId: String((i % 6) + 1), status: i < made ? "SELECTION_MADE" : "ON_THE_CLOCK", traded: i === 3, tradeNote: i === 3 ? "From T1" : "",
      ...(i < made ? { athlete: athlete(100 + i, i === 0 ? "8" : "30", `Made ${i + 1}`) } : {}),
    })),
    current: made < 12 ? { pickId: made + 1, bestAvailable: cand(201, "9"), bestAvailablePicks: [cand(201, "9"), cand(202, "1"), cand(203, "8"), cand(204, "30")], bestFit: cand(202, "1") } : undefined,
  };
}

describe("parseDraftFeed", () => {
  it("reads a live draft", () => {
    const d = parseDraftFeed(feed(1), "nfl")!;
    expect(d.state).toBe("live");
    expect(d.year).toBe(2027);
    expect(d.currentOverall).toBe(2);
    expect(d.picks[0]!.player).toMatchObject({ name: "Made 1", pos: "QB", altId: "4000100", rank: 100 });
    expect(d.picks[3]!.tradeNote).toBe("From T1");
    expect(d.teams[1]!.needs).toEqual([{ pos: "RB", met: false }, { pos: "QB", met: true }]);
    expect(d.bestAvailable.map((p) => p.id)).toEqual(["201", "202", "203", "204"]);
    expect(d.bestFitId).toBe("202");
  });
  it("knows before, between rounds and after", () => {
    expect(parseDraftFeed(feed(0, "pre"), "nfl")!.state).toBe("pre");
    const paused = parseDraftFeed(feed(6, "pre"), "nfl")!;
    expect(paused.state).toBe("live");
    expect(paused.stateLabel).toBe("Between rounds");
    const done = parseDraftFeed(feed(12, "post"), "nfl")!;
    expect(done.state).toBe("done");
    expect(done.currentOverall).toBeNull();
  });
  it("returns null for junk", () => {
    expect(parseDraftFeed(null, "nba")).toBeNull();
    expect(parseDraftFeed({ picks: [] }, "nba")).toBeNull();
  });
});

describe("projectPicks", () => {
  const board: PoolPlayer[] = Array.from({ length: 30 }, (_, i) => ({ id: String(300 + i), name: `Board ${i}`, pos: ["WR", "DE", "OT", "RB", "QB"][i % 5]!, school: "U", rank: i + 5 }));
  it("gives shares that add up and lean toward needs and the best fit", () => {
    const d = parseDraftFeed(feed(1), "nfl")!;
    const pool = buildPool(d, board);
    expect(pool.slice(0, 4).map((p) => p.id)).toEqual(["201", "202", "203", "204"]);
    const proj = projectPicks(d, pool);
    expect(proj[0]!.overall).toBe(2);
    expect(proj[0]!.top).toHaveLength(3);
    // Team 2 needs a running back and the best available is one.
    expect(proj[0]!.top[0]!.id).toBe("201");
    expect(proj[0]!.top[0]!.pct).toBeGreaterThan(proj[0]!.top[1]!.pct);
    expect(proj[0]!.top.reduce((a, c) => a + c.pct, 0)).toBeLessThanOrEqual(100);
    expect(proj[0]!.fantasyPct).toBeGreaterThan(50);
    expect(proj.length).toBe(11);
    // Later picks: the top player is less likely to still be there.
    const later = proj[3]!.top.find((c) => c.id === "201");
    expect(later?.pct ?? 0).toBeLessThan(proj[0]!.top[0]!.pct);
  });
  it("holds still between polls and stops when the draft is over", () => {
    const d = parseDraftFeed(feed(2), "nfl")!;
    const pool = buildPool(d, board);
    expect(projectPicks(d, pool)).toEqual(projectPicks(d, pool));
    expect(projectPicks(parseDraftFeed(feed(12, "post"), "nfl")!, pool)).toEqual([]);
  });
  it("drops taken players and id-less board rows once picks are in", () => {
    const d = parseDraftFeed(feed(2), "nfl")!;
    const pool = buildPool(d, [{ id: "100", name: "Gone", pos: "QB", school: "", rank: 1 }, { id: "4000101", name: "Gone too", pos: "DE", school: "", rank: 2 }, { id: "r3", name: "Pasted", pos: "WR", school: "", rank: 3 }, ...board]);
    expect(pool.some((p) => ["100", "4000101", "r3"].includes(p.id))).toBe(false);
  });
});

describe("beforePick", () => {
  const pick = (overall: number, altId: string) => ({ overall, player: { altId } }) as never;
  const man = (id: string, feedId: string | undefined, posRank: number): Incumbent => ({ id, name: id, pos: "RB", posRank, ...(feedId ? { feedId } : {}) });
  it("a rookie never sits behind himself or anyone taken after him", () => {
    const picks = [pick(3, "11"), pick(40, "22"), pick(90, "33")];
    const team = [man("rookie", "11", 6), man("later", "22", 20), man("veteran", "99", 25), man("no-id", undefined, 50)];
    expect(beforePick(picks, { overall: 3 }, team).map((r) => r.id)).toEqual(["veteran", "no-id"]);
    expect(beforePick(picks, { overall: 40 }, team).map((r) => r.id)).toEqual(["rookie", "veteran", "no-id"]);
    expect(landingRead("nfl", { pos: "RB", overall: 3, round: 1 }, "Team", beforePick(picks, { overall: 3 }, team)).label).toBe("Competition");
  });
});

describe("landingRead", () => {
  const roster = (rows: [string, string, number][]): Incumbent[] => rows.map(([name, pos, posRank], i) => ({ id: `p${i}`, name, pos, posRank }));
  it("running back with an open backfield vs behind a star", () => {
    const open = landingRead("nfl", { pos: "RB", overall: 8, round: 1 }, "Team", roster([["Old Back", "RB", 44], ["Passer", "QB", 9]]));
    expect(open.grade).toBe("A");
    expect(open.label).toBe("Clear path");
    const blocked = landingRead("nfl", { pos: "RB", overall: 70, round: 3 }, "Team", roster([["Star Back", "RB", 3]]));
    expect(blocked.grade).toBe("D");
    expect(blocked.lines[0]).toContain("Star Back (RB3)");
  });
  it("receiver: quarterback and target competition move the grade", () => {
    const good = landingRead("nfl", { pos: "WR", overall: 12, round: 1 }, "Team", roster([["Ace", "QB", 4], ["Vet", "WR", 30]]));
    expect(good.grade).toBe("A");
    expect(good.affected.map((a) => a.dir).sort()).toEqual(["down", "up"]);
    const bad = landingRead("nfl", { pos: "WR", overall: 120, round: 4 }, "Team", roster([["One", "WR", 5], ["Two", "WR", 20]]));
    expect(bad.grade).toBe("D");
  });
  it("quarterback behind a starter, and a first-round QB touches his new targets", () => {
    expect(landingRead("nfl", { pos: "QB", overall: 20, round: 1 }, "Team", roster([["Starter", "QB", 6]])).label).toBe("Blocked");
    const start = landingRead("nfl", { pos: "QB", overall: 1, round: 1 }, "Team", roster([["Bridge", "QB", 31], ["Target", "WR", 12]]));
    expect(start.grade).toBe("A");
    expect(start.affected.find((a) => a.name === "Target")?.dir).toBe("new");
  });
  it("linemen help, defense doesn't count", () => {
    const line = landingRead("nfl", { pos: "OT", overall: 5, round: 1 }, "Team", roster([["Passer", "QB", 9], ["Back", "RB", 14]]));
    expect(line.relevant).toBe(true);
    expect(line.affected.every((a) => a.dir === "up")).toBe(true);
    expect(landingRead("nfl", { pos: "DE", overall: 2, round: 1 }, "Team", []).relevant).toBe(false);
    // No players read for the team: say so, never "no established back".
    const blank = landingRead("nfl", { pos: "RB", overall: 27, round: 1 }, "Detroit Lions", []);
    expect(blank.grade).toBeNull();
    expect(blank.label).toBe("No read yet");
  });
  it("other sports", () => {
    expect(landingRead("nba", { pos: "G", overall: 2, round: 1 }, "Team", roster([["Big", "C", 3]])).grade).toBe("A");
    expect(landingRead("nba", { pos: "G", overall: 40, round: 2 }, "Team", roster([["A", "PG/G", 3], ["B", "G", 9]])).grade).toBe("D");
    expect(landingRead("mlb", { pos: "SS", overall: 3, round: 1 }, "Team", []).label).toBe("Minors first");
    expect(landingRead("nhl", { pos: "C", overall: 50, round: 2 }, "Team", []).relevant).toBe(false);
  });
});

describe("dynasty rookie order", () => {
  it("scores by capital, position and landing; superflex lifts quarterbacks", () => {
    expect(rookieScore("nfl", "DE", 1, null, false)).toBe(0);
    expect(rookieScore("nfl", "RB", 8, "A", false)).toBeGreaterThan(rookieScore("nfl", "RB", 8, "D", false));
    expect(rookieScore("nfl", "QB", 1, "A", true)).toBeGreaterThan(rookieScore("nfl", "WR", 4, "B", true));
    expect(rookieScore("nfl", "QB", 1, "A", false)).toBeLessThan(rookieScore("nfl", "WR", 4, "B", false));
  });
  it("lists drafted players then the board", () => {
    const d = parseDraftFeed(feed(2), "nfl")!;
    const pool = buildPool(d, []);
    const reads = { 1: landingRead("nfl", { pos: "QB", overall: 1, round: 1 }, "Team", [{ id: "old", name: "Old Passer", pos: "QB", posRank: 30 }]) };
    const rows = rookieBoard(d, reads, pool, true);
    expect(rows[0]).toMatchObject({ name: "Made 1", overall: 1 });
    expect(rows.some((r) => r.overall === null && r.pos === "RB")).toBe(true);
    expect(rows.some((r) => r.pos === "DE")).toBe(false);
    expect(rookieSlotLabel(0, 12)).toBe("1.01");
    expect(rookieSlotLabel(14, 12)).toBe("2.03");
  });
});

describe("when it's promoted", () => {
  it("only in each draft's weeks", () => {
    expect(inDraftWindow("nfl", new Date("2027-04-23T23:00:00Z"))).toBe(true);
    expect(inDraftWindow("nfl", new Date("2026-11-19T12:00:00Z"))).toBe(false);
    expect(draftWindowSports(new Date("2026-11-19T12:00:00Z"))).toEqual([]);
    expect(draftWindowSports(new Date("2027-06-25T12:00:00Z")).sort()).toEqual(["nba", "nhl"]);
  });
  it("pulse carries the next pick and the last one", () => {
    const p = pulseOf(parseDraftFeed(feed(3), "nfl")!);
    expect(p).toMatchObject({ kind: "live", next: { overall: 4, team: "Team4" }, last: { overall: 3, name: "Made 3" } });
  });
});

describe("upcomingDraftYear", () => {
  it("rolls over after the draft window", async () => {
    const { upcomingDraftYear } = await import("../src/lib/pro-draft");
    expect(upcomingDraftYear("nfl", new Date("2026-11-19T12:00:00Z"))).toBe(2027);
    expect(upcomingDraftYear("nfl", new Date("2027-04-23T12:00:00Z"))).toBe(2027);
    expect(upcomingDraftYear("mlb", new Date("2027-03-01T12:00:00Z"))).toBe(2027);
  });
});

describe("receiver landing in a full room", () => {
  const room = [28, 37, 46, 55].map((r, i) => ({ id: `w${i}`, name: `WR ${i}`, pos: "WR", posRank: r }));
  const qb = { id: "q", name: "Star Passer", pos: "QB", posRank: 5 };
  it("grades it a D even with a top quarterback, and names who is ahead", () => {
    const read = landingRead("nfl", { pos: "WR", overall: 25, round: 1 }, "Green Bay", [...room, qb]);
    expect(read.grade).toBe("D");
    expect(read.label).toBe("Deep room");
    expect(read.lines[0]).toContain("WR 0 (WR28)");
  });
  it("drops him in rookie order against the same player with an open job", () => {
    expect(rookieScore("nfl", "WR", 25, "D", false, 20)).toBeLessThan(rookieScore("nfl", "WR", 25, "B", false, 20) * 0.85);
  });
});
