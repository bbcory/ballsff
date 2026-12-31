import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { kickAfter } from "@/lib/career/nfl/engine/kicks";
import { lineupFrom } from "./depth";
import { answerCall, startCall } from "./live";
import type { RebuildPack } from "./pack";
import { blocksIn, depthOf, newSave, playGame, rosterOf, type RebuildSave } from "./season";
import { simGame } from "./sim";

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
  it("a punt can come all the way back, there and nowhere else: six points for the team that ran it, then its extra point", () => {
    const save = begun(5, false), games = save.schedule.slice(0, 160), line = (t: number) => lineupFrom(depthOf(save, t), rosterOf(save, t));
    let all = 0;
    for (const blocks of [false, true]) for (const [n, g] of games.entries()) {
      const plays = simGame(line(g.h), line(g.a), makeRng(mixSeed(n, g.id)), { keepPlays: true, ...(blocks ? { blocks: n + 1 } : {}) }).plays ?? [];
      plays.forEach((p, i) => {
        if (p.k !== "punt" || !p.td) return;
        all++;
        expect(blocks).toBe(true);
        expect(p.txt).toMatch(/punts \d+ yards, returned \d+ yards for a touchdown!$/);
        expect(["xp", "xpx", "two", "twox"]).toContain(plays[i + 1]!.k);
        expect(plays[i + 1]!.o).toBe(p.o);
        const before = plays.slice(0, i).reverse().find((x) => x.s)?.s ?? [0, 0], made = plays[i + 1]!.k === "xp" ? 7 : plays[i + 1]!.k === "two" ? 8 : 6;
        expect(plays[i + 1]!.s![p.o]).toBe(before[p.o] + made);
        // (Seen from the side that punted: its own kick, and it went wrong.)
        expect(kickAfter(plays, i, p.o === 0 ? 1 : 0)).toMatchObject({ kind: "punt", ours: true, td: true });
      });
    }
    expect(all).toBeGreaterThan(0);
    expect(all).toBeLessThan(25);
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
