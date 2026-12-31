import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "../wire";
import { newSave } from "../league";
import type { NbaPack } from "../pack";
import type { NbaSave } from "../save";
import { simDay, userGameToday } from "../season";
import { PlayedGame, startPlayed } from "./franchise";
import { HZ } from "./sim";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
function night(): NbaSave {
  const s = newSave(pack, { slot: 0, team: 3, seed: 5, start: "today" } as Parameters<typeof newSave>[1]);
  for (let k = 0; k < 10 && !userGameToday(s); k++) simDay(s);
  return s;
}
const open = (s: NbaSave) => new PlayedGame(s, userGameToday(s)!, 2, { arcade: true, flow: true, plays: true, stunts: true, guard: true });
const finish = (game: PlayedGame) => {
  do {
    const h = game.hoop!;
    for (let k = 0; k < 60 * 60 * 40 && h.phase !== "final"; k++) h.step();
    game.settle();
  } while (game.carry());
};

describe("computer players playing like the men they are, in a franchise game", () => {
  it("a game begun now has it, and keeps it over a reload", () => {
    const s = night();
    startPlayed(s);
    const game = open(s);
    expect(game.carry()).toBe(true);
    expect(game.hoop!.opts.arcade?.like).toBe(true);
    for (let k = 0; k < 40 * HZ; k++) game.hoop!.step();
    game.settle();
    game.keep(s);
    startPlayed(s);
    const again = open(s);
    again.carry();
    expect(again.hoop!.opts.arcade?.like).toBe(true);
  });

  it("nor one left before anything was written down: it is played again from the tip as it was begun", () => {
    const s = night();
    startPlayed(s);
    // (As the old app wrote it: on, nothing kept yet, no mark.)
    delete s.live!.like;
    startPlayed(s);
    expect(s.live!.like).toBeUndefined();
  });
  it("a game half played before the update never gets it, and finishes", () => {
    const s = night();
    startPlayed(s);
    const game = open(s);
    game.carry();
    for (let k = 0; k < 40 * HZ; k++) game.hoop!.step();
    game.settle();
    game.keep(s);
    // (As the old app wrote it: no mark.)
    delete s.live!.like;
    startPlayed(s);
    expect(s.live!.like).toBeUndefined();
    const again = open(s);
    expect(again.carry()).toBe(true);
    expect(again.hoop!.opts.arcade?.like).toBeUndefined();
    finish(again);
    expect(again.over).toBe(true);
  });
});
