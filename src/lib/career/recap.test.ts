/** The page at the end of a pro season, and the spares that keep a season from having a gap. */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { closeSeason, keepNight, recapOf, shutRecap } from "./recap";
import { loadPacks } from "./tale/packs";
import { whoIs } from "./tale/who";
import type { Kit } from "./core";
import type { CareerSave } from "./contract";

vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => true }));

const line = (season: number, gs: number, finish: string) => ({ season, stage: "pro", team: "Harbor", ab: "HBR", gp: 70, gs, stats: { pts: 900, reb: 300, ast: 250 }, record: "40-42", finish, awards: [], ovr: 74 });
const save = (over: object = {}) => ({ v: 1, sport: "nba", seed: 1, player: { pos: "PG" }, world: {}, facts: [], story: { cast: {} }, tale: { notes: { "base.league": true, "base.season": JSON.stringify({ n: 2 }) }, people: {} }, ...over }) as unknown as CareerSave;
const kit = (lines: unknown[]) => ({ world: { history: () => lines } }) as unknown as Kit;
const game = (grade: number, pts: number) => ({ grade, won: true, score: [101, 90], stats: { pts } }) as never;

describe("the season page", () => {
  const k = kit([line(1, 10, "Missed the playoffs"), line(2, 60, "Lost in round one")]);
  it("says the numbers, the best night and three things people said, and offers goals", () => {
    let s = keepNight(save(), 2, game(60, 12), "Ridge");
    s = keepNight(s, 2, game(90, 41), "Ridge");
    s = keepNight(s, 2, game(70, 20), "Ridge");
    const r = recapOf(k, closeSeason(k, s))!;
    expect(r.night?.rows[0]?.value).toBeDefined();
    expect(r.night?.head).toContain("against Ridge");
    expect(r.said).toHaveLength(3);
    expect(new Set(r.said.map((x) => x.who)).size).toBe(3);
    expect(r.next.length).toBeGreaterThan(0);
  });
  it("is read once, and keeps the goal for the next one", () => {
    const s = closeSeason(k, save());
    const read = shutRecap(k, s, recapOf(k, s)!.next.find((g) => g.id === "title")!);
    expect(recapOf(k, read)).toBeNull();
    expect(recapOf(k, closeSeason(k, read))).toBeNull();
    const k3 = kit([line(2, 60, "Lost in round one"), line(3, 70, "Champions")]);
    const next = recapOf(k3, closeSeason(k3, { ...read, facts: [{ s: 3, k: "title", v: "pro", at: 0 }] as never }))!;
    expect(next.goal).toEqual({ text: "Win the title", made: true });
    for (const x of next.said) expect(read.tale!.notes["base.said"]).not.toContain(x.id);
  });
  it("asks nothing about next year after the season he said would be his last", () => {
    for (const bye of [1, 9, { y: 1 }]) {
      const s = closeSeason(k, save()), world = { ...(s.world as object), tale: { bye } };
      const r = recapOf(k, { ...s, world } as typeof s)!;
      const lastOne = bye !== 9;
      expect([!!r.closing, r.next.length]).toEqual(lastOne ? [true, 0] : [false, 3]);
      // (And no coach asks him to be back for another one.)
      if (lastOne) expect(recapOf(k, closeSeason(k, { ...save(), world } as never))!.said.map((x) => x.who)).not.toContain("Coach");
    }
  });

  it("is nothing for a career without the league story", () => {
    const old = save({ tale: { notes: {}, people: {} } });
    expect(closeSeason(k, old)).toBe(old);
    expect(keepNight(old, 2, game(90, 40))).toBe(old);
  });
});

describe("the spares", () => {
  for (const sport of ["nba", "nfl"] as const)
    it(`${sport}: all of them, each with a face, short enough to read`, async () => {
      vi.stubGlobal("fetch", async (u: string) => ({ ok: true, json: async () => JSON.parse(readFileSync("public" + String(u).split("?")[0], "utf8")) }));
      const spare = (await loadPacks(sport)).flatMap((p) => p.moments).filter((m) => m.tag?.filler);
      expect(spare).toHaveLength(sport === "nba" ? 63 : 53);
      for (const m of spare)
        for (const l of [...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])]) {
          expect(String(l.t).length, String(l.t)).toBeLessThanOrEqual(100);
          expect(String(l.t)).not.toMatch(/\b(Mom|Dad)\b/);
          if (l.who !== "narrator") expect(whoIs({ sport, seed: 1, player: { sport, age: 24, body: { ht: 76, wt: 200 }, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "crew", color: "#15110f" }, beard: { style: "none", color: "#15110f" } } }, world: {}, tale: { people: {} }, story: { cast: {} } } as never, l.who, l.who), l.who).toBeTruthy();
        }
    });
});
