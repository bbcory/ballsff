/** The Cage for somebody the start is too easy for: prepared, switched off; on, a best row of ten begins the next row with the fourth man, and nobody is changed. */
import { afterEach, describe, expect, it } from "vitest";
import { beginOne, endOne, keptOne } from "../one-kept";
import { FIRST, firstOn, numberOf, oneMan, skipped, type OneRow } from "./one";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const row = (wins: number, best: number): OneRow => ({ won: Array.from({ length: wins }, () => [7, 3] as const), best });
afterEach(() => void (FIRST.on = false));

describe("the Cage's better first man", () => {
  it("is switched off, and off every row begins with the first man", () => {
    expect(FIRST.on).toBe(false);
    expect(firstOn()).toBe(false);
    for (const best of [0, 9, 10, 40]) expect(numberOf(row(0, best))).toBe(1);
    expect(numberOf(row(5, 30))).toBe(6);
  });
  it("on: under ten nothing changes; from a best of ten a row begins with the fourth man and goes on man by man", () => {
    FIRST.on = true;
    expect(numberOf(row(0, 9))).toBe(1);
    expect(skipped(row(0, 10))).toBe(3);
    expect(numberOf(row(0, 10))).toBe(4);
    expect(numberOf(row(2, 10))).toBe(6);
    // (The row he is in when he gets to ten is not touched: `best` is his best before it began.)
    expect(numberOf(row(10, 4))).toBe(11);
  });
  it("the men are who they are: the fourth man is the same man either way", () => {
    const off = oneMan(4);
    FIRST.on = true;
    expect(oneMan(numberOf(row(0, 12)))).toEqual(off);
  });
  it("on the phone: a new row after a best of ten is written down against the fourth man, and a game begun before the switch is kept", () => {
    const s = mem() as never;
    const begun = beginOne(s, 5, null);
    expect(begun.game.number).toBe(1);
    FIRST.on = true;
    // (Still his game: the switch doesn't throw away what he is in.)
    expect(keptOne(s).game?.number).toBe(1);
    endOne(s, [3, 7]);
    for (let k = 0; k < 10; k++) (beginOne(s, 10 + k, null), endOne(s, [7, 2]));
    expect(keptOne(s).row.won).toHaveLength(10);
    endOne((beginOne(s, 99, null), s), [1, 7]);
    endOne((beginOne(s, 100, null), s), [1, 7]);
    expect(keptOne(s).row.best).toBe(10);
    expect(beginOne(s, 101, null).game.number).toBe(4);
  });
});
