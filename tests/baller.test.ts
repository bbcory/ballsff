import { describe, expect, it } from "vitest";
import { greetingLine, checkAnswer, contextText, costMicros, crossedAlerts, isCloseCall, suggestQuestions, underCap, usageLeft, type BallerContext, type CtxPlayer } from "../src/lib/baller";

const pl = (id: string, name: string, pos: string, slot: string, proj: number, extra: Partial<CtxPlayer> = {}): CtxPlayer =>
  ({ id, name, pos, team: "XX", slot, slotId: `s-${id}`, proj, injury: "", opp: "vs YY", game: "pre", ...extra });

const ctx = (roster: CtxPlayer[], over: Partial<BallerContext> = {}): BallerContext => ({
  sport: "nfl", league: "Main", leagueId: "L", teamId: "T", team: "Mine", week: 10, scoring: "Half PPR",
  roster, opponent: { team: "Marcus", starters: [] },
  matchup: { mine: 0, theirs: 0, myProj: 118, theirProj: 115, winPct: 54 },
  rival: null, standing: null, freeAgents: [],
  slotRules: { FLEX: ["RB", "WR", "TE"] }, ...over,
});

describe("limits and cost", () => {
  it("prices calls and keeps the cap", () => {
    expect(costMicros("quick", { input_tokens: 8000, output_tokens: 600 })).toBe(1100);
    expect(costMicros("deep", { input_tokens: 25000, output_tokens: 2000 })).toBe(70000);
    expect(underCap(89_000_000, "quick")).toBe(true);
    expect(underCap(89_900_000, "deep")).toBe(false);
    expect(crossedAlerts(59_000_000, 61_000_000, 0)).toEqual([60]);
    expect(crossedAlerts(59_000_000, 81_000_000, 60)).toEqual([80]);
  });
  it("shows the counter only when low, never for admins", () => {
    expect(usageLeft({ quick: 2, deep: 0 }, false)).toEqual({ quick: 8, deep: 2, low: false });
    expect(usageLeft({ quick: 8, deep: 0 }, false).low).toBe(true);
    expect(usageLeft({ quick: 50, deep: 50 }, true)).toEqual({ quick: null, deep: null, low: false });
  });
});

describe("suggested questions", () => {
  it("never offers an obvious start/sit", () => {
    const chase = pl("c", "Ja'Marr Chase", "WR", "WR", 18.4);
    const pittman = pl("p", "Michael Pittman", "WR", "BN", 9.1);
    expect(isCloseCall(chase, pittman)).toBe(false);
    const qs = suggestQuestions(ctx([chase, pittman]));
    expect(qs.some((q) => q.text.includes("Pittman"))).toBe(false);
  });
  it("offers a real close call at the slot the bench player fits", () => {
    const puka = pl("a", "Puka Nacua", "WR", "BN", 15.8);
    const ladd = pl("b", "Ladd McConkey", "WR", "FLEX", 14.6);
    const qs = suggestQuestions(ctx([puka, ladd]));
    expect(qs[0]).toEqual({ kind: "start_sit", text: "Ladd McConkey or Puka Nacua at FLEX?" });
  });
  it("skips players already playing and flags a ruled-out starter first", () => {
    const hurt = pl("h", "Hurt Guy", "RB", "RB", 0, { injury: "Out" });
    const live = pl("l", "Live Guy", "RB", "BN", 12, { game: "in" });
    const qs = suggestQuestions(ctx([hurt, live]));
    expect(qs[0]!.kind).toBe("injury");
    expect(qs.some((q) => q.kind === "start_sit")).toBe(false);
  });
  it("suggests a pickup only when it clearly beats a starter", () => {
    const te = pl("t", "Weak TE", "TE", "TE", 6);
    const fa = pl("f", "Hot TE", "TE", "", 9.5);
    const meh = pl("m", "Meh TE", "TE", "", 7);
    expect(suggestQuestions(ctx([te], { freeAgents: [fa] })).some((q) => q.text.includes("Hot TE"))).toBe(true);
    expect(suggestQuestions(ctx([te], { freeAgents: [meh] })).some((q) => q.kind === "waiver")).toBe(false);
  });
});

describe("checking the model's answer", () => {
  const puka = pl("a", "Puka Nacua", "WR", "BN", 15.8);
  const ladd = pl("b", "Ladd McConkey", "WR", "FLEX", 12.1);
  const qb = pl("q", "Some QB", "QB", "QB", 20);
  const c = ctx([puka, ladd, qb]);
  it("keeps only real players and a legal swap", () => {
    const a = checkAnswer({ verdict: "Start Puka.", confidence: "solid", reasons: ["Targets."], player_ids: ["a", "b", "zzz"], action: { type: "swap", start_id: "a", bench_id: "b" } }, c);
    expect(a.playerIds).toEqual(["a", "b"]);
    expect(a.action).toEqual({ type: "swap", startId: "a", benchId: "b", slot: "FLEX", label: "Put Puka Nacua at FLEX?" });
  });
  it("drops swaps that break the lineup rules", () => {
    expect(checkAnswer({ verdict: "x", reasons: [], player_ids: [], action: { type: "swap", start_id: "a", bench_id: "q" } }, c).action).toBeNull();
    const started = ctx([{ ...puka, game: "in" }, ladd]);
    expect(checkAnswer({ verdict: "x", reasons: [], player_ids: [], action: { type: "swap", start_id: "a", bench_id: "b" } }, started).action).toBeNull();
  });
  it("strips betting language", () => {
    const a = checkAnswer({ verdict: "Take the over", reasons: ["The spread favors KC", "He's seen 29% of targets"], player_ids: [] }, c);
    expect(a.reasons).toEqual(["He's seen 29% of targets"]);
    expect(a.verdict).toBe("");
  });
  it("puts ids in the context text", () => {
    expect(contextText(c)).toContain("a | Puka Nacua | WR XX | BN | proj 15.8");
  });
});

describe("greetingLine", () => {
  it("reads the matchup plainly", () => {
    expect(greetingLine(ctx([]))).toBe("You're projected 118.0–115.0 against Marcus. Close one.");
    expect(greetingLine(ctx([], { matchup: null }))).toBe("Ask me anything about your team.");
  });
});
