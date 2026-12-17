import { describe, expect, it } from "vitest";

import type { LabPlayer } from "../src/lib/lab";
import type { LabIntel } from "../src/lib/lab-boards";
import { callProblem, cleanTag, isActive, isRelevant, postPool } from "../src/lib/post-agent-sense";

const P = (o: Partial<LabPlayer> & { id: string }): LabPlayer => ({ name: o.id, team: "CIN", pos: "WR", ppg: 12, games: 12, injury: "", posRank: 20, value: 50, week: 12, ...o } as unknown as LabPlayer);
const intelWith = (rows: Record<string, Array<[number, number]>>, lastWeek = 14): LabIntel =>
  ({ lastWeek, usage: Object.fromEntries(Object.entries(rows).map(([id, ws]) => [id, ws.map(([w, ppr]) => ({ w, ppr }))])) } as unknown as LabIntel);

describe("Post Agent fantasy sense", () => {
  it("any injury tag keeps a player out", () => {
    for (const t of ["", "healthy", "Active"]) expect(cleanTag(t), t).toBe(true);
    for (const t of ["Questionable", "Q", "Out", "IR", "Doubtful", "PUP", "Suspended"]) expect(cleanTag(t), t).toBe(false);
  });

  it("a player on IR whose tag never arrived is caught by not playing", () => {
    const intel = intelWith({ hurt: [[4, 12], [5, 14], [6, 3]], bye: [[12, 10], [13, 11]], ok: [[13, 9], [14, 15]] });
    expect(isActive(P({ id: "hurt" }), intel)).toBe(false); // last game week 6, now week 14
    expect(isActive(P({ id: "bye" }), intel)).toBe(true); // bye in week 14
    expect(isActive(P({ id: "ok" }), intel)).toBe(true);
    expect(postPool([P({ id: "hurt" }), P({ id: "ok" }), P({ id: "ok2", injury: "Questionable" })], intelWith({ ok: [[14, 9]], ok2: [[14, 20]], hurt: [[6, 3]] })).map((p) => p.id)).toEqual(["ok"]);
  });

  it("the Dec 17 'breakout' (6.3 a game, 4.3 over his last 3) is refused; a real one passes", () => {
    const intel = intelWith({ treadwell: [[11, 9], [12, 5], [13, 4], [14, 4]], real: [[9, 6], [10, 7], [12, 14], [13, 16], [14, 15]] });
    expect(callProblem("breakout", P({ id: "treadwell", ppg: 6.3, posRank: 63 }), intel)).not.toBeNull();
    expect(callProblem("breakout", P({ id: "real", ppg: 11.6, posRank: 30 }), intel)).toBeNull();
  });

  it("buy-low needs a real starter, sell-high needs current production", () => {
    const intel = intelWith({ star: [[12, 6], [13, 7], [14, 8]], scrub: [[12, 2], [13, 3], [14, 4]], hot: [[12, 22], [13, 25], [14, 21]] });
    expect(callProblem("buy_low", P({ id: "star", ppg: 15, posRank: 12 }), intel)).toBeNull();
    expect(callProblem("buy_low", P({ id: "scrub", ppg: 5, posRank: 80 }), intel)).not.toBeNull();
    expect(callProblem("sell_high", P({ id: "hot", ppg: 16, posRank: 10 }), intel)).toBeNull();
    expect(callProblem("sell_high", P({ id: "scrub", ppg: 5, posRank: 80 }), intel)).not.toBeNull();
  });

  it("relevance: startable rank or starter production", () => {
    const intel = intelWith({ gould: [[12, 5], [13, 8], [14, 6]], hock: [[12, 12], [13, 11], [14, 13]] });
    expect(isRelevant(P({ id: "gould", ppg: 6.5, posRank: 45 + 30 }), intel)).toBe(false);
    expect(isRelevant(P({ id: "hock", pos: "TE", ppg: 12.2, posRank: 7 }), intel)).toBe(true);
  });
});

describe("sit lists", () => {
  it("never tell people to sit an every-week starter", async () => {
    const { isElite } = await import("../src/lib/post-agent-sense");
    expect(isElite({ pos: "RB", posRank: 3 } as never)).toBe(true);
    expect(isElite({ pos: "QB", posRank: 14 } as never)).toBe(false);
  });
});
