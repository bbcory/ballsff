/** Good players without a team in summer (counted Dec 29, 2026: 1,167 of 80 and better in 60 summers, all of them priced above what any team had left). */
import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { describe, expect, it } from "vitest";
import { capHit, minSalary } from "./contracts";
import { canAddToPs, capSheet, PS_TOP } from "./office";
import { moveToPracticeSquad, simOffseason } from "./offseason";
import { newSave, SEASON_OVER, simWeek, type RebuildSave } from "./season";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const season = (l: RebuildSave) => { for (let i = 0; i < 40 && l.week < SEASON_OVER; i++) simWeek(l); };
const onSquads = (l: RebuildSave) => l.players.filter((p) => p.t >= 0 && p.st === "ps" && p.ovr > PS_TOP);

describe("the summer market for good players", () => {
  it("three summers on they all have a team, on the 53, and every team is under the cap with a full roster", () => {
    const l = newSave(pack, 6, 0, 303);
    for (let y = 0; y < 3; y++) {
      season(l);
      simOffseason(l, { auto: true });
      expect(onSquads(l)).toEqual([]);
      l.teams.forEach((_, t) => {
        const s = capSheet(l, t);
        expect([s.space >= 0, s.active], `${l.season} ${t}`).toEqual([true, 53]);
      });
      expect(l.players.filter((p) => p.t < 0 && p.ovr >= 80).length).toBeLessThan(6);
      // (Cheaper than he is worth, but nobody of 80 and better for the minimum. In his first three seasons a team can hold his rights for it.)
      for (const p of l.players) if (p.t >= 0 && p.exp > 3 && p.ovr >= 80 && p.k && !p.k.rk && p.k.s === l.season && p.k.base.length === 1 && p.p !== "K" && p.p !== "P") expect(capHit(p.k, l.season), `${p.p} ${p.ovr}`).toBeGreaterThan(minSalary(p.exp));
    }
  }, 180_000);
  it("your own team is not handed anybody", () => {
    const l = newSave(pack, 6, 0, 303);
    season(l);
    simOffseason(l, { auto: true });
    season(l);
    simOffseason(l, { auto: true, stopAt: "fa" });
    const mine = new Set(l.players.filter((p) => p.t === l.team).map((p) => p.id));
    simOffseason(l, { auto: false, stopAt: "draft" });
    expect(l.players.filter((p) => p.t === l.team && !mine.has(p.id))).toEqual([]);
  }, 180_000);
  it("somebody too good for a practice squad doesn't go there, on your team either", () => {
    const l = newSave(pack, 6, 0, 5), t = l.team, p = l.players.find((x) => x.t === t && x.st === "act" && x.ovr > PS_TOP)!, q = l.players.find((x) => x.t === t && x.st === "act" && x.ovr <= PS_TOP && x.exp <= 2)!;
    for (const x of l.players) if (x.t === t && x.st === "ps") (x.t = -1), (x.st = "fa");
    expect(canAddToPs(l, t, p)).toMatchObject({ ok: false });
    expect(canAddToPs(l, t, q)).toEqual({ ok: true });
    l.off = { stage: "cutdown" } as never;
    expect(moveToPracticeSquad(l, p.id)).toMatchObject({ ok: false });
  });
  it("a league from before keeps its men until the summer, then they leave the squads and nobody is lost", () => {
    const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString());
    const l = structuredClone(old["open: nfl rookie"].world.pro.league) as RebuildSave, stuck = onSquads(l).map((p) => p.id);
    expect(stuck.length).toBeGreaterThan(10);
    simWeek(l);
    const now = new Set(onSquads(l).map((p) => p.id));
    expect(stuck.filter((id) => now.has(id) || l.players.find((p) => p.id === id)!.st === "act").length).toBe(stuck.length);
    season(l);
    simOffseason(l, { auto: true });
    expect(onSquads(l)).toEqual([]);
    const placed = stuck.map((id) => l.players.find((p) => p.id === id)).filter((p) => p && p.t >= 0 && p.st !== "ps");
    expect(placed.length).toBeGreaterThan(stuck.length * 0.7);
  }, 180_000);
});
