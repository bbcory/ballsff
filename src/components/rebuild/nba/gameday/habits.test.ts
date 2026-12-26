import { describe, expect, it } from "vitest";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup } from "@/lib/park/game/one";
import { bodyOf, habitBody } from "./habits";

const me = oneMan(4).player;
describe("one on one: his habit in his body", () => {
  it("the first three can't be mixed up, and keep it all game", () => {
    const seen = [1, 2, 3].map((n) => {
      const game = new ParkGame(oneSetup({ ...me, id: "me" }, n, 5));
      const his = game.sim.ents.find((e) => e.team === 1)!, mine = game.sim.ents.find((e) => e.team === 0)!;
      const all = new Set<string>();
      for (let k = 0; k < 900; k++) {
        game.step();
        expect(habitBody(game.sim, mine)).toBeNull();
        const b = habitBody(game.sim, his)!;
        all.add(n === 1 ? `with ${b.handle}` : `on ${b.guard}`);
      }
      expect(all.size).toBe(1);
      return [...all][0];
    });
    expect(seen).toEqual(["with o_tall", "on gd_back", "on gd_low"]);
  });
  it("a man without a way of guarding of his own shows whether he is up on you or off you", () => {
    expect(bodyOf("shoots", true)!.guard).toBe("gd_back");
    expect(bodyOf("shoots", false)!.guard).toBe("gd_chest");
    expect(bodyOf("back", false)!.guard).toBe("gd_back");
    expect(bodyOf(null, true)).toBeNull();
  });
  it("where nothing drawn says it, nothing is promised; left and right are hands", () => {
    expect(bodyOf("jumps", false)).toEqual({});
    expect(bodyOf("left", true)!.hand).toBe(1);
    expect(bodyOf("right", true)!.hand).toBe(-1);
  });
});
