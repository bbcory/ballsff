import { expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { askFor, mePlayer } from "@/lib/career/nba/engine/made-up";
import { looked, runOn } from "./last-look";

/** A whole night, with or without the floor going on after each of his stretches. */
function night(seed: number, on: boolean) {
  const game = new CareerGame(askFor("moments", seed, { player: mePlayer(1, 1, 25) }), { ease: 0.3, cpu: 0, arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true });
  const rng = makeRng(seed + 1), scores: string[] = [];
  let hung = 0;
  while (game.carry()) {
    const h = game.hoop!, bot = new WholeThumb(h, game.side, rng);
    for (let k = 0; k < 60 * 120; k++) {
      bot.press();
      if (game.tick()) break;
    }
    game.settle();
    scores.push(game.score.join("-"));
    if (h.ents.some((e) => e.jump > 0)) hung++;
    if (!on) continue;
    for (let k = 0; !looked(h, k / 60); k++) runOn(h);
    // Back on the floor, every one of them, before the next page.
    expect(h.ents.filter((e) => e.jump > 0)).toEqual([]);
  }
  return { hung, all: JSON.stringify([scores, game.result()]) };
}

it("the floor goes on until everybody has landed, and nothing of it counts", () => {
  let hung = 0;
  for (const seed of [1, 2, 3]) {
    const [a, b] = [night(seed, false), night(seed, true)];
    expect(b.all).toBe(a.all);
    hung += b.hung;
  }
  // (Or this says nothing.)
  expect(hung).toBeGreaterThan(3);
});
