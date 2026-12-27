import { describe, expect, it } from "vitest";
import { LotGame } from "./game";
import { LOT_HELD, LOT_THROWS, lotJoins, lotOrder, lotTargets, lotThrow } from "./throws";

/** A down he throws himself, snapped and some steps old. */
const down = (seed: number, steps: number) => {
  const game = new LotGame("night", seed);
  while (!game.ours) (game.start(), game.now!.down.sim.snap(), run(game), game.finish());
  const d = game.start({ play: "cross", mine: true });
  const s = d.down.sim, order = lotOrder(s);
  const before = lotTargets(s, order);
  s.snap();
  for (let i = 0; i < steps && !s.result; i++) game.step();
  return { game, s, order, before };
};
const run = (g: LotGame) => {
  for (let i = 0; i < 2400 && !g.now!.down.sim.result; i++) g.step();
};

describe("the Lot, his men's buttons", () => {
  it("is switched off until it is wanted", () => expect(LOT_THROWS.on).toBe(false));
  it("has one for every man he can throw to, left to right, with the number on his back, and says nobody is open before the snap", () => {
    const { s, order, before } = down(3, 40);
    expect(order).toHaveLength(s.targets.length);
    expect(before!.map((m) => m.id)).toEqual(order);
    expect(before!.every((m) => !m.open && /^\d+$/.test(m.no))).toBe(true);
    // (They cross; the buttons stay where they are.)
    expect(lotTargets(s, order)!.map((m) => m.id)).toEqual(order);
  });
  it("gives a man who gets free later a button before the others, and theirs stay", () => {
    const { s, order } = down(3, 40);
    const late = order.filter((id) => id !== order[1]);
    expect(lotJoins(s, late)).toEqual([order[1], ...late]);
    expect(lotJoins(s, order)).toEqual(order);
  });
  it("throws to that man: a tap hard, held high; and there is none any more once it is gone", () => {
    for (const held of [40, LOT_HELD + 100]) for (const n of [0, 1, 2]) {
      const { s, order } = down(3 + n, 70);
      if (s.phase !== "live") continue;
      expect(lotThrow(s, order[n]!, held)).toBe(true);
      expect(s.ball.air?.to).toBe(order[n]);
      expect(s.ball.air?.kind === "bullet").toBe(held < LOT_HELD);
      expect(lotTargets(s, order)).toBeNull();
      expect(lotThrow(s, order[n]!, held)).toBe(false);
    }
  });
});
