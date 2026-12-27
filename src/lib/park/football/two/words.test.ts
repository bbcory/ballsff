import { describe, expect, it } from "vitest";
import { countTwo, keptTwo } from "./kept";
import { nothingTold, triedFor, triesLeft, type TwoSeen, TWO_SAYS, twoWord } from "./words";

const seen = (o: Partial<TwoSeen> = {}): TwoSeen => ({ pre: false, t: 5, seesMe: false, to: null, ...o });
describe("TWO ON TWO, the first drive's words", () => {
  it("where it goes, what he has to do, that he is open; each once", () => {
    const told = nothingTold();
    expect(twoWord(seen({ pre: true, t: 0.2 }), 1, told, 0.2)).toBe("there");
    expect(twoWord(seen({ pre: true, t: TWO_SAYS.there + 0.1 }), 1, told, 1.5)).toBe("away");
    expect(twoWord(seen({ t: 0.3 }), 1, told, 3.2)).toBe("away");
    expect(twoWord(seen({ t: 1.4 }), 1, told, 4.2)).toBeNull();
    expect(twoWord(seen({ t: 1.6, seesMe: true }), 1, told, 4.4)).toBe("open");
    expect(twoWord(seen({ t: 3, seesMe: true }), 1, told, 5.8)).toBeNull();
    expect(twoWord(seen({ pre: true, t: 0.2 }), 2, told, 9)).toBeNull();
    expect(twoWord(seen({ t: 1, seesMe: true }), 2, told, 11)).toBeNull();
  });
  it("says whose ball it is the first time it goes to his mate, and leaves his own to the three words he knows", () => {
    const told = nothingTold();
    expect(twoWord(seen({ to: "mate" }), 1, told, 1)).toBe("his");
    expect(twoWord(seen({ to: "mate" }), 1, told, 1 + TWO_SAYS.his)).toBeNull();
    expect(twoWord(seen({ to: "me", seesMe: true }), 1, nothingTold(), 1)).toBeNull();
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
