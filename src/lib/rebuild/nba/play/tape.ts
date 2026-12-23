/**
 * A game kept as a small file: who played, the seed and every press. The same game comes back out of it step for step
 * (HoopSim.replay), so "that felt off" can be looked at instead of described. Nothing about the person is in it.
 */
import { HoopSim, type Input, type SimOptions } from "./sim";

export interface Tape {
  v: 1;
  what: "bb-hoops";
  opts: SimOptions;
  inputs: Input[];
  steps: number;
  score: [number, number];
}

export const tapeOf = (sim: HoopSim): Tape => ({ v: 1, what: "bb-hoops", opts: sim.opts, inputs: [...sim.inputs], steps: sim.n, score: [sim.score[0], sim.score[1]] });

/** Play a saved game again. Throws when the file isn't one, or when the rules have changed since and it no longer matches. */
export function playTape(text: string): HoopSim {
  const t = JSON.parse(text) as Tape;
  if (t?.what !== "bb-hoops" || t.v !== 1) throw new Error("Not a saved basketball game");
  const sim = HoopSim.replay(t.opts, t.inputs, t.steps);
  if (sim.score[0] !== t.score[0] || sim.score[1] !== t.score[1]) throw new Error(`Played back to ${sim.score.join("–")}, saved at ${t.score.join("–")}: the game's rules have changed since`);
  return sim;
}
