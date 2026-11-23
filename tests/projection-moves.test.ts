import { describe, expect, it } from "vitest";
import { beforeOpen, etMidnight, gameLine, mondayDue, moveSummary, netMove, sortMoves, type MoveFacts, type WeekLine } from "@/lib/projection-moves";

const wl = (week: number, o: Partial<WeekLine> = {}): WeekLine => ({
  week, played: true, points: 12, targets: 6, carries: 0, passAttempts: 0, snapShare: 0.8, stats: { rec: 5, rec_yd: 60 }, ...o,
});

const facts = (o: Partial<MoveFacts> = {}): MoveFacts => ({
  id: "p1", name: "Ja'Marr Chase", position: "WR", week: 13, before: 15, after: 18.2, pending: false, byeNext: false,
  opponent: "DAL", injuryBefore: "", injuryAfter: "", teamPlayed: true,
  game: wl(13, { points: 27.1, targets: 14, stats: { rec: 10, rec_yd: 141, rec_td: 1 } }),
  earlier: [wl(9), wl(10, { targets: 9 }), wl(11), wl(12, { points: 14 })],
  drivers: {}, newNotes: [], ...o,
});

describe("timing", () => {
  it("12 AM Eastern in winter is 05:00 UTC", () => {
    expect(new Date(etMidnight(new Date("2026-11-30T15:00:00Z"))).toISOString()).toBe("2026-11-30T05:00:00.000Z");
    expect(new Date(etMidnight(new Date("2026-09-14T03:30:00Z"))).toISOString()).toBe("2026-09-13T04:00:00.000Z");
  });

  const games = [
    { home: "DET", away: "GB", status: "post", kickoff: "2026-11-26T17:30:00Z" }, // Thanksgiving
    { home: "CIN", away: "PIT", status: "post", kickoff: "2026-11-29T18:00:00Z" }, // Sunday
    { home: "KC", away: "BUF", status: "pre", kickoff: "2026-12-01T01:15:00Z" }, // Monday 8:15 PM ET
  ];

  it("before copy only until the week's first kickoff", () => {
    expect(beforeOpen(games, new Date("2026-11-26T15:00:00Z"))).toBe(true);
    expect(beforeOpen(games, new Date("2026-11-26T18:00:00Z"))).toBe(false);
  });

  it("Monday update: from 12 AM ET Monday once Sunday is final, Monday night teams pending", () => {
    expect(mondayDue(games, new Date("2026-11-30T04:30:00Z"))).toBeNull(); // Sunday 11:30 PM ET
    expect(mondayDue(games, new Date("2026-11-30T05:05:00Z"))).toEqual({ pending: ["KC", "BUF"] });
    const late = games.map((g) => (g.home === "CIN" ? { ...g, status: "in" } : g));
    expect(mondayDue(late, new Date("2026-11-30T05:05:00Z"))).toBeNull(); // overtime past midnight waits
    expect(mondayDue(games, new Date("2026-12-01T06:00:00Z"))).toBeNull(); // Tuesday belongs to the rollover
  });
});

describe("summaries", () => {
  it("big week: real points, line and usage", () => {
    const lines = moveSummary(facts());
    expect(lines[0]).toMatch(/27\.1/);
    expect(lines[0]).toMatch(/10 catches for 141 yds, 1 TD/);
    expect(lines[0]).toMatch(/14 targets, his most this season/);
  });

  it("injury takes over", () => {
    const lines = moveSummary(facts({ injuryAfter: "OUT", after: 0 }));
    expect(lines).toEqual(["Now Out, so he projects 0 for Week 14."]);
  });

  it("teammate injury names the teammate", () => {
    const lines = moveSummary(facts({ game: wl(13), drivers: { handoff: 2.4 }, newNotes: ["+2.4 from Tee Higgins's lost work (targets)"] }));
    expect(lines.join(" ")).toMatch(/Higgins/);
  });

  it("matchup driver names the opponent, no betting words", () => {
    const lines = moveSummary(facts({ game: wl(13), drivers: { matchup: -1.1, gameScript: 0.4 } }));
    expect(lines.join(" ")).toMatch(/DAL/);
    expect(lines.join(" ")).not.toMatch(/implied|favorite|underdog|spread|odds|line\b/i);
  });

  it("pending, bye and new players get one clear line", () => {
    expect(moveSummary(facts({ pending: true }))[0]).toMatch(/Monday night/);
    expect(moveSummary(facts({ byeNext: true, before: 0, after: 0 }))[0]).toMatch(/bye in Week 14/);
    expect(moveSummary(facts({ before: null }))[0]).toMatch(/New/);
  });

  it("no repeated openings across a roster", () => {
    const used = new Set<string>();
    const a = moveSummary(facts({ id: "a" }), used)[0]!;
    const b = moveSummary(facts({ id: "b" }), used)[0]!;
    const c = moveSummary(facts({ id: "c" }), used)[0]!;
    expect(new Set([a.slice(0, 12), b.slice(0, 12), c.slice(0, 12)]).size).toBe(3);
  });

  it("didn't play / team bye", () => {
    expect(moveSummary(facts({ game: null, drivers: {} })).join(" ")).toMatch(/Week 13/);
    expect(moveSummary(facts({ teamPlayed: false, game: null })).join(" ")).toMatch(/bye in Week 13/);
  });

  it("game lines by position", () => {
    expect(gameLine("QB", { pass_yd: 312, pass_td: 3, pass_int: 1, rush_yd: 24 })).toBe("312 passing yds, 3 TDs, 1 INT, 24 rushing yds");
    expect(gameLine("RB", { rush_att: 18, rush_yd: 96, rec: 4, rec_yd: 31, rush_td: 1 })).toBe("18 carries for 96 yds, 4 catches for 31 yds, 1 TD");
    expect(gameLine("K", { fgm_40_49: 2 })).toBe("");
  });
});

describe("sorting", () => {
  it("biggest moves first, pending last, net skips pending/new", () => {
    const rows = [
      { id: "a", before: 10, after: 11, pending: false },
      { id: "b", before: 12, after: 7, pending: false },
      { id: "c", before: 9, after: 9, pending: true },
      { id: "d", before: null, after: 5, pending: false },
    ];
    expect(sortMoves(rows).map((r) => r.id)).toEqual(["b", "a", "d", "c"]);
    expect(netMove(rows)).toBe(-4);
  });
});
