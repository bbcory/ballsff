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
  /** How the browser it was played in does its sums (`sums`). Files from before Dec 26, 2026 don't have it. */
  sums?: string;
}

/**
 * Browsers round the last digit of a sine or a root differently (Chrome's kind and Safari's kind do), and half a minute into a game that is
 * another game. The same letters here = the same sums. Nothing about the phone or the person is in it.
 */
export function sums(): string {
  let h = 2166136261;
  for (let i = 1; i <= 200; i++)
    for (const x of [Math.hypot(i * 0.37, i * 1.13), Math.sin(i * 0.71), Math.cos(i * 0.53), Math.atan2(i * 0.19, 7.3 - i), Math.exp(-i * 0.017), Math.pow(i * 0.41, 1.7), Math.log(i + 0.3)])
      for (const c of String(x)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}

export const tapeOf = (sim: HoopSim): Tape => ({ v: 1, what: "bb-hoops", opts: sim.opts, inputs: [...sim.inputs], steps: sim.n, score: [sim.score[0], sim.score[1]], sums: sums() });

/** Play a saved game again. Throws when the file isn't one, or when it no longer matches: the rules have changed since, or it was played in another kind
 *  of browser. */
export function playTape(text: string): HoopSim {
  const t = JSON.parse(text) as Tape;
  if (t?.what !== "bb-hoops" || t.v !== 1) throw new Error("Not a saved basketball game");
  const sim = HoopSim.replay(t.opts, t.inputs, t.steps);
  if (sim.score[0] !== t.score[0] || sim.score[1] !== t.score[1]) {
    const why =
      t.sums === sums()
        ? "the game's rules have changed since"
        : t.sums
          ? "it was played in another kind of browser (an iPhone's and Chrome's do their sums a little differently), so play it back in that kind; or the game's rules have changed since"
          : "the game's rules have changed since, or it was played in another kind of browser (an iPhone's and Chrome's do their sums a little differently)";
    throw new Error(`Played back to ${sim.score.join("–")}, saved at ${t.score.join("–")}: ${why}`);
  }
  return sim;
}
