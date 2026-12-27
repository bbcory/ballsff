import { describe, expect, it } from "vitest";
import { countTwo, keptTwo } from "./kept";
import { triedFor, triesLeft, type TwoSeen, type TwoTold, twoWord } from "./words";

const seen = (o: Partial<TwoSeen> = {}): TwoSeen => ({ pre: false, t: 5, seesMe: false, thrown: false, ...o });
describe("TWO ON TWO, the first drive's words", () => {
  it("what he has to do, before the first snap and a moment after it; and once that he is open", () => {
    const told: TwoTold = {};
    expect([twoWord(seen({ pre: true, t: 0.2 }), 1, told, 0.2), twoWord(seen({ t: 0.3 }), 1, told, 2), twoWord(seen({ t: 1.4 }), 1, told, 3)]).toEqual(["away", "away", null]);
    expect([twoWord(seen({ t: 1.6, seesMe: true }), 1, told, 4), twoWord(seen({ t: 3, seesMe: true }), 1, told, 5)]).toEqual(["open", null]);
    expect([twoWord(seen({ pre: true, t: 0.2 }), 2, told, 9), twoWord(seen({ t: 2, seesMe: true, thrown: true }), 1, {}, 9)]).toEqual([null, null]);
  });
  it("says to the one who throws what is his to do, and once that he has to step aside, never the receiver's words", () => {
    const told: TwoTold = {}, his = (o: Partial<TwoSeen>) => seen({ throws: true, seesMe: true, ...o });
    expect([twoWord(his({ pre: true, t: 0.2 }), 1, told, 0.2), twoWord(his({ t: 0.3 }), 1, told, 2), twoWord(his({ t: 1.4 }), 1, told, 3)]).toEqual(["throws", "throws", null]);
    expect([twoWord(his({ t: 1.8, rushed: true }), 1, told, 3.4), twoWord(his({ t: 3, rushed: true }), 1, told, 5), twoWord(his({ thrown: true, rushed: true }), 1, {}, 6)]).toEqual(["step", null, null]);
  });
  it("counts tries and yards in plain words", () => {
    expect([1, 2, 3, 4].map((d) => triesLeft(d, 4))).toEqual(["4 tries", "3 tries", "2 tries", "Last try"]);
    expect([triedFor(35, 24, true), triedFor(35, 35, false), triedFor(24, 26, true), triedFor(24, 24, true)]).toEqual(["11 closer", "No catch", "2 back", "No closer"]);
  });
  it("keeps touchdowns in a row and the best, and reads rubbish as nothing", () => {
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(keptTwo(s)).toEqual({ row: 0, best: 0, played: false });
    countTwo(true, s), countTwo(true, s);
    expect(countTwo(false, s)).toEqual({ row: 0, best: 2, played: true });
    for (const bad of ["{", "[]", '"x"', '{"row":-3,"best":"9"}']) (m.set("bb.park.two", bad), expect(keptTwo(s)).toMatchObject({ row: 0, best: 0 }));
  });
});
