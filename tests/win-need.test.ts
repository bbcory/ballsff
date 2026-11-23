import { describe, expect, it } from "vitest";
import { describeLine, lastName, needLines, reachedCount, winNeed, type NeedPlayer } from "@/lib/win-need";
import { DEFAULT_SCORING } from "@/lib/league-settings";
import { scoreStatLine } from "@/lib/scoring";

const p = (id: string, o: Partial<NeedPlayer>): NeedPlayer => ({
  id, name: id, position: "WR", points: 0, projected: 10, liveProjected: 10, gameStatus: "post", ...o,
});

describe("winNeed", () => {
  it("hides before any game starts", () => {
    const a = { side: "left" as const, starters: [p("a", { gameStatus: "pre" })] };
    const b = { side: "right" as const, starters: [p("b", { gameStatus: "pre" })] };
    expect(winNeed(a, b)).toBeNull();
  });

  it("Cory's example: 130 vs 95 with Chase left needs 35.1 from Chase", () => {
    const a = { side: "left" as const, starters: [p("x", { points: 95, liveProjected: 95 }), p("Ja'Marr Chase", { gameStatus: "pre", projected: 18, liveProjected: 18 })] };
    const b = { side: "right" as const, starters: [p("y", { points: 130, liveProjected: 130 })] };
    const n = winNeed(a, b)!;
    expect(n.side).toBe("left");
    expect(n.need).toBe(35.1);
    expect(n.expected).toBe(18);
    expect(n.targetMoving).toBe(false);
    expect(n.shares).toHaveLength(1);
    expect(n.shares[0]!.finish).toBe(35.1);
  });

  it("counts the opponent's players still to play at their projection", () => {
    const a = { side: "left" as const, starters: [p("x", { points: 95 }), p("c", { gameStatus: "pre", projected: 18, liveProjected: 18 })] };
    const b = { side: "right" as const, starters: [p("y", { points: 110 }), p("m", { gameStatus: "pre", projected: 20, liveProjected: 20 })] };
    const n = winNeed(a, b)!;
    expect(n.target).toBe(130);
    expect(n.need).toBe(35.1);
    expect(n.targetMoving).toBe(true);
  });

  it("shows the opponent's need when they're the one behind", () => {
    const a = { side: "left" as const, starters: [p("x", { points: 120 })] };
    const b = { side: "right" as const, starters: [p("y", { points: 90 }), p("m", { gameStatus: "pre", projected: 20, liveProjected: 20 })] };
    expect(winNeed(a, b)!.side).toBe("right");
  });

  it("splits by remaining projection and the shares add up to the need", () => {
    const a = { side: "left" as const, starters: [p("x", { points: 60 }), p("big", { gameStatus: "pre", projected: 20, liveProjected: 20 }), p("small", { gameStatus: "pre", projected: 10, liveProjected: 10 })] };
    const b = { side: "right" as const, starters: [p("y", { points: 100 })] };
    const n = winNeed(a, b)!;
    expect(n.shares[0]!.id).toBe("big");
    expect(Math.round(n.shares.reduce((t, s) => t + s.need, 0) * 10) / 10).toBe(n.need);
    expect(n.shares[0]!.need).toBeGreaterThan(n.shares[1]!.need);
  });

  it("mid-game: what he has counts toward his finish", () => {
    const a = { side: "left" as const, starters: [p("x", { points: 90 }), p("live", { gameStatus: "in", points: 8, projected: 18, liveProjected: 16 })] };
    const b = { side: "right" as const, starters: [p("y", { points: 120 })] };
    const n = winNeed(a, b)!;
    // 120 - (90 + 8) = 22 still needed; his finish = 8 + 22.1
    expect(n.need).toBe(22.1);
    expect(n.shares[0]!.have).toBe(8);
    expect(n.shares[0]!.finish).toBe(30.1);
    expect(n.expected).toBe(8);
  });

  it("hides when the trailing side has nobody left or the week is over", () => {
    const a = { side: "left" as const, starters: [p("x", { points: 90 })] };
    const b = { side: "right" as const, starters: [p("y", { points: 120 }), p("m", { gameStatus: "pre", projected: 5, liveProjected: 5 })] };
    expect(winNeed(a, b)).toBeNull();
    const done = { side: "right" as const, starters: [p("y", { points: 120 })] };
    expect(winNeed(a, done)).toBeNull();
  });
});

describe("helpers", () => {
  it("lastName", () => {
    expect(lastName("Ja'Marr Chase")).toBe("Chase");
    expect(lastName("Marvin Harrison Jr.")).toBe("Harrison");
  });
  it("reachedCount", () => {
    expect(reachedCount([10, 36, 41.24, 20], 35.1)).toEqual({ hit: 2, games: 4, best: 41.2 });
  });
});

describe("needLines", () => {
  const games = Array.from({ length: 8 }, (_, i) => ({ rec: 7, rec_yd: 95 + i * 3, rec_td: i % 2 }));
  it("WR lines reach the target under league scoring, most likely first", () => {
    const lines = needLines("WR", 35.1, games, {}, DEFAULT_SCORING);
    expect(lines.length).toBeGreaterThanOrEqual(2);
    for (const l of lines) expect(scoreStatLine(l.stats, "WR", DEFAULT_SCORING)).toBeGreaterThanOrEqual(35.1);
    expect(lines[0]!.text).toMatch(/catches/);
    // No absurd lines.
    for (const l of lines) expect(Number(l.stats["rec_yd"])).toBeLessThanOrEqual(240);
  });
  it("never goes below what he already has", () => {
    const now = { rec: 5, rec_yd: 70, rec_td: 1 };
    const lines = needLines("WR", 35.1, games, now, DEFAULT_SCORING);
    for (const l of lines) {
      expect(Number(l.stats["rec"])).toBeGreaterThanOrEqual(5);
      expect(Number(l.stats["rec_yd"])).toBeGreaterThanOrEqual(70);
      expect(Number(l.stats["rec_td"])).toBeGreaterThanOrEqual(1);
    }
  });
  it("QB and RB lines", () => {
    const qb = needLines("QB", 30, [], {}, DEFAULT_SCORING);
    expect(qb[0]!.text).toMatch(/pass yds/);
    const rb = needLines("RB", 28, [], {}, DEFAULT_SCORING);
    expect(rb[0]!.text).toMatch(/rush yds/);
  });
  it("kickers and defenses get no lines", () => {
    expect(needLines("K", 12, [], {}, DEFAULT_SCORING)).toEqual([]);
  });
  it("describeLine", () => {
    expect(describeLine("WR", { rec: 9, rec_yd: 128, rec_td: 1 })).toBe("9 catches, 128 yds, 1 TD");
  });
});
