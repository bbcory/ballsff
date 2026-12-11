import { describe, expect, it } from "vitest";
import { planAutoSubs, subMessage, type SubSlot } from "../src/lib/auto-sub";

const now = Date.parse("2026-12-13T16:00:00Z");
const later = "2026-12-13T18:00:00Z", earlier = "2026-12-13T15:00:00Z";
const p = (id: string, position: string, projected: number, injury: string | null = null, extra: Partial<NonNullable<SubSlot["player"]>> = {}) => ({ id, name: id, position, injury, gameStatus: "pre" as const, kickoff: later, projected, ...extra });
const slot = (slotId: string, s: string, player: SubSlot["player"]): SubSlot => ({ slotId, slot: s, player });

describe("auto-sub", () => {
  it("swaps in the best healthy bench player who fits", () => {
    const moves = planAutoSubs([slot("1", "RB", p("Gibbs", "RB", 18, "O")), slot("2", "BN", p("Allen", "RB", 9)), slot("3", "BN", p("Vaki", "RB", 11)), slot("4", "BN", p("Sanders", "QB", 20))], now);
    expect(moves).toEqual([{ starterSlotId: "1", benchSlotId: "3", slot: "RB", out: { id: "Gibbs", name: "Gibbs" }, in: { id: "Vaki", name: "Vaki", projected: 11 } }]);
    expect(subMessage(moves).title).toBe("Auto-sub: Vaki in for Gibbs");
  });
  it("leaves questionable and doubtful starters alone", () => {
    expect(planAutoSubs([slot("1", "RB", p("a", "RB", 18, "Q")), slot("2", "RB", p("b", "RB", 18, "D")), slot("3", "BN", p("c", "RB", 9))], now)).toEqual([]);
  });
  it("never moves a player whose game has started, either way", () => {
    expect(planAutoSubs([slot("1", "RB", p("a", "RB", 18, "O", { kickoff: earlier })), slot("2", "BN", p("c", "RB", 9))], now)).toEqual([]);
    expect(planAutoSubs([slot("1", "RB", p("a", "RB", 18, "O")), slot("2", "BN", p("c", "RB", 9, null, { gameStatus: "in" }))], now)).toEqual([]);
  });
  it("skips hurt, bye and zero-projection bench players, and uses each bench player once", () => {
    const moves = planAutoSubs([
      slot("1", "WR", p("a", "WR", 15, "IR")), slot("2", "FLEX", p("b", "RB", 12, "OUT")),
      slot("3", "BN", p("hurt", "WR", 14, "D")), slot("4", "BN", p("bye", "WR", 0, null, { gameStatus: "bye" })), slot("5", "BN", p("ok", "WR", 8)),
    ], now);
    expect(moves.map((m) => [m.slot, m.in.id])).toEqual([["WR", "ok"]]);
  });
  it("a flex spot takes any position that fits", () => {
    const moves = planAutoSubs([slot("1", "FLEX", p("a", "RB", 12, "O")), slot("2", "BN", p("te", "TE", 7)), slot("3", "BN", p("qb", "QB", 22))], now);
    expect(moves[0]!.in.id).toBe("te");
  });
});
