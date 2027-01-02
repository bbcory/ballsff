import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerCall, startCall } from "./live";
import type { RebuildPack } from "./pack";
import { newSave } from "./season";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;

describe("kicks run back by hand, in a game", { timeout: 300_000 }, () => {
  it("the ball is spotted where he got to, from his own goal line", () => {
    const seen = { ko: 0, punt: 0, fc: 0 };
    for (let seed = 1; seed <= 6; seed++) {
      const save = newSave(pack, 6, 0, seed), game = startCall(save, "jump", true, true, true, true)!;
      for (let i = 0; i < 300 && game.game.waiting; i++) {
        const w = game.game.waiting;
        if (w.kind !== "ret" || !w.back) {
          answerCall(save, game, null);
          continue;
        }
        const fc = w.back.kind === "punt" && i % 2 === 0, ran = fc ? 0 : 7, end = w.back.at + ran;
        answerCall(save, game, fc ? "ret:fc" : `ret:${ran}`);
        const next = game.game.waiting;
        if (!next || next.kind === "ret") continue;
        expect(next.off).toBe(game.side);
        expect(next.yl).toBe(end);
        seen[fc ? "fc" : w.back.kind]++;
      }
    }
    expect(seen.ko).toBeGreaterThan(0);
    expect(seen.punt).toBeGreaterThan(0);
    expect(seen.fc).toBeGreaterThan(0);
  });
  it("all the way is six for him, off a kickoff and off a punt", () => {
    const done = { ko: false, punt: false };
    for (let seed = 1; seed <= 8 && !(done.ko && done.punt); seed++) {
      const save = newSave(pack, 6, 0, seed), game = startCall(save, "jump", true, true, true, true)!;
      for (let i = 0; i < 300 && game.game.waiting; i++) {
        const w = game.game.waiting;
        if (w.kind !== "ret" || !w.back || done[w.back.kind]) {
          answerCall(save, game, null);
          continue;
        }
        const had = game.game.score[game.side];
        answerCall(save, game, "ret:td");
        expect(game.game.score[game.side]).toBeGreaterThanOrEqual(had + 6);
        expect(game.game.plays.some((p) => p.td && p.o === game.side && /returned/.test(p.txt))).toBe(true);
        done[w.back.kind] = true;
      }
    }
    expect(done).toEqual({ ko: true, punt: true });
  });
  it("never on the kickoff that opens the game", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const w = startCall(newSave(pack, 6, 0, seed), "jump", true, true, true, true)!.game.waiting!;
      expect(w.kind === "ret" && w.back?.kind === "ko").toBe(false);
    }
  });
  it("a game begun without them is never asked", () => {
    const save = newSave(pack, 6, 0, 3), s = startCall(save, "jump", true, true, true)!;
    for (let i = 0; i < 300 && s.game.waiting; i++) {
      expect(s.game.waiting.kind).not.toBe("ret");
      answerCall(save, s, null);
    }
  });
});
