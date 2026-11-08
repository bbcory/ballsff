import { describe, expect, it } from "vitest";
import { greeting, myDayGames } from "@/lib/my-day";

const g = (id: string, sport: string, date: string, status: "pre" | "in" | "post", home: string, away: string, start = `${date}T23:00:00Z`) => ({
  sport, competition: "", externalId: id, gameDate: date, startTime: start, status, home: { code: home }, away: { code: away },
});

describe("my day", () => {
  it("keeps your teams and followed games, live first, then today, finals, tomorrow", () => {
    const out = myDayGames({
      today: "2026-11-08",
      favorites: { nfl: ["DET"], nba: ["BOS"] },
      followed: new Set(["f1"]),
      games: [
        g("a", "nfl", "2026-11-08", "post", "DET", "GB", "2026-11-08T18:00:00Z"),
        g("b", "nba", "2026-11-08", "pre", "BOS", "NYK", "2026-11-09T00:30:00Z"),
        g("c", "nfl", "2026-11-08", "in", "CHI", "DET"),
        g("d", "nfl", "2026-11-08", "pre", "KC", "LV"),
        g("f1", "nhl", "2026-11-08", "pre", "TOR", "MTL", "2026-11-09T00:00:00Z"),
        g("e", "nba", "2026-11-09", "pre", "MIA", "BOS"),
        g("old", "nba", "2026-11-07", "post", "BOS", "PHI"),
        g("c", "nfl", "2026-11-08", "in", "CHI", "DET"),
      ],
    });
    expect(out.map((x) => `${x.externalId}:${x.group}`)).toEqual(["c:live", "f1:today", "b:today", "a:final", "e:tomorrow"]);
    expect(out[0]!.mine).toBe("DET");
    expect(out[1]!.followed).toBe(true);
    expect(out[1]!.mine).toBe("");
  });
  it("greets by hour", () => {
    expect(greeting(3)).toBe("Late night");
    expect(greeting(9)).toBe("Good morning");
    expect(greeting(14)).toBe("Good afternoon");
    expect(greeting(20)).toBe("Good evening");
  });
});
