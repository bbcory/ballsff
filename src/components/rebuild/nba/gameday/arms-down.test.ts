import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup } from "@/lib/park/game/one";
import { ParkThumb } from "@/lib/park/game/thumbs";
import { armsLeftUp, POOLS } from "./acts2";
import { CHECKS } from "./street";

const JUMPS = ["contest", "contestBig", "contestSmall", "wide", "block", "swatBig", "board", "boardBig", "boardRun", "chase"] as const;
describe("a jump that is over", () => {
  it("lets go of his arms, whichever it was: down again, or up there with a ball that was given to him", () => {
    for (const id of [...JUMPS.flatMap((p) => [...POOLS[p]]), "k_up", "k_by", "k_foul", "k_reject"]) {
      expect(armsLeftUp(id, false, false), id).toBe(true);
      expect(armsLeftUp(id, false, true), id).toBe(true);
      expect(armsLeftUp(id, true, true), id).toBe(true);
      // Still up there without it: that is the jump.
      expect(armsLeftUp(id, true, false), id).toBe(false);
    }
  });
  it("takes nothing else from him: a check, a word, a ball held on the glass, a catch, a dribble", () => {
    for (const id of [...Object.keys(CHECKS).flatMap((c) => [`k_${c}_a`, `k_${c}_b`]), "k_word_b", "k_pin", "k_pin2", "catch", "c_shield", "h_up", "t_stay", "j_star", "e_pump", null]) expect(armsLeftUp(id, false, true), String(id)).toBe(false);
  });
  it("is what happens at the Cage: the ball is his while he is still up, and by the time he is down he hasn't just caught it", () => {
    let stood = 0;
    for (const man of [2, 5, 8]) for (const seed of [5, 6]) {
      const g = new ParkGame(oneSetup({ ...oneMan(4).player, id: "me" }, man, seed)), th = new ParkThumb(g, makeRng(seed * 31 + 1), "good" as never, false), s = g.sim;
      const up = s.ents.map(() => false);
      while (!g.over && s.n < 9000) {
        th.press();
        g.step();
        s.ents.forEach((e, i) => {
          const has = s.ball.state === "held" && s.ball.holder === e.i;
          if (up[i] && e.jump <= 0 && has && e.caught >= 13) stood++;
          up[i] = e.jump > 0;
        });
      }
    }
    expect(stood).toBeGreaterThan(0);
  });
});
