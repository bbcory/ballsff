import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { capHit } from "./contracts";
import { advanceOffseason, autoCutdown, beginOffseason, blocker } from "./offseason";
import { capSheet } from "./office";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { newSave, rosterOf, SEASON_OVER, simWeek } from "./season";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;

describe("auto cut on cut-down day", { timeout: 60_000 }, () => {
  it("always leaves a team the season can start with, however far over the cap it was", () => {
    const s = newSave(pack, 6, 0, 5);
    while (s.week < SEASON_OVER) simWeek(s);
    beginOffseason(s);
    while (s.off && s.off.stage !== "cutdown") {
      if (s.off.stage === "fa") s.off.fa!.round = 99;
      if (s.off.stage === "draft") s.draft!.on = s.draft!.slots.length;
      advanceOffseason(s);
    }
    // Push him $25M over: dead money he can do nothing about.
    s.dead.push({ t: s.team, s: s.season, amt: capSheet(s, s.team).space + 25_000, id: "x", n: "x" });
    expect(capSheet(s, s.team).space).toBe(-25_000);
    const r = autoCutdown(s);
    expect(r.ok && r.note).toContain("To get under the salary cap");
    expect(capSheet(s, s.team).space).toBeGreaterThanOrEqual(0);
    expect(blocker(s)).toBeNull();
    expect(rosterOf(s, s.team).filter((p) => p.st === "act").length).toBeGreaterThanOrEqual(48);
    expect(rosterOf(s, s.team).every((p) => capHit(p.k, s.season) >= 0)).toBe(true);
    console.log(r.ok && r.note);
  });
  it("changes nothing for a team under the cap", () => {
    const a = newSave(pack, 6, 0, 5);
    while (a.week < SEASON_OVER) simWeek(a);
    beginOffseason(a);
    while (a.off && a.off.stage !== "cutdown") {
      if (a.off.stage === "fa") a.off.fa!.round = 99;
      if (a.off.stage === "draft") a.draft!.on = a.draft!.slots.length;
      advanceOffseason(a);
    }
    const r = autoCutdown(a);
    expect(r.ok && r.note).toBe("Cut to 53 and filled the practice squad.");
  });
});
