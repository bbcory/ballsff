import { describe, expect, it } from "vitest";
import { involvedStarters, type WarStarter } from "./war-room";
import { buildSeries, fromSide } from "./rivalry-series";

const s = (o: Partial<WarStarter>): WarStarter => ({ playerId: "p", name: "n", position: "WR", nflTeam: "KC", espnId: null, side: "me", points: 0, ...o });

describe("war room play matching", () => {
  const wr = s({ playerId: "wr", espnId: "10", position: "WR", nflTeam: "KC" });
  const qb = s({ playerId: "qb", espnId: "11", position: "QB", nflTeam: "KC" });
  const def = s({ playerId: "def", position: "DEF", nflTeam: "BUF", side: "opp" });

  it("credits the receiver and his QB on a catch", () => {
    const hits = involvedStarters({ team: "KC", playType: "Pass Reception", athleteId: "10", athleteRole: "receiving", isScoring: false, isTurnover: false }, ["KC", "BUF"], [wr, qb, def]);
    expect(hits.map((h) => h.starter.playerId).sort()).toEqual(["qb", "wr"]);
  });

  it("never credits a defensive play lead as an offensive starter", () => {
    const hits = involvedStarters({ team: "KC", playType: "Rush", athleteId: "10", athleteRole: "defensive", isScoring: false, isTurnover: false }, ["KC", "BUF"], [wr]);
    expect(hits).toEqual([]);
  });

  it("credits the D/ST on a takeaway by the other offense", () => {
    const hits = involvedStarters({ team: "KC", playType: "Interception", athleteId: null, athleteRole: null, isScoring: false, isTurnover: true }, ["KC", "BUF"], [wr, def]);
    expect(hits.map((h) => h.starter.playerId)).toEqual(["def"]);
  });
});

describe("rivalry series", () => {
  it("counts wins, ties and the current streak", () => {
    const [series] = buildSeries([
      { season: 2026, week: 1, homeId: "a", awayId: "b", homePts: 100, awayPts: 90 },
      { season: 2026, week: 5, homeId: "b", awayId: "a", homePts: 120, awayPts: 80 },
      { season: 2026, week: 9, homeId: "a", awayId: "b", homePts: 95, awayPts: 110 },
    ]);
    const a = fromSide(series!, "a");
    expect([a.wins, a.losses, a.ties]).toEqual([1, 2, 0]);
    expect(series!.streak).toEqual({ teamId: "b", count: 2 });
    expect(series!.biggest?.week).toBe(5);
  });
});
