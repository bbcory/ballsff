import { describe, expect, it } from "vitest";
import { countLot, lastLotTeam, lotRecord, nextLotTeam, type Store } from "./kept";

const store = (): Store & { all: Map<string, string> } => {
  const all = new Map<string, string>();
  return { all, getItem: (k) => all.get(k) ?? null, setItem: (k, v) => void all.set(k, v) };
};
describe("park football, what the phone remembers", () => {
  it("counts wins and losses by team and keeps the last team", () => {
    const s = store();
    expect(countLot(s, "night", true)).toBe(1);
    expect(countLot(s, "night", false)).toBe(1);
    expect(countLot(s, "night", true)).toBe(2);
    expect(lotRecord(s)["night"]).toEqual([2, 1]);
    expect(lastLotTeam(s)).toBe("night");
  });
  it("reads rubbish as nothing", () => {
    const s = store();
    s.setItem("bb-park-football", '{"rec":{"night":[-1,"x"],"nobody":[1,1]},"last":"nobody"}');
    expect(lotRecord(s)).toEqual({});
    expect(lastLotTeam(s)).toBeUndefined();
    expect(lotRecord(null)).toEqual({});
  });
  it("goes up one team at a time and stops at the top", () => {
    let t = "night", n = 0;
    while (nextLotTeam(t) && n < 20) (t = nextLotTeam(t)!.id), n++;
    expect(n).toBe(7);
  });
});
