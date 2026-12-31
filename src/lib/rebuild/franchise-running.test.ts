/** A franchise already running when the new price and practice squad rules arrive: nothing is re-priced, and nobody is let go mid-season. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { oneYear, PS_PAY } from "./contracts";
import { applyTag, expiring, franchiseCost } from "./market";
import { PS_TOP } from "./office";
import { advanceOffseason, beginOffseason, simOffseason } from "./offseason";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { migrateSave, newSave, rosterOf, SEASON_OVER, simWeek, type RebuildSave } from "./season";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const fresh = () => newSave(pack, 6, 0, 5);

describe("a running franchise", () => {
  it("a tagged man keeps the deal he was tagged with, at the old price", () => {
    let save: RebuildSave = fresh();
    while (save.week < SEASON_OVER) simWeek(save);
    beginOffseason(save);
    // (Retirements, progression, then the re-sign window, where tags are given.)
    for (let i = 0; i < 3; i++) advanceOffseason(save);
    expect(save.off?.stage).toBe("resign");
    const up = expiring(save, save.team);
    expect(up.length).toBeGreaterThan(0);
    const p = up.find((x) => x.exp >= 4) ?? up[0]!;
    expect(applyTag(save, p.id, "F").ok).toBe(true);
    // (What the old rule would have written: another number than today's.)
    const old = Math.round(franchiseCost(save, p.p) * 0.8);
    p.k = { ...oneYear(save.season, old, old), tag: "F" };
    const deal = JSON.stringify(p.k);
    save = migrateSave(JSON.parse(JSON.stringify(save)) as RebuildSave, pack);
    const him = () => save.players.find((x) => x.id === p.id)!;
    simOffseason(save);
    expect([him().t, JSON.stringify(him().k)]).toEqual([save.team, deal]);
    for (let i = 0; i < 4; i++) simWeek(save);
    expect(JSON.stringify(him().k)).toBe(deal);
  }, 120_000);

  it("a star already on a practice squad stays with that team till the season ends", () => {
    const save = fresh();
    const stars = [save.team, (save.team + 1) % save.teams.length].map((t) => {
      const p = rosterOf(save, t).sort((a, b) => b.ovr - a.ovr)[0]!;
      expect(p.ovr).toBeGreaterThan(PS_TOP);
      p.st = "ps";
      p.k = oneYear(save.season, PS_PAY);
      return { id: p.id, t };
    });
    while (save.week < SEASON_OVER) {
      simWeek(save);
      for (const s of stars) expect(save.players.find((x) => x.id === s.id)!.t, `week ${save.week}`).toBe(s.t);
    }
  }, 120_000);
});
