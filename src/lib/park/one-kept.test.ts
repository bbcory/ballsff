import { describe, expect, it } from "vitest";
import type { ParkSave } from "./game/game";
import type { Store } from "./kept";
import { beginOne, endOne, keepOne, keptOne } from "./one-kept";

function store(): Store & { raw: Map<string, string> } {
  const raw = new Map<string, string>();
  return { raw, getItem: (k) => raw.get(k) ?? null, setItem: (k, v) => void raw.set(k, v), removeItem: (k) => void raw.delete(k) };
}
const at = (a: number, b: number): ParkSave => ({ v: 1, n: 900, score: [a, b], off: 0, on: [true] });

describe("ONE ON ONE at the Cage, what the phone remembers", () => {
  it("starts with no row and no game, also on a phone that keeps nothing or holds rubbish", () => {
    expect(keptOne(null)).toEqual({ row: { won: [], best: 0 }, game: null });
    const s = store();
    s.setItem("bb-park-one", "{not json");
    expect(keptOne(s)).toEqual({ row: { won: [], best: 0 }, game: null });
    s.setItem("bb-park-one", JSON.stringify({ row: { won: [[3, 7]], best: 4 }, game: null }));
    // (A "win" he lost is no row; his best stands.)
    expect(keptOne(s).row).toEqual({ won: [], best: 4 });
  });

  it("a win makes the row longer and the next man comes; a loss ends it and his best is kept", () => {
    const s = store();
    expect(beginOne(s, 11, null).game.number).toBe(1);
    expect(endOne(s, [7, 4])).toMatchObject({ lost: null, won: [[7, 4]], best: 0 });
    expect(beginOne(s, 12, null).game.number).toBe(2);
    expect(endOne(s, [7, 6]).won.length).toBe(2);
    expect(beginOne(s, 13, null).game.number).toBe(3);
    const r = endOne(s, [5, 7]);
    expect(r.lost).toEqual([5, 7]);
    expect(r.won.length).toBe(2);
    expect(keptOne(s)).toEqual({ row: { won: [], best: 2 }, game: null });
    // (A shorter row afterwards doesn't lower it.)
    beginOne(s, 14, null);
    endOne(s, [7, 0]);
    beginOne(s, 15, null);
    endOne(s, [2, 7]);
    expect(keptOne(s).row.best).toBe(2);
  });

  it("is written down as begun before anything is played: a closed app comes back to the same game, never to a new one", () => {
    const s = store();
    beginOne(s, 11, 2);
    endOne(s, [7, 3]);
    const g = beginOne(s, 21, 2).game;
    expect(g).toEqual({ number: 2, seed: 21, you: 2, save: null });
    // The app is closed at 1 to 6 and opened again, as often as he likes, with other seeds on offer.
    keepOne(s, at(1, 6));
    for (const seed of [31, 41]) {
      const again = beginOne(s, seed, 0);
      expect(again.game).toEqual({ number: 2, seed: 21, you: 2, save: { v: 1, n: 900, score: [1, 6], off: 0, on: [true] } });
      expect(again.row.won).toEqual([[7, 3]]);
    }
    // It ends as it is played: lost, and the row with it.
    expect(endOne(s, [1, 7]).next).toEqual({ won: [], best: 1 });
  });

  it("walking out is a loss and ends the row", () => {
    const s = store();
    beginOne(s, 11, null);
    endOne(s, [7, 5]);
    beginOne(s, 12, null);
    keepOne(s, at(6, 0));
    const r = endOne(s, null);
    expect(r.lost).toEqual([0, 7]);
    expect(keptOne(s)).toEqual({ row: { won: [], best: 1 }, game: null });
  });

  it("a game kept after its last basket and never closed counts as it ended", () => {
    const s = store();
    beginOne(s, 11, null);
    keepOne(s, at(7, 5));
    expect(keptOne(s)).toEqual({ row: { won: [[7, 5]], best: 0 }, game: null });
    beginOne(s, 12, null);
    keepOne(s, at(4, 8));
    expect(keptOne(s)).toEqual({ row: { won: [], best: 1 }, game: null });
  });

  it("a game for the wrong man is no game, and keeping without one keeps nothing", () => {
    const s = store();
    s.setItem("bb-park-one", JSON.stringify({ row: { won: [[7, 1]], best: 3 }, game: { number: 9, seed: 5, you: null, save: null } }));
    expect(keptOne(s)).toEqual({ row: { won: [[7, 1]], best: 3 }, game: null });
    keepOne(s, at(2, 2));
    expect(keptOne(s).game).toBeNull();
  });
});
