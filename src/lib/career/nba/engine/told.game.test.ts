import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { CareerGame } from "./game";
import { askFor } from "./made-up";
import { Thumb } from "./thumb";

function play(arcade: boolean) {
  const ask = { ...askFor("full"), note: "Sunny is in the corner" };
  const game = new CareerGame(ask, arcade ? { arcade: true, sharp: true } : {});
  const rng = makeRng(ask.seed + 5);
  const words: string[] = [];
  while (game.carry()) {
    if (game.word) words.push(game.word.text);
    const thumb = new Thumb(game.hoop!, rng, 0.7);
    for (let g = 0; g < 60 * 60 * 8; g++) {
      thumb.press();
      if (game.tick()) break;
    }
    game.settle();
  }
  return { result: game.result(), words, byHand: game.byHand };
}

describe("a played game and what it tells the story", () => {
  it("has it in an arcade game and nothing of it without", () => {
    const plain = play(false);
    expect(plain.result.story).toBeUndefined();
    expect(plain.words).not.toContain("Sunny is in the corner");
    const { result, words, byHand } = play(true);
    // (Baskets from his passes are the assists he earned on the floor: the same count, two ways.)
    expect(result.story?.to?.reduce((a, b) => a + b.scored, 0)).toBe(byHand.ast);
    expect(words.filter((w) => w === "Sunny is in the corner").length).toBe(1);
    expect(result.story?.first).toBeDefined();
  });
});
