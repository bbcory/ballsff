import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoDown } from "./auto";
import { keptNight, writeNight } from "./night";
import { finishNight, keepSession, openSession } from "./open";
import { CareerSession } from "./session";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, o = { arcade: true, rotate: true };
const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
});
const play = (s: CareerSession, n: number, seed: number) => {
  const rng = makeRng(seed);
  for (let b = s.next(), i = 0; b && i < n; b = s.next(), i++) s.done(autoDown(b.down, 0.6, rng));
};

describe("a game left in the middle", { timeout: 120_000 }, () => {
  it("begun before the coach kicked, it goes on and ends as it began, on the same score", () => {
    for (const seed of [1, 2, 3, 4]) {
      const ask = footAsk(pack, "QB", seed, "full"), old = new CareerSession(ask, { rotate: true });
      old.arcade = [0, 0];
      play(old, 25, seed);
      keepSession(ask, o, old);
      // (As it was written then: without a word about kicks.)
      const night = keptNight()!;
      expect(night.kicks).toBeUndefined();
      const s = openSession(ask, o);
      expect([s.kicks, s.downs.length, s.score, s.game.q, s.game.clock, s.game.plays]).toEqual([false, old.downs.length, old.score, old.game.q, old.game.clock, old.game.plays]);
      play(s, 400, seed + 9), play(old, 400, seed + 9);
      expect(s.over).toBe(true);
      expect(s.result().score).toEqual(old.result().score);
    }
  });
  it("begun with the kicks, it has them when he comes back, and simmed to its end too", () => {
    const ask = footAsk(pack, "WR", 5, "full"), s = openSession(ask, o);
    expect(s.kicks).toBe(true);
    play(s, 25, 5);
    keepSession(ask, o, s);
    expect(keptNight()!.kicks).toBe(true);
    const back = openSession(ask, o);
    expect([back.kicks, back.score, back.game.plays]).toEqual([true, s.score, s.game.plays]);
    expect(finishNight(ask)!.result.plays).toBeGreaterThan(20);
    writeNight({ of: "x", ask, arcade: false, rotate: false, downs: [], at: [0, 0, 1, 900] });
    expect(openSession(ask, { arcade: false, rotate: false }).kicks).toBe(false);
  });
});
