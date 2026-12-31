import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerCall, startCall } from "./live";
import type { RebuildPack } from "./pack";
import { blocksIn, newSave, playGame, type RebuildSave } from "./season";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
const begun = (seed: number, blk: boolean): RebuildSave => ({ ...newSave(pack, 6, 0, seed), ...(blk ? { blk: 1 as const } : {}) });

describe("blocked kicks in a franchise", { timeout: 300_000 }, () => {
  it("only in one that was begun with them", () => {
    expect(blocksIn(begun(1, false), { id: "a" })).toEqual({});
    expect(blocksIn(begun(1, true), { id: "a" }).blocks).toBeTypeOf("number");
    let there = 0;
    for (const blk of [false, true]) {
      const save = begun(11, blk);
      for (const g of save.schedule.filter((x) => (x.h === save.team || x.a === save.team)).slice(0, 12)) playGame(save, g);
      const blocked = Object.values(save.plays).flat().filter((p) => p.blk);
      if (!blk) expect(blocked).toEqual([]);
      for (const p of blocked) there++, expect(["fgx", "xpx", "punt"]).toContain(p.k);
    }
    expect(there).toBeLessThan(6);
  });
  it("a kick by hand: known before he kicks it, and blocked whatever word his thumb gives", () => {
    let found = 0;
    for (let seed = 1; seed <= 80 && found < 2; seed++) {
      const save = begun(seed, true), sess = startCall(save, "jump", true)!, told: string[] = [];
      for (let n = 0; n < 900 && sess.game.waiting; n++) {
        const w = sess.game.waiting, kind = w.kind === "xp" ? "xp" : w.kind === "fg" ? "fg" : w.kind === "fourth" && 117 - w.yl <= 50 ? "fg" : w.kind === "fourth" ? "punt" : null;
        const by = kind && sess.game.blockOf(kind)?.by;
        if (by) told.push(by);
        answerCall(save, sess, kind === "xp" ? "xp+" : kind === "fg" ? "fg+" : kind === "punt" ? "punt:40" : null);
      }
      const ours = sess.game.plays.filter((p) => p.blk && p.o === sess.side);
      expect(ours.map((p) => p.blk)).toEqual(told);
      found += ours.length;
    }
    expect(found).toBeGreaterThan(0);
  });
});
