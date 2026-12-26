import { describe, expect, it } from "vitest";
import { oneMan } from "./game/one";
import { getToKnow, habitLine, knownMen } from "./one-known";

const box = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
describe("knowing a man of the Cage", () => {
  it("has a line for every one of the 24, short enough to read in a second", () => {
    for (let n = 1; n <= 24; n++) {
      const m = oneMan(n), line = habitLine(m.player.n, m.habit);
      expect(line, m.habit).not.toContain("undefined");
      expect(line.length, line).toBeLessThanOrEqual(38);
      expect(line.split(" ").length, line).toBeLessThanOrEqual(8);
    }
  });
  it("keeps whom he knows, once each, and reads nonsense as nobody", () => {
    const s = box();
    expect(knownMen(s)).toEqual([]);
    getToKnow(s, "a");
    getToKnow(s, "b");
    getToKnow(s, "a");
    expect(knownMen(s)).toEqual(["a", "b"]);
    for (const bad of ["{", "7", '{"a":1}', "null"]) expect(knownMen({ ...s, getItem: () => bad })).toEqual([]);
    expect(knownMen(null)).toEqual([]);
  });
});
