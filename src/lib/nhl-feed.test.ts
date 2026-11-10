import { describe, expect, it } from "vitest";

import { bridgeNhlRoster, buildNhlPlays, nhlPeriodLabel, nhlStrength, type NhlContext, type NhlFeed, type NhlPlay } from "./nhl-feed";
import { basePlayValue } from "./play-score";

const TOR = 10;
const BOS = 6;

const feed = (plays: NhlPlay[]): NhlFeed => ({
  homeTeam: { id: TOR, abbrev: "TOR" },
  awayTeam: { id: BOS, abbrev: "BOS" },
  rosterSpots: [
    { teamId: TOR, playerId: 101, sweaterNumber: 34, firstName: { default: "Auston" }, lastName: { default: "Matthews" } },
    { teamId: TOR, playerId: 102, sweaterNumber: 16, firstName: { default: "Mitch" }, lastName: { default: "Marner" } },
    { teamId: TOR, playerId: 103, sweaterNumber: 88, firstName: { default: "William" }, lastName: { default: "Nylander" } },
    { teamId: BOS, playerId: 201, sweaterNumber: 35, firstName: { default: "Linus" }, lastName: { default: "Ullmark" } },
    { teamId: BOS, playerId: 202, sweaterNumber: 63, firstName: { default: "Brad" }, lastName: { default: "Marchand" } },
    { teamId: BOS, playerId: 203, sweaterNumber: 73, firstName: { default: "Charlie" }, lastName: { default: "McAvoy" } },
  ],
  plays,
});

const espn = [
  { id: "4024123", name: "Auston Matthews", jersey: "34", side: "home" as const },
  { id: "4024854", name: "Mitch Marner", jersey: "16", side: "home" as const },
  { id: "3114736", name: "William Nylander", jersey: "88", side: "home" as const },
  { id: "3069397", name: "Linus Ullmark", jersey: "35", side: "away" as const },
  { id: "3567", name: "Brad Marchand", jersey: "63", side: "away" as const },
];

function ctx(f: NhlFeed): NhlContext {
  const { people, sideOfTeam } = bridgeNhlRoster(f, espn);
  return { people, sideOfTeam, codes: { home: "TOR", away: "BOS" }, names: { home: "Maple Leafs", away: "Bruins" } };
}

const p1 = { periodDescriptor: { number: 1, periodType: "REG" }, timeRemaining: "12:34", homeTeamDefendingSide: "left", situationCode: "1551" };

describe("bridgeNhlRoster", () => {
  it("matches by side + sweater number, keeps names for unmatched", () => {
    const { people } = bridgeNhlRoster(feed([]), espn);
    expect(people.get(101)).toEqual({ id: "4024123", name: "Auston Matthews", side: "home" });
    expect(people.get(203)).toEqual({ id: null, name: "Charlie McAvoy", side: "away" });
  });
});

describe("labels and strength", () => {
  it("labels periods like the general feed", () => {
    expect(nhlPeriodLabel(1, "REG")).toBe("1st Period");
    expect(nhlPeriodLabel(4, "OT")).toBe("OT");
    expect(nhlPeriodLabel(5, "SO")).toBe("SO");
  });

  it("reads skater strength from the situation code", () => {
    expect(nhlStrength("1451", "home")).toBe("power play");
    expect(nhlStrength("1451", "away")).toBe("short handed");
    expect(nhlStrength("0651", "home")).toBe("empty net");
    expect(nhlStrength("1551", "home")).toBe("");
  });
});

describe("buildNhlPlays", () => {
  it("writes a power-play goal with assists, IDs, distance, score and rink spot", () => {
    const f = feed([{ ...p1, eventId: 52, sortOrder: 100, typeDescKey: "goal", situationCode: "1451", details: { eventOwnerTeamId: TOR, scoringPlayerId: 101, scoringPlayerTotal: 12, assist1PlayerId: 102, assist1PlayerTotal: 20, assist2PlayerId: 103, assist2PlayerTotal: 15, shotType: "wrist", xCoord: 74, yCoord: 8, homeScore: 1, awayScore: 0 } }]);
    const [g] = buildNhlPlays(f, ctx(f));
    expect(g!.text).toBe("Auston Matthews Goal (12) Wrist Shot, 17 ft, power play. Assists: Mitch Marner (20), William Nylander (15)");
    expect(g).toMatchObject({ sequence: 52, team: "TOR", athleteId: "4024123", isScoring: true, homeScore: 1, awayScore: 0, assistName: "Mitch Marner", playType: "Power Play Goal", periodLabel: "1st Period", clock: "12:34", shotDistance: 17 });
    expect(g!.coordX).toBe(87);
    // The app's hockey grader still sees a goal.
    expect(basePlayValue("nhl", { text: g!.text.toLowerCase(), playType: g!.playType, isScoring: true })).toBe(4.5);
  });

  it("writes saves, misses, blocks and hits with the app's keywords", () => {
    const f = feed([
      { ...p1, eventId: 10, sortOrder: 10, typeDescKey: "shot-on-goal", details: { eventOwnerTeamId: BOS, shootingPlayerId: 202, goalieInNetId: 101, shotType: "snap", xCoord: -60, yCoord: 0 } },
      { ...p1, eventId: 11, sortOrder: 11, typeDescKey: "missed-shot", details: { eventOwnerTeamId: TOR, shootingPlayerId: 103, shotType: "slap", reason: "wide-of-net" } },
      { ...p1, eventId: 12, sortOrder: 12, typeDescKey: "blocked-shot", details: { eventOwnerTeamId: BOS, shootingPlayerId: 102, blockingPlayerId: 203 } },
      { ...p1, eventId: 13, sortOrder: 13, typeDescKey: "hit", details: { eventOwnerTeamId: BOS, hittingPlayerId: 202, hitteePlayerId: 101 } },
      { ...p1, eventId: 14, sortOrder: 14, typeDescKey: "faceoff", details: { eventOwnerTeamId: TOR, winningPlayerId: 101, losingPlayerId: 202 } },
      { ...p1, eventId: 15, sortOrder: 15, typeDescKey: "takeaway", details: { eventOwnerTeamId: TOR, playerId: 102 } },
      { ...p1, eventId: 16, sortOrder: 16, typeDescKey: "penalty", details: { eventOwnerTeamId: BOS, committedByPlayerId: 203, drawnByPlayerId: 101, descKey: "tripping", duration: 2 } },
    ]);
    expect(buildNhlPlays(f, ctx(f)).map((p) => p.text)).toEqual([
      "Brad Marchand Snap Shot from 29 ft saved by Auston Matthews",
      "William Nylander missed shot (Slap Shot), wide of net",
      "Mitch Marner shot blocked by Charlie McAvoy",
      "Brad Marchand hit Auston Matthews",
      "Auston Matthews won faceoff against Brad Marchand",
      "Takeaway by Mitch Marner",
      "Charlie McAvoy tripping penalty (2 min), drawn by Auston Matthews",
    ]);
  });

  it("orders by sort order and carries the score forward", () => {
    const f = feed([
      { ...p1, eventId: 9, sortOrder: 90, typeDescKey: "faceoff", details: { eventOwnerTeamId: TOR, winningPlayerId: 101 } },
      { ...p1, eventId: 8, sortOrder: 80, typeDescKey: "goal", details: { eventOwnerTeamId: BOS, scoringPlayerId: 202, homeScore: 0, awayScore: 1 } },
    ]);
    const plays = buildNhlPlays(f, ctx(f));
    expect(plays.map((p) => p.sequence)).toEqual([8, 9]);
    expect(plays[1]).toMatchObject({ homeScore: 0, awayScore: 1 });
    expect(plays[0]!.text).toContain("Unassisted");
  });

  it("doesn't count shootout goals as scoring or change the score", () => {
    const so = { periodDescriptor: { number: 5, periodType: "SO" }, timeRemaining: "00:00" };
    const f = feed([{ ...so, eventId: 300, sortOrder: 300, typeDescKey: "goal", details: { eventOwnerTeamId: TOR, scoringPlayerId: 101, shotType: "wrist", homeScore: 1, awayScore: 0 } }]);
    const [g] = buildNhlPlays(f, ctx(f));
    expect(g).toMatchObject({ isScoring: false, homeScore: 0, periodLabel: "SO", text: "Shootout goal by Auston Matthews, Wrist Shot" });
  });

  it("writes video reviews and coach's challenges", () => {
    const f = feed([
      { ...p1, eventId: 4, sortOrder: 4, typeDescKey: "stoppage", details: { reason: "video-review" } },
      { ...p1, eventId: 5, sortOrder: 5, typeDescKey: "stoppage", details: { reason: "goalie-stopped-after-sog", secondaryReason: "chlg-vis-goal-interference" } },
    ]);
    const plays = buildNhlPlays(f, ctx(f));
    expect(plays.map((p) => p.text)).toEqual(["Video review", "Video review (Bruins coach's challenge: goal interference)"]);
    expect(plays.every((p) => p.playType === "Video Review")).toBe(true);
  });

  it("skips unknown event types and reasonless stoppages", () => {
    const f = feed([
      { ...p1, eventId: 1, sortOrder: 1, typeDescKey: "something-new" },
      { ...p1, eventId: 2, sortOrder: 2, typeDescKey: "stoppage", details: {} },
      { ...p1, eventId: 3, sortOrder: 3, typeDescKey: "stoppage", details: { reason: "icing" } },
    ]);
    expect(buildNhlPlays(f, ctx(f)).map((p) => p.text)).toEqual(["Stoppage: icing"]);
  });
});
