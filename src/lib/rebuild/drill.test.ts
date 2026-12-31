import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DRILL, drillLine, drillSave } from "./drill";
import { exhibitionSave } from "./exhibition";
import { answerCall, startCall, timeoutCall, twoMinute } from "./live";
import type { RebuildPack } from "./pack";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
/** As the screen starts it. */
const begin = (seed: number) => {
  const save = drillSave(pack, 0, 5, seed);
  return { save, s: startCall(save, "jump", false, false, false)! };
};
/** The coaches call every down of the drive. */
function play(seed: number) {
  const { save, s } = begin(seed);
  for (let i = 0; i < 80 && !s.game.over && s.game.waiting; i++) answerCall(save, s, null);
  return { save, s };
}

describe("two-minute drill", () => {
  it("starts where it says: fourth quarter, 2:00, own 25, down by 4, two timeouts, his ball", () => {
    const { s } = begin(3);
    const w = s.game.waiting!;
    expect([w.q, w.clock, w.yl, w.down, w.togo, w.to]).toEqual([4, DRILL.clock, DRILL.yl, 1, 10, DRILL.timeouts]);
    expect(w.off).toBe(s.side);
    expect(w.score[s.side] - w.score[s.side === 0 ? 1 : 0]).toBe(-4);
    expect(s.mode).toBe("jumpoff");
  });
  it("ends with the drive: the other side never snaps, and there is a line for every ending", () => {
    const lines = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const { s } = play(seed);
      expect(s.game.over, `seed ${seed}`).toBe(true);
      const theirs = s.game.plays.filter((p) => p.o !== s.side && ["run", "pass", "inc", "sack"].includes(p.k));
      expect(theirs, `seed ${seed}`).toHaveLength(0);
      expect(s.game.clock).toBeGreaterThanOrEqual(0);
      lines.add(drillLine(s.game, s.side).replace(/\d:\d\d/, "t"));
    }
    expect(lines).toContain("You scored with t left.");
    expect(lines.size).toBeGreaterThan(1);
  });
  it("lets him call a timeout with the clock running", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { save, s } = begin(seed);
      for (let i = 0; i < 20 && !s.game.over && s.game.waiting; i++) {
        if (twoMinute(save, s).left) {
          expect(timeoutCall(save, s)).toBe(true);
          expect(s.game.timeouts[s.side]).toBe(DRILL.timeouts - 1);
          return;
        }
        answerCall(save, s, null);
      }
    }
    throw new Error("the clock never ran");
  });
  it("comes back the same from what was answered", () => {
    const { save, s } = begin(9);
    answerCall(save, s, null);
    answerCall(save, s, null);
    const again = startCall(save, "jump")!;
    expect([again.game.clock, again.game.yl, again.game.down]).toEqual([s.game.clock, s.game.yl, s.game.down]);
  });
  it("leaves an ordinary game alone", () => {
    const save = exhibitionSave(pack, 0, 5, 3);
    const s = startCall(save, "jump")!;
    expect(s.game.waiting!.q).toBe(1);
    expect(s.game.opts.from).toBeUndefined();
  });
});
