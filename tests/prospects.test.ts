import { describe, expect, it } from "vitest";
import { coverage, linkPff, nameVariants, normName, positionsAgree, rankDay, refreshOrder, sameSchool, seasonFromWeeks } from "../src/lib/prospects";

describe("prospects: names, schools, positions", () => {
  it("compares names without suffixes, accents or punctuation", () => {
    expect(normName("Marvin Harrison Jr.")).toBe("marvin harrison");
    expect(normName("D'Andre Swift")).toBe("dandre swift");
    expect(normName("Amon-Ra St. Brown")).toBe("amon ra st brown");
    expect(normName("José Ramírez III")).toBe("jose ramirez");
    expect(nameVariants("T.J. Smith Jr.")).toEqual(["T.J. Smith Jr.", "T.J. Smith", "TJ Smith Jr", "TJ Smith"]);
  });
  it("matches schools written different ways and refuses to guess on codes", () => {
    expect(sameSchool("Ohio State", "OHIO ST")).toBe(true);
    expect(sameSchool("Ohio St.", "ohio state")).toBe(true);
    expect(sameSchool("Texas", "Texas Tech")).toBe(false);
    expect(sameSchool("University of Texas", "Texas")).toBe(true);
    expect(sameSchool("Texas", "Texas A&M")).toBe(false);
    expect(sameSchool("LSU", "Louisiana State")).toBe(false);
    expect(sameSchool("", "Texas")).toBe(false);
  });
  it("knows which position labels can be one player", () => {
    expect(positionsAgree("RB", "HB")).toBe(true);
    expect(positionsAgree("EDGE", "ED")).toBe(true);
    expect(positionsAgree("OLB", "ED")).toBe(true);
    expect(positionsAgree("OT", "T")).toBe(true);
    expect(positionsAgree("S", "CB")).toBe(true);
    expect(positionsAgree("WR", "CB")).toBe(false);
    expect(positionsAgree("QB", "??")).toBe(false);
  });
  it("the snapshot day is the Eastern day", () => {
    expect(rankDay(new Date("2026-12-04T04:30:00Z"))).toBe("2026-12-03");
    expect(rankDay(new Date("2026-12-04T05:30:00Z"))).toBe("2026-12-04");
  });
});

describe("prospects: linking charting players", () => {
  const p = (id: string, name: string, position: string, school: string) => ({ id, name, position, school });
  const c = (pffId: number, name: string, position: string, team: string) => ({ pffId, name, position, team });
  it("links a unique name at a compatible position", () => {
    expect(linkPff([p("a", "Jeremiah Smith", "WR", "Ohio State")], [c(1, "Jeremiah Smith", "WR", "OHIO ST"), c(2, "Other Guy", "WR", "X")])).toEqual([{ prospectId: "a", pffId: 1, by: "name" }]);
    expect(linkPff([p("a", "Will Howard Jr.", "QB", "Ohio State")], [c(1, "Will Howard", "QB", "OHIO ST")])[0]!.by).toBe("name");
  });
  it("uses the school only to split players who share a name", () => {
    const two = [c(1, "Chris Johnson", "CB", "MIAMI FL"), c(2, "Chris Johnson", "S", "Texas Tech")];
    expect(linkPff([p("a", "Chris Johnson", "CB", "Texas Tech")], two)).toEqual([{ prospectId: "a", pffId: 2, by: "name+school" }]);
    // Same name, school can't settle it: no link.
    expect(linkPff([p("a", "Chris Johnson", "CB", "LSU")], two)).toEqual([]);
  });
  it("never links across positions or one charting player to two prospects", () => {
    expect(linkPff([p("a", "Sam Jones", "QB", "Iowa")], [c(1, "Sam Jones", "LB", "Iowa")])).toEqual([]);
    expect(linkPff([p("a", "Sam Jones", "WR", "Iowa"), p("b", "Sam Jones", "WR", "Utah")], [c(1, "Sam Jones", "WR", "Iowa")])).toEqual([]);
  });
});

describe("prospects: season line and upkeep", () => {
  it("adds counts and weights grades by volume", () => {
    const s = seasonFromWeeks([
      { rec_routes: 40, rec_targets: 10, rec_yards: 120, rec_grades_pass_route: 90, rec_yprr: 3 },
      { rec_routes: 10, rec_targets: 1, rec_yards: 5, rec_grades_pass_route: 50, rec_yprr: 0.5 },
      { rec_routes: 0, rec_yards: 0, rec_grades_pass_route: 60 },
    ]);
    expect(s.games).toBe(3);
    expect(s.stats["rec_yards"]).toBe(125);
    expect(s.stats["rec_routes"]).toBe(50);
    expect(s.stats["rec_grades_pass_route"]).toBe(82);
    expect(s.stats["rec_yprr"]).toBe(2.5);
    const d = seasonFromWeeks([{ prsh_snap_counts_pass_rush: 30, prsh_grades_pass_rush_defense: 80, prsh_total_pressures: 4 }, { prsh_snap_counts_pass_rush: 10, prsh_grades_pass_rush_defense: 60, prsh_total_pressures: 1 }]);
    expect(d.stats["prsh_grades_pass_rush_defense"]).toBe(75);
    expect(d.stats["prsh_total_pressures"]).toBe(5);
  });
  it("refreshes the untried first by rank, then the stalest, never the recent", () => {
    const now = Date.parse("2026-12-04T12:00:00Z"), day = 86_400_000;
    const rows = [
      { id: "recent", athleteId: "1", triedAt: new Date(now - day).toISOString(), statsAt: null, boardRank: 1 },
      { id: "old", athleteId: "2", triedAt: new Date(now - 9 * day).toISOString(), statsAt: null, boardRank: 2 },
      { id: "older", athleteId: "3", triedAt: new Date(now - 12 * day).toISOString(), statsAt: null, boardRank: 3 },
      { id: "new40", athleteId: "4", triedAt: null, statsAt: null, boardRank: 40 },
      { id: "new5", athleteId: "5", triedAt: null, statsAt: null, boardRank: 5 },
      { id: "noid", athleteId: null, triedAt: null, statsAt: null, boardRank: 1 },
    ];
    expect(refreshOrder(rows, now, 6 * day, 10)).toEqual(["new5", "new40", "older", "old"]);
    expect(refreshOrder(rows, now, 6 * day, 1)).toEqual(["new5"]);
  });
  it("counts coverage per class for players on the board", () => {
    const r = (o: Partial<Parameters<typeof coverage>[0][number]>) => ({ sport: "nfl", draftYear: 2027, onBoard: true, athleteId: "1", hasStats: false, hasLog: false, hasPff: false, triedAt: null, ...o });
    const c = coverage([r({ hasStats: true, hasLog: true, hasPff: true, triedAt: "x" }), r({}), r({ athleteId: null }), r({ onBoard: false, hasStats: true }), r({ sport: "nba", draftYear: 2027 })]);
    expect(c[0]).toEqual({ sport: "nfl", draftYear: 2027, total: 3, withCollegeId: 2, withStats: 1, withLog: 1, withPff: 1, neverTried: 1 });
    expect(c[1]!.sport).toBe("nba");
  });
});

describe("prospects: board view", () => {
  const row = (id: string, name: string, pos: string, rank: number, yds?: string): import("../src/lib/prospects").BoardRow => ({
    id, name, pos, school: "Ohio State", rank, order: rank, posRank: null, size: "", headshot: null, age: "", classYear: "", mockPick: null, mockTeam: null, trend: null,
    stat: yds === undefined ? null : { title: "Receiving", seasonLabel: "2026", labels: ["REC", "YDS", "LNG"], values: ["50", yds, "70-yd"] },
  });
  it("filters by position and search, sorts by rank, name or a stat", async () => {
    const { boardView, sortableStats, statNumber } = await import("../src/lib/prospects");
    const rows = [row("a", "Zed Alpha", "WR", 1, "900"), row("b", "Amy Beta", "WR", 2, "1,204"), row("c", "Cal Gamma", "QB", 3), row("d", "Dee Delta", "WR", 4)];
    expect(boardView(rows, { sort: { by: "rank" } }).map((r) => r.id)).toEqual(["a", "b", "c", "d"]);
    expect(boardView(rows, { pos: "WR", sort: { by: "name" } }).map((r) => r.id)).toEqual(["b", "d", "a"]);
    expect(boardView(rows, { q: "gam", sort: { by: "rank" } }).map((r) => r.id)).toEqual(["c"]);
    expect(boardView(rows, { q: "ohio st", sort: { by: "rank" } })).toHaveLength(4);
    // Highest first; players without the number go last in rank order.
    expect(boardView(rows, { sort: { by: "stat", label: "YDS" } }).map((r) => r.id)).toEqual(["b", "a", "c", "d"]);
    expect(sortableStats(rows.filter((r) => r.pos === "WR"))).toEqual(["REC", "YDS"]);
    expect(statNumber("1,204")).toBe(1204);
    expect(statNumber("64.5%")).toBe(64.5);
    expect(statNumber("12-3")).toBeNull();
  });
  it("week trend needs a snapshot about a week back", async () => {
    const { weekTrend } = await import("../src/lib/prospects");
    const h = [{ day: "2026-11-27", rank: 12, pick: null }, { day: "2026-12-03", rank: 9, pick: null }, { day: "2026-12-04", rank: 8, pick: null }];
    expect(weekTrend(h, "2026-12-04")).toBe(4);
    expect(weekTrend(h.slice(1), "2026-12-04")).toBeNull();
    expect(weekTrend([], "2026-12-04")).toBeNull();
  });
});

describe("prospects: the wider pool", () => {
  it("scores a season by grade and volume, and never without a grade", async () => {
    const { poolScore, poolGroup } = await import("../src/lib/prospects");
    const good = poolScore([{ offGrade: 85, routes: 30, carries: 2 }, { offGrade: 75, routes: 10 }]);
    expect(good.volume).toBe(42);
    expect(good.grade).toBe(82.6);
    expect(good.score).toBeGreaterThan(0);
    expect(poolScore([{ offGrade: 40, routes: 300 }]).score).toBeLessThan(0);
    expect(poolScore([{ routes: 300 }])).toEqual({ volume: 300, grade: null, score: -999 });
    const d = poolScore([{ prSnaps: 20, prGrade: 90, rdSnaps: 20, rdGrade: 70, cvSnaps: 0, cvGrade: 60 }]);
    expect(d.grade).toBe(80);
    expect(poolGroup("HB")).toBe("RB");
    expect(poolGroup("ED")).toBe("EDGE");
    expect(poolGroup("PK")).toBeNull();
    expect(poolGroup("P")).toBeNull();
  });
  it("fills each position's quota with players who played enough, skipping the board", async () => {
    const { pickPool } = await import("../src/lib/prospects");
    const c = (athleteId: string, group: string, score: number, volume = 400) => ({ athleteId, group, score, volume });
    const cands = [c("q1", "QB", 90), c("q2", "QB", 80), c("q3", "QB", 70), c("w1", "WR", 60), c("w2", "WR", 95, 40), c("w3", "WR", -5), c("k", "K", 99)];
    const got = pickPool(cands, new Set(["q1"]), { QB: 2, WR: 4 });
    expect(got.map((x) => x.athleteId).sort()).toEqual(["q2", "q3", "w1"]);
    // Best of each group first.
    expect(got.slice(0, 2).map((x) => x.athleteId).sort()).toEqual(["q2", "w1"]);
  });
});

describe("prospects: stat groups", () => {
  it("splits a flat season line into receiving, rushing and fumbles", async () => {
    const { statGroups } = await import("../src/lib/prospects");
    const g = statGroups(["REC", "YDS", "AVG", "TD", "LNG", "CAR", "YDS", "AVG", "TD", "LNG", "FUM", "LST"], ["94", "1,572", "16.7", "20", "72", "2", "7", "3.5", "0", "5", "0", "0"]);
    expect(g.map((x) => x.title)).toEqual(["Receiving", "Rushing", "Fumbles"]);
    expect(g[1]!.cells[1]).toEqual({ label: "YDS", value: "7" });
    expect(statGroups(["CMP", "ATT", "YDS"], ["1", "2", "3"])).toEqual([{ title: "", cells: [{ label: "CMP", value: "1" }, { label: "ATT", value: "2" }, { label: "YDS", value: "3" }] }]);
    expect(statGroups(["TOT", "SOLO", "SACK", "TFL", "INT"], ["1", "1", "1", "1", "1"]).map((x) => x.title)).toEqual(["Tackles", "Pass rush", "Interceptions"]);
  });
});
