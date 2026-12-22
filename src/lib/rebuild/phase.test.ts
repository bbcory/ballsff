import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { capDoctor, capOutlook, capSheet, capSheetNow } from "./office";
import { advanceOffseason, beginOffseason, simOffseason } from "./offseason";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { phaseOf, tradeStatus } from "./phase";
import { leagueYear, newSave, SEASON_OVER, simWeek, STAGES, type RebuildSave } from "./season";
import { hardBlock, tradeWindowOpen } from "./trade";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;

/** What must hold at every moment of every year. */
function everywhere(save: RebuildSave, where: string) {
  const ph = phaseOf(save);
  const ts = tradeStatus(save);
  // The message and the lock can never disagree.
  expect(ts.open, `${where}: trade status matches the lock`).toBe(tradeWindowOpen(save));
  if (!ts.open) {
    expect(hardBlock(save, { from: save.team, to: (save.team + 1) % 32, give: ["x"], get: ["y"] } as never), where).toBe(ts.text);
    // A closed window always says when it opens, by year.
    expect(ts.text, where).toContain(`${ph.wrap ? ph.leagueYear : ph.played + 1} league year`);
    expect(ts.text, where).not.toMatch(/after the season\.?$/);
  }
  // One league year for the cap, the outlook and the advice.
  expect(leagueYear(save), where).toBe(ph.leagueYear);
  const sheet = capSheetNow(save, save.team);
  expect(sheet.year, where).toBe(ph.leagueYear);
  expect(sheet.projected, where).toBe(ph.wrap);
  expect(sheet.space, where).toBe(sheet.cap + sheet.carry - sheet.payroll - sheet.dead);
  const outlook = capOutlook(save, save.team);
  expect(outlook[0]?.season, where).toBe(ph.leagueYear);
  expect(outlook[0]?.space, where).toBe(sheet.space);
  expect(outlook.map((y) => y.season), where).toEqual([0, 1, 2, 3, 4].map((i) => ph.leagueYear + i));
  // Advice names years, never "this season" for money.
  for (const tip of capDoctor(save)) expect(`${tip.title} ${tip.detail}`, where).not.toMatch(/space this season|next season with/);
  // The top-bar line and the money year agree.
  if (ph.kind === "wrapup" || ph.kind === "offseason") expect(ph.label, where).toContain(`${ph.leagueYear} offseason`);
  else expect(ph.label, where).toContain(String(ph.played));
  return ph;
}

describe("Rebuild phase: one answer for the year and the time of year", () => {
  it("walks a season, the offseason, the rollover and into year two", () => {
    const save = newSave(pack, 6, 0, 11);
    const y0 = save.season;

    let ph = everywhere(save, "start");
    expect(ph.kind).toBe("season");
    expect(ph.played).toBe(y0);
    expect(ph.leagueYear).toBe(y0);

    // Through the deadline: open, then closed with the right year.
    while (save.week <= save.deadline) simWeek(save);
    ph = everywhere(save, "after the deadline");
    expect(tradeStatus(save).open).toBe(false);
    expect(tradeStatus(save).text).toContain(`${y0} trade deadline passed`);
    expect(tradeStatus(save).text).toContain(`${y0 + 1} league year`);

    while (save.week < 19) simWeek(save);
    ph = everywhere(save, "wild card week");
    expect(ph.kind).toBe("playoffs");
    expect(ph.leagueYear).toBe(y0);

    while (save.week < SEASON_OVER) {
      simWeek(save);
      everywhere(save, `week ${save.week}`);
    }
    // Season over, offseason not opened: already next year's money.
    ph = everywhere(save, "season over");
    expect(ph.kind).toBe("wrapup");
    expect(ph.played).toBe(y0);
    expect(ph.leagueYear).toBe(y0 + 1);
    expect(ph.stepsToNewYear).toBe(4);
    expect(ph.label).toBe(`${y0 + 1} offseason · ${y0} season over`);
    expect(tradeStatus(save).text).toContain(`The ${y0} season is over`);

    expect(beginOffseason(save).ok).toBe(true);
    for (const [stage, steps] of [["recap", 3], ["retire", 2], ["progress", 1]] as const) {
      ph = everywhere(save, stage);
      expect(save.off?.stage).toBe(stage);
      expect(ph.kind).toBe("wrapup");
      expect(save.season, "the save's own season hasn't moved yet").toBe(y0);
      expect(ph.leagueYear).toBe(y0 + 1);
      expect(ph.stepsToNewYear).toBe(steps);
      expect(tradeStatus(save).open).toBe(false);
      expect(tradeStatus(save).chip).toBe(steps === 1 ? "Opens next step" : `Opens in ${steps} steps`);
      if (stage !== "progress") expect(advanceOffseason(save).ok).toBe(true);
    }

    // The projection shown on the last wrap-up step IS the sheet the new league year opens with.
    const projected = capSheetNow(save, save.team);
    expect(projected.projected).toBe(true);
    expect(advanceOffseason(save).ok).toBe(true);
    expect(save.season).toBe(y0 + 1);
    expect(save.week).toBe(0);
    const opened = capSheet(save, save.team);
    expect(opened.cap).toBe(projected.cap);
    expect(opened.carry).toBe(projected.carry);
    expect(opened.payroll).toBe(projected.payroll);
    expect(opened.dead).toBe(projected.dead);
    expect(opened.space).toBe(projected.space);

    for (const stage of STAGES.slice(STAGES.indexOf("resign"))) {
      simOffseason(save, { auto: true, stopAt: stage });
      if (save.off?.stage !== stage) continue;
      ph = everywhere(save, stage);
      expect(ph.kind).toBe("offseason");
      expect(ph.played).toBe(y0);
      expect(ph.leagueYear).toBe(y0 + 1);
      expect(ph.stepsToNewYear).toBe(0);
      expect(tradeStatus(save).open).toBe(true);
      expect(capSheetNow(save, save.team).projected).toBe(false);
    }

    simOffseason(save, { auto: true });
    expect(save.off).toBeUndefined();
    ph = everywhere(save, "year two, before Week 1");
    expect(ph.kind).toBe("preseason");
    expect(ph.played).toBe(y0 + 1);
    expect(ph.leagueYear).toBe(y0 + 1);
    expect(ph.label).toBe(`${y0 + 1} · Week 1`);

    simWeek(save);
    ph = everywhere(save, "year two, Week 2");
    expect(ph.kind).toBe("season");

    // And a second rollover lands on year three.
    while (save.week < SEASON_OVER) simWeek(save);
    expect(everywhere(save, "year two over").leagueYear).toBe(y0 + 2);
    simOffseason(save, { auto: true, stopAt: "resign" });
    ph = everywhere(save, "year three re-sign window");
    expect(ph.played).toBe(y0 + 1);
    expect(ph.leagueYear).toBe(y0 + 2);
    expect(save.season).toBe(y0 + 2);
  }, 120_000);
});
