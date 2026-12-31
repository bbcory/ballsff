import { describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { OFFERS_NEW, OPEN } from "../../prospect";
import { testPlayer } from "./testkit";
import { createHs, moreGames } from "./hs";
import type { NflWorld } from "./state";

describe("a high school season's opponents, new careers", () => {
  it("share no nickname and no town, with the school or with each other, playoffs or added games too", () => {
    forceArcade(true);
    OFFERS_NEW.on = true;
    const p = { ...testPlayer("WR", 62), town: "Harlan" };
    for (let seed = 1; seed <= 300; seed++) {
      const w = { seed, start: 2023, season: 2023, origin: OPEN, short: false, apart: true, stage: "hs" } as unknown as NflWorld;
      const hs = createHs(w, p);
      const check = () => {
        const g = hs.run.games.map((x) => x.vs);
        expect(new Set(g.map((t) => t.name.split(" ").pop())).size).toBe(g.length);
        expect(new Set(g.map((t) => t.ab)).size).toBe(g.length);
        expect(g.some((t) => t.name.split(" ").pop() === hs.team.name.split(" ").pop())).toBe(false);
      };
      check();
      hs.run.games = hs.run.games.slice(0, 2);
      moreGames({ ...w, hs } as NflWorld, p);
      expect(hs.run.games.length).toBe(5);
      check();
    }
  });
});
