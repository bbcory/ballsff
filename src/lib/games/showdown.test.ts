import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { indexPack, type GamesPack, type PackIndex } from "./pack";
import { GAME_SPORTS } from "./sports";
import { SHOWDOWN_HAND, SHOWDOWN_WINS, ShowdownError, autoMove, callable, cardValue, dealShowdown, replayShowdown, showdownResult, showdownStats, type ShowdownAction } from "./showdown";

if (typeof (vi as { setConfig?: unknown }).setConfig === "function") vi.setConfig({ testTimeout: 180_000 });

const load = (sport: string): PackIndex => indexPack(JSON.parse(readFileSync(join(process.cwd(), "public", "games-data", `${sport}.v1.json`), "utf8")) as GamesPack);
const nba = load("nba");

/** Play a whole match with the auto mover. */
function playOut(index: PackIndex, seed: number) {
  const actions: ShowdownAction[] = [];
  let s = replayShowdown(index, seed, actions);
  while (!s.done) {
    const a = autoMove(index, s);
    if (!a) throw new Error("stuck");
    actions.push(a);
    s = replayShowdown(index, seed, actions);
  }
  return { s, actions };
}

describe("Stat Showdown", () => {
  it("deals five cards each, the same every time for a seed, with no player twice", () => {
    const a = dealShowdown(nba, 1234);
    const b = dealShowdown(nba, 1234);
    expect(a).toEqual(b);
    expect(a[0]).toHaveLength(SHOWDOWN_HAND);
    expect(a[1]).toHaveLength(SHOWDOWN_HAND);
    expect(new Set([...a[0], ...a[1]].map((c) => c.p)).size).toBe(SHOWDOWN_HAND * 2);
    expect(dealShowdown(nba, 99)).not.toEqual(a);
  });

  it("every dealt card can be called on at least one stat", () => {
    const s = replayShowdown(nba, 7, []);
    for (const seat of [0, 1]) for (let c = 0; c < SHOWDOWN_HAND; c++) expect(callable(nba, s, seat, c).length).toBeGreaterThan(0);
  });

  it("higher number takes the round and both cards are spent", () => {
    const s0 = replayShowdown(nba, 7, []);
    const stat = callable(nba, s0, 0, 0)[0]!;
    const s1 = replayShowdown(nba, 7, [{ by: 0, t: "call", card: 0, stat }]);
    expect(s1.turn).toBe(1);
    expect(s1.pending).toEqual({ by: 0, card: 0, stat });
    const s2 = replayShowdown(nba, 7, [{ by: 0, t: "call", card: 0, stat }, { by: 1, t: "answer", card: 2 }]);
    const r = s2.rounds[0]!;
    const v0 = cardValue(nba, s2.hands[0][0]!, stat) ?? -Infinity;
    const v1 = cardValue(nba, s2.hands[1][2]!, stat) ?? -Infinity;
    expect(r.winner).toBe(v0 === v1 ? null : v0 > v1 ? 0 : 1);
    expect(s2.used).toEqual([[0], [2]]);
    expect(s2.called).toEqual([stat]);
    // The second round is called by the other seat.
    expect(s2.turn).toBe(1);
  });

  it("refuses moves out of turn, spent cards, repeated stats and stats a card has no number in", () => {
    const s0 = replayShowdown(nba, 7, []);
    const stat = callable(nba, s0, 0, 0)[0]!;
    expect(() => replayShowdown(nba, 7, [{ by: 1, t: "call", card: 0, stat }])).toThrow(ShowdownError);
    expect(() => replayShowdown(nba, 7, [{ by: 0, t: "answer", card: 0 }])).toThrow(ShowdownError);
    expect(() => replayShowdown(nba, 7, [{ by: 0, t: "call", card: 0, stat: "nope" }])).toThrow(ShowdownError);
    const two: ShowdownAction[] = [{ by: 0, t: "call", card: 0, stat }, { by: 1, t: "answer", card: 2 }];
    expect(() => replayShowdown(nba, 7, [...two, { by: 1, t: "call", card: 2, stat: showdownStats(nba).find((x) => x !== stat)! }])).toThrow(/still hold/);
    const s2 = replayShowdown(nba, 7, two);
    const canRepeat = cardValue(nba, s2.hands[1][0]!, stat) !== null;
    if (canRepeat) expect(() => replayShowdown(nba, 7, [...two, { by: 1, t: "call", card: 0, stat }])).toThrow(/already called/);
  });

  it("a full match ends at three round wins or five rounds, in every sport", () => {
    for (const sport of GAME_SPORTS) {
      const index = sport === "nba" ? nba : load(sport);
      for (const seed of [1, 2, 3]) {
        const { s, actions } = playOut(index, seed);
        expect(s.done).toBe(true);
        expect(s.rounds.length).toBeLessThanOrEqual(SHOWDOWN_HAND);
        expect(Math.max(...s.wins) === SHOWDOWN_WINS || s.rounds.length === SHOWDOWN_HAND).toBe(true);
        const res = showdownResult(s);
        expect(res.winner).toBe(s.wins[0] === s.wins[1] ? null : s.wins[0] > s.wins[1] ? 0 : 1);
        expect(() => replayShowdown(index, seed, [...actions, actions[0]!])).toThrow(/over/);
      }
    }
  });
});
