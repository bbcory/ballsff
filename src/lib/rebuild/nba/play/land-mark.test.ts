import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { NbaPack } from "../pack";
import { NBA_PACK_VERSION } from "../pack";
import { landing } from "./bigman";
import { WholeThumb } from "./bot";
import { HoopSim, toPlayer, type PPlayer } from "./sim";

const pack = JSON.parse(readFileSync(`public/rebuild-data/nba.v${NBA_PACK_VERSION}.json`, "utf8")) as NbaPack;
const roster = (t: number): PPlayer[] => pack.players.filter((p) => p.t === t && p.r !== "tw" && !p.out).sort((a, b) => b.mpg - a.mpg).slice(0, 10).map(toPlayer);

/** The landing mark in a game by hand against the computer. */
describe("landing mark by hand", () => {
  const seen = (aim: boolean) => {
    const sim = new HoopSim({ seed: 41, off: [], teams: [roster(0), roster(1)], mode: "game", quarter: 3, human: [true, false], arcade: { aim, flow: true, plays: true, stunts: true, guard: true } });
    const thumb = new WholeThumb(sim, 0, makeRng(3), "ordinary", "ordinary");
    let marks = 0;
    let early = 0;
    for (let n = 0; n < 20_000 && sim.phase !== "final"; n++) {
      thumb.press();
      sim.step();
      if (!landing(sim)) continue;
      marks++;
      // (Never while the shot is still on its way.)
      if (sim.ball.state !== "loose" || !sim.reb) early++;
    }
    return { marks, early };
  };
  it("shows once a miss is off the rim, never before, and only in the new look", () => {
    const on = seen(true);
    expect(on.marks).toBeGreaterThan(100);
    expect(on.early).toBe(0);
    expect(seen(false).marks).toBe(0);
  }, 120_000);
});
