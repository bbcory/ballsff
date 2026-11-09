import { describe, expect, it } from "vitest";
import { bracketGames, bracketTemplate, championPick, cleanPicks, mergeResults, pickableCount, rankEntries, resultsFromFeed, scoreBracket, scorePickem, structureReady, type BracketStructure } from "../src/lib/brackets";

const team = (code: string, seed: number) => ({ code, name: code, logo: "", seed });
function fill(s: BracketStructure, prefix: (r: number) => string) {
  s.regions.forEach((r, ri) => { r.slots = r.slots.map((_, i) => (r.seeds?.[i] ? team(`${prefix(ri)}${r.seeds[i]}`, r.seeds[i]!) : null)); });
  return s;
}

describe("templates", () => {
  it("counts the games you pick", () => {
    expect(pickableCount(fill(bracketTemplate("nfl"), (r) => (r ? "N" : "A")))).toBe(13);
    expect(pickableCount(fill(bracketTemplate("ncaam"), (r) => "ESWM"[r]!))).toBe(63);
    expect(pickableCount(fill(bracketTemplate("ncaaf"), () => "C"))).toBe(11);
    expect(pickableCount(fill(bracketTemplate("mlb"), (r) => (r ? "N" : "A")))).toBe(11);
    expect(structureReady(bracketTemplate("nba"))).toBe(false);
    expect(structureReady(fill(bracketTemplate("nba"), (r) => (r ? "W" : "E")))).toBe(true);
  });
  it("CFP: top four seeds play the first-round winners", () => {
    const s = fill(bracketTemplate("ncaaf"), () => "C");
    const picks = { "r0-0-1": "C8", "r0-0-3": "C12", "r0-0-5": "C10", "r0-0-7": "C6" };
    const qf = bracketGames(s, picks).filter((g) => g.round === 1).map((g) => [g.a?.code, g.b?.code]);
    expect(qf).toEqual([["C1", "C8"], ["C4", "C12"], ["C2", "C10"], ["C3", "C6"]]);
  });
});

describe("NFL reseeding", () => {
  const s = fill(bracketTemplate("nfl"), (r) => (r ? "N" : "A"));
  it("1 seed plays the lowest seed left", () => {
    const picks = { "r0-0-1": "A5", "r0-0-2": "A6", "r0-0-3": "A2" };
    const div = bracketGames(s, picks).filter((g) => g.round === 1 && g.region === 0).map((g) => [g.a?.code, g.b?.code]);
    expect(div).toEqual([["A1", "A6"], ["A2", "A5"]]);
  });
  it("changing an earlier pick drops picks that no longer fit", () => {
    const picks = { "r0-0-1": "A5", "r0-0-2": "A6", "r0-0-3": "A2", "r1-0-0": "A6" };
    expect(cleanPicks(s, picks)["r1-0-0"]).toBe("A6");
    expect(cleanPicks(s, { ...picks, "r0-0-2": "A3" })["r1-0-0"]).toBeUndefined();
  });
});

describe("scoring", () => {
  const s = fill(bracketTemplate("nba"), (r) => (r ? "W" : "E"));
  const picks: Record<string, string> = {};
  // Pick every higher seed to win.
  for (let pass = 0; pass < 4; pass++) for (const g of bracketGames(s, picks)) if (!g.pick && g.a && g.b) picks[g.key] = (g.a.seed ?? 9) < (g.b.seed ?? 9) ? g.a.code : g.b.code;
  it("fills a full chalk bracket", () => {
    expect(Object.keys(picks).length).toBe(15);
    expect(championPick(s, picks)).toBe("W1"); // equal seeds: the West side, as picked
  });
  it("scores right, wrong and still alive", () => {
    const results = { won: { "0": ["E1", "E4", "E3", "E7"] }, out: { E8: 0, E5: 0, E6: 0, E2: 0 } };
    const sc = scoreBracket(s, picks, results);
    expect(sc.correct).toBe(3);
    expect(sc.wrong).toBe(2); // E2 lost in round 1, so the round-2 pick of E2 is dead too
    expect(sc.score).toBe(30);
    expect(sc.accuracy).toBeCloseTo(0.6);
    expect(sc.maxPossible).toBeLessThan(10 * 8 + 20 * 4 + 40 * 2 + 80);
  });
  it("reads results from the postseason feed (series need 4 wins)", () => {
    const game = (h: string, a: string, hw: boolean) => ({ status: "post" as const, home: { code: h, winner: hw }, away: { code: a, winner: !hw } });
    const feed = [
      { name: "Play-In", matchups: [{ games: [game("E7", "E9", true)] }] },
      { name: "1st Round", matchups: [{ games: [game("E1", "E8", true), game("E1", "E8", true), game("E1", "E8", true), game("E1", "E8", true)] }, { games: [game("E2", "E7", true), game("E2", "E7", false)] }] },
    ];
    const r = resultsFromFeed(s, feed);
    expect(r.won["0"]).toEqual(["E1"]);
    expect(r.out["E8"]).toBe(0);
    expect(r.out["E7"]).toBeUndefined();
    const m = mergeResults(r, { won: { "0": ["E4"] }, out: { E5: 0 } });
    expect(m.won["0"]).toEqual(["E1", "E4"]);
  });
  it("ranks by points, then accuracy, then tiebreak", () => {
    const rows = [
      { id: "a", score: 30, correct: 3, decided: 5, tiebreak: 200, submittedAt: "2027-01-01" },
      { id: "b", score: 30, correct: 3, decided: 4, tiebreak: 220, submittedAt: "2027-01-02" },
      { id: "c", score: 40, correct: 2, decided: 6, tiebreak: null, submittedAt: "2027-01-03" },
    ];
    expect(rankEntries(rows, null).map((r) => [r.id, r.rank])).toEqual([["c", 1], ["b", 2], ["a", 3]]);
  });
  it("pick'em", () => {
    const pk = { games: [{ id: "1", name: "Rose", date: "", home: team("A", 0), away: team("B", 0) }, { id: "2", name: "Sugar", date: "", home: team("C", 0), away: team("D", 0) }] };
    const sc = scorePickem(pk, { "1": "A", "2": "C" }, { won: {}, out: {}, games: { "1": "A" } });
    expect([sc.correct, sc.decided, sc.maxPossible]).toEqual([1, 1, 2]);
  });
});
