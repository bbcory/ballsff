import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { indexPack, type GamesPack } from "../src/lib/games/pack";
import { seeded } from "../src/lib/post-agent";
import { drawYears, yearEight, yearEpisode, YEAR_GAMES } from "../src/lib/post-agent-years";

const raw = JSON.parse(readFileSync("public/games-data/nfl.v1.json", "utf8")) as GamesPack, index = indexPack(raw);

describe("random year bracket", () => {
  it("has the receivers people know, with season totals", () => {
    const men = yearEight(index, "WR"), names = men.map((m) => m.name);
    for (const n of ["Randy Moss", "Calvin Johnson", "Julio Jones", "Terrell Owens", "Marvin Harrison"]) expect(names).toContain(n);
    const moss = men.find((m) => m.name === "Randy Moss")!;
    expect(moss.years.get(2007)).toEqual({ team: "NE", points: 385.3 });
    expect(moss.years.has(2010)).toBe(false);   // three teams that year
    expect(men.find((m) => m.name === "Davante Adams")!.years.get(2014)).toEqual({ team: "GB", points: 100.6 });
  });
  it("only finished seasons with enough games, at every position", () => {
    const gp = raw.cols.indexOf("gp");
    for (const pos of ["WR", "RB", "QB", "TE"]) {
      const men = yearEight(index, pos);
      expect(men, pos).toHaveLength(8);
      for (const m of men) for (const [y, v] of m.years) {
        expect(y).toBeLessThanOrEqual(index.lastFull);
        const rows = index.byPlayer[index.playerById.get(m.id)!]!.map((r) => index.rows[r]!).filter((r) => raw.ts[r.ts]!.s === y);
        expect(rows).toHaveLength(1);
        expect(rows[0]!.v[rows[0]!.o + gp]).toBeGreaterThanOrEqual(YEAR_GAMES);
        expect(raw.ts[rows[0]!.ts]!.a).toBe(v.team);
      }
    }
  });
  it("plays by the rules for any seed: his own years, none twice, more points goes on", () => {
    const men = yearEight(index, "RB"), champs = new Set<number>();
    for (let s = 1; s <= 400; s++) {
      const { log, champ } = drawYears(men, seeded(s * 7919)), used = new Set<string>();
      expect(log.map((g) => g.slice(0, 2)).slice(0, 4)).toEqual([[0, 7], [3, 4], [1, 6], [2, 5]]);
      for (const [a, b, ys, pa, pb, w, ts] of log) {
        ([[a, ys[0], pa, ts[0]], [b, ys[1], pb, ts[1]]] as const).forEach(([p, y, pts, team]) => {
          expect(men[p]!.years.get(y)).toEqual({ team, points: pts });
          expect(used.has(`${p}-${y}`)).toBe(false);
          used.add(`${p}-${y}`);
        });
        expect(w).toBe(pa > pb ? a : pb > pa ? b : Math.min(a, b));
      }
      expect(log[6]![5]).toBe(champ);
      champs.add(champ);
    }
    expect(champs.size).toBe(8);   // anybody can win it
  });
  it("is the same for the same seed, and there is none without eight such careers", () => {
    expect(yearEpisode(index, "TE", seeded(5))).toEqual(yearEpisode(index, "TE", seeded(5)));
    expect(yearEpisode(index, "LS", seeded(5))).toBeNull();
  });
});
