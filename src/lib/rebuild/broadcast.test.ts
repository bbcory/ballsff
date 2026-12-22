import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { bannerFor, halftimeAt, scoringSummary, statsSoFar } from "./broadcast";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { newSave, simWeek } from "./season";
import type { PlayLog } from "./sim";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;

describe("Rebuild broadcast: what the telecast shows comes straight from the play log", () => {
  it("adds up to the final score and stays sane for every game with a play list", () => {
    const save = newSave(pack, 6, 0, 77);
    // Play lists are kept for the user's own games: sim the rest of the regular season and check each one.
    let guard = 0;
    while (save.week <= 18 && guard++ < 20) simWeek(save);
    const games = save.schedule.filter((g) => save.plays[g.id]?.length);
    expect(games.length).toBeGreaterThanOrEqual(4);
    for (const g of games) {
      const plays = save.plays[g.id] as PlayLog[];
      const sum = scoringSummary(plays);
      // The last line of the scoring summary is the final score.
      const final = sum[sum.length - 1]?.score ?? [0, 0];
      expect(final, g.id).toEqual([g.hs, g.as]);
      // Scores only go up, one side at a time.
      let prev: [number, number] = [0, 0];
      for (const s of sum) {
        expect(s.score[0] >= prev[0] && s.score[1] >= prev[1], g.id).toBe(true);
        expect(s.score[0] + s.score[1] > prev[0] + prev[1], g.id).toBe(true);
        prev = s.score;
      }
      const [h, a] = statsSoFar(plays);
      for (const s of [h, a]) {
        expect(s.yards, g.id).toBe(s.pass + s.rush);
        expect(s.third[0] <= s.third[1], g.id).toBe(true);
        expect(s.plays > 20 && s.plays < 110, g.id).toBe(true);
        expect(s.yards > 50 && s.yards < 800, g.id).toBe(true);
      }
      // Stats only grow as the game goes on.
      const half = halftimeAt(plays);
      expect(half).toBeGreaterThan(0);
      expect((plays[half] as PlayLog).q).toBeLessThanOrEqual(2);
      expect((plays[half + 1] as PlayLog).q).toBeGreaterThanOrEqual(3);
      const [h1] = statsSoFar(plays, half);
      expect(h1.plays <= h.plays && h1.turnovers <= h.turnovers).toBe(true);
      // Banners are rare, and every touchdown gets one.
      const banners = plays.map((p) => bannerFor(p)).filter(Boolean);
      expect(banners.length / plays.length).toBeLessThan(0.2);
      for (const p of plays) if (p.td) expect(bannerFor(p)?.tone).toBe("score");
    }
  }, 60_000);

  it("gives the right banner to the right side", () => {
    const base = { q: 1, t: 600, o: 0 as const, dn: 1, tg: 10, yl: 40, y: 0, txt: "" };
    expect(bannerFor({ ...base, k: "pass", y: 60, td: true })).toEqual({ word: "Touchdown", side: 0, tone: "score" });
    expect(bannerFor({ ...base, k: "int" })).toEqual({ word: "Interception", side: 1, tone: "turnover" });
    expect(bannerFor({ ...base, k: "int", td: true })).toEqual({ word: "Pick six", side: 1, tone: "score" });
    expect(bannerFor({ ...base, k: "run", y: 31 })).toEqual({ word: "31 yards", side: 0, tone: "big" });
    expect(bannerFor({ ...base, k: "run", y: 6 })).toBeNull();
    expect(bannerFor({ ...base, k: "sack", dn: 3, y: -7 })).toEqual({ word: "Sack", side: 1, tone: "stop" });
    expect(bannerFor({ ...base, k: "sack", dn: 1, y: -7 })).toBeNull();
    expect(bannerFor({ ...base, k: "run", dn: 4, tg: 2, y: 1 })).toEqual({ word: "Stopped on 4th", side: 1, tone: "stop" });
    expect(bannerFor(undefined)).toBeNull();
  });
});
