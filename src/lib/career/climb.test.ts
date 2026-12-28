import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { climbFrom, climbOf, placeOf, worthAt, worthOf } from "./climb";
import type { CareerPlayer, CareerSport, GameResult } from "./contract";
import { act, newCareer, ovrOf, simGame, type Kit } from "./core";
import { overallFor } from "./open";

const kits = {} as Record<CareerSport, Kit>;
beforeAll(async () => {
  const [ne, nw, be, bw, bset, w] = await Promise.all([import("./nfl/engine"), import("./nfl/world"), import("./nba/engine"), import("./nba/world"), import("./nba/world/league"), import("./nfl/world/world")]);
  bset.givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
  w.setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: [] };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: [] };
}, 60_000);
const made = (sport: CareerSport, arcade: boolean) => {
  const k = kits[sport], t = k.engine.tables[sport === "nfl" ? "WR" : "SG"]!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return newCareer(k, sport, 0, { first: "A", last: "B", num: "7", town: "T", origin: k.world.origins[0]!.id, build: t.starters[0]!.build, look: { skin: "#8d5524", head: "a", face: {}, shape: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, tattoos: {} } as any, gear: {} }, 2026, 4711, 0, arcade);
};
const game = (k: Kit, p: CareerPlayer, h: number): GameResult => {
  const [lazy, good] = k.engine.growth.hand!.of[p.pos]!;
  return { mode: "moments", won: true, score: [20, 10], stats: {}, grade: 70, plays: 40, badgeXp: {}, fired: {}, wear: 0, moments: [], growth: [], hand: { v: lazy + (good - lazy) * h, n: 60 } };
};
/** A season of so many games by one thumb, from what he is. */
const season = (sport: CareerSport, h: number, n: number) => {
  const k = kits[sport];
  let p = made(sport, true).player;
  const t = k.engine.tables[p.pos]!, seen = [overallFor(t, p, p.now)];
  for (let i = 0; i < n; i++) (p = climbFrom(p, game(k, p, h), k.engine, i < 2 ? "hs" : "college", 2027).player), seen.push(overallFor(t, p, p.now));
  return { p, seen };
};

describe("his overall goes up with how he plays", () => {
  it("one season of a good thumb makes a top pick, an ordinary one a late one, a lazy one nothing", () => {
    for (const [sport, n] of [["nfl", 15], ["nba", 36]] as const) {
      const good = season(sport, 0.9, n).seen.at(-1)!, usual = season(sport, 0.5, n).seen.at(-1)!, lazy = season(sport, 0.05, n).seen;
      expect(good, sport).toBeGreaterThanOrEqual(77);
      expect(good, sport).toBeLessThanOrEqual(83);
      expect(usual, sport).toBeGreaterThan(65);
      expect(usual, sport).toBeLessThan(74);
      expect(lazy.at(-1), sport).toBe(lazy[0]);
    }
  });
  it("never goes down, never past what is open to him, and his ceilings stay as they were", () => {
    for (const sport of ["nfl", "nba"] as const) {
      const from = made(sport, true).player, { p, seen } = season(sport, 1, 90);
      for (let i = 1; i < seen.length; i++) expect(seen[i]!).toBeGreaterThanOrEqual(seen[i - 1]!);
      for (const a of Object.keys(p.now)) expect(p.now[a]!).toBeLessThanOrEqual(Math.max(from.now[a]!, p.ceil[a] ?? 99));
      expect(p.ceil).toEqual(from.ceil);
    }
  });
  it("a better game is worth more, a year longer in school teaches less, and the league is slower than school", () => {
    expect([0, 0.2, 0.5, 0.8, 1].map(worthOf).every((x, i, l) => !i || x >= l[i - 1]!)).toBe(true);
    const at = { ovr: 70, open: 90, year: 0, age: 1, start: 58 };
    for (const sport of ["nfl", "nba"] as const) {
      expect(climbOf(sport, "college", 0.1, at)).toBe(0);
      expect(climbOf(sport, "college", 0.9, { ...at, year: 1 })).toBeLessThan(climbOf(sport, "college", 0.9, at) * 0.5);
      expect(climbOf(sport, "college", 0.9, { ...at, year: 1 })).toBeGreaterThan(0);
      expect(climbOf(sport, "pro", 0.9, at)).toBeLessThan(climbOf(sport, "college", 0.9, at) * 0.2);
    }
  });
  it("only careers made in the arcade look, from now on", () => {
    for (const sport of ["nfl", "nba"] as const) {
      const k = kits[sport], old = made(sport, false), now = made(sport, true);
      expect([old.player.climb, now.player.climb]).toEqual([undefined, { f: 0 }]);
      expect(old.player.now).toEqual(now.player.now);
      let s = now;
      for (let n = 0; n < 12; n++) {
        const td = k.world.now(s.world, s.player).todos[0]!;
        if (td.kind === "game") {
          const o = simGame(k, s, td.id, { show: true });
          expect(o.overall!.to).toBeGreaterThanOrEqual(o.overall!.from);
          expect(o.overall!.to).toBe(ovrOf(k, o.save.player));
          s = o.save;
        } else s = act(k, s, td.id, { option: td.options?.find((x) => !x.locked)?.id, score: 60 } as never, { show: true }).save;
      }
    }
  });
});

describe("the boards read the same overall", () => {
  it("as in Cory's table", () => {
    for (const sport of ["nfl", "nba"] as const) {
      const first = sport === "nfl" ? 32 : 30;
      expect(placeOf(sport, 80)).toBeLessThanOrEqual(3);
      for (const o of [77, 78]) expect(placeOf(sport, o)).toBeGreaterThan(3), expect(placeOf(sport, o)).toBeLessThan(11);
      for (const o of [74, 75, 76]) expect(placeOf(sport, o)).toBeGreaterThan(10), expect(placeOf(sport, o)).toBeLessThan(first + 1);
      for (const o of [71, 72, 73]) expect(placeOf(sport, o)).toBeGreaterThan(first), expect(placeOf(sport, o)).toBeLessThan(sport === "nfl" ? 101 : 61);
      for (let o = 60; o < 84; o += 0.25) expect(placeOf(sport, o + 0.25)).toBeLessThanOrEqual(placeOf(sport, o));
    }
    expect(placeOf("nfl", 66)).toBeGreaterThan(256);
    expect(placeOf("nba", 67)).toBeGreaterThan(60);
  });
  it("a worth that has so many of the class before him", () => {
    const l = Array.from({ length: 60 }, (_, i) => 90 - i * 0.5);
    for (const n of [1, 2, 10, 33, 60]) expect(l.filter((x) => x > worthAt(l, n)).length + 1).toBe(n);
    expect(l.filter((x) => x > worthAt(l, 75)).length).toBe(60);
  });
});
