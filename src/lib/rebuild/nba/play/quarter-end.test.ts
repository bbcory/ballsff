import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "../wire";
import { newSave } from "../league";
import type { NbaPack } from "../pack";
import { simDay, userGameToday } from "../season";
import { PlayedGame, startPlayed } from "./franchise";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;

/** A franchise or career game is played in stretches, and each of them ends "final" at the quarter's horn. The show at the end of the game and the halftime card go by `over`. */
describe("a quarter's end is not the game's", () => {
  it("franchise: every quarter ends final, only the last one is over", () => {
    const s = newSave(pack, { slot: 0, team: 3, seed: 5, start: "today" } as Parameters<typeof newSave>[1]);
    for (let k = 0; k < 10 && !userGameToday(s); k++) simDay(s);
    startPlayed(s, true);
    const game = new PlayedGame(s, userGameToday(s)!, 2, { arcade: true, byFt: true, flow: true });
    const over: boolean[] = [];
    while (over.length < 12 && game.carry()) {
      const h = game.hoop!;
      expect(h.over).toBe(false);
      for (let n = 0; n < 60 * 60 * 20 && h.phase !== "final"; n++) h.step();
      expect(h.phase).toBe("final");
      expect(h.events.filter((e) => e.k === "period")).toHaveLength(1);
      expect(h.over).toBe(h.q >= 4 && h.score[0] !== h.score[1]);
      over.push(h.over);
      game.settle();
    }
    expect(over.length).toBeGreaterThanOrEqual(4);
    expect(over.slice(0, 3)).toEqual([false, false, false]);
    expect(over.at(-1)).toBe(true);
  }, 300_000);
});
