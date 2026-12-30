import { describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { FIX } from "../../fixes";
import type { FootballPos, GameAsk, GameResult, Level } from "../../contract";
import { makeRoster } from "./roster";
import { gradeLine, quickScore, simCareerGame, type Line } from "./sim";
import { testPlayer } from "./testkit";

function ask(pos: FootballPos, ovr: number, team: number, opp: number, level: Level, g: number, starter = true, share = 1): GameAsk {
  return {
    sport: "nfl",
    mode: "sim",
    level,
    seed: 1000 + g,
    player: testPlayer(pos, ovr, { seed: 11 }),
    us: { name: "Us", ab: "US", c: "#000000", c2: "#ffffff", ovr: team, roster: makeRoster(3, "us", team, level, 2027) },
    them: { name: "Them", ab: "TH", c: "#000000", c2: "#ffffff", ovr: opp, roster: makeRoster(3, `op${g}`, opp, level, 2027) },
    home: g % 2 === 0,
    role: { starter, share },
    trust: 60,
    chem: 60,
  };
}

function season(pos: FootballPos, ovr: number, team: number, level: Level, games: number, starter = true, share = 1) {
  const tot: Line = {};
  const res: GameResult[] = [];
  for (let g = 0; g < games; g++) {
    const r = simCareerGame(ask(pos, ovr, team, team - 4 + (g % 5) * 2, level, g, starter, share));
    res.push(r);
    for (const [k, v] of Object.entries(r.stats) as [keyof Line, number][]) tot[k] = (tot[k] ?? 0) + v;
  }
  return { tot, res };
}

/** A solid college starter (74 on a 68 team), 12 games. Ranges are real FBS starter seasons, wide on purpose. */
const COLLEGE: Record<FootballPos, Partial<Record<keyof Line, [number, number]>>> = {
  QB: { pyd: [2200, 4300], ptd: [14, 40], int: [1, 16], cmp: [180, 380] },
  RB: { ryd: [650, 1900], rtd: [3, 22], car: [150, 320] },
  WR: { recyd: [500, 1500], rec: [40, 110], rectd: [2, 15] },
  TE: { recyd: [300, 1000], rec: [25, 85] },
  EDGE: { sack: [3, 16], tfl: [5, 22], tkl: [20, 70] },
  LB: { tkl: [60, 150], tfl: [4, 25] },
  CB: { pd: [4, 22], tkl: [25, 70], dint: [0, 7] },
  S: { tkl: [45, 110], pd: [2, 14] },
};

describe("career football sim", () => {
  it("is seeded: same ask, same game", () => {
    const a = simCareerGame(ask("QB", 74, 68, 66, "college", 1));
    const b = simCareerGame(ask("QB", 74, 68, 66, "college", 1));
    expect(a).toEqual(b);
  });

  it("returns the contract's shape", () => {
    const r = simCareerGame(ask("WR", 70, 66, 66, "college", 2));
    expect(r.mode).toBe("sim");
    expect(r.score).toHaveLength(2);
    expect(r.won).toBe(r.score[0] > r.score[1]);
    expect(r.grade).toBeGreaterThanOrEqual(0);
    expect(r.grade).toBeLessThanOrEqual(100);
    expect(r.wear).toBeGreaterThanOrEqual(0);
    expect(r.wear).toBeLessThanOrEqual(10);
    expect(r.stats["snaps"]).toBeGreaterThan(30);
    expect(r.growth.length).toBeGreaterThan(0);
    expect(r.moments.length).toBeGreaterThan(0);
    for (const k of Object.keys(r.stats)) expect(["snaps", "cmp", "att", "pyd", "ptd", "int", "sck", "car", "ryd", "rtd", "fum", "tgt", "rec", "recyd", "rectd", "drop", "tkl", "tfl", "sack", "prs", "pd", "dint", "ff", "dtd", "allow"]).toContain(k);
  });

  for (const pos of Object.keys(COLLEGE) as FootballPos[]) {
    it(`a ${pos} college starter's season lands in real ranges`, () => {
      const { tot } = season(pos, 74, 68, "college", 12);
      for (const [k, [lo, hi]] of Object.entries(COLLEGE[pos])) {
        expect(tot[k as keyof Line] ?? 0, `${pos} ${k}`).toBeGreaterThanOrEqual(lo);
        expect(tot[k as keyof Line] ?? 0, `${pos} ${k}`).toBeLessThanOrEqual(hi);
      }
    });
  }

  it("a better player puts up more than a worse one on the same team", () => {
    for (const [pos, k] of [["RB", "ryd"], ["WR", "recyd"], ["EDGE", "sack"], ["CB", "pd"]] as [FootballPos, keyof Line][]) {
      const hi = season(pos, 84, 70, "college", 12).tot[k] ?? 0;
      const lo = season(pos, 62, 70, "college", 12).tot[k] ?? 0;
      expect(hi, `${pos} ${k}`).toBeGreaterThan(lo);
    }
  });

  it("a backup plays a backup's share", () => {
    const start = season("RB", 70, 68, "college", 6).tot;
    const back = season("RB", 70, 68, "college", 6, false, 0.2).tot;
    expect(back.snaps ?? 0).toBeLessThan((start.snaps ?? 0) * 0.4);
    expect(back.car ?? 0).toBeLessThan((start.car ?? 0) * 0.5);
  });

  it("high school quarters are shorter: fewer snaps than college", () => {
    const hs = season("QB", 58, 50, "hs", 5).tot;
    const col = season("QB", 58, 50, "college", 5).tot;
    expect(hs.snaps ?? 0).toBeLessThan(col.snaps ?? 0);
  });

  it("grades a big game above an ordinary one and a bad one below", () => {
    const big = gradeLine("QB", { att: 32, cmp: 25, pyd: 380, ptd: 4, int: 0 }, 1, true);
    const ok = gradeLine("QB", { att: 32, cmp: 20, pyd: 230, ptd: 1, int: 1 }, 1, true);
    const bad = gradeLine("QB", { att: 32, cmp: 14, pyd: 140, ptd: 0, int: 3 }, 1, false);
    expect(big).toBeGreaterThan(ok);
    expect(ok).toBeGreaterThan(bad);
    expect(big).toBeGreaterThanOrEqual(80);
    expect(bad).toBeLessThanOrEqual(40);
  });

  it("injuries are rare: under one game in ten", () => {
    const { res } = season("RB", 72, 68, "college", 60);
    const hurt = res.filter((r) => r.injury).length;
    expect(hurt).toBeLessThan(6);
  });

  it("quick scores: favorites win about two in three by six, scores look like football", () => {
    let fav = 0;
    for (let i = 0; i < 400; i++) {
      const [h, a] = quickScore(9, `g${i}`, 66, 62, "college", true);
      if (h > a) fav++;
      expect(h).not.toBe(a);
      expect(h).not.toBe(1);
      expect(a).not.toBe(1);
    }
    expect(fav / 400).toBeGreaterThan(0.55);
    expect(fav / 400).toBeLessThan(0.8);
  });
});

describe("overtime when he doesn't play it", () => {
  it("ends every school game with a winner, and leaves every other game as it was", () => {
    const games = Array.from({ length: 300 }, (_, g) => ask("WR", 68, 66, 66, "hs", g));
    const run = () => games.map((a) => simCareerGame(a).score.join("-"));
    forceArcade(true);
    FIX.overtime = false;
    const was = run();
    FIX.overtime = true;
    const now = run();
    FIX.overtime = true;
    forceArcade(false);
    const level = (s: string) => s.split("-")[0] === s.split("-")[1];
    expect(was.filter(level).length).toBeGreaterThan(0);
    expect(now.filter(level)).toEqual([]);
    expect(now.filter((_, i) => !level(was[i]!))).toEqual(was.filter((s) => !level(s)));
  }, 120_000);
});
