import { describe, expect, it } from "vitest";
import { draftTeamAnalysis, matchupAnalysis, matchupRecap, tradeOverallAnalysis, tradeSideAnalysis, weeklyRecapSummary } from "./fantasy-narrative";
import type { LineupImpact, TradePlayerValue } from "./trade-value";

const player = (name: string, position: string, role: TradePlayerValue["role"], vor = 20): TradePlayerValue => ({
  id: name,
  name,
  position,
  nflTeam: "BB",
  headshot: null,
  injury: "",
  ros: 100,
  replacement: 70,
  vor,
  market: vor,
  marketRaw: vor,
  marketRank: 1,
  legacy: vor,
  boardRank: 1,
  role,
  offMarket: false,
  playoffShare: 0,
});

const impact = (deltaPerWeek: number): LineupImpact => ({
  teamId: "team",
  teamName: "Northside",
  beforePerWeek: 100,
  afterPerWeek: 100 + deltaPerWeek,
  deltaPerWeek,
  beforeRos: 900,
  afterRos: 900 + deltaPerWeek * 9,
  groups: [],
  rosterBefore: 15,
  rosterAfter: 15,
  rosterLimit: 15,
  starterGain: deltaPerWeek,
  depthLoss: 0,
  warning: "",
});

describe("fantasy narratives", () => {
  it("leads trade analysis with the lineup consequence", () => {
    const copy = tradeSideAnalysis({
      teamName: "Northside",
      receives: [player("Hall", "RB", "starter")],
      gives: [player("Reed", "WR", "insurance")],
      impact: impact(3.2),
      verdict: "Slight edge",
      winsValue: true,
      playoffWeighted: false,
    });
    expect(copy).toContain("improves its projected starting lineup by 3.2 points per week");
    expect(copy).toContain("gets the better end");
    expect(copy).not.toContain("engine");
  });

  it("writes a deal-specific overall trade read", () => {
    const copy = tradeOverallAnalysis({
      teamA: "Northside",
      teamB: "South End",
      sentByA: [player("Reed", "WR", "insurance", 12)],
      sentByB: [player("Hall", "RB", "starter", 24)],
      impactA: impact(3.2),
      impactB: impact(-2.1),
      verdict: "Clear win",
      favors: "a",
      valueShare: { a: 67, b: 33 },
    });
    expect(copy).toContain("Northside owns 67%");
    expect(copy).toContain("Hall");
    expect(copy).toContain("3.2 projected starter points");
  });

  it("distinguishes an even consolidation trade from a generic fair verdict", () => {
    const copy = tradeOverallAnalysis({
      teamA: "Northside",
      teamB: "South End",
      sentByA: [player("Hall", "RB", "starter", 24)],
      sentByB: [player("Reed", "WR", "flex", 12), player("Moss", "RB", "insurance", 12)],
      impactA: impact(0.2),
      impactB: impact(0.1),
      verdict: "Fair",
      favors: null,
      valueShare: { a: 50, b: 50 },
    });
    expect(copy).toContain("different aims");
    expect(copy).toContain("consolidates");
    expect(copy).toContain("roster options");
  });

  it("is direct about a weak draft without inventing facts", () => {
    const reach = { name: "Early Pick", position: "WR", round: 2, role: "starter" as const, steal: -8 };
    const copy = draftTeamAnalysis({ score: 62, picks: [reach], bestPick: reach, reach });
    expect(copy).toContain("did not leave much margin for error");
    expect(copy).toContain("clearest reach");
  });

  it("labels a thin matchup sample honestly", () => {
    const copy = matchupAnalysis({
      team: "CHI",
      position: "WR",
      rank: 24,
      vsAverage: 3.8,
      recentScore: 18,
      seasonScore: 15,
      confidence: "low",
      currentGames: 2,
    });
    expect(copy).toContain("3.8 more fantasy points than expectation");
    expect(copy).toContain("Confidence is low");
  });

  it("adds player context to a matchup result", () => {
    const copy = matchupRecap({
      winner: "Northside",
      loser: "South End",
      margin: 4.2,
      upset: true,
      winnerTop: { name: "Hall", points: 28.4 },
      winnerActual: 121,
      winnerProjected: 110,
    });
    expect(copy).toContain("flipped the projection");
    expect(copy).toContain("Hall set the pace");
  });

  it("connects the weekly leader to the playoff picture", () => {
    const copy = weeklyRecapSummary({
      week: 8,
      topTeam: "Northside",
      topScore: 130,
      topProjection: 121,
      closest: "South End survived by 1.2.",
      leader: { name: "Downtown", record: "7-1" },
      playoffBubble: { name: "Uptown", seed: 6 },
    });
    expect(copy).toContain("beat its projection by 9");
    expect(copy).toContain("final playoff place");
  });
});