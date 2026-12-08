import { describe, expect, it } from "vitest";
import { latestGame, schoolKey, statLine, weekView, type WeekGame, type WeekProspect } from "../src/lib/prospect-week";

const now = Date.parse("2026-12-08T12:00:00Z");
const p = (id: string, school: string, rank: number, pos = "WR"): WeekProspect => ({ id, name: id, pos, school, rank, headshot: null, letter: null });
const game = (id: string, date: string, away: string, home: string, state = "pre"): WeekGame => ({ id, date, state, label: null, tv: "ESPN", teams: [{ names: [away], short: away, homeAway: "away" }, { names: [home, `${home} Buckeyes`], short: home, homeAway: "home" }] });
const row = (date: string, values: string[]) => ({ date, opponent: "Michigan", homeAway: "vs", result: "W", score: "31-20", values });

describe("school names", () => {
  it("line up across spellings", () => {
    expect(schoolKey("Ohio St.")).toBe(schoolKey("Ohio State"));
    expect(schoolKey("Texas A&M")).toBe("texas a and m");
    expect(schoolKey("Miami (FL)")).toBe("miami fl");
  });
});

describe("stat lines", () => {
  it("skip blanks and zeros and stop at four", () => {
    expect(statLine(["REC", "YDS", "AVG", "TD", "LNG", "FUM"], ["7", "112", "16.0", "0", "41", "-"])).toEqual([{ label: "REC", value: "7" }, { label: "YDS", value: "112" }, { label: "AVG", value: "16.0" }, { label: "LNG", value: "41" }]);
  });
  it("find the newest game whichever way the log is ordered", () => {
    expect(latestGame([row("2026-11-01", []), row("2026-12-05", []), row("2026-11-20", [])])!.date).toBe("2026-12-05");
    expect(latestGame([])).toBeNull();
  });
});

describe("the week", () => {
  const prospects = [p("a", "Ohio State", 1), p("b", "Ohio State", 30), p("c", "Oregon", 12), p("d", "Nowhere Tech", 5)];
  const logs = new Map([["a", { labels: ["REC", "YDS", "TD"], rows: [row("2026-12-05T20:00Z", ["8", "140", "2"])] }], ["c", { labels: ["REC", "YDS", "TD"], rows: [row("2026-10-01T20:00Z", ["3", "30", "0"])] }]]);
  const games = [game("g1", "2026-12-19T17:00Z", "Oregon", "Ohio State"), game("g2", "2026-12-20T17:00Z", "Tulane", "Army"), game("g3", "2026-12-06T17:00Z", "Oregon", "Ohio State", "post"), game("g4", "2027-02-01T17:00Z", "Oregon", "Ohio State")];
  it("lists coming games that have a prospect in them, players best first", () => {
    const v = weekView({ prospects, logs, games, now });
    expect(v.upcoming.map((g) => g.id)).toEqual(["g1"]);
    expect(v.upcoming[0]!.matchup).toBe("Oregon at Ohio State");
    expect(v.upcoming[0]!.players.map((x) => x.id)).toEqual(["a", "c", "b"]);
  });
  it("shows last game lines from the past ten days only", () => {
    const v = weekView({ prospects, logs, games, now });
    expect(v.recent.map((r) => r.player.id)).toEqual(["a"]);
    expect(v.recent[0]!.stats[1]).toEqual({ label: "YDS", value: "140" });
    expect(v.recent[0]!.result).toBe("W 31-20");
  });
  it("starred players come first", () => {
    const v = weekView({ prospects, logs, games, now, watch: new Set(["b"]) });
    expect(v.upcoming[0]!.players[0]!.id).toBe("b");
  });
  it("is quiet when nothing is on", () => {
    expect(weekView({ prospects, logs: new Map(), games: [], now }).mode).toBe("quiet");
  });
});
