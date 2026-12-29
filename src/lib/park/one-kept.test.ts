import { describe, expect, it } from "vitest";
import type { ParkSave } from "./game/game";
import type { Store } from "./kept";
import { backOne, beginOne, endOne, keepOne, keptOne, PLAYS } from "./one-kept";

function store(): Store & { raw: Map<string, string> } {
  const raw = new Map<string, string>();
  return { raw, getItem: (k) => raw.get(k) ?? null, setItem: (k, v) => void raw.set(k, v), removeItem: (k) => void raw.delete(k) };
}
const at = (a: number, b: number): ParkSave => ({ v: 1, n: 900, score: [a, b], off: 0, on: [true] });

describe("ONE ON ONE at the Cage, what the phone remembers", () => {
  it("starts with no row and no game, also on a phone that keeps nothing or holds rubbish", () => {
    expect(keptOne(null)).toMatchObject({ row: { won: [], best: 0 }, game: null });
    const s = store();
    s.setItem("bb-park-one", "{not json");
    expect(keptOne(s)).toMatchObject({ row: { won: [], best: 0 }, game: null });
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
    expect(keptOne(s)).toMatchObject({ row: { won: [], best: 2 }, game: null });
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
    expect(g).toMatchObject({ number: 2, seed: 21, you: 2, save: null });
    // The app is closed at 1 to 6 and opened again, as often as he likes, with other seeds on offer.
    keepOne(s, at(1, 6));
    for (const seed of [31, 41]) {
      const again = beginOne(s, seed, 0);
      expect(again.game).toMatchObject({ number: 2, seed: 21, you: 2, save: { v: 1, n: 900, score: [1, 6], off: 0, on: [true] } });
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
    expect(keptOne(s)).toMatchObject({ row: { won: [], best: 1 }, game: null });
  });

  it("a game kept after its last basket and never closed counts as it ended", () => {
    const s = store();
    beginOne(s, 11, null);
    keepOne(s, at(7, 5));
    expect(keptOne(s)).toMatchObject({ row: { won: [[7, 5]], best: 0 }, game: null });
    beginOne(s, 12, null);
    keepOne(s, at(4, 8));
    expect(keptOne(s)).toMatchObject({ row: { won: [], best: 1 }, game: null });
  });

  it("a game for the wrong man is no game, and keeping without one keeps nothing", () => {
    const s = store();
    s.setItem("bb-park-one", JSON.stringify({ row: { won: [[7, 1]], best: 3 }, game: { number: 9, seed: 5, you: null, save: null } }));
    expect(keptOne(s)).toMatchObject({ row: { won: [[7, 1]], best: 3 }, game: null });
    keepOne(s, at(2, 2));
    expect(keptOne(s).game).toBeNull();
  });

  it("RUN IT BACK: once in a row, after a loss by play, the same man from 0; won, the row goes on", () => {
    const s = store();
    beginOne(s, 1, null);
    endOne(s, [7, 2]);
    beginOne(s, 2, null);
    endOne(s, [7, 5]);
    beginOne(s, 3, 4);
    const lost = endOne(s, [6, 8]);
    expect(lost).toMatchObject({ lost: [6, 8], back: true });
    // (Until he chooses, the row is over as always.)
    expect(keptOne(s)).toMatchObject({ row: { won: [], best: 2 }, game: null, used: false });
    const b = backOne(s, 33, 4);
    expect(b?.game).toMatchObject({ number: 3, seed: 33, you: 4, save: null });
    expect(b?.row.won.length).toBe(2);
    // (It is a game like any other: cut off, it goes on, and is still the one run back.)
    keepOne(s, at(4, 2));
    expect(beginOne(s, 99, null).game).toMatchObject({ number: 3, seed: 33, save: { score: [4, 2] } });
    expect(endOne(s, [7, 2])).toMatchObject({ lost: null, back: false });
    expect(keptOne(s)).toMatchObject({ row: { won: [[7, 2], [7, 5], [7, 2]], best: 2 }, used: true });
    // (The next loss in this row ends it, with nothing to run back; the row after it has its own.)
    expect(beginOne(s, 5, null).game.number).toBe(4);
    expect(endOne(s, [0, 7])).toMatchObject({ back: false });
    expect(backOne(s, 6, null)).toBeNull();
    expect(keptOne(s)).toMatchObject({ row: { won: [], best: 3 }, used: false, offer: null });
    beginOne(s, 7, null);
    endOne(s, [7, 0]);
    beginOne(s, 8, null);
    expect(endOne(s, [3, 7]).back).toBe(true);
  });

  it("RUN IT BACK lost is the end; none for walking out, for the first man, or once another game has opened", () => {
    const s = store();
    beginOne(s, 1, null);
    // (Against the first man "Again" is the same thing.)
    expect(endOne(s, [2, 7]).back).toBe(false);
    expect(backOne(s, 2, null)).toBeNull();
    beginOne(s, 3, null);
    endOne(s, [7, 1]);
    beginOne(s, 4, null);
    expect(endOne(s, null).back).toBe(false);
    expect(backOne(s, 5, null)).toBeNull();
    beginOne(s, 6, null);
    endOne(s, [7, 1]);
    beginOne(s, 7, null);
    expect(endOne(s, [1, 7]).back).toBe(true);
    // (He took "Again" instead: the first man, and the offer is gone.)
    expect(beginOne(s, 8, null).game.number).toBe(1);
    expect(backOne(s, 9, null)).toBeNull();
    endOne(s, [7, 3]);
    beginOne(s, 10, null);
    expect(endOne(s, [5, 7]).back).toBe(true);
    expect(backOne(s, 11, null)?.game.number).toBe(2);
    expect(endOne(s, [6, 8])).toMatchObject({ lost: [6, 8], back: false, won: [[7, 3]] });
    expect(keptOne(s)).toMatchObject({ row: { won: [], best: 1 }, game: null, used: false, offer: null });
  });

  it("an old save has not used it, and a made-up offer is none", () => {
    const s = store();
    s.setItem("bb-park-one", JSON.stringify({ row: { won: [[7, 1]], best: 1 }, game: null }));
    expect(keptOne(s)).toMatchObject({ used: false, offer: null });
    s.setItem("bb-park-one", JSON.stringify({ row: { won: [[7, 1]], best: 1 }, game: null, offer: [[7, 0]] }));
    // (A row that is still going has nothing to run back.)
    expect(backOne(s, 1, null)).toBeNull();
    s.setItem("bb-park-one", JSON.stringify({ row: { won: [], best: 1 }, game: null, offer: [[2, 7]] }));
    expect(backOne(s, 1, null)).toBeNull();
  });

  it("a game cut off under an older way of playing starts anew against the same man, and the row is kept", () => {
    const s = store();
    const old = { row: { won: [[7, 1], [7, 5]], best: 2 }, game: { number: 3, seed: 44, you: 1, save: at(5, 6) } };
    s.setItem("bb-park-one", JSON.stringify(old));
    expect(keptOne(s)).toMatchObject({ row: { won: [[7, 1], [7, 5]] }, game: { number: 3, seed: 44, you: 1, save: null, plays: PLAYS } });
    // (Begun now, it goes on from its last basket as always.)
    const g = beginOne(s, 9, null).game;
    expect(g).toMatchObject({ number: 3, seed: 44, save: null });
    keepOne(s, at(2, 1));
    expect(keptOne(s).game).toMatchObject({ save: { score: [2, 1] }, plays: PLAYS });
    // (The court's rules of before, Cory's check after every score not yet in them: the same, whatever number it was begun under.)
    for (const plays of [1, 2, 3, PLAYS - 1]) {
      s.setItem("bb-park-one", JSON.stringify({ ...old, game: { ...old.game, plays } }));
      expect(keptOne(s)).toMatchObject({ row: { won: [[7, 1], [7, 5]], best: 2 }, game: { number: 3, seed: 44, save: null, plays: PLAYS } });
    }
    expect(PLAYS).toBe(5);
    s.setItem("bb-park-one", JSON.stringify({ ...old, game: { ...old.game, plays: PLAYS } }));
    expect(keptOne(s).game).toMatchObject({ save: { score: [5, 6] }, plays: PLAYS });
    // (Finished under the older way and never closed: it still counts as it ended.)
    s.setItem("bb-park-one", JSON.stringify({ ...old, game: { ...old.game, save: at(7, 3) } }));
    expect(keptOne(s)).toMatchObject({ row: { won: [[7, 1], [7, 5], [7, 3]] }, game: null });
  });
});
