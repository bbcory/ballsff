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
        all.add(n === 2 ? `on ${b.guard}` : `with ${b.handle}`);
      }
      return [...all].sort();
    });
    // (Deacon only says it where he really gives room.)
    expect(seen).toEqual([["with o_tall"], ["on gd_back", "on guard"], ["with o_jab"]]);
  });
  it("a man without a way of guarding of his own shows whether he is up on you or off you", () => {
    expect(bodyOf("shoots", true, 7)!.guard).toBe("gd_back");
    expect(bodyOf("shoots", false, 2.7)!.guard).toBe("gd_chest");
    expect(bodyOf("back", true, 7)!.guard).toBe("gd_back");
    expect(bodyOf(null, true, 7)).toBeNull();
    // Never room that isn't there, nor a wall he isn't.
    expect(bodyOf("back", true, 3.5)!.guard).toBe("guard");
    expect(bodyOf("up", false, 6)!.guard).toBe("guard");
  });
  it("where nothing drawn says it, nothing is promised; left and right are hands", () => {
    expect(bodyOf("shadesLeft", false, 2.7)).toEqual({ guard: "guard" });
    expect(bodyOf("pulls", true, 7)).toEqual({ guard: "gd_back" });
    expect(bodyOf("left", true, 7)!.hand).toBe(1);
    expect(bodyOf("right", true, 7)!.hand).toBe(-1);
  });
});
