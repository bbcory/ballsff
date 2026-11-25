import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ASSIST_JOBS, setAssist, setPreset, simToDecision } from "./assistant";
import { capSheet } from "./office";
import { beginOffseason } from "./offseason";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { newSave, rosterOf, SEASON_OVER, simWeek, type RebuildSave } from "./season";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const fresh = (seed = 5, team = 6) => newSave(pack, team, 0, seed);
const toSeasonEnd = (save: RebuildSave) => {
  while (save.week < SEASON_OVER) simWeek(save);
};

describe("Rebuild Assistant GM", () => {
  it("is off until you turn it on", () => {
    const s = fresh();
    expect(s.assist).toBeUndefined();
    simWeek(s);
    expect(s.assist).toBeUndefined();
  });

  it("roster job: long injuries go to IR and thin spots get filled, never a trade", () => {
    const s = fresh(9);
    setAssist(s, "roster", true);
    const p = rosterOf(s, s.team).find((x) => x.st === "act" && x.p === "WR")!;
    p.inj = { t: "Broken leg", w: 8, at: s.week };
    simWeek(s);
    expect(p.st).toBe("ir");
    expect(s.assist!.log.some((x) => x.job === "roster")).toBe(true);
    expect(s.tx.filter((x) => x.k === "trade" && x.t.includes(s.team)).length).toBe(0);
  });

  it("scouting job spends points and builds a board", () => {
    const s = fresh(10);
    setAssist(s, "scout", true);
    for (let i = 0; i < 3; i++) simWeek(s);
    expect(s.scout.star.length).toBeGreaterThan(10);
    expect(s.scout.pts).toBeLessThan(3 + 12);
  });

  it("with everything on, the offseason runs to the next season without stopping on your jobs", () => {
    const s = fresh(12);
    setPreset(s, ASSIST_JOBS);
    toSeasonEnd(s);
    beginOffseason(s);
    let guard = 6;
    while (s.off && guard-- > 0) {
      const r = simToDecision(s);
      if (s.job.fired) s.job.fired = undefined as never;
      expect(r.why).not.toMatch(/on the clock|Free agency is open|Re-signing window|Cut-down day|Undrafted/);
    }
    expect(s.off).toBeUndefined();
    expect(s.week).toBe(1);
    const sheet = capSheet(s, s.team);
    expect(sheet.active).toBeLessThanOrEqual(53);
    expect(sheet.space).toBeGreaterThanOrEqual(0);
    expect(s.assist!.log.some((x) => x.job === "draft")).toBe(true);
    expect(s.tx.filter((x) => x.k === "trade" && x.t.includes(s.team)).length).toBe(0);
  }, 120_000);

  it("with nothing on, the offseason stops where you have work", () => {
    const s = fresh(13);
    toSeasonEnd(s);
    beginOffseason(s);
    const r = simToDecision(s);
    expect(s.off).toBeTruthy();
    expect(r.why.length).toBeGreaterThan(5);
  }, 60_000);

  it("in season it stops at the trade deadline or a decision", () => {
    const s = fresh(14);
    const start = s.week;
    const r = simToDecision(s);
    expect(s.week).toBeGreaterThan(start);
    expect(r.moved).toBeGreaterThan(0);
  }, 60_000);
});
