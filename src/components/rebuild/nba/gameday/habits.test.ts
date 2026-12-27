import { describe, expect, it } from "vitest";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup } from "@/lib/park/game/one";
import { bodyOf, DOWN_FIRST, habitBody } from "./habits";

const me = oneMan(4).player;
describe("one on one: his habit in his body", () => {
  it("can't be mixed up, and he keeps it all game", () => {
    const seen = (["shoots", "back", "reaches"] as const).map((habit) => {
      const n = Array.from({ length: 24 }, (_, k) => k + 1).find((k) => oneMan(k).habit === habit)!;
      const game = new ParkGame(oneSetup({ ...me, id: "me" }, n, 5));
      const his = game.sim.ents.find((e) => e.team === 1)!, mine = game.sim.ents.find((e) => e.team === 0)!;
      const all = new Set<string>();
      for (let k = 0; k < 900; k++) {
        game.step();
        const own = habitBody(game.sim, mine);
        if (habit !== "reaches" || game.sim.handler()?.i !== mine.i) expect(own).toBeNull();
        else expect(own).toEqual({ handle: "o_shield" });
        const b = habitBody(game.sim, his)!, has = game.sim.handler()?.i === his.i;
        if (has === (habit === "shoots")) all.add(has ? `holds it ${b.hold?.[0]}` : `on him ${b.guard}`);
      }
      return [...all].sort();
    });
    // (Deacon only says it where he really gives room.)
    expect(seen).toEqual([["holds it t_pump"], ["on him guard", "on him i_hips"], ["on him gd_low"]]);
  });
  it("a man without a way of guarding of his own shows whether he is up on you or off you", () => {
    expect(bodyOf("shoots", true, 7, false)!.guard).toBe("i_hips");
    expect(bodyOf("shoots", false, 2.7, false)!.guard).toBe("gd_chest");
    expect(bodyOf("back", true, 7, false)!.guard).toBe("i_hips");
    expect(bodyOf(null, true, 7, false)).toBeNull();
    // Never room that isn't there, nor a wall he isn't.
    expect(bodyOf("back", true, 3.5, false)).toEqual({ guard: "guard" });
    expect(bodyOf("up", false, 6, false)).toEqual({ guard: "guard" });
  });
  it("straight from the check he is down in his stance, and only then stands up", () => {
    const n = Array.from({ length: 24 }, (_, k) => k + 1).find((k) => oneMan(k).habit === "back")!;
    const game = new ParkGame(oneSetup({ ...me, id: "me" }, n, 5)), his = game.sim.ents.find((e) => e.team === 1)!;
    let up = 0;
    for (let k = 0; k < 900; k++) {
      game.step();
      if (!habitBody(game.sim, his)?.tall) continue;
      up++;
      expect(game.sim.n - game.sim.park!.live).toBeGreaterThanOrEqual(DOWN_FIRST);
    }
    expect(up).toBeGreaterThan(0);
  });
  it("where nothing drawn says it, nothing is promised", () => {
    expect(bodyOf("shadesLeft", false, 2.7, false)).toEqual({ guard: "guard" });
    expect(bodyOf("quick", true, 7, true)).toEqual({});
    expect(bodyOf("back", true, 7, true)).toEqual({});
  });
  it("left and right are a hand and his weight, only with the ball", () => {
    const [l, r] = [bodyOf("left", true, 7, true)!, bodyOf("right", true, 7, true)!];
    expect([l.hand, r.hand]).toEqual([1, -1]);
    expect(l.side! > 0 && r.side! < 0).toBe(true);
    expect(bodyOf("left", true, 7, false)!.side).toBeUndefined();
  });
});
