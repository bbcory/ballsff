import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HoopSim, toPlayer } from "./sim";
import type { NbaPack } from "../pack";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
const five = (t: number) => pack.players.filter((p) => p.t === t).slice(0, 5).map(toPlayer);
const game = (passAim: boolean) => new HoopSim({ seed: 7, off: [], teams: [five(1), five(2)], mode: "game", quarter: 240, human: [true, true], ...(passAim ? { passAim: true } : {}) });

describe("passAim: PASS goes to the man the stick points at", () => {
  it("picks him without the arcade game, and changes nothing while off", () => {
    for (const on of [false, true]) {
      const sim = game(on);
      const me = sim.ents[0]!;
      const mates = sim.ents.filter((e) => e.side === 0 && e !== me);
      // Two men: one dead on the stick and covered, one well off it and wide open.
      const [aimed, open, ...rest] = mates;
      Object.assign(me, { x: 25, y: 30 });
      Object.assign(aimed!, { x: 25, y: 10 });
      Object.assign(open!, { x: 33, y: 12 });
      rest.forEach((e, i) => Object.assign(e, { x: 25 + i, y: 45 }));
      const d = sim.ents.filter((e) => e.side === 1);
      d.forEach((e, i) => Object.assign(e, { x: 2 + i, y: 45 }));
      Object.assign(d[0]!, { x: 25, y: 10.5 });
      sim.sx[0] = 0;
      sim.sy[0] = -1;
      expect(sim.passTarget(me)!.i).toBe(on ? aimed!.i : open!.i);
    }
  });
});
