/** Park with friends, two phones: one loses its signal for ten seconds in the middle of a game, without knowing it. */
import { describe, expect, it } from "vitest";
import { testSquad } from "@/lib/park/game/teams";
import { parkBench, Table } from "./table";
import { ParkWords } from "./words";

function play(seed: number, cut: number[]) {
  const t = new Table({ seed, people: [0, 1], bench: parkBench({ seed, squad: testSquad(), seats: [0, 1], foe: "sunday" }), ms: 80, lost: 0.03 });
  const words = [0, 1].map((k) => new ParkWords(k, ["Maker", "Friend"]));
  const said: string[][] = [[], []];
  /** The total of the score each phone shows, and how far it ever went back. */
  const shown = [0, 0], back = [0, 0];
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) {
      t.frame();
      for (const k of [0, 1]) {
        const s = t.phone(k)!.state();
        const line = words[k]!.say(s, t.now);
        if (line && said[k]!.at(-1) !== line) said[k]!.push(line);
        const total = s.score[0] + s.score[1];
        back[k] = Math.max(back[k]!, shown[k]! - total);
        shown[k] = total;
      }
    }
  };
  run(30);
  for (const k of cut) t.cut(k, true);
  run(10);
  for (const k of cut) t.cut(k, false);
  run(6);
  const after = [0, 1].map((k) => t.phone(k)!.state());
  return { t, said, back, after };
}

describe("a signal lost for ten seconds, two phones", () => {
  for (const [name, cut] of [["the friend's", [1]], ["the maker's", [0]], ["both", [0, 1]]] as const)
    for (const seed of [11, 12, 13])
      it(`${name} (seed ${seed}): one game again, the maker's, and it finishes alike`, () => {
        const { t, said, back, after } = play(seed, [...cut]);
        console.log(`${name} ${seed}: maker heard ${JSON.stringify(said[0])}; friend heard ${JSON.stringify(said[1])}; score went back by ${JSON.stringify(back)}`);
        expect(after.map((s) => s.role)).toEqual(["host", "guest"]);
        expect(after[1]!.waiting).toBe(false);
        expect(back[0]).toBe(0);
        // (A phone that had been running a game of its own is told so when it gives way.)
        if (said[1]!.some((l) => l.includes("Your phone runs the game"))) expect(said[1]!.some((l) => l.startsWith("Your line dropped."))).toBe(true);
        expect(t.run(1200)).toBe(true);
        const r = t.results();
        expect(r.map((x) => x.over)).toEqual([true, true]);
        expect(r[0]!.score).toEqual(r[1]!.score);
      }, 120_000);
});
