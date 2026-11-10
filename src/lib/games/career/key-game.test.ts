import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { indexPack, type GamesPack, type PackIndex } from "../pack";
import {
  ARCHETYPES,
  buildKeyGame,
  chanceFor,
  finishKeyGame,
  overallOf,
  randomMatchup,
  resolveSpot,
  rotation,
  scoreBefore,
  spotLine,
  timingQuality,
  type KeyGameConfig,
  type SpotResult,
} from "./key-game";

let cached: PackIndex | null = null;
function nba(): PackIndex {
  if (!cached) cached = indexPack(JSON.parse(readFileSync(join(process.cwd(), "public", "games-data", "nba.v1.json"), "utf8")) as GamesPack);
  return cached;
}

function config(seed: number, arch = 0): KeyGameConfig {
  const index = nba();
  return { skills: ARCHETYPES[arch]!.skills, name: "Test Baller", number: "7", matchup: randomMatchup(index, seed), seed };
}

function play(seed: number, pick: (i: number) => number, timing: number, arch = 0) {
  const index = nba();
  const game = buildKeyGame(index, config(seed, arch));
  const results: SpotResult[] = [];
  game.spots.forEach((spot, i) => {
    const opt = spot.options[pick(i) % spot.options.length]!;
    results.push(resolveSpot(game, i, opt.key, timing));
  });
  return { game, results, final: finishKeyGame(game, results) };
}

describe("key game", () => {
  it("builds six spots against real players from two different real teams", () => {
    const index = nba();
    const cfg = config(11);
    expect(cfg.matchup.myTs).not.toBe(cfg.matchup.oppTs);
    const game = buildKeyGame(index, cfg);
    expect(game.spots).toHaveLength(6);
    const oppIds = new Set(rotation(index, cfg.matchup.oppTs).map((c) => c.p));
    for (const spot of game.spots) {
      expect(oppIds.has(spot.rival.p)).toBe(true);
      expect(spot.options).toHaveLength(3);
      for (const o of spot.options) {
        expect(o.lo).toBeGreaterThan(0);
        expect(o.hi).toBeLessThan(1);
        expect(o.lo).toBeLessThan(o.hi);
      }
    }
    expect(game.spots.at(-1)!.kind).toBe("clutch");
  });

  it("is deterministic: same seed, choices and timing give the same game", () => {
    const a = play(42, (i) => i, 0.7);
    const b = play(42, (i) => i, 0.7);
    expect(a.final).toEqual(b.final);
    expect(a.results.map((r) => r.line)).toEqual(b.results.map((r) => r.line));
  });

  it("better skills mean better odds on the same option", () => {
    const index = nba();
    const base = config(5, 0);
    const weak = buildKeyGame(index, { ...base, skills: { ...base.skills, three: 40 } });
    const strong = buildKeyGame(index, { ...base, skills: { ...base.skills, three: 97 } });
    const w = weak.spots[0]!.options.find((o) => o.key === "pull3")!;
    const s = strong.spots[0]!.options.find((o) => o.key === "pull3")!;
    expect(s.lo).toBeGreaterThan(w.lo);
  });

  it("timing moves the chance across the range", () => {
    expect(timingQuality(0.5)).toBe(1);
    expect(timingQuality(0)).toBe(0);
    expect(timingQuality(1)).toBe(0);
    const o = { key: "x", label: "", detail: "", lo: 0.3, hi: 0.5, value: 2 };
    expect(chanceFor(o, 0)).toBeCloseTo(0.3);
    expect(chanceFor(o, 1)).toBeCloseTo(0.5);
  });

  it("always ends with a winner, a grade in range and a sane box score", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { final } = play(seed, (i) => seed + i, (seed % 10) / 9);
      expect(final.me).not.toBe(final.opp);
      expect(final.won).toBe(final.me > final.opp);
      expect(final.grade).toBeGreaterThanOrEqual(0);
      expect(final.grade).toBeLessThanOrEqual(10);
      expect(final.line.fgm).toBeLessThanOrEqual(final.line.fga);
      expect(final.line.tpm).toBeLessThanOrEqual(final.line.tpa);
      expect(final.line.ftm).toBeLessThanOrEqual(final.line.fta);
      expect(final.line.pts).toBeGreaterThan(0);
      expect(final.me).toBeGreaterThan(60);
      expect(final.me).toBeLessThan(160);
    }
  });

  it("good timing wins more key games than bad timing", () => {
    let good = 0;
    let bad = 0;
    for (let seed = 1; seed <= 150; seed++) {
      if (play(seed, () => 0, 1 / 2 + 0.001 * 0, 2).final.won) good++;
      if (play(seed, () => 0, 0, 2).final.won) bad++;
    }
    expect(good).toBeGreaterThan(bad);
  });

  it("the scoreboard follows results and the last spot reads the live score", () => {
    const { game, results } = play(9, () => 0, 0.9);
    const before = scoreBefore(game, 5, results);
    const line = spotLine(game.spots[5]!, before.me, before.opp);
    expect(line.length).toBeGreaterThan(10);
    if (before.me < before.opp) expect(line).toContain(`Down ${before.opp - before.me}`);
  });

  it("overall reads like the builder's scale", () => {
    for (const a of ARCHETYPES) {
      const o = overallOf(a.skills);
      expect(o).toBeGreaterThanOrEqual(65);
      expect(o).toBeLessThanOrEqual(92);
    }
  });
});
