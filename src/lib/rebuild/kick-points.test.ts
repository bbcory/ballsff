import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fgWord } from "@/lib/career/nfl/engine/my-kick";
import { answerCall, startCall } from "./live";
import type { RebuildPack } from "./pack";
import { fgGood } from "./play/kick";
import { fieldGoal, strike } from "./play/kick-hand";
import { seeded } from "./ratings";
import { newSave } from "./season";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;

describe("what the picture says and what the board says", { timeout: 120_000 }, () => {
  it("are the same for 200 pulls by hand in franchise games, good and bad, near and far", () => {
    const g = seeded(12), seen = { good: 0, bad: 0, other: 0 };
    for (let seed = 1, n = 0; n < 200; seed++) {
      const save = newSave(pack, seed % 32, 0, seed), s = startCall(save, "jump", true)!;
      for (let i = 0, over = s.game.over; i < 900 && !over && n < 200; i++) {
        const w = s.game.waiting, dist = w?.kind === "fourth" ? 117 - w.yl : 0;
        // (Every fourth down he could try one from; the rest is the coaches'.)
        if (!w || !dist || dist > 60) { over = answerCall(save, s, null); continue; }
        n++;
        const K = s.game.L[s.side].K, kpw = Number(K.a?.["kpw"] ?? 80), kac = Number(K.a?.["kac"] ?? 80);
        const k = strike({ x: g.normal() * 0.16, y: Math.max(0.3, Math.min(1, 0.95 + g.normal() * 0.1)), late: g.normal() * 0.07 });
        const says = fieldGoal(true)(dist, kpw, kac, k).good, was = s.game.score[s.side], at = s.game.plays.length;
        over = answerCall(save, s, fgWord(says));
        const booked = s.game.plays.slice(at).find((p) => p.k === "fg" || p.k === "fgx")!;
        expect(booked.k, `${dist} yards`).toBe(says ? "fg" : "fgx");
        expect((booked.s?.[s.side] ?? was) - was).toBe(says ? 3 : 0);
        seen[says ? "good" : "bad"]++;
        if (fgGood(dist, kpw, kac, k).good !== says) seen.other++;
      }
    }
    // (Both came up, and pulls the meter's rule would have called otherwise.)
    expect(Math.min(seen.good, seen.bad, seen.other)).toBeGreaterThan(5);
  });
  it("nobody who shows or books a kick asks a rule of his own", () => {
    for (const f of ["src/components/rebuild/gameday/kick-meter.tsx", "src/components/rebuild/gameday/game.tsx", "src/components/career/nfl/engine/my-kick.tsx"])
      expect(readFileSync(f, "utf8"), f).not.toMatch(/\b(fgGood|handFg)\b/);
  });
});
