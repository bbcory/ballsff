import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { CareerGame, type GameTune } from "./game";
import { askFor } from "./made-up";

/** Where the night stands, for checking two are the same. */
const stands = (g: CareerGame) => ({ box: g.eng.sides.map((s) => [s.score, s.st.map((r) => [...r])]), left: g.eng.left, per: g.eng.per, grade: [g.grader.total, g.grader.plays, g.grader.notes.length], mine: { ...g.byHand }, now: g.now && { ...g.now }, floor: g.hoop && [g.hoop.print(), g.hoop.gclock, [...g.hoop.score], [...g.hoop.fouls]] });
/** A thumb plays; at the `at`-th step the app is closed and opened again from what was written down. */
function play(tune: GameTune, seed: number, mode: "full" | "moments", at = -1, shift = false) {
  let g = new CareerGame(askFor(mode, seed), tune);
  const rng = makeRng(seed + 5);
  let steps = 0;
  let reopened = false;
  let sims = 0;
  while (g.carry()) {
    if (shift && sims++ === 1) {
      g.simShift();
      continue;
    }
    let t = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
    for (;;) {
      t.press();
      steps++;
      if (g.tick()) break;
      if (steps === at) {
        const was = stands(g);
        const kept = JSON.parse(JSON.stringify({ ask: g.ask, tune: g.tune, log: g.log }));
        g = new CareerGame(kept.ask, kept.tune);
        g.again(kept.log);
        // (What was pressed for the step still to come is lost with the app.)
        expect(stands(g)).toEqual(was);
        t = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
        reopened = true;
      }
    }
    g.settle();
  }
  return { g, steps, reopened };
}

describe("a career game reopened in the middle", () => {
  const all: GameTune = { arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true };
  for (const [name, tune, mode] of [["every shift", all, "full"], ["moments", all, "moments"], ["old look", {}, "moments"]] as const) {
    it(`${name}: stands exactly where it was, and plays on to the end`, () => {
      const whole = play(tune, 7, mode);
      for (const share of [0.15, 0.6, 0.93]) {
        const r = play(tune, 7, mode, Math.floor(whole.steps * share));
        expect(r.reopened).toBe(true);
        expect(r.g.eng.done).toBe(true);
      }
    }, 120_000);
  }

  it("a shift that was simmed is simmed the same when reopened", () => {
    const whole = play(all, 8, "full", -1, true);
    const r = play(all, 8, "full", Math.floor(whole.steps * 0.8), true);
    expect(r.reopened).toBe(true);
  }, 120_000);
});
