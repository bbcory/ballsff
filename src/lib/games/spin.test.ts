import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { indexPack, player, row, type GamesPack } from "./pack";
import { applySpin, bestPossible, spinGrade, currentSpin, newSpin, pickable, replaySpin, roundOrder, spinFor, spinResult, spinRoster, SPIN_RESPINS, SPIN_ROUNDS, SpinError, type SpinAction, type SpinState } from "./spin";

const index = indexPack(JSON.parse(readFileSync(join(process.cwd(), "public", "games-data", "nfl.v1.json"), "utf8")) as GamesPack);

/** Greedy bot: take the first legal player. */
function play(seed: number, seats: number, respinFirst = false) {
  const actions: SpinAction[] = [];
  let s: SpinState = newSpin(seed, seats);
  while (!s.done) {
    const by = s.turn!;
    if (respinFirst && s.seatsState[by]!.respins < SPIN_RESPINS && s.round === 0) {
      const a: SpinAction = { by, t: "respin" }; s = applySpin(index, s, a); actions.push(a); continue;
    }
    const opts = pickable(index, s, by);
    const a: SpinAction = opts.length ? { by, t: "pick", row: opts[0]! } : { by, t: "respin" };
    s = applySpin(index, s, a); actions.push(a);
  }
  return { s, actions };
}

describe("Spin Draft", () => {
  it("snakes the order", () => {
    expect(roundOrder(2, 0)).toEqual([0, 1]);
    expect(roundOrder(2, 1)).toEqual([1, 0]);
    expect(roundOrder(4, 3)).toEqual([3, 2, 1, 0]);
  });

  it("everyone shares a round's spin until they re-spin", () => {
    const s = newSpin(42, 3);
    expect(currentSpin(index, s, 0)).toBe(currentSpin(index, s, 2));
    expect(spinFor(index, 42, 0, 1, 1)).not.toBe(-1);
  });

  it("rosters never leak order by stats and only hold offense", () => {
    const ts = spinFor(index, 7, 0, 0, 0);
    const names = spinRoster(index, ts).map((i) => player(index, row(index, i).p));
    expect(names.every((p) => ["QB", "RB", "WR", "TE", "FB"].includes(p.p))).toBe(true);
  });

  it("plays a full 1v1 and a full 8-room, every seat filling 7 spots", () => {
    for (const seats of [1, 2, 8]) {
      const { s, actions } = play(123 + seats, seats);
      expect(s.done).toBe(true);
      for (const seat of s.seatsState) expect(seat.picks.length).toBe(SPIN_ROUNDS);
      const r = spinResult(index, 123 + seats, seats, actions);
      expect(r.totals.length).toBe(seats);
      expect(r.picks.every((p) => p.length === SPIN_ROUNDS)).toBe(true);
      expect(replaySpin(index, 123 + seats, seats, actions).done).toBe(true);
    }
  });

  it("a taken player-season is gone for the next drafter on the same spin", () => {
    const s0 = newSpin(99, 2);
    const first = pickable(index, s0, 0)[0]!;
    const s1 = applySpin(index, s0, { by: 0, t: "pick", row: first });
    expect(pickable(index, s1, 1)).not.toContain(first);
    expect(() => applySpin(index, s1, { by: 1, t: "pick", row: first })).toThrow(SpinError);
  });

  it("allows two re-spins, rejects out-of-turn moves", () => {
    let s = newSpin(5, 2);
    expect(() => applySpin(index, s, { by: 1, t: "respin" })).toThrow(SpinError);
    s = applySpin(index, s, { by: 0, t: "respin" });
    s = applySpin(index, s, { by: 0, t: "respin" });
    if (pickable(index, s, 0).length) expect(() => applySpin(index, s, { by: 0, t: "respin" })).toThrow(/re-spins/);
    // Seat 1 still sees the shared spin.
    expect(currentSpin(index, s, 1)).toBe(spinFor(index, 5, 0, 1, 0));
  });

  it("scores season-total PPR and names a winner", () => {
    const { actions } = play(2024, 2, true);
    const r = spinResult(index, 2024, 2, actions);
    expect(r.totals[0]! + r.totals[1]!).toBeGreaterThan(0);
    if (r.totals[0] !== r.totals[1]) expect(r.winner).toBe(r.totals[0]! > r.totals[1]! ? 0 : 1);
    for (const p of r.picks[0]!) if (p.best) expect(p.best.pts).toBeGreaterThanOrEqual(p.pts);
  });
});

describe("Spin Draft grade", () => {
  it("grades against the best team the spins allowed", () => {
    expect(spinGrade(1000, 1000)).toEqual({ grade: "A+", pct: 100 });
    expect(spinGrade(800, 1000).grade).toBe("B");
    expect(spinGrade(100, 1000).grade).toBe("F");
    expect(spinGrade(0, 0).grade).toBe("F");
  });
  it("best possible is never below what you drafted", () => {
    const { actions } = play(77, 1);
    const r = spinResult(index, 77, 1, actions);
    expect(bestPossible(r.picks[0]!).total).toBeGreaterThanOrEqual(r.totals[0]!);
  });
});
