import { describe, expect, it } from "vitest";
import { pickLeague, type LeagueChoice } from "../src/lib/baller";

const L = (id: string, name: string, team: string, o: Partial<LeagueChoice> = {}): LeagueChoice => ({ id, name, team, sport: "nfl", dynasty: false, knockout: false, ...o });
const leagues = [
  L("redraft", "Work League", "Touchin Jeantyals", { rostered: ["Kyle Monangai", "Kenny Gainwell"] }),
  L("dyn", "Big Balls Dynasty", "Chase Money", { dynasty: true, rostered: ["Justin Jefferson", "Ja'Marr Chase"] }),
  L("ko", "Survivor", "Last One", { knockout: true }),
  L("hoops", "Hoop Dreams", "Bucket Getters", { sport: "nba", rostered: ["Nikola Jokic"] }),
];

describe("which league a question is about", () => {
  it("stays on the league they were in when the question says nothing", () => {
    expect(pickLeague("who should I start this week", leagues, "ko")).toEqual({ id: "ko", why: "default" });
  });
  it("follows the format word", () => {
    expect(pickLeague("keep or hold justin jefferson in dynasty", leagues, "redraft")!.id).toBe("dyn");
    expect(pickLeague("who gets cut in knockout this week", leagues, "redraft")!.id).toBe("ko");
  });
  it("follows a player who is on their team in one league", () => {
    const r = pickLeague("start or sit kyle monangai", leagues, "dyn")!;
    expect(r).toEqual({ id: "redraft", why: "player" });
    expect(pickLeague("is Jokic worth holding", leagues, "redraft")!.id).toBe("hoops");
  });
  it("follows the sport, the league name and the team name", () => {
    expect(pickLeague("who do I stream in basketball tonight", leagues, "dyn")!.id).toBe("hoops");
    expect(pickLeague("how am I doing in work league", leagues, "dyn")).toEqual({ id: "redraft", why: "league" });
    expect(pickLeague("is Bucket Getters making the playoffs", leagues, "dyn")!.id).toBe("hoops");
  });
  it("a named sport beats a preferred league in another sport", () => {
    expect(pickLeague("best football waiver add", [leagues[3]!, leagues[0]!], "hoops")!.id).toBe("redraft");
  });
});
