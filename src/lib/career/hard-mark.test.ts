// The mark that lets a career be let go (hard-truths.ts) is put on when its world is made, and nowhere else. A career
// begun before, or without the new look, carries none, so the rule never reaches it, however the look stands later.
import { beforeAll, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import type { Kit } from "./core";
import { rosterOn, streaksOn } from "./hard-truths";
import { begin, testKit } from "./nba/world/testkit";
import type { HoopsWorld } from "./nba/world/state";
import { testPlayer } from "./nfl/world/testkit";
import { createWorld } from "./nfl/world/world";

let k: Kit;
beforeAll(() => {
  k = testKit();
});

describe("who can be let go", () => {
  const made = (look: boolean) => {
    forceArcade(look);
    const worlds = [begin(k, { seed: 5 }).world as HoopsWorld, createWorld({ player: testPlayer("QB", 60), seed: 5, year: 2026 })];
    forceArcade(true);
    return worlds;
  };
  it("not one begun without the mark, even once the new look is on", () => {
    for (const w of made(false)) {
      // (As it comes back from the phone.)
      const kept = JSON.parse(JSON.stringify(w)) as { hard?: true };
      expect("hard" in kept).toBe(false);
      expect([rosterOn(kept), streaksOn(kept)]).toEqual([false, false]);
    }
  });
  it("one begun with it can be", () => {
    for (const w of made(true)) expect([w.hard, rosterOn(w), streaksOn(w)]).toEqual([true, true, true]);
  });
});
