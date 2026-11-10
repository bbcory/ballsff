import { describe, expect, it } from "vitest";

import { bridgeNbaRoster, buildNbaPlays, nbaClockDisplay, nbaPeriodLabel, type NbaAction, type NbaContext } from "./nba-feed";
import { hoopsPlayName } from "./hoops-play-name";

const BOS = 1610612738;
const LAL = 1610612747;

const box = {
  homeTeam: {
    teamId: BOS,
    teamTricode: "BOS",
    players: [
      { personId: 1, jerseyNum: "0", firstName: "Jayson", familyName: "Tatum" },
      { personId: 2, jerseyNum: "7", firstName: "Jaylen", familyName: "Brown" },
      { personId: 3, jerseyNum: "42", firstName: "Al", familyName: "Horford" },
      { personId: 4, jerseyNum: "8", firstName: "Kristaps", familyName: "Porzingis" },
      { personId: 9, jerseyNum: "99", firstName: "Two", familyName: "Way" },
    ],
  },
  awayTeam: {
    teamId: LAL,
    teamTricode: "LAL",
    players: [
      { personId: 5, jerseyNum: "23", firstName: "LeBron", familyName: "James" },
      { personId: 6, jerseyNum: "3", firstName: "Anthony", familyName: "Davis" },
      { personId: 7, jerseyNum: "1", firstName: "D'Angelo", familyName: "Russell" },
    ],
  },
};

const espn = [
  { id: "4065648", name: "Jayson Tatum", jersey: "0", side: "home" as const },
  { id: "3917376", name: "Jaylen Brown", jersey: "7", side: "home" as const },
  { id: "3213", name: "Al Horford", jersey: "42", side: "home" as const },
  { id: "3102531", name: "Kristaps Porzingis", jersey: "8", side: "home" as const },
  { id: "1966", name: "LeBron James", jersey: "23", side: "away" as const },
  { id: "6583", name: "Anthony Davis", jersey: "3", side: "away" as const },
  { id: "3136776", name: "D'Angelo Russell", jersey: "1", side: "away" as const },
];

function ctx(): NbaContext {
  const { people, sideOfTeam } = bridgeNbaRoster(box, espn);
  return { people, sideOfTeam, codes: { home: "BOS", away: "LAL" }, names: { home: "Celtics", away: "Lakers" } };
}

const base = { period: 1, periodType: "REGULAR", clock: "PT08M14.00S", scoreHome: "0", scoreAway: "0" };

describe("bridgeNbaRoster", () => {
  it("matches league players to general-feed IDs by side + jersey, never by name", () => {
    const { people } = bridgeNbaRoster(box, espn);
    expect(people.get(1)).toEqual({ id: "4065648", name: "Jayson Tatum", side: "home" });
    expect(people.get(6)?.id).toBe("6583");
  });

  it("leaves a player with no general-feed jersey unresolved but keeps his name", () => {
    const { people } = bridgeNbaRoster(box, espn);
    expect(people.get(9)).toEqual({ id: null, name: "Two Way", side: "home" });
  });

  it("refuses an ambiguous jersey rather than guessing", () => {
    const dup = [...espn, { id: "999", name: "Someone Else", jersey: "0", side: "home" as const }];
    expect(bridgeNbaRoster(box, dup).people.get(1)?.id).toBeNull();
  });

  it("treats '00' and '0' as different numbers but strips padding like '07'", () => {
    const b = { homeTeam: { teamId: BOS, players: [{ personId: 1, jerseyNum: "07", firstName: "A", familyName: "B" }] } };
    expect(bridgeNbaRoster(b, [{ id: "x", name: "A B", jersey: "7", side: "home" }]).people.get(1)?.id).toBe("x");
  });

  it("does not cross sides on the same jersey number", () => {
    const { people } = bridgeNbaRoster(box, [{ id: "away23", name: "X", jersey: "23", side: "away" }]);
    expect(people.get(5)?.id).toBe("away23");
    expect(people.get(1)?.id).toBeNull();
  });
});

describe("clock and period labels", () => {
  it("formats like the general feed", () => {
    expect(nbaClockDisplay("PT08M14.00S")).toBe("8:14");
    expect(nbaClockDisplay("PT00M45.20S")).toBe("45.2");
    expect(nbaClockDisplay("PT00M05.00S")).toBe("5.0");
    expect(nbaClockDisplay("PT12M00.00S")).toBe("12:00");
    expect(nbaPeriodLabel(2)).toBe("2nd Quarter");
    expect(nbaPeriodLabel(5)).toBe("OT");
    expect(nbaPeriodLabel(6)).toBe("2OT");
  });
});

describe("buildNbaPlays", () => {
  it("writes a made three with assist in general-feed words, IDs and shot fields", () => {
    const [p] = buildNbaPlays([
      { ...base, actionNumber: 10, teamId: BOS, actionType: "3pt", subType: "Jump Shot", descriptor: "pullup", personId: 1, shotResult: "Made", shotDistance: 25.4, assistPersonId: 2, scoreHome: "3", xLegacy: -120, yLegacy: 210, timeActual: "2026-11-09T23:41:22.6Z" },
    ], ctx());
    expect(p!.text).toBe("Jayson Tatum makes 25-foot three point pullup jump shot (Jaylen Brown assists)");
    expect(p).toMatchObject({
      sequence: 10, team: "BOS", athleteId: "4065648", athleteName: "Jayson Tatum",
      shootingPlay: true, shotMade: true, shotDistance: 25, scoreValue: 3, assistName: "Jaylen Brown",
      isScoring: true, homeScore: 3, awayScore: 0, clock: "8:14", periodLabel: "1st Quarter",
      wallclock: "2026-11-09T23:41:22.6Z",
    });
    expect(p!.coordX).toBeCloseTo(26, 0);
    expect(p!.coordY).toBeGreaterThan(50);
    // The existing play namer reads the rewritten play the same way.
    expect(hoopsPlayName({ text: p!.text, shootingPlay: true, shotMade: true, shotDistance: 25, scoreValue: 3 })).toBe("25' pull-up three");
  });

  it("folds the block into the missed shot and drops the separate block action", () => {
    const plays = buildNbaPlays([
      { ...base, actionNumber: 20, teamId: LAL, actionType: "2pt", subType: "Layup", descriptor: "driving", personId: 6, shotResult: "Missed", shotDistance: 3, blockPersonId: 3 },
      { ...base, actionNumber: 21, teamId: BOS, actionType: "block", personId: 3 },
    ], ctx());
    expect(plays).toHaveLength(1);
    expect(plays[0]!.text).toBe("Al Horford blocks Anthony Davis 's 3-foot driving layup");
    expect(plays[0]!.athleteId).toBe("6583");
    expect(plays[0]!.shotMade).toBe(false);
    expect(plays[0]!.scoreValue).toBe(0);
    expect(plays[0]!.isScoring).toBe(false);
  });

  it("folds the steal into the turnover, flags it, and keeps 'turnover' in the type", () => {
    const plays = buildNbaPlays([
      { ...base, actionNumber: 30, teamId: LAL, actionType: "turnover", subType: "bad pass", personId: 5, stealPersonId: 2 },
      { ...base, actionNumber: 31, teamId: BOS, actionType: "steal", personId: 2 },
    ], ctx());
    expect(plays).toHaveLength(1);
    expect(plays[0]!.text).toBe("LeBron James bad pass (Jaylen Brown steals)");
    expect(plays[0]!.isTurnover).toBe(true);
    expect(plays[0]!.playType).toMatch(/turnover/i);
  });

  it("writes non-steal turnovers without the steal flag, like the general feed", () => {
    const [p] = buildNbaPlays([{ ...base, actionNumber: 32, teamId: BOS, actionType: "turnover", subType: "traveling", personId: 1 }], ctx());
    expect(p!.text).toBe("Jayson Tatum traveling turnover");
    expect(p!.isTurnover).toBe(false);
  });

  it("pairs substitutions into one 'enters the game for' play", () => {
    const plays = buildNbaPlays([
      { ...base, actionNumber: 40, teamId: BOS, actionType: "substitution", subType: "out", personId: 4 },
      { ...base, actionNumber: 41, teamId: BOS, actionType: "substitution", subType: "in", personId: 3 },
    ], ctx());
    expect(plays).toHaveLength(1);
    expect(plays[0]!.text).toBe("Al Horford enters the game for Kristaps Porzingis");
    expect(plays[0]!.sequence).toBe(41);
  });

  it("pairs several subs at one stoppage in order", () => {
    const plays = buildNbaPlays([
      { ...base, actionNumber: 50, teamId: BOS, actionType: "substitution", subType: "out", personId: 4 },
      { ...base, actionNumber: 51, teamId: BOS, actionType: "substitution", subType: "out", personId: 2 },
      { ...base, actionNumber: 52, teamId: BOS, actionType: "substitution", subType: "in", personId: 3 },
      { ...base, actionNumber: 53, teamId: BOS, actionType: "substitution", subType: "in", personId: 9 },
    ], ctx());
    expect(plays.map((p) => p.text)).toEqual([
      "Al Horford enters the game for Kristaps Porzingis",
      "Two Way enters the game for Jaylen Brown",
    ]);
  });

  it("writes free throws with the trip count and skips dead-ball team rebounds", () => {
    const plays = buildNbaPlays([
      { ...base, actionNumber: 60, teamId: LAL, actionType: "freethrow", subType: "Free Throw 1 of 2", personId: 5, shotResult: "Missed" },
      { ...base, actionNumber: 61, teamId: LAL, actionType: "rebound", subType: "offensive", qualifiers: ["deadball", "team"] },
      { ...base, actionNumber: 62, teamId: LAL, actionType: "freethrow", subType: "Free Throw 2 of 2", personId: 5, shotResult: "Made", scoreAway: "1" },
    ], ctx());
    expect(plays.map((p) => p.text)).toEqual(["LeBron James misses free throw 1 of 2", "LeBron James makes free throw 2 of 2"]);
    expect(plays[1]).toMatchObject({ scoreValue: 1, isScoring: true, awayScore: 1 });
    expect(hoopsPlayName({ text: plays[1]!.text, shootingPlay: true, shotMade: true })).toBe("Free throw");
  });

  it("writes technical free throws", () => {
    const [p] = buildNbaPlays([{ ...base, actionNumber: 63, teamId: BOS, actionType: "freethrow", subType: "Technical", personId: 1, shotResult: "Made" }], ctx());
    expect(p!.text).toBe("Jayson Tatum makes technical free throw");
  });

  it("writes player and team rebounds", () => {
    const plays = buildNbaPlays([
      { ...base, actionNumber: 70, teamId: BOS, actionType: "rebound", subType: "defensive", personId: 3 },
      { ...base, actionNumber: 71, teamId: LAL, actionType: "rebound", subType: "offensive", personId: 0, qualifiers: ["team"] },
    ], ctx());
    expect(plays.map((p) => p.text)).toEqual(["Al Horford defensive rebound", "Lakers offensive team rebound"]);
    expect(plays[1]!.athleteId).toBeNull();
  });

  it("writes fouls, timeouts, violations and period markers", () => {
    const plays = buildNbaPlays([
      { ...base, actionNumber: 80, teamId: LAL, actionType: "foul", subType: "shooting", personId: 6 },
      { ...base, actionNumber: 81, teamId: BOS, actionType: "timeout", subType: "full" },
      { ...base, actionNumber: 82, teamId: LAL, actionType: "violation", subType: "kicked ball", personId: 7 },
      { ...base, actionNumber: 83, actionType: "period", subType: "end", period: 1 },
      { ...base, actionNumber: 84, actionType: "period", subType: "end", period: 5 },
      { ...base, actionNumber: 85, actionType: "game", subType: "end", period: 4 },
    ], ctx());
    expect(plays.map((p) => p.text)).toEqual([
      "Anthony Davis shooting foul",
      "Celtics Full timeout",
      "D'Angelo Russell kicked ball violation",
      "End of the 1st Quarter",
      "End of the 1st Overtime",
      "End of Game",
    ]);
  });

  it("writes the jump ball with who gained possession", () => {
    const [p] = buildNbaPlays([
      { ...base, actionNumber: 2, teamId: BOS, actionType: "jumpball", subType: "recovered", personId: 1, jumpBallWonPersonId: 3, jumpBallLostPersonId: 6, jumpBallRecoverdPersonId: 1 },
    ], ctx());
    expect(p!.text).toBe("Al Horford vs. Anthony Davis (Jayson Tatum gains possession)");
  });

  it("orders by the feed's order number and carries the score forward", () => {
    const plays = buildNbaPlays([
      { ...base, actionNumber: 101, orderNumber: 1010000, teamId: BOS, actionType: "rebound", subType: "defensive", personId: 3, scoreHome: "", scoreAway: "" },
      { ...base, actionNumber: 100, orderNumber: 1000000, teamId: BOS, actionType: "2pt", subType: "Dunk", personId: 2, shotResult: "Made", scoreHome: "12", scoreAway: "10" },
    ], ctx());
    expect(plays.map((p) => p.sequence)).toEqual([100, 101]);
    expect(plays[1]).toMatchObject({ homeScore: 12, awayScore: 10 });
  });

  it("writes replay reviews as video reviews with the result", () => {
    const plays = buildNbaPlays([
      { ...base, actionNumber: 90, teamId: LAL, actionType: "instantreplay", subType: "challenge", description: "Instant Replay: Challenge (Overturn Ruling)" },
      { ...base, actionNumber: 91, actionType: "instantreplay", subType: "request", description: "Instant Replay: Request (Support Ruling)" },
    ], ctx());
    expect(plays.map((p) => p.text)).toEqual(["Video review — call reversed (Lakers coach's challenge)", "Video review — call stands"]);
    expect(plays[0]!.playType).toBe("Video Review");
  });

  it("falls back to the league's own sentence for unknown action types", () => {
    const [p] = buildNbaPlays([{ ...base, actionNumber: 92, actionType: "stoppage", subType: "out-of-bounds", description: "Stoppage: Out-of-Bounds" }], ctx());
    expect(p!.text).toBe("Stoppage: Out-of-Bounds");
  });

  it("keeps the name but no ID for an unresolved player", () => {
    const [p] = buildNbaPlays([{ ...base, actionNumber: 95, teamId: BOS, actionType: "2pt", subType: "Layup", personId: 9, shotResult: "Made", shotDistance: 1 }], ctx());
    expect(p).toMatchObject({ athleteId: null, athleteName: "Two Way", text: "Two Way makes 1-foot layup" });
  });

  it("drops backcourt heaves' court spot like the general feed's sentinel", () => {
    const [p] = buildNbaPlays([{ ...base, actionNumber: 96, teamId: BOS, actionType: "3pt", subType: "Jump Shot", personId: 1, shotResult: "Missed", shotDistance: 60, xLegacy: 0, yLegacy: 560 }], ctx());
    expect(p!.coordX).toBeNull();
    expect(p!.coordY).toBeNull();
  });

  it("ignores actions without an action number", () => {
    expect(buildNbaPlays([{ ...base, actionType: "2pt" } as NbaAction], ctx())).toEqual([]);
  });
});
