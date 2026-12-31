import { describe, expect, it } from "vitest";
import { previously, proRecord } from "./previously";

const base = { sport: "nfl" as const, stage: "pro" as const, when: "Week 9", team: "Panthers", record: "5-3" };

describe("previously", () => {
  it("counts a pro season that is still going on", () => {
    const schedule = [{ h: 3, a: 1, hs: 10, as: 16 }, { h: 2, a: 3, hs: 7, as: 7 }, { h: 3, a: 5 }];
    expect(proRecord({ pro: { t: 3, league: { schedule } } })).toBe("0-1-1");
    expect(proRecord({})).toBe("");
  });
  it("says where he is, the last game and what waits", () => {
    const p = previously({ ...base, last: { won: true, score: [24, 17], stats: { ryd: 84, rtd: 1, car: 17 }, foe: "Hawks", started: true, stage: "pro" }, next: { kind: "game", title: "Week 9" } });
    expect(p).toEqual({ where: "You're with the Panthers, 5-3 so far. Week 9.", last: "Last time out you beat the Hawks 24-17. You ran for 84 yards and had a touchdown.", waiting: "You've got a game coming up." });
  });
  it("leaves out what isn't true yet, and a person comes before a game", () => {
    const p = previously({ ...base, stage: "hs", team: null, record: "0-0", when: "Signing day", from: "Coach Amos", next: { kind: "game", title: "x" } });
    expect(p).toEqual({ where: "Signing day.", waiting: "Coach Amos has something to tell you." });
  });
  it("basketball, a loss off the bench", () => {
    const p = previously({ ...base, sport: "nba", last: { won: false, score: [99, 104], stats: { pts: 12, reb: 1, ast: 5 }, foe: "Heat", started: false, stage: "pro" } });
    expect(p.last).toBe("Last time out you lost to the Heat 104-99. You came off the bench and scored 12 and handed out 5 assists.");
  });
});
