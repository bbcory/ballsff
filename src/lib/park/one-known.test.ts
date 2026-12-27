import { describe, expect, it } from "vitest";
import { oneMan } from "./game/one";
import { habitLine, knownMen, metMan } from "./one-known";

const box = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
describe("knowing a man of the Cage", () => {
  it("has a line for every one of the 24, short enough to read in a second", () => {
    for (let n = 1; n <= 24; n++) {
      const m = oneMan(n), line = habitLine(m.player.n, m.habit);
      expect(line, m.habit).not.toContain("undefined");
      expect(line.length, line).toBeLessThanOrEqual(40);
      expect(line.split(" ").length, line).toBeLessThanOrEqual(9);
    }
  });
  it("points where left and right are", () => {
    expect([habitLine("Jet", "right"), habitLine("Slip", "left"), habitLine("Magpie", "shadesLeft")]).toEqual(["Jet always goes right →", "Slip always goes left ←", "Magpie always leaves your right open →"]);
  });
  it("keeps whom he knows and who is still ahead of him, until he is past him", () => {
    const s = box(), [pops, jet] = [oneMan(1), oneMan(4)];
    expect(knownMen(s)).toEqual({ men: [], last: null });
    metMan(s, jet, true);
    metMan(s, pops, false);
    expect(knownMen(s)).toEqual({ men: [jet.player.id], last: 4 });
    metMan(s, jet, true);
    expect(knownMen(s).men).toHaveLength(1);
    metMan(s, jet, false);
    expect(knownMen(s)).toEqual({ men: [jet.player.id], last: null });
    for (const bad of ["{", "7", '{"men":1,"last":-2}', "null", "[]"]) expect(knownMen({ ...s, getItem: () => bad })).toEqual({ men: [], last: null });
    expect(knownMen(null).men).toEqual([]);
  });
  it("finds the nineteenth, Boss, in what a phone kept while he had another name", () => {
    const s = box();
    s.setItem("bb-park-one-known", '{"men":["regulars0"],"last":19}');
    const k = knownMen(s), boss = oneMan(k.last!);
    expect([boss.player.id, boss.player.n, k.men.includes(boss.player.id)]).toEqual(["regulars0", "Boss", true]);
  });
});
