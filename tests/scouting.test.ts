import { describe, expect, it } from "vitest";
import { buildMock, fantasyCapital, monthKey, monthLabel, rateClass, rosterNeeds, tankRead, teamNeeds, posGroup, type RecentPick, tierOf, type ClassPick, type MockTeam, type ScoutProspect } from "../src/lib/scouting";
import type { Incumbent } from "../src/lib/pro-draft";

const teams: MockTeam[] = Array.from({ length: 8 }, (_, i) => ({ code: `T${i}`, name: `Team ${i}`, logo: "", winPct: i / 10, diff: 0 }));
const POS = ["QB", "EDGE", "WR", "OT", "RB", "CB", "QB", "WR", "TE", "DT"];
const prospects = (n = 40): ScoutProspect[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, rank: i + 1, name: `Prospect ${i + 1}`, pos: POS[i % POS.length]!, school: "U", athleteId: null, grade: null, size: "", headshot: null }));
const inc = (rows: [string, number][]): Incumbent[] => rows.map(([pos, posRank], i) => ({ id: `i${i}`, name: `Vet ${pos}${posRank}`, pos, posRank }));

describe("monthly mock", () => {
  it("drafts worst team first and never repeats a player", () => {
    const m = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    expect(m.picks).toHaveLength(24);
    expect(m.picks[0]!.team.code).toBe("T0");
    expect(m.picks[8]!.team.code).toBe("T0");
    expect(new Set(m.picks.map((p) => p.prospect.id)).size).toBe(24);
  });
  it("a team with a top quarterback passes on one; a team without takes him", () => {
    const set = new Map<string, Incumbent[]>([["T0", inc([["QB", 3]])]]);
    const withQb = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: set })!;
    expect(withQb.picks[0]!.prospect.pos).not.toBe("QB");
    expect(withQb.picks[0]!.reason).toContain("Passes on Prospect 1");
    const without = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    expect(without.picks[0]!.prospect.name).toBe("Prospect 1");
  });
  it("is the same every time for the same inputs, and tracks movement between editions", () => {
    const a = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    const b = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    expect(a.picks.map((p) => p.prospect.id)).toEqual(b.picks.map((p) => p.prospect.id));
    const moved = prospects().map((p) => (p.id === "p20" ? { ...p, rank: 2.5 } : p));
    const next = buildMock({ sport: "nfl", year: 2027, month: "2026-12", builtAt: "x", teams, prospects: moved, rosters: new Map(), previous: a })!;
    expect(next.risers[0]).toMatchObject({ id: "p20" });
    expect(next.risers[0]!.to).toBeLessThan(next.risers[0]!.from);
  });
  it("rookie list keeps only fantasy positions, in order", () => {
    const m = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    expect(m.rookies.every((r) => ["QB", "RB", "WR", "TE"].includes(r.pos))).toBe(true);
    expect(m.rookies[0]!.score).toBeGreaterThanOrEqual(m.rookies[1]!.score);
  });
  it("needs a board at least as deep as the league", () => {
    expect(buildMock({ sport: "nba", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(5), rosters: new Map() })).toBeNull();
    expect(teamNeeds("nba", inc([["QB", 40]]))).toEqual({});
  });
});

describe("class rating", () => {
  const cls = (skillAt: number[]): ClassPick[] => Array.from({ length: 64 }, (_, i) => ({ overall: i + 1, pos: skillAt.includes(i + 1) ? (i % 2 ? "WR" : "RB") : "EDGE", grade: null }));
  const past = [{ year: 2026, picks: cls([8, 12, 20, 30, 40, 50]) }, { year: 2025, picks: cls([10, 14, 22, 33, 41, 55]) }];
  it("more early skill players = a stronger class", () => {
    const strong = rateClass("nfl", cls([1, 2, 4, 6, 9, 12, 15, 20, 28]), past)!;
    expect(strong.basis).toBe("capital");
    expect(strong.tier).toBe("Elite");
    expect(strong.positions.find((p) => p.pos === "WR")!.count).toBeGreaterThan(0);
    const weak = rateClass("nfl", cls([30, 45, 60]), past)!;
    expect(weak.tier).toBe("Weak");
    expect(fantasyCapital("nfl", cls([1]))).toBeGreaterThan(fantasyCapital("nfl", cls([40])));
  });
  it("uses grades when both sides have them, and says nothing when it can't compare", () => {
    const graded = (g: number): ClassPick[] => Array.from({ length: 14 }, (_, i) => ({ overall: i + 1, pos: "G", grade: g - i * 0.5 }));
    const r = rateClass("nba", graded(96), [{ year: 2026, picks: graded(92) }, { year: 2025, picks: graded(93) }])!;
    expect(r.basis).toBe("grades");
    expect(r.index).toBeGreaterThan(110);
    expect(rateClass("nba", cls([1]), past)).toBeNull();
    expect(rateClass("nfl", cls([1]), [])).toBeNull();
    expect([tierOf(112), tierOf(104), tierOf(96), tierOf(88), tierOf(70)]).toEqual(["Elite", "Strong", "Average", "Thin", "Weak"]);
  });
});

describe("tank read", () => {
  const base = { teams: 12, futureRank: 9, slot: 2, target: "Prospect 2" };
  it("bottom team with its own first in a strong class", () => {
    const r = tankRead({ ...base, tier: "Elite", nowRank: 11, ownsFirst: true });
    expect(r.verdict).toBe("Tanking makes sense");
    expect(r.heat).toBe(90);
    expect(r.lines.join(" ")).toContain("Prospect 2");
  });
  it("no first means nothing to gain; contenders push", () => {
    expect(tankRead({ ...base, tier: "Elite", nowRank: 11, ownsFirst: false }).verdict).toBe("Nothing to gain");
    expect(tankRead({ ...base, tier: "Elite", nowRank: 2, ownsFirst: true }).verdict).toBe("Push to win");
  });
  it("a weak class cools it down; the middle depends on the future", () => {
    expect(tankRead({ ...base, tier: "Weak", nowRank: 12, ownsFirst: true }).verdict).toBe("Hold course");
    expect(tankRead({ ...base, tier: "Strong", nowRank: 6, ownsFirst: true }).verdict).toBe("Lean into the rebuild");
    expect(tankRead({ ...base, tier: "Strong", nowRank: 6, futureRank: 3, ownsFirst: true }).verdict).toBe("Hold course");
    expect(tankRead({ ...base, tier: null, nowRank: 12, ownsFirst: true }).verdict).toBe("Lean into the rebuild");
  });
});

describe("helpers", () => {
  it("roster needs and month names", () => {
    expect(rosterNeeds(inc([["QB", 5], ["RB", 10], ["RB", 20], ["WR", 5], ["WR", 9], ["WR", 30], ["TE", 4]]), false)).toEqual([]);
    expect(rosterNeeds(inc([["QB", 5], ["RB", 10]]), true)).toEqual(["QB", "RB", "WR", "TE"]);
    expect(monthKey(new Date("2026-11-19T09:00:00Z"))).toBe("2026-11");
    expect(monthKey(new Date("2026-12-01T03:00:00Z"))).toBe("2026-11");
    expect(monthLabel("2026-11")).toBe("November 2026");
  });
});

describe("grading the mock", () => {
  it("tags value against the board, wider late", async () => {
    const { pickValue } = await import("../src/lib/scouting");
    expect(pickValue(5, 5).tag).toBe("Fair");
    expect(pickValue(12, 4).tag).toBe("Steal");
    expect(pickValue(5, 12).tag).toBe("Reach");
    expect(pickValue(80, 76).tag).toBe("Fair");
    expect(pickValue(80, 60).tag).toBe("Value");
  });
  it("listed needs steer picks at any position, once per team", async () => {
    const { teamHauls } = await import("../src/lib/scouting");
    const feedNeeds = new Map([["T0", ["EDGE"]]]);
    const m = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map([["T0", inc([["QB", 2]])]]), feedNeeds })!;
    expect(m.picks[0]!.prospect.pos).toBe("EDGE");
    expect(m.picks[0]!.need).toBe(true);
    const t0 = m.picks.filter((p) => p.team.code === "T0");
    expect(t0.filter((p) => p.prospect.pos === "EDGE").length).toBe(1);
    const hauls = teamHauls(m);
    expect(hauls).toHaveLength(8);
    expect(hauls.find((h) => h.code === "T0")!.needsFilled).toBeGreaterThanOrEqual(1);
    expect(["A", "B", "C", "D"]).toContain(hauls[0]!.grade);
  });
});

describe("rookie order and its notes", () => {
  it("a top-five receiver goes ahead of the quarterbacks, even in superflex", async () => {
    const { rookieScore } = await import("../src/lib/pro-draft");
    const wr = rookieScore("nfl", "WR", 5, "B", true, 2);
    const qb = rookieScore("nfl", "QB", 1, "A", true, 1);
    expect(wr).toBeGreaterThan(qb);
    // Need can't push a top-three player down the mock.
    const board = prospects().map((p) => (p.id === "p1" ? { ...p, pos: "WR" } : p.id === "p0" ? { ...p, pos: "EDGE" } : p));
    const m = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: board, rosters: new Map(teams.map((t) => [t.code, inc([["WR", 1], ["WR", 2], ["WR", 3], ["QB", 40]])])) })!;
    expect(m.picks.findIndex((p) => p.prospect.id === "p1")).toBeLessThan(3);
  });
  it("notes are specific and never open the same way twice", async () => {
    const { rookieMockNotes } = await import("../src/lib/scouting");
    const mk = (i: number, pos: string, boardRank: number, posRank: number) => ({
      label: `1.${String(i + 1).padStart(2, "0")}`, round: 1, final: false, slotKnown: true, holder: `Team ${i}`, orig: `Team ${i}`, traded: i === 3,
      record: `${i}-${10 - i}, ${12 - i} of 12 in the standings`,
      rookie: { name: `Rookie ${i}`, pos, boardRank, posRank, nflTeam: `Club ${i}`, nflPick: boardRank + 1, landing: "Clear path", landingLine: `Line about club ${i}.` },
      nextSamePos: { name: `Next ${i}`, boardRank: boardRank + (i === 2 ? 14 : 3) }, fallback: [`A${i} (WR)`, `B${i} (RB)`],
    });
    const notes = rookieMockNotes([mk(0, "WR", 2, 1), mk(1, "QB", 1, 1), mk(2, "RB", 9, 1), mk(3, "WR", 11, 2), mk(4, "WR", 15, 3), mk(5, "RB", 18, 2), mk(6, "TE", 20, 1), mk(7, "WR", 22, 4)], { superflex: true, seed: "L:2026-11" });
    expect(notes[0]![0]).toContain("No. 2");
    expect(notes[0]![0]).toMatch(/need|roster/);
    expect(notes[1]![0]).toMatch(/uperflex|quarterback/);
    expect(notes[2]![0]).toContain("14");
    expect(notes[3]!.join(" ")).toContain("hold Team 3's first");
    const heads = notes.map((n) => n[0]!);
    expect(new Set(heads.map((h) => h.split(" ").slice(0, 3).join(" "))).size).toBe(heads.length);
    expect(new Set(notes.map((n) => n[1]!.split(" ").slice(0, 2).join(" "))).size).toBeGreaterThan(2);
    expect(notes.every((n) => n.length >= 3)).toBe(true);
  });
  it("reads the overall rank, not the position rank", async () => {
    const { overallRank } = await import("../src/lib/real-mock.server");
    const attrs = [{ name: "rank", abbreviation: "POS RK", displayName: "Rank", displayValue: "1" }, { name: "overall", displayValue: "37" }, { name: "grade", displayValue: "88" }];
    expect(overallRank({}, attrs)).toBe(37);
    expect(overallRank({}, [{ name: "rank", abbreviation: "POS RK", displayValue: "1" }])).toBeNaN();
    expect(overallRank({}, [{ name: "rank", abbreviation: "RK", displayValue: "4" }])).toBe(4);
  });
});

describe("rookie draft simulation", () => {
  it("talent first; need only tips close calls", async () => {
    const { simulateRookieDraft } = await import("../src/lib/scouting");
    const order = [
      { id: "smith", pos: "WR", s: 120 }, { id: "qb", pos: "QB", s: 104 }, { id: "wr2", pos: "WR", s: 80 }, { id: "rb1", pos: "RB", s: 76 },
      { id: "wr3", pos: "WR", s: 60 }, { id: "rb2", pos: "RB", s: 40 },
    ];
    // The team at 1.01 needs a running back and still takes the clear best player.
    const sim = simulateRookieDraft(order, [{ needs: ["RB"] }, { needs: [] }, { needs: ["RB"] }, { needs: [] }], (r) => r.s);
    expect(sim[0]!.chosen!.id).toBe("smith");
    expect(sim[0]!.passed).toBeNull();
    expect(sim[1]!.chosen!.id).toBe("qb");
    // Third pick: a receiver and a back graded close; the team short on backs leans back.
    expect(sim[2]!.chosen!.id).toBe("rb1");
    expect(sim[2]!.passed!.id).toBe("wr2");
    expect(sim[3]!.chosen!.id).toBe("wr2");
    // A big gap is never jumped for need.
    const gap = simulateRookieDraft([{ id: "a", pos: "WR", s: 100 }, { id: "b", pos: "RB", s: 70 }], [{ needs: ["RB"] }], (r) => r.s);
    expect(gap[0]!.chosen!.id).toBe("a");
  });
});

describe("prospect grade", () => {
  it("grades the player against the best in the class, not his landing spot", async () => {
    const { prospectGrade } = await import("@/lib/scouting");
    expect(prospectGrade(115, 115)).toBe("A+");
    expect(prospectGrade(90, 115)).toBe("A");
    expect(prospectGrade(60, 115)).toBe("A-");
    expect(prospectGrade(36, 115)).toBe("B");
    expect(prospectGrade(14, 115)).toBe("C");
    expect(prospectGrade(5, 115)).toBe("D");
    expect(prospectGrade(0, 115)).toBeNull();
  });
});

describe("receiver rooms", () => {
  const room = (ranks: number[]) => ranks.map((r, i) => ({ id: `w${i}`, name: `WR ${i}`, pos: "WR", posRank: r }));
  it("treats four solid receivers as a full room even with no star", () => {
    expect(teamNeeds("nfl", room([28, 37, 46, 55]))["WR"]).toBe(0.35);
    expect(teamNeeds("nfl", room([4]))["WR"]).toBe(1);
    expect(teamNeeds("nfl", room([70]))["WR"]).toBe(1.4);
  });
});

describe("needs remember recent early picks", () => {
  const qbPick: RecentPick = { pos: "QB", round: 1, overall: 1, back: 1, name: "Rookie Passer" };
  it("a team that just took a quarterback in round 1 has no need there, whatever his rank", () => {
    expect(teamNeeds("nfl", inc([["QB", 24]]))["QB"]).toBe(1.6);
    expect(teamNeeds("nfl", inc([["QB", 24]]), [qbPick])["QB"]).toBeLessThan(0.1);
  });
  it("covers every position family, and fades with time and round", () => {
    const n = teamNeeds("nfl", [], [{ pos: "OG", round: 1, overall: 20, back: 1, name: "G" }, { pos: "CB", round: 2, overall: 40, back: 2, name: "C" }, { pos: "S", round: 3, overall: 70, back: 1, name: "S" }]);
    expect(posGroup("C")).toBe("IOL");
    expect(n["IOL"]).toBe(0.3);
    expect(n["CB"]).toBe(0.85);
    expect(n["S"]).toBeUndefined();
  });
  it("the mock sends the top quarterback past the team that drafted one last year, and says why", () => {
    const recent = new Map([["T0", [qbPick]]]);
    const m = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map(), recent })!;
    expect(m.picks[0]!.team.code).toBe("T0");
    expect(m.picks[0]!.prospect.pos).not.toBe("QB");
    expect(m.picks[0]!.reason).toContain("Rookie Passer went in round 1 last year");
    expect(m.picks.filter((p) => p.team.code === "T0").every((p) => p.prospect.pos !== "QB")).toBe(true);
  });
  it("an old quarterback keeps the door open", () => {
    expect(teamNeeds("nfl", [{ id: "q", name: "Old", pos: "QB", posRank: 8, age: 37 }])["QB"]).toBe(0.6);
  });
});

describe("weekly editions", () => {
  it("a week starts Tuesday, Eastern", async () => {
    const { weekKey, editionLabel, previousEdition, isEditionKey } = await import("../src/lib/scouting");
    expect(weekKey(new Date("2026-12-02T06:34:00Z"))).toBe("2026-12-01"); // Wednesday
    expect(weekKey(new Date("2026-12-01T05:00:00Z"))).toBe("2026-12-01"); // Tuesday 12 AM ET
    expect(weekKey(new Date("2026-12-01T04:59:00Z"))).toBe("2026-11-24"); // still Monday night ET
    expect(weekKey(new Date("2026-12-08T12:00:00Z"))).toBe("2026-12-08");
    expect(editionLabel("2026-12-01")).toBe("Week of Dec 1");
    expect(editionLabel("2026-11")).toBe("November 2026");
    expect(isEditionKey("2026-12-01") && isEditionKey("2026-11") && !isEditionKey("2026-1")).toBe(true);
    // The first weekly edition skips the monthly one published the same day.
    expect(previousEdition(["2026-12", "2026-11"], "2026-12-01")).toBe("2026-11");
    expect(previousEdition(["2026-12-01", "2026-12", "2026-11"], "2026-12-08")).toBe("2026-12-01");
    expect(previousEdition(["2026-12"], "2026-12-01")).toBe("2026-12");
    expect(previousEdition([], "2026-12-01")).toBeNull();
  });
  it("says why a riser rose, from the two editions", () => {
    const a = buildMock({ sport: "nfl", year: 2027, month: "2026-11-24", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    expect(a.summary!.lines.join(" ")).toContain("First edition");
    expect(a.risers).toEqual([]);
    const moved = prospects().map((p) => (p.id === "p20" ? { ...p, rank: 2.5 } : p));
    const b = buildMock({ sport: "nfl", year: 2027, month: "2026-12-01", builtAt: "x", teams, prospects: moved, rosters: new Map(), previous: a })!;
    expect(b.prev).toBe("2026-11-24");
    const r = b.risers[0]!;
    expect(r.id).toBe("p20");
    expect(r.boardFrom).toBe(21);
    expect(r.why![0]).toBe("The board moved him from No. 21 to No. 3.");
    expect(r.why!.join(" ")).toContain(r.team!);
    expect(b.summary!.lines.some((l) => l.startsWith("Biggest riser: Prospect 21"))).toBe(true);
    expect(b.fallers.every((m) => m.why!.length > 0)).toBe(true);
  });
  it("a change in the order moves players and the summary names the new first pick", () => {
    const a = buildMock({ sport: "nfl", year: 2027, month: "2026-11-24", builtAt: "x", teams, prospects: prospects(), rosters: new Map([["T3", inc([["QB", 2]])]]) })!;
    const flipped = teams.map((t) => (t.code === "T3" ? { ...t, winPct: -1 } : t));
    const b = buildMock({ sport: "nfl", year: 2027, month: "2026-12-01", builtAt: "x", teams: flipped, prospects: prospects(), rosters: new Map([["T3", inc([["QB", 2]])]]), previous: a })!;
    expect(b.picks[0]!.team.code).toBe("T3");
    expect(b.picks[0]!.prospect.pos).not.toBe("QB");
    expect(b.summary!.headline).toContain("New No. 1");
    expect(b.summary!.lines.join(" ")).toContain("Team 3 hold the first pick now");
    // Same inputs, same edition: nothing is random.
    const again = buildMock({ sport: "nfl", year: 2027, month: "2026-12-01", builtAt: "x", teams: flipped, prospects: prospects(), rosters: new Map([["T3", inc([["QB", 2]])]]), previous: a })!;
    expect(again.summary).toEqual(b.summary);
    expect(again.risers).toEqual(b.risers);
  });
  it("no change means no movers, and a different class is never compared", () => {
    const a = buildMock({ sport: "nfl", year: 2027, month: "2026-11-24", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    const b = buildMock({ sport: "nfl", year: 2027, month: "2026-12-01", builtAt: "x", teams, prospects: prospects(), rosters: new Map(), previous: a })!;
    expect(b.risers.length + b.fallers.length).toBe(0);
    expect(b.summary!.lines.join(" ")).toContain("Nobody moved");
    expect(b.rookieMoves).toEqual([]);
    const other = buildMock({ sport: "nfl", year: 2028, month: "2026-12-01", builtAt: "x", teams, prospects: prospects(), rosters: new Map(), previous: a })!;
    expect(other.prev).toBeNull();
  });
  it("tracks who entered and left the mock, and rookie-order moves with reasons", async () => {
    const { rookieDigest } = await import("../src/lib/scouting");
    const a = buildMock({ sport: "nfl", year: 2027, month: "2026-11-24", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    // A receiver from outside the mock jumps to No. 2 on the board.
    // ...and a receiver already in it climbs from No. 23 to No. 5.
    const moved = prospects().map((p) => (p.id === "p37" ? { ...p, rank: 1.5 } : p.id === "p22" ? { ...p, rank: 4.5 } : p));
    const b = buildMock({ sport: "nfl", year: 2027, month: "2026-12-01", builtAt: "x", teams, prospects: moved, rosters: new Map(), previous: a })!;
    expect(a.picks.some((p) => p.prospect.id === "p37")).toBe(false);
    expect(b.rookieMoves![0]).toMatchObject({ id: "p22" });
    expect(b.rookieMoves![0]!.why[0]).toContain("Board rank 23 to");
    expect(b.entered!.map((x) => x.id)).toContain("p37");
    expect(b.dropped!.length).toBe(b.entered!.length);
    expect(b.rookieMoves!.length).toBeGreaterThan(0);
    expect(b.rookieMoves!.every((m) => m.why.length > 0)).toBe(true);
    const d = rookieDigest(b, false, 12);
    expect(d.top[0]!.slot).toBe("1.01");
    expect(d.lines[0]).toContain("is the 1.01");
    expect(d.lines[1]).toContain("Round 1 of a 12-team rookie draft");
    expect(rookieDigest(b, true, 10).top).toHaveLength(6);
  });
  it("league digest names the first pick, your picks and what changed", async () => {
    const { leagueMockDigest } = await import("../src/lib/scouting");
    const pick = (label: string, mine: boolean, name: string | null, fillsNeed = false) => ({
      pickId: label, round: 1, slot: Number(label.split(".")[1]), label, final: false, teamId: mine ? "me" : "t", teamName: mine ? "Mine" : "Rivals", originalTeamName: "x", traded: false, mine,
      rookie: name ? { name, pos: "WR", team: "CIN", grade: null, label: "", prospectGrade: null, school: "", headshot: null, size: "", boardRank: 1, posRank: 1, nflPick: 3, nflTeam: "Bengals", landing: "" } : null,
      needs: [], fillsNeed, record: null, why: [],
    });
    const picks = [pick("1.01", false, "Ace"), pick("1.04", true, "Bolt", true)];
    const changes = [{ label: "1.04", teamName: "Mine", mine: true, now: { name: "Bolt", pos: "WR" }, was: { name: "Cole", pos: "RB" }, wasNow: "1.06" }];
    const lines = leagueMockDigest(picks, changes, "2026-11-24");
    expect(lines[0]).toBe("1.01: Rivals take Ace (WR, mocked to Bengals).");
    expect(lines[1]).toBe("Your picks: 1.04 Bolt (WR).");
    expect(lines[2]).toBe("1 of your 1 pick fills a thin spot on your roster.");
    expect(lines[3]).toBe("Since Week of Nov 24: 1 pick has a different player, 1 of them yours.");
    expect(leagueMockDigest([pick("1.01", false, "Ace")], [], "2026-11")).toEqual(["1.01: Rivals take Ace (WR, mocked to Bengals).", "You hold no pick in this class.", "Since November 2026: no pick in the first two rounds changed."]);
  });
});

describe("tight end need in the NFL mock", () => {
  const te = (rank: number, age: number) => [{ id: "t", name: "T", pos: "TE", posRank: rank, age }];
  it("a top-12 tight end, or a young top-20 one, closes the job", () => {
    expect(teamNeeds("nfl", te(10, 29))["TE"]).toBe(0.2);
    expect(teamNeeds("nfl", te(17, 23))["TE"]).toBe(0.2);
  });
  it("an older starter in the teens leaves it ajar, and no starter is a need", () => {
    expect(teamNeeds("nfl", te(17, 30))["TE"]).toBe(0.7);
    expect(teamNeeds("nfl", te(30, 24))["TE"]).toBe(1.3);
  });
});

describe("the mock keeps itself in check", () => {
  // Every team has a top tight end; the feed also lists needs that leave tight end off.
  const stars = new Map<string, Incumbent[]>(teams.map((t) => [t.code, [{ id: `te-${t.code}`, name: "Star TE", pos: "TE", posRank: 5, age: 24 }]]));
  it("a team with a top tight end doesn't take one early", () => {
    const open = buildMock({ sport: "nfl", year: 2027, month: "2026-12", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    const full = buildMock({ sport: "nfl", year: 2027, month: "2026-12", builtAt: "x", teams, prospects: prospects(), rosters: stars })!;
    const firstTe = (m: typeof open) => m.picks.find((p) => p.prospect.pos === "TE")?.overall ?? 999;
    expect(firstTe(full)).toBeGreaterThan(firstTe(open));
  });
  it("a position the draft feed leaves off a team's needs goes later", () => {
    const feed = new Map(teams.map((t) => [t.code, ["OT", "CB", "EDGE"]]));
    const plain = buildMock({ sport: "nfl", year: 2027, month: "2026-12", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    const checked = buildMock({ sport: "nfl", year: 2027, month: "2026-12", builtAt: "x", teams, prospects: prospects(), rosters: new Map(), feedNeeds: feed })!;
    const firstTe = (m: typeof plain) => m.picks.find((p) => p.prospect.pos === "TE")?.overall ?? 999;
    expect(firstTe(checked)).toBeGreaterThanOrEqual(firstTe(plain));
    const early = (m: typeof plain) => m.picks.slice(0, 8).filter((p) => ["OT", "CB", "EDGE"].includes(p.prospect.pos)).length;
    expect(early(checked)).toBeGreaterThanOrEqual(early(plain));
  });
});
