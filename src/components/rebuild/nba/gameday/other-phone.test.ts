import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { otherPhone } from "./other-phone";

const at = (f: string) => readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");
/** Every place that makes a basketball game for the court, and what it must say. */
const MADE: [string, string, boolean][] = [
  ["franchise", "rebuild/nba/gameday/franchise-game.tsx", true],
  ["career", "career/nba/engine/game-screen.tsx", true],
  ["career drill", "career/nba/world/drill-screen.tsx", true],
  ["Park alone", "park/play.tsx", true],
  ["Park one on one", "park/cage-one.tsx", true],
  ["Park two on two", "park/cage-pairs.tsx", true],
  ["Park with a friend", "park/friends.tsx", false],
  ["online and ranked", "rebuild/nba/gameday/online-match.tsx", false],
];

describe("another phone", () => {
  it("is not there in Play Now against the computer, which hands over nothing", () => {
    expect(otherPhone(undefined)).toBe(false);
    expect(at("gameday/solo.tsx")).not.toMatch(/<NbaPractice[^>]*online=/);
  });
  for (const [name, file, alone] of MADE) {
    it(`${name} says so`, () => {
      expect(at(file)).toMatch(new RegExp(`\\balone: ${alone},`));
      expect(otherPhone({ alone })).toBe(!alone);
    });
  }
});
