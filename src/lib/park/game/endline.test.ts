import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { ParkGame, type ParkSetup } from "./game";
import { testSquad } from "./teams";
import { ParkThumb } from "./thumbs";

// The line under "You win": "You: 6 points, 2 rebounds, 1 assist" (components/park/play.tsx). It reads the game's final
// box score for the man in the first seat. Here every basket, rebound and pass to a basket of his is counted as it
// happens, from the game's own events, and the line has to say the same.
// (The rules of before: what is tested is the box score, and with the new ones an assist of his is so rare that a dozen games can have none.)
const setup = (seed: number): ParkSetup => ({ seed, squad: testSquad(), seats: [0], foe: "sunday", old: true });
/** What play.tsx reads for the line. */
const lineOf = (g: ParkGame) => g.final().hl.find((l) => l.id === g.setup.squad[g.setup.seats[0] ?? 0]!.id);

function played(seed: number) {
  const g = new ParkGame(setup(seed));
  const thumb = new ParkThumb(g, makeRng(seed + 1), "good");
  const id = g.setup.squad[0]!.id;
  const ri = g.sim.rosters[0].findIndex((p) => p.id === id);
  const his = (e: number) => g.sim.ents[e]?.team === 0 && g.sim.ents[e]?.ri === ri;
  const seen = { pts: 0, reb: 0, ast: 0 };
  let ev = 0;
  let res = 0;
  while (!g.over && g.sim.n < 60 * 60 * 30) {
    thumb.press();
    g.step();
    for (; ev < g.sim.events.length; ev++) {
      const e = g.sim.events[ev]!;
      if (e.k === "make" && his(e.e)) seen.pts += e.pts;
      if (e.k === "reb" && his(e.e)) seen.reb++;
    }
    for (; res < g.sim.results.length; res++) {
      const r = g.sim.results[res]!;
      if (r.k === "make" && r.by >= 0 && his(r.by) && g.sim.ents[r.e]?.team === 0) seen.ast++;
    }
  }
  return { g, seen, line: lineOf(g) };
}

describe("the line after a Park game", () => {
  it("says the points, rebounds and assists of the person's own man, as they happened", () => {
    const sum = { pts: 0, reb: 0, ast: 0 };
    for (const seed of [3, 15, 21, 40, 51, 52, 53, 54, 55, 56, 57, 58]) {
      const { g, seen, line } = played(seed);
      expect(g.over, `seed ${seed}`).toBe(true);
      expect(line, `seed ${seed}: his man is in the box score`).toBeDefined();
      expect({ pts: line!.pts, reb: line!.orb + line!.drb, ast: line!.ast }, `seed ${seed}`).toEqual(seen);
      // The whole team's lines add up to the scoreboard.
      expect(g.final().hl.reduce((a, l) => a + l.pts, 0), `seed ${seed}`).toBe(g.sim.score[0]);
      sum.pts += seen.pts;
      sum.reb += seen.reb;
      sum.ast += seen.ast;
    }
    // Not a row of zeros: over a dozen games he does all three (an assist is rare: the ball is mostly his).
    expect(sum.pts).toBeGreaterThan(0);
    expect(sum.reb).toBeGreaterThan(0);
    expect(sum.ast).toBeGreaterThan(0);
  });
});
