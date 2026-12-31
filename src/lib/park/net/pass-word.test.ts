import { describe, expect, it } from "vitest";
import { gymOptions, parkOptions } from "../game/game";

describe("a Park game set up with the passing word", () => {
  it("turns the new rule on in the game underneath, and only then", () => {
    const squad = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }, { id: "e" }] as never;
    const setup = { seed: 1, squad, seats: [0, 1], foe: "sunday", away: undefined };
    for (const make of [parkOptions, gymOptions]) {
      const s = make === gymOptions ? { ...setup, gym: { them: squad } } : setup;
      expect(make({ ...s, pass: 1 } as never).passAim).toBe(true);
      expect(make(s as never).passAim).toBeUndefined();
    }
  });
});
