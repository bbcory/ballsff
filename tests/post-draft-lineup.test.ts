import { describe, expect, it } from "vitest";
import { postDraftLineup, type DraftedPlayer } from "@/lib/lineup-fill";
import { nflSlotAccepts, nflSlotBreadth } from "@/lib/nfl-slots";

const POS: Record<string, string> = {};
const P = (id: string, pos: string, projected: number, extra: Partial<DraftedPlayer> = {}): DraftedPlayer => { POS[id] = pos; return { id, projected, rank: 100, gameStatus: "pre", ...extra }; };
const slots = (list: string[]) => list.map((slot, i) => ({ id: `s${i}`, slot, playerId: null as string | null }));
const run = (sl: ReturnType<typeof slots>, roster: DraftedPlayer[], picked = new Map<string, string>()) => {
  // Start from the old behaviour: players dropped in draft order, best players on the bench.
  roster.forEach((p, i) => { if (sl[i]) sl[i]!.playerId = p.id; });
  const out = postDraftLineup(sl, roster, picked, (slot, id) => nflSlotAccepts(slot, POS[id] ?? ""), nflSlotBreadth);
  return Object.fromEntries(out.map((s) => [s.slot + ":" + s.id, s.playerId]));
};

describe("post-draft lineup", () => {
  const LINEUP = ["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "SUPERFLEX", "BN", "BN", "BN", "BN", "BN"];

  it("starts the best players, not whoever landed in a spot first", () => {
    const roster = [
      P("qb2", "QB", 11), P("rb3", "RB", 6), P("rb4", "RB", 5), P("wr4", "WR", 4), P("wr5", "WR", 3), P("te2", "TE", 4),
      P("qb1", "QB", 22), P("rb1", "RB", 17), P("rb2", "RB", 14), P("wr1", "WR", 19), P("wr2", "WR", 15), P("wr3", "WR", 12), P("te1", "TE", 10),
    ];
    const r = run(slots(LINEUP), roster);
    expect(r["QB:s0"]).toBe("qb1");
    expect([r["RB:s1"], r["RB:s2"]].sort()).toEqual(["rb1", "rb2"]);
    expect([r["WR:s3"], r["WR:s4"]].sort()).toEqual(["wr1", "wr2"]);
    expect(r["TE:s5"]).toBe("te1");
    expect(r["FLEX:s6"]).toBe("wr3");
    expect(r["SUPERFLEX:s7"]).toBe("qb2");   // second QB fills the superflex
  });

  it("sits players who are out, on bye, or drafted after their game started", () => {
    const kick = "2026-11-19T20:15:00Z";
    const roster = [
      P("qb1", "QB", 25, { injury: "OUT" }),
      P("qb2", "QB", 18, { gameStatus: "bye" }),
      P("qb3", "QB", 0, { gameStatus: "post", points: 31, kickoff: kick }),   // Thursday game, drafted after it
      P("qb4", "QB", 14),
      P("qb5", "QB", 0, { gameStatus: "post", points: 9, kickoff: kick }),    // drafted before kickoff: counts
    ];
    const picked = new Map([["qb3", "2026-11-20T15:00:00Z"], ["qb5", "2026-11-19T18:00:00Z"]]);
    const out = postDraftLineup(slots(["QB", "SUPERFLEX", "BN", "BN", "BN"]), roster, picked, (s, id) => nflSlotAccepts(s, POS[id] ?? ""), nflSlotBreadth);
    const starters = out.filter((s) => s.slot !== "BN").map((s) => s.playerId).sort();
    expect(starters).toEqual(["qb4", "qb5"]);
    expect(out.filter((s) => s.slot === "BN").map((s) => s.playerId).sort()).toEqual(["qb1", "qb2", "qb3"]);
  });

  it("uses draft rank when there are no projections yet", () => {
    const roster = [P("a", "WR", 0, { rank: 80 }), P("b", "WR", 0, { rank: 5 })];
    const out = postDraftLineup(slots(["WR", "BN"]), roster, new Map(), (s, id) => nflSlotAccepts(s, POS[id] ?? ""), nflSlotBreadth);
    expect(out[0]!.playerId).toBe("b");
  });
});
