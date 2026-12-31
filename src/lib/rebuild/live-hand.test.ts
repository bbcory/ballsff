import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerCall, finishCall, startCall } from "./live";
import type { RebuildPack } from "./pack";
import { newSave } from "./season";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
/** The user's first game, every down left to the coaches; his extra points as `foot` has them. */
function play(seed: number, hand: boolean, foot: (n: number) => "xp+" | "xp-" | null, till = 9999) {
  const save = newSave(pack, 6, 0, seed), s = startCall(save, "jump", hand)!;
  let asked = 0, over = s.game.over;
  for (let i = 0; i < 900 && !over && i < till; i++) over = answerCall(save, s, s.game.waiting?.kind === "xp" ? foot(asked++) : null);
  return { save, s, asked, plays: s.game.plays };
}
const ours = (r: ReturnType<typeof play>, ...k: string[]) => r.plays.filter((p) => p.o === r.s.side && k.includes(p.k)).length;

describe("his extra points in a game against the computer", { timeout: 120_000 }, () => {
  it("not switched on, nobody is asked; switched on and left to the kicker, the game is the same", () => {
    for (const seed of [1, 2, 3]) {
      const was = play(seed, false, () => "xp-"), now = play(seed, true, () => null);
      expect(was.asked).toBe(0);
      expect(now.plays).toEqual(was.plays);
      expect(now.asked).toBe(ours(now, "xp", "xpx"));
    }
  });
  it("he makes one and misses one, and the board says so", () => {
    let n = 0;
    for (const seed of [1, 2, 3, 4]) {
      const r = play(seed, true, (i) => (i % 2 ? "xp-" : "xp+"));
      expect(ours(r, "xp")).toBe(Math.ceil(r.asked / 2));
      expect(ours(r, "xpx")).toBe(Math.floor(r.asked / 2));
      n += r.asked;
    }
    expect(n).toBeGreaterThan(4);
  });
  it("closed in the middle and opened again, his kicks are still his", () => {
    const one = play(2, true, () => "xp-", 60), again = startCall(one.save, "jump", true)!;
    expect(again.game.plays).toEqual(one.plays);
    expect(again.game.score).toEqual(one.s.game.score);
    expect(finishCall(one.save)).not.toBeNull();
  });
});
